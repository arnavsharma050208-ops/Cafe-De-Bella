import { MENU_ITEMS, SEATING_ZONES, type MenuItem } from '../data/cafeData';
import { DEFAULT_SITE_SETTINGS, type CafeSiteSettings } from '../types/cafeSettings';
import {
  calculateDeliveryFee,
  type OrderFeedback,
  type OrderReceipt,
  type OrderServiceMode,
  type PaymentMethod,
  type ReservationRecord,
} from '../types/order';

export interface GuestMoment {
  momentCode: string;
  guestName: string;
  momentTitle: string;
  message: string;
  createdAt: string;
}

export interface ContactTicket {
  ticketCode: string;
  topic: string;
  createdAt: string;
}

interface LocalStoredOrder extends OrderReceipt {
  customerEmail: string;
}

interface LocalStoredReservation extends ReservationRecord {
  guestEmail: string;
}

interface LocalStoredContact extends ContactTicket {
  name: string;
  email: string;
  message: string;
}

export interface AdminMessageRecord extends ContactTicket {
  name: string;
  email: string;
  message: string;
}

export interface AdminOrderRecord extends OrderReceipt {
  customerEmail?: string;
}

export interface AdminReservationRecord extends ReservationRecord {
  guestEmail?: string;
}

interface LocalCafeStore {
  nextOrderSeq: number;
  nextReservationSeq: number;
  nextMessageSeq: number;
  nextFeedbackSeq: number;
  nextMomentSeq: number;
  orders: LocalStoredOrder[];
  reservations: LocalStoredReservation[];
  messages: LocalStoredContact[];
  feedbacks: OrderFeedback[];
  guestMoments: GuestMoment[];
  customMenuItems?: MenuItem[] | null;
  siteSettings?: CafeSiteSettings | null;
}

const STORE_KEY = 'cafe_de_bella_static_store_v1';

const DEFAULT_STORE: LocalCafeStore = {
  nextOrderSeq: 1042,
  nextReservationSeq: 308,
  nextMessageSeq: 512,
  nextFeedbackSeq: 701,
  nextMomentSeq: 101,
  orders: [],
  reservations: [],
  messages: [],
  feedbacks: [],
  guestMoments: [],
  customMenuItems: null,
  siteSettings: null,
};

function readLocalStore(): LocalCafeStore {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_STORE,
        orders: [],
        reservations: [],
        messages: [],
        feedbacks: [],
        guestMoments: [],
        customMenuItems: null,
        siteSettings: null,
      };
    }
    const parsed = JSON.parse(raw) as Partial<LocalCafeStore>;
    return {
      nextOrderSeq: typeof parsed.nextOrderSeq === 'number' ? parsed.nextOrderSeq : DEFAULT_STORE.nextOrderSeq,
      nextReservationSeq:
        typeof parsed.nextReservationSeq === 'number' ? parsed.nextReservationSeq : DEFAULT_STORE.nextReservationSeq,
      nextMessageSeq: typeof parsed.nextMessageSeq === 'number' ? parsed.nextMessageSeq : DEFAULT_STORE.nextMessageSeq,
      nextFeedbackSeq:
        typeof parsed.nextFeedbackSeq === 'number' ? parsed.nextFeedbackSeq : DEFAULT_STORE.nextFeedbackSeq,
      nextMomentSeq: typeof parsed.nextMomentSeq === 'number' ? parsed.nextMomentSeq : DEFAULT_STORE.nextMomentSeq,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      reservations: Array.isArray(parsed.reservations) ? parsed.reservations : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      feedbacks: Array.isArray(parsed.feedbacks) ? parsed.feedbacks : [],
      guestMoments: Array.isArray(parsed.guestMoments) ? parsed.guestMoments : [],
      customMenuItems: Array.isArray(parsed.customMenuItems) ? parsed.customMenuItems : null,
      siteSettings:
        parsed.siteSettings && typeof parsed.siteSettings === 'object'
          ? { ...DEFAULT_SITE_SETTINGS, ...parsed.siteSettings }
          : null,
    };
  } catch {
    return {
      ...DEFAULT_STORE,
      orders: [],
      reservations: [],
      messages: [],
      feedbacks: [],
      guestMoments: [],
      customMenuItems: null,
      siteSettings: null,
    };
  }
}

function writeLocalStore(store: LocalCafeStore): void {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function getLocalMenuItems(store: LocalCafeStore): MenuItem[] {
  return Array.isArray(store.customMenuItems) ? store.customMenuItems : MENU_ITEMS;
}

function getLocalSiteSettings(store: LocalCafeStore): CafeSiteSettings {
  return store.siteSettings
    ? { ...DEFAULT_SITE_SETTINGS, ...store.siteSettings }
    : { ...DEFAULT_SITE_SETTINGS };
}

function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length >= 5 && trimmed.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

function computeDynamicOrderStatus(order: LocalStoredOrder): 'Confirmed' | 'Preparing' | 'Ready' {
  const ageMs = Date.now() - new Date(order.createdAt).getTime();
  if (ageMs >= 30 * 1000) return 'Ready';
  if (ageMs >= 8 * 1000) return 'Preparing';
  return order.status;
}

async function tryJsonFetch<T>(
  input: string,
  init?: RequestInit
): Promise<{ available: true; ok: boolean; status: number; data: T } | { available: false }> {
  try {
    const res = await fetch(input, init);
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.toLowerCase().includes('application/json')) {
      return { available: false };
    }
    const data = (await res.json()) as T;
    return { available: true, ok: res.ok, status: res.status, data };
  } catch {
    return { available: false };
  }
}

export interface CreateOrderPayload {
  customerName: string;
  customerEmail: string;
  serviceMode: OrderServiceMode;
  pickupTimeOrTable: string;
  deliveryAddress?: string;
  deliveryPhone?: string;
  paymentMethod: PaymentMethod;
  items: {
    itemId: string;
    quantity: number;
    sizeId: string;
    milkId?: string;
    addonIds: string[];
    specialInstructions?: string;
  }[];
}

export async function createOrder(
  payload: CreateOrderPayload
): Promise<{ ok: true; order: OrderReceipt } | { ok: false; error: string }> {
  const remote = await tryJsonFetch<{ order?: OrderReceipt; error?: string }>('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (remote.available) {
    if (remote.ok && remote.data.order) {
      return { ok: true, order: remote.data.order };
    }
    return { ok: false, error: remote.data.error || 'Could not place order.' };
  }

  // Static hosting fallback (e.g. Hostinger Shared Hosting public_html)
  const customerName = payload.customerName.trim().slice(0, 80);
  const customerEmail = payload.customerEmail.trim().slice(0, 120);
  const pickupTimeOrTable = payload.pickupTimeOrTable.trim().slice(0, 60);
  const deliveryAddress = (payload.deliveryAddress ?? '').trim().slice(0, 220);
  const deliveryPhone = (payload.deliveryPhone ?? '').trim().slice(0, 24);

  if (customerName.length < 2) {
    return { ok: false, error: 'Please provide your name (at least 2 characters).' };
  }
  if (!isValidEmail(customerEmail)) {
    return { ok: false, error: 'Please provide a valid email address for your receipt.' };
  }
  if (!pickupTimeOrTable) {
    return {
      ok: false,
      error:
        payload.serviceMode === 'dine-in'
          ? 'Please enter your table or zone.'
          : payload.serviceMode === 'delivery'
            ? 'Please select a delivery window.'
            : 'Please select a pickup time.',
    };
  }
  if (payload.serviceMode === 'delivery') {
    if (deliveryAddress.length < 8) {
      return { ok: false, error: 'Please enter your full delivery address (at least 8 characters).' };
    }
    if (deliveryPhone.replace(/\D/g, '').length < 8) {
      return { ok: false, error: 'Please enter a valid phone number for delivery updates.' };
    }
  }
  if (!payload.items.length || payload.items.length > 30) {
    return { ok: false, error: 'Your order bag must contain between 1 and 30 line items.' };
  }
  const validPayments: PaymentMethod[] = ['cash', 'upi', 'card', 'wallet'];
  if (!validPayments.includes(payload.paymentMethod)) {
    return { ok: false, error: 'Please choose how you would like to pay.' };
  }

  const localStore = readLocalStore();
  const menuById = new Map(getLocalMenuItems(localStore).map((item) => [item.id, item]));
  const resolvedItems: OrderReceipt['items'] = [];
  let subtotal = 0;

  for (const rec of payload.items) {
    const menuItem = menuById.get(rec.itemId);
    if (!menuItem) {
      return { ok: false, error: `Unknown menu item: ${rec.itemId}` };
    }
    if (!Number.isInteger(rec.quantity) || rec.quantity < 1 || rec.quantity > 20) {
      return { ok: false, error: `Quantity for ${menuItem.name} must be between 1 and 20.` };
    }

    const sizeOpt = menuItem.sizeOptions.find((s) => s.id === rec.sizeId) ?? menuItem.sizeOptions[0];
    let milkLabel: string | undefined;
    let milkDelta = 0;
    if (menuItem.milkOptions && menuItem.milkOptions.length > 0) {
      const milkOpt = menuItem.milkOptions.find((m) => m.id === rec.milkId) ?? menuItem.milkOptions[0];
      milkLabel = milkOpt.label;
      milkDelta = milkOpt.priceDelta;
    }

    const addonLabels: string[] = [];
    let addonDelta = 0;
    for (const addonId of Array.from(new Set(rec.addonIds))) {
      const addonOpt = menuItem.addonOptions.find((a) => a.id === addonId);
      if (addonOpt) {
        addonLabels.push(addonOpt.label);
        addonDelta += addonOpt.priceDelta;
      }
    }

    const unitPrice = Number((menuItem.price + sizeOpt.priceDelta + milkDelta + addonDelta).toFixed(2));
    const lineTotal = Number((unitPrice * rec.quantity).toFixed(2));
    subtotal = Number((subtotal + lineTotal).toFixed(2));

    resolvedItems.push({
      itemId: menuItem.id,
      name: menuItem.name,
      quantity: rec.quantity,
      sizeLabel: sizeOpt.label,
      milkLabel,
      addonLabels,
      unitPrice,
      lineTotal,
      specialInstructions: rec.specialInstructions?.trim().slice(0, 140) || undefined,
    });
  }

  const deliveryFee = calculateDeliveryFee(payload.serviceMode, subtotal);
  const tax = Number((subtotal * 0.0825).toFixed(2));
  const total = Number((subtotal + tax + deliveryFee).toFixed(2));
  const store = readLocalStore();
  const seq = store.nextOrderSeq++;
  const created: LocalStoredOrder = {
    orderCode: `CDB-${seq}`,
    customerName,
    customerEmail: customerEmail.toLowerCase(),
    serviceMode: payload.serviceMode,
    pickupTimeOrTable,
    deliveryAddress: payload.serviceMode === 'delivery' ? deliveryAddress : undefined,
    deliveryPhone: payload.serviceMode === 'delivery' ? deliveryPhone : undefined,
    deliveryFee: payload.serviceMode === 'delivery' ? deliveryFee : undefined,
    paymentMethod: payload.paymentMethod,
    items: resolvedItems,
    subtotal,
    tax,
    total,
    status: 'Confirmed',
    createdAt: new Date().toISOString(),
  };
  store.orders.unshift(created);
  if (store.orders.length > 200) store.orders.length = 200;
  writeLocalStore(store);

  const { customerEmail: _email, ...receipt } = created;
  return { ok: true, order: receipt };
}

export async function fetchOrderStatus(
  orderCode: string
): Promise<
  | { ok: true; order: OrderReceipt; feedback: OrderFeedback | null }
  | { ok: false; error: string }
> {
  const code = orderCode.trim().toUpperCase();
  const remote = await tryJsonFetch<{
    order?: OrderReceipt;
    feedback?: OrderFeedback | null;
    error?: string;
  }>(`/api/orders/${encodeURIComponent(code)}`);

  if (remote.available) {
    if (remote.ok && remote.data.order) {
      return {
        ok: true,
        order: remote.data.order,
        feedback: remote.data.feedback ?? null,
      };
    }
    return { ok: false, error: remote.data.error || 'Order not found.' };
  }

  const store = readLocalStore();
  const found = store.orders.find((o) => o.orderCode.toUpperCase() === code);
  if (!found) {
    return { ok: false, error: `No order found with code ${code}.` };
  }
  const feedback = store.feedbacks.find((f) => f.orderCode.toUpperCase() === code) ?? null;
  const { customerEmail: _email, ...receipt } = found;
  return {
    ok: true,
    order: {
      ...receipt,
      status: computeDynamicOrderStatus(found),
    },
    feedback,
  };
}

export async function submitOrderFeedback(
  orderCode: string,
  payload: { rating: number; highlights: string[]; suggestion: string }
): Promise<{ ok: true; feedback: OrderFeedback } | { ok: false; error: string }> {
  const code = orderCode.trim().toUpperCase();
  const remote = await tryJsonFetch<{ feedback?: OrderFeedback; error?: string }>(
    `/api/orders/${encodeURIComponent(code)}/feedback`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );

  if (remote.available) {
    if (remote.ok && remote.data.feedback) {
      return { ok: true, feedback: remote.data.feedback };
    }
    return { ok: false, error: remote.data.error || 'Could not save your feedback.' };
  }

  if (!Number.isInteger(payload.rating) || payload.rating < 1 || payload.rating > 5) {
    return { ok: false, error: 'Please select a star rating between 1 and 5.' };
  }

  const store = readLocalStore();
  const existingIdx = store.feedbacks.findIndex((f) => f.orderCode.toUpperCase() === code);
  const suggestion = payload.suggestion.trim().slice(0, 500);
  const highlights = Array.from(new Set(payload.highlights)).slice(0, 5);

  if (existingIdx !== -1) {
    const updated: OrderFeedback = {
      ...store.feedbacks[existingIdx],
      rating: payload.rating,
      highlights,
      suggestion,
      createdAt: new Date().toISOString(),
    };
    store.feedbacks[existingIdx] = updated;
    writeLocalStore(store);
    return { ok: true, feedback: updated };
  }

  const seq = store.nextFeedbackSeq++;
  const created: OrderFeedback = {
    feedbackCode: `FDB-${seq}`,
    orderCode: code,
    rating: payload.rating,
    highlights,
    suggestion,
    createdAt: new Date().toISOString(),
  };
  store.feedbacks.unshift(created);
  writeLocalStore(store);
  return { ok: true, feedback: created };
}

export async function createReservation(payload: {
  zoneId: string;
  date: string;
  timeSlot: string;
  partySize: number;
  guestName: string;
  guestEmail: string;
  notes: string;
}): Promise<{ ok: true; reservation: ReservationRecord } | { ok: false; error: string }> {
  const remote = await tryJsonFetch<{ reservation?: ReservationRecord; error?: string }>(
    '/api/reservations',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );

  if (remote.available) {
    if (remote.ok && remote.data.reservation) {
      return { ok: true, reservation: remote.data.reservation };
    }
    return { ok: false, error: remote.data.error || 'Could not confirm your reservation.' };
  }

  const zone = SEATING_ZONES.find((z) => z.id === payload.zoneId);
  if (!zone) {
    return { ok: false, error: 'Please select a valid Cafe de Bella seating zone.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(payload.date)) {
    return { ok: false, error: 'Please choose a valid reservation date.' };
  }
  if (payload.timeSlot.trim().length < 3) {
    return { ok: false, error: 'Please select a reservation time slot.' };
  }
  if (payload.partySize < zone.minGuests || payload.partySize > zone.maxGuests) {
    return {
      ok: false,
      error: `${zone.name} accommodates ${zone.minGuests} to ${zone.maxGuests} guests.`,
    };
  }
  if (payload.guestName.trim().length < 2) {
    return { ok: false, error: 'Please enter the primary guest name.' };
  }
  if (!isValidEmail(payload.guestEmail)) {
    return { ok: false, error: 'Please enter a valid email address for confirmation.' };
  }

  const store = readLocalStore();
  const seq = store.nextReservationSeq++;
  const created: LocalStoredReservation = {
    reservationCode: `RES-${seq}`,
    zoneId: zone.id,
    zoneName: zone.name,
    date: payload.date,
    timeSlot: payload.timeSlot.trim(),
    partySize: payload.partySize,
    guestName: payload.guestName.trim().slice(0, 80),
    guestEmail: payload.guestEmail.trim().toLowerCase(),
    notes: payload.notes.trim().slice(0, 240),
    status: 'Confirmed',
    createdAt: new Date().toISOString(),
  };
  store.reservations.unshift(created);
  if (store.reservations.length > 200) store.reservations.length = 200;
  writeLocalStore(store);

  const { guestEmail: _email, ...record } = created;
  return { ok: true, reservation: record };
}

export async function lookupReservation(
  code: string
): Promise<{ ok: true; reservation: ReservationRecord } | { ok: false; error: string }> {
  const cleaned = code.trim().toUpperCase();
  const remote = await tryJsonFetch<{ reservation?: ReservationRecord; error?: string }>(
    `/api/reservations/${encodeURIComponent(cleaned)}`
  );

  if (remote.available) {
    if (remote.ok && remote.data.reservation) {
      return { ok: true, reservation: remote.data.reservation };
    }
    return { ok: false, error: remote.data.error || 'Reservation not found.' };
  }

  const store = readLocalStore();
  const found = store.reservations.find((r) => r.reservationCode.toUpperCase() === cleaned);
  if (!found) {
    return { ok: false, error: `No reservation found for code ${cleaned}.` };
  }
  const { guestEmail: _email, ...record } = found;
  return { ok: true, reservation: record };
}

export async function cancelReservation(
  code: string,
  guestEmail: string
): Promise<{ ok: true; reservation: ReservationRecord } | { ok: false; error: string }> {
  const cleaned = code.trim().toUpperCase();
  const remote = await tryJsonFetch<{ reservation?: ReservationRecord; error?: string }>(
    `/api/reservations/${encodeURIComponent(cleaned)}/cancel`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guestEmail }),
    }
  );

  if (remote.available) {
    if (remote.ok && remote.data.reservation) {
      return { ok: true, reservation: remote.data.reservation };
    }
    return { ok: false, error: remote.data.error || 'Could not cancel reservation.' };
  }

  const normalizedEmail = guestEmail.trim().toLowerCase();
  if (!isValidEmail(normalizedEmail)) {
    return { ok: false, error: 'Please provide the booking email address to verify cancellation.' };
  }

  const store = readLocalStore();
  const target = store.reservations.find((r) => r.reservationCode.toUpperCase() === cleaned);
  if (!target) {
    return { ok: false, error: `No reservation found for code ${cleaned}.` };
  }
  if (target.guestEmail !== normalizedEmail) {
    return { ok: false, error: 'The email provided does not match this reservation.' };
  }
  target.status = 'Cancelled';
  writeLocalStore(store);

  const { guestEmail: _email, ...record } = target;
  return { ok: true, reservation: record };
}

export async function submitContactMessage(payload: {
  name: string;
  email: string;
  topic: string;
  message: string;
}): Promise<{ ok: true; ticket: ContactTicket } | { ok: false; error: string }> {
  const remote = await tryJsonFetch<{ ticket?: ContactTicket; error?: string }>('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (remote.available) {
    if (remote.ok && remote.data.ticket) {
      return { ok: true, ticket: remote.data.ticket };
    }
    return { ok: false, error: remote.data.error || 'Could not send message.' };
  }

  const name = payload.name.trim().slice(0, 80);
  const email = payload.email.trim().slice(0, 120);
  const topic = payload.topic.trim().slice(0, 60) || 'General Inquiry';
  const message = payload.message.trim().slice(0, 2000);

  if (name.length < 2) {
    return { ok: false, error: 'Please enter your name.' };
  }
  if (!isValidEmail(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (message.length < 10) {
    return { ok: false, error: 'Please write a brief message (at least 10 characters).' };
  }

  const store = readLocalStore();
  const seq = store.nextMessageSeq++;
  const created: LocalStoredContact = {
    ticketCode: `MSG-${seq}`,
    name,
    email: email.toLowerCase(),
    topic,
    message,
    createdAt: new Date().toISOString(),
  };
  store.messages.unshift(created);
  if (store.messages.length > 200) store.messages.length = 200;
  writeLocalStore(store);

  return {
    ok: true,
    ticket: {
      ticketCode: created.ticketCode,
      topic: created.topic,
      createdAt: created.createdAt,
    },
  };
}

export async function fetchGuestMoments(): Promise<GuestMoment[]> {
  const remote = await tryJsonFetch<{ moments?: GuestMoment[] }>('/api/moments');
  if (remote.available && remote.ok && Array.isArray(remote.data.moments)) {
    return remote.data.moments;
  }
  return readLocalStore().guestMoments;
}

export async function createGuestMoment(payload: {
  guestName: string;
  momentTitle: string;
  message: string;
}): Promise<{ ok: true; moment: GuestMoment } | { ok: false; error: string }> {
  const remote = await tryJsonFetch<{ moment?: GuestMoment; error?: string }>('/api/moments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (remote.available) {
    if (remote.ok && remote.data.moment) {
      return { ok: true, moment: remote.data.moment };
    }
    return { ok: false, error: remote.data.error || 'Could not share your moment.' };
  }

  const guestName = payload.guestName.trim().slice(0, 80);
  const momentTitle = payload.momentTitle.trim().slice(0, 80) || 'Cafe Moment';
  const message = payload.message.trim().slice(0, 500);

  if (guestName.length < 2) {
    return { ok: false, error: 'Please enter your name (at least 2 characters).' };
  }
  if (message.length < 8) {
    return { ok: false, error: 'Please share a few words about your moment (at least 8 characters).' };
  }

  const store = readLocalStore();
  const seq = store.nextMomentSeq++;
  const created: GuestMoment = {
    momentCode: `MOM-${seq}`,
    guestName,
    momentTitle,
    message,
    createdAt: new Date().toISOString(),
  };
  store.guestMoments.unshift(created);
  if (store.guestMoments.length > 200) store.guestMoments.length = 200;
  writeLocalStore(store);

  return { ok: true, moment: created };
}

// --- Live Catalog & Admin Portal API ---

export async function fetchCatalog(): Promise<{
  items: MenuItem[];
  settings: CafeSiteSettings;
}> {
  const remote = await tryJsonFetch<{ items?: MenuItem[]; settings?: CafeSiteSettings }>(
    '/api/catalog'
  );
  if (remote.available && remote.ok) {
    return {
      items: Array.isArray(remote.data.items) ? remote.data.items : MENU_ITEMS,
      settings: remote.data.settings
        ? { ...DEFAULT_SITE_SETTINGS, ...remote.data.settings }
        : DEFAULT_SITE_SETTINGS,
    };
  }
  const store = readLocalStore();
  return {
    items: getLocalMenuItems(store),
    settings: getLocalSiteSettings(store),
  };
}

export interface AdminAuthStatus {
  mode: 'server' | 'static';
  configured: boolean;
  source: 'env' | 'claimed' | 'none' | 'static';
}

export async function fetchAdminStatus(): Promise<AdminAuthStatus> {
  const remote = await tryJsonFetch<{
    configured: boolean;
    source: 'env' | 'claimed' | 'none';
  }>('/api/admin/status');
  if (remote.available && remote.ok) {
    return {
      mode: 'server',
      configured: remote.data.configured,
      source: remote.data.source,
    };
  }
  return { mode: 'static', configured: true, source: 'static' };
}

export async function setupAdminPassword(
  password: string
): Promise<{ ok: true; token: string; source: 'claimed' } | { ok: false; error: string }> {
  const remote = await tryJsonFetch<{ token?: string; source?: 'claimed'; error?: string }>(
    '/api/admin/setup',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    }
  );
  if (!remote.available) {
    return { ok: false, error: 'Backend server unavailable in static hosting mode.' };
  }
  if (remote.ok && remote.data.token) {
    return { ok: true, token: remote.data.token, source: 'claimed' };
  }
  return { ok: false, error: remote.data.error || 'Could not set admin password.' };
}

export async function loginAdmin(
  password: string
): Promise<{ ok: true; token: string; source: 'env' | 'claimed' } | { ok: false; error: string }> {
  const remote = await tryJsonFetch<{
    token?: string;
    source?: 'env' | 'claimed';
    error?: string;
  }>('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!remote.available) {
    return { ok: false, error: 'Backend server unavailable in static hosting mode.' };
  }
  if (remote.ok && remote.data.token && remote.data.source) {
    return { ok: true, token: remote.data.token, source: remote.data.source };
  }
  return { ok: false, error: remote.data.error || 'Incorrect password.' };
}

export async function logoutAdmin(token: string | null): Promise<void> {
  if (!token) return;
  try {
    await fetch('/api/admin/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Ignore logout network drop
  }
}

export interface AdminDashboardData {
  items: MenuItem[];
  isCustomMenu: boolean;
  settings: CafeSiteSettings;
  orders: AdminOrderRecord[];
  reservations: AdminReservationRecord[];
  messages: AdminMessageRecord[];
  feedbacks: OrderFeedback[];
  guestMoments: GuestMoment[];
  passwordSource: 'env' | 'claimed' | 'static';
}

function authHeaders(token: string | null): HeadersInit {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function fetchAdminDashboard(
  token: string | null,
  mode: 'server' | 'static'
): Promise<
  | { ok: true; data: AdminDashboardData }
  | { ok: false; unauthorized?: boolean; error: string }
> {
  if (mode === 'static') {
    const store = readLocalStore();
    return {
      ok: true,
      data: {
        items: getLocalMenuItems(store),
        isCustomMenu: Array.isArray(store.customMenuItems),
        settings: getLocalSiteSettings(store),
        orders: store.orders.map((o) => ({
          ...o,
          status: computeDynamicOrderStatus(o),
        })),
        reservations: store.reservations,
        messages: store.messages,
        feedbacks: store.feedbacks,
        guestMoments: store.guestMoments,
        passwordSource: 'static',
      },
    };
  }

  const remote = await tryJsonFetch<AdminDashboardData & { error?: string }>(
    '/api/admin/dashboard',
    {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }
  );
  if (!remote.available) {
    return { ok: false, error: 'Unable to reach Cafe de Bella server.' };
  }
  if (!remote.ok) {
    return {
      ok: false,
      unauthorized: remote.status === 401,
      error: remote.data.error || 'Could not load admin dashboard.',
    };
  }
  return { ok: true, data: remote.data };
}

export async function uploadAdminImage(
  dataUrl: string,
  token: string | null,
  mode: 'server' | 'static'
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (mode === 'static') {
    return { ok: true, url: dataUrl };
  }
  const remote = await tryJsonFetch<{ url?: string; error?: string }>('/api/admin/upload', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ dataUrl }),
  });
  if (!remote.available) {
    return { ok: false, error: 'Unable to reach image upload endpoint.' };
  }
  if (remote.ok && remote.data.url) {
    return { ok: true, url: remote.data.url };
  }
  return { ok: false, error: remote.data.error || 'Could not upload image.' };
}

function slugifyLocalId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  return base || `item-${Date.now()}`;
}

export async function saveAdminMenuItem(
  item: MenuItem,
  isNew: boolean,
  token: string | null,
  mode: 'server' | 'static'
): Promise<{ ok: true; item: MenuItem; items: MenuItem[] } | { ok: false; error: string }> {
  if (mode === 'static') {
    const store = readLocalStore();
    const current = Array.isArray(store.customMenuItems)
      ? [...store.customMenuItems]
      : [...MENU_ITEMS];
    if (isNew) {
      let id = slugifyLocalId(item.name);
      let suffix = 2;
      while (current.some((x) => x.id === id)) {
        id = `${slugifyLocalId(item.name)}-${suffix++}`;
      }
      const created = { ...item, id };
      current.unshift(created);
      store.customMenuItems = current;
      writeLocalStore(store);
      return { ok: true, item: created, items: current };
    }
    const idx = current.findIndex((x) => x.id === item.id);
    if (idx === -1) return { ok: false, error: 'Menu item not found.' };
    current[idx] = { ...current[idx], ...item, id: current[idx].id };
    store.customMenuItems = current;
    writeLocalStore(store);
    return { ok: true, item: current[idx], items: current };
  }

  const url = isNew ? '/api/admin/menu' : `/api/admin/menu/${encodeURIComponent(item.id)}`;
  const remote = await tryJsonFetch<{ item?: MenuItem; items?: MenuItem[]; error?: string }>(url, {
    method: isNew ? 'POST' : 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(item),
  });
  if (!remote.available) {
    return { ok: false, error: 'Unable to reach server.' };
  }
  if (remote.ok && remote.data.item && Array.isArray(remote.data.items)) {
    return { ok: true, item: remote.data.item, items: remote.data.items };
  }
  return { ok: false, error: remote.data.error || 'Could not save menu item.' };
}

export async function deleteAdminMenuItem(
  itemId: string,
  token: string | null,
  mode: 'server' | 'static'
): Promise<{ ok: true; items: MenuItem[] } | { ok: false; error: string }> {
  if (mode === 'static') {
    const store = readLocalStore();
    const current = Array.isArray(store.customMenuItems)
      ? [...store.customMenuItems]
      : [...MENU_ITEMS];
    const next = current.filter((x) => x.id !== itemId);
    store.customMenuItems = next;
    writeLocalStore(store);
    return { ok: true, items: next };
  }
  const remote = await tryJsonFetch<{ items?: MenuItem[]; error?: string }>(
    `/api/admin/menu/${encodeURIComponent(itemId)}`,
    {
      method: 'DELETE',
      headers: authHeaders(token),
    }
  );
  if (!remote.available) return { ok: false, error: 'Unable to reach server.' };
  if (remote.ok && Array.isArray(remote.data.items)) {
    return { ok: true, items: remote.data.items };
  }
  return { ok: false, error: remote.data.error || 'Could not delete menu item.' };
}

export async function resetAdminMenu(
  token: string | null,
  mode: 'server' | 'static'
): Promise<{ ok: true; items: MenuItem[] } | { ok: false; error: string }> {
  if (mode === 'static') {
    const store = readLocalStore();
    store.customMenuItems = null;
    writeLocalStore(store);
    return { ok: true, items: MENU_ITEMS };
  }
  const remote = await tryJsonFetch<{ items?: MenuItem[]; error?: string }>(
    '/api/admin/menu/reset',
    {
      method: 'POST',
      headers: authHeaders(token),
    }
  );
  if (!remote.available) return { ok: false, error: 'Unable to reach server.' };
  if (remote.ok && Array.isArray(remote.data.items)) {
    return { ok: true, items: remote.data.items };
  }
  return { ok: false, error: remote.data.error || 'Could not reset menu.' };
}

export async function updateAdminOrderStatus(
  orderCode: string,
  status: 'Confirmed' | 'Preparing' | 'Ready',
  token: string | null,
  mode: 'server' | 'static'
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (mode === 'static') {
    const store = readLocalStore();
    const order = store.orders.find((o) => o.orderCode.toUpperCase() === orderCode.toUpperCase());
    if (!order) return { ok: false, error: 'Order not found.' };
    order.status = status;
    writeLocalStore(store);
    return { ok: true };
  }
  const remote = await tryJsonFetch<{ error?: string }>(
    `/api/admin/orders/${encodeURIComponent(orderCode)}/status`,
    {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify({ status }),
    }
  );
  if (!remote.available) return { ok: false, error: 'Unable to reach server.' };
  return remote.ok ? { ok: true } : { ok: false, error: remote.data.error || 'Update failed.' };
}

export async function deleteAdminOrder(
  orderCode: string,
  token: string | null,
  mode: 'server' | 'static'
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (mode === 'static') {
    const store = readLocalStore();
    store.orders = store.orders.filter((o) => o.orderCode.toUpperCase() !== orderCode.toUpperCase());
    store.feedbacks = store.feedbacks.filter(
      (f) => f.orderCode.toUpperCase() !== orderCode.toUpperCase()
    );
    writeLocalStore(store);
    return { ok: true };
  }
  const remote = await tryJsonFetch<{ error?: string }>(
    `/api/admin/orders/${encodeURIComponent(orderCode)}`,
    {
      method: 'DELETE',
      headers: authHeaders(token),
    }
  );
  if (!remote.available) return { ok: false, error: 'Unable to reach server.' };
  return remote.ok ? { ok: true } : { ok: false, error: remote.data.error || 'Delete failed.' };
}

export async function updateAdminReservationStatus(
  code: string,
  status: 'Confirmed' | 'Cancelled',
  token: string | null,
  mode: 'server' | 'static'
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (mode === 'static') {
    const store = readLocalStore();
    const resv = store.reservations.find(
      (r) => r.reservationCode.toUpperCase() === code.toUpperCase()
    );
    if (!resv) return { ok: false, error: 'Reservation not found.' };
    resv.status = status;
    writeLocalStore(store);
    return { ok: true };
  }
  const remote = await tryJsonFetch<{ error?: string }>(
    `/api/admin/reservations/${encodeURIComponent(code)}/status`,
    {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify({ status }),
    }
  );
  if (!remote.available) return { ok: false, error: 'Unable to reach server.' };
  return remote.ok ? { ok: true } : { ok: false, error: remote.data.error || 'Update failed.' };
}

export async function deleteAdminReservation(
  code: string,
  token: string | null,
  mode: 'server' | 'static'
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (mode === 'static') {
    const store = readLocalStore();
    store.reservations = store.reservations.filter(
      (r) => r.reservationCode.toUpperCase() !== code.toUpperCase()
    );
    writeLocalStore(store);
    return { ok: true };
  }
  const remote = await tryJsonFetch<{ error?: string }>(
    `/api/admin/reservations/${encodeURIComponent(code)}`,
    {
      method: 'DELETE',
      headers: authHeaders(token),
    }
  );
  if (!remote.available) return { ok: false, error: 'Unable to reach server.' };
  return remote.ok ? { ok: true } : { ok: false, error: remote.data.error || 'Delete failed.' };
}

export async function deleteAdminMessage(
  ticketCode: string,
  token: string | null,
  mode: 'server' | 'static'
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (mode === 'static') {
    const store = readLocalStore();
    store.messages = store.messages.filter(
      (m) => m.ticketCode.toUpperCase() !== ticketCode.toUpperCase()
    );
    writeLocalStore(store);
    return { ok: true };
  }
  const remote = await tryJsonFetch<{ error?: string }>(
    `/api/admin/messages/${encodeURIComponent(ticketCode)}`,
    {
      method: 'DELETE',
      headers: authHeaders(token),
    }
  );
  if (!remote.available) return { ok: false, error: 'Unable to reach server.' };
  return remote.ok ? { ok: true } : { ok: false, error: remote.data.error || 'Delete failed.' };
}

export async function deleteAdminMoment(
  momentCode: string,
  token: string | null,
  mode: 'server' | 'static'
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (mode === 'static') {
    const store = readLocalStore();
    store.guestMoments = store.guestMoments.filter(
      (m) => m.momentCode.toUpperCase() !== momentCode.toUpperCase()
    );
    writeLocalStore(store);
    return { ok: true };
  }
  const remote = await tryJsonFetch<{ error?: string }>(
    `/api/admin/moments/${encodeURIComponent(momentCode)}`,
    {
      method: 'DELETE',
      headers: authHeaders(token),
    }
  );
  if (!remote.available) return { ok: false, error: 'Unable to reach server.' };
  return remote.ok ? { ok: true } : { ok: false, error: remote.data.error || 'Delete failed.' };
}

export async function saveAdminSettings(
  settings: CafeSiteSettings,
  token: string | null,
  mode: 'server' | 'static'
): Promise<{ ok: true; settings: CafeSiteSettings } | { ok: false; error: string }> {
  if (mode === 'static') {
    const store = readLocalStore();
    store.siteSettings = settings;
    writeLocalStore(store);
    return { ok: true, settings };
  }
  const remote = await tryJsonFetch<{ settings?: CafeSiteSettings; error?: string }>(
    '/api/admin/settings',
    {
      method: 'PUT',
      headers: authHeaders(token),
      body: JSON.stringify(settings),
    }
  );
  if (!remote.available) return { ok: false, error: 'Unable to reach server.' };
  if (remote.ok && remote.data.settings) {
    return { ok: true, settings: remote.data.settings };
  }
  return { ok: false, error: remote.data.error || 'Could not save cafe settings.' };
}

export async function changeAdminPassword(
  currentPassword: string,
  newPassword: string,
  token: string | null
): Promise<{ ok: true } | { ok: false; error: string }> {
  const remote = await tryJsonFetch<{ error?: string }>('/api/admin/password', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  if (!remote.available) return { ok: false, error: 'Unable to reach server.' };
  return remote.ok ? { ok: true } : { ok: false, error: remote.data.error || 'Password change failed.' };
}
