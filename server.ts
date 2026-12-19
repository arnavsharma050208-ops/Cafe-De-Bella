import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fsSync from 'fs';
import fs from 'fs/promises';
import path from 'path';
import {
  MENU_CATEGORIES,
  MENU_ITEMS,
  SEATING_ZONES,
  type CafeMoment,
  type MenuCategory,
  type MenuItem,
} from './src/data/cafeData.ts';
import {
  DEFAULT_SITE_SETTINGS,
  type CafeSiteSettings,
} from './src/types/cafeSettings.ts';
import type { JobCadence, SeoIntent, SeoKeyword } from './src/types/seo.ts';
import {
  appendAuditLog,
  ensureSeoStore,
  makeId,
  resolveSiteBaseUrl,
  restoreMetadataFromHistory,
  saveMetadataWithHistory,
  withSeoMutation,
} from './server/seoStore.ts';
import {
  buildRobotsTxt,
  buildSeoDashboardPayload,
  buildSitemapXml,
  createManualSeoBlog,
  generateAndOptimizeBlog,
  getExternalProviderStatus,
  optimizeSinglePageWithAi,
  reoptimizeExistingBlog,
  runInitialSeoBootstrap,
  runWebsiteAudit,
  startSeoScheduler,
  syncWebsitePagesIntoStore,
} from './server/seoEngine.ts';
import {
  runSupportChat,
  SupportChatError,
  type OrderStatusSnapshot,
  type SupportChatMessage,
} from './server/supportChat.ts';

interface StoredOrderItem {
  itemId: string;
  name: string;
  quantity: number;
  sizeLabel: string;
  milkLabel?: string;
  addonLabels: string[];
  unitPrice: number;
  lineTotal: number;
  specialInstructions?: string;
}

interface StoredOrder {
  orderCode: string;
  customerName: string;
  customerEmail: string;
  serviceMode: 'pickup' | 'dine-in' | 'delivery';
  pickupTimeOrTable: string;
  deliveryAddress?: string;
  deliveryPhone?: string;
  deliveryFee?: number;
  paymentMethod?: 'cash' | 'upi' | 'card' | 'wallet';
  items: StoredOrderItem[];
  subtotal: number;
  tax: number;
  total: number;
  status: 'Confirmed' | 'Preparing' | 'Ready';
  createdAt: string;
}

interface StoredReservation {
  reservationCode: string;
  zoneId: string;
  zoneName: string;
  date: string;
  timeSlot: string;
  partySize: number;
  guestName: string;
  guestEmail: string;
  notes: string;
  status: 'Confirmed' | 'Cancelled';
  createdAt: string;
}

interface StoredMessage {
  ticketCode: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  createdAt: string;
}

interface StoredOrderFeedback {
  feedbackCode: string;
  orderCode: string;
  rating: number;
  highlights: string[];
  suggestion: string;
  createdAt: string;
}

interface StoredGuestMoment {
  momentCode: string;
  guestName: string;
  momentTitle: string;
  message: string;
  createdAt: string;
}

interface AdminCredential {
  salt: string;
  hash: string;
  updatedAt: string;
}

interface CafeStore {
  nextOrderSeq: number;
  nextReservationSeq: number;
  nextMessageSeq: number;
  nextFeedbackSeq: number;
  nextMomentSeq: number;
  orders: StoredOrder[];
  reservations: StoredReservation[];
  messages: StoredMessage[];
  feedbacks: StoredOrderFeedback[];
  guestMoments: StoredGuestMoment[];
  adminCredential: AdminCredential | null;
  customMenuItems: MenuItem[] | null;
  siteSettings: CafeSiteSettings | null;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const STORE_PATH = path.join(DATA_DIR, 'cafe-store.json');

const DEFAULT_STORE: CafeStore = {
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
  adminCredential: null,
  customMenuItems: null,
  siteSettings: null,
};

let writeLock: Promise<void> = Promise.resolve();

async function ensureStore(): Promise<CafeStore> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<CafeStore>;
    return {
      nextOrderSeq: typeof parsed.nextOrderSeq === 'number' ? parsed.nextOrderSeq : DEFAULT_STORE.nextOrderSeq,
      nextReservationSeq:
        typeof parsed.nextReservationSeq === 'number'
          ? parsed.nextReservationSeq
          : DEFAULT_STORE.nextReservationSeq,
      nextMessageSeq:
        typeof parsed.nextMessageSeq === 'number' ? parsed.nextMessageSeq : DEFAULT_STORE.nextMessageSeq,
      nextFeedbackSeq:
        typeof parsed.nextFeedbackSeq === 'number' ? parsed.nextFeedbackSeq : DEFAULT_STORE.nextFeedbackSeq,
      nextMomentSeq:
        typeof parsed.nextMomentSeq === 'number' ? parsed.nextMomentSeq : DEFAULT_STORE.nextMomentSeq,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      reservations: Array.isArray(parsed.reservations) ? parsed.reservations : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      feedbacks: Array.isArray(parsed.feedbacks) ? parsed.feedbacks : [],
      guestMoments: Array.isArray(parsed.guestMoments) ? parsed.guestMoments : [],
      adminCredential:
        parsed.adminCredential &&
        typeof parsed.adminCredential.salt === 'string' &&
        typeof parsed.adminCredential.hash === 'string'
          ? parsed.adminCredential
          : null,
      customMenuItems: Array.isArray(parsed.customMenuItems) ? parsed.customMenuItems : null,
      siteSettings:
        parsed.siteSettings && typeof parsed.siteSettings === 'object'
          ? { ...DEFAULT_SITE_SETTINGS, ...parsed.siteSettings }
          : null,
    };
  } catch {
    await fs.writeFile(STORE_PATH, JSON.stringify(DEFAULT_STORE, null, 2), 'utf8');
    return {
      ...DEFAULT_STORE,
      orders: [],
      reservations: [],
      messages: [],
      feedbacks: [],
      guestMoments: [],
      adminCredential: null,
      customMenuItems: null,
      siteSettings: null,
    };
  }
}

async function withStoreMutation<T>(mutator: (store: CafeStore) => Promise<T> | T): Promise<T> {
  let result!: T;
  const run = writeLock.then(async () => {
    const store = await ensureStore();
    result = await mutator(store);
    const tmpPath = path.join(DATA_DIR, `cafe-store.${Date.now()}.tmp`);
    await fs.writeFile(tmpPath, JSON.stringify(store, null, 2), 'utf8');
    await fs.rename(tmpPath, STORE_PATH);
  });
  writeLock = run.catch(() => {});
  await run;
  return result;
}

function isValidEmail(email: unknown): email is string {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  return trimmed.length >= 5 && trimmed.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function computeDynamicOrderStatus(order: StoredOrder): 'Confirmed' | 'Preparing' | 'Ready' {
  const ageMs = Date.now() - new Date(order.createdAt).getTime();
  if (ageMs >= 30 * 1000) return 'Ready';
  if (ageMs >= 8 * 1000) return 'Preparing';
  return order.status;
}

const VALID_CATEGORIES = new Set<string>(MENU_CATEGORIES);
const VALID_MOMENTS = new Set<string>([
  'Study & Focus',
  'Date Nook',
  'Friend Gatherings',
  'Morning Ritual',
]);

function getActiveMenuItems(store: CafeStore): MenuItem[] {
  return Array.isArray(store.customMenuItems) ? store.customMenuItems : MENU_ITEMS;
}

function getActiveSettings(store: CafeStore): CafeSiteSettings {
  return store.siteSettings
    ? { ...DEFAULT_SITE_SETTINGS, ...store.siteSettings }
    : { ...DEFAULT_SITE_SETTINGS };
}

function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function slugifyId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  return base || `item-${Date.now()}`;
}

function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyHashPassword(password: string, cred: AdminCredential): boolean {
  const computed = crypto.scryptSync(password, cred.salt, 64);
  const stored = Buffer.from(cred.hash, 'hex');
  if (computed.length !== stored.length) return false;
  return crypto.timingSafeEqual(computed, stored);
}

function verifyEnvPassword(password: string, envPass: string): boolean {
  const a = crypto.createHash('sha256').update(password).digest();
  const b = crypto.createHash('sha256').update(envPass).digest();
  return crypto.timingSafeEqual(a, b);
}

function parseMenuItemInput(raw: Record<string, unknown>, fallbackId?: string): { ok: true; item: MenuItem } | { ok: false; error: string } {
  const name = sanitizeText(raw.name, 80);
  if (name.length < 2) {
    return { ok: false, error: 'Item name must be at least 2 characters.' };
  }

  const category = sanitizeText(raw.category, 40);
  if (!VALID_CATEGORIES.has(category)) {
    return { ok: false, error: 'Please select a valid menu category.' };
  }

  const priceNum = Number(raw.price);
  if (!Number.isFinite(priceNum) || priceNum < 1 || priceNum > 10000) {
    return { ok: false, error: 'Price must be a valid amount between ₹1 and ₹10,000.' };
  }
  const price = Number(priceNum.toFixed(2));

  const tagline = sanitizeText(raw.tagline, 160) || 'Handcrafted daily at Cafe de Bella.';
  const description = sanitizeText(raw.description, 800) || tagline;

  const imageUrlRaw = sanitizeText(raw.imageUrl, 500);
  if (imageUrlRaw && !isSafeImageUrl(imageUrlRaw)) {
    return { ok: false, error: 'Image URL must start with /, https://, or http://.' };
  }

  const origin = sanitizeText(raw.origin, 120) || 'Cafe de Bella Kitchen, New Delhi';
  const bestMomentRaw = sanitizeText(raw.bestMoment, 40);
  const bestMoment = (VALID_MOMENTS.has(bestMomentRaw) ? bestMomentRaw : 'Morning Ritual') as CafeMoment;

  const calories = Math.max(0, Math.min(3000, Math.round(Number(raw.calories) || 0)));
  const caffeineMg = Math.max(0, Math.min(600, Math.round(Number(raw.caffeineMg) || 0)));
  const prepMinutes = Math.max(1, Math.min(60, Math.round(Number(raw.prepMinutes) || 4)));

  const clampLevel = (val: unknown, fallback: number): 1 | 2 | 3 | 4 | 5 => {
    const n = Math.round(Number(val) || fallback);
    return Math.min(5, Math.max(1, n)) as 1 | 2 | 3 | 4 | 5;
  };

  const toStringList = (val: unknown, maxItems = 10, maxLen = 48): string[] => {
    if (Array.isArray(val)) {
      return val
        .filter((x): x is string => typeof x === 'string')
        .map((s) => sanitizeText(s, maxLen))
        .filter(Boolean)
        .slice(0, maxItems);
    }
    return [];
  };

  const tastingNotes = toStringList(raw.tastingNotes, 8, 40);
  const dietaryTags = toStringList(raw.dietaryTags, 8, 36);
  const allergens = toStringList(raw.allergens, 8, 48);

  const rawIngredients = Array.isArray(raw.ingredients) ? raw.ingredients : [];
  const ingredients = rawIngredients
    .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === 'object')
    .map((entry) => ({
      name: sanitizeText(entry.name, 80),
      source: sanitizeText(entry.source, 80) || 'House Kitchen',
      note: sanitizeText(entry.note, 140) || 'Prepared fresh to order',
    }))
    .filter((ing) => ing.name.length > 0)
    .slice(0, 12);

  if (ingredients.length === 0) {
    ingredients.push({
      name: name,
      source: origin,
      note: 'Crafted fresh at Cafe de Bella',
    });
  }

  const rawSizes = Array.isArray(raw.sizeOptions) ? raw.sizeOptions : [];
  const sizeOptions = rawSizes
    .filter((s): s is Record<string, unknown> => Boolean(s) && typeof s === 'object')
    .map((s, idx) => ({
      id: sanitizeText(s.id, 32) || `size-${idx + 1}`,
      label: sanitizeText(s.label, 50),
      priceDelta: Number.isFinite(Number(s.priceDelta)) ? Number(Number(s.priceDelta).toFixed(2)) : 0,
    }))
    .filter((s) => s.label.length > 0)
    .slice(0, 6);

  if (sizeOptions.length === 0) {
    sizeOptions.push({ id: 'regular', label: 'Regular', priceDelta: 0 });
  }

  const rawMilk = Array.isArray(raw.milkOptions) ? raw.milkOptions : [];
  const milkOptions = rawMilk
    .filter((m): m is Record<string, unknown> => Boolean(m) && typeof m === 'object')
    .map((m, idx) => ({
      id: sanitizeText(m.id, 32) || `milk-${idx + 1}`,
      label: sanitizeText(m.label, 50),
      priceDelta: Number.isFinite(Number(m.priceDelta)) ? Number(Number(m.priceDelta).toFixed(2)) : 0,
    }))
    .filter((m) => m.label.length > 0)
    .slice(0, 6);

  const rawAddons = Array.isArray(raw.addonOptions) ? raw.addonOptions : [];
  const addonOptions = rawAddons
    .filter((a): a is Record<string, unknown> => Boolean(a) && typeof a === 'object')
    .map((a, idx) => ({
      id: sanitizeText(a.id, 32) || `addon-${idx + 1}`,
      label: sanitizeText(a.label, 50),
      priceDelta: Number.isFinite(Number(a.priceDelta)) ? Number(Number(a.priceDelta).toFixed(2)) : 0,
    }))
    .filter((a) => a.label.length > 0)
    .slice(0, 8);

  const rawNutrition = raw.nutrition && typeof raw.nutrition === 'object' ? (raw.nutrition as Record<string, unknown>) : {};
  const nutrition = {
    carbsG: Math.max(0, Math.min(300, Number(rawNutrition.carbsG) || 0)),
    proteinG: Math.max(0, Math.min(200, Number(rawNutrition.proteinG) || 0)),
    fatG: Math.max(0, Math.min(200, Number(rawNutrition.fatG) || 0)),
    fiberG: Math.max(0, Math.min(100, Number(rawNutrition.fiberG) || 0)),
    sugarG: Math.max(0, Math.min(200, Number(rawNutrition.sugarG) || 0)),
  };

  const pairingId = sanitizeText(raw.pairingId, 60) || 'velvet-cortado';
  const id = fallbackId || slugifyId(name);

  return {
    ok: true,
    item: {
      id,
      name,
      category: category as MenuCategory,
      price,
      tagline,
      description,
      imageUrl: imageUrlRaw || undefined,
      illustrationType:
        category === 'Matcha & Tea'
          ? 'hojicha'
          : category === 'Artisan Pastries'
            ? 'tartlet'
            : category === 'Savory Plates'
              ? 'focaccia'
              : 'flat-white',
      caffeineMg,
      calories,
      nutrition,
      sweetnessLevel: clampLevel(raw.sweetnessLevel, 3),
      intensityLevel: clampLevel(raw.intensityLevel, 3),
      prepMinutes,
      origin,
      tastingNotes: tastingNotes.length > 0 ? tastingNotes : ['House Signature'],
      bestMoment,
      dietaryTags,
      ingredients,
      allergens,
      pairingId,
      sizeOptions,
      milkOptions: milkOptions.length > 0 ? milkOptions : undefined,
      addonOptions,
    },
  };
}

const zoneById = new Map(SEATING_ZONES.map((zone) => [zone.id, zone]));

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const adminSessions = new Map<string, number>();
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 12) {
    return false;
  }
  entry.count += 1;
  return true;
}

function createAdminSession(): string {
  const now = Date.now();
  for (const [tok, exp] of adminSessions.entries()) {
    if (exp < now) adminSessions.delete(tok);
  }
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, now + SESSION_TTL_MS);
  return token;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin sign-in required.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const exp = adminSessions.get(token);
  if (!exp || exp < Date.now()) {
    if (token) adminSessions.delete(token);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '6mb' }));

  app.get('/uploads/:filename', async (req, res) => {
    const rawName = sanitizeText(req.params.filename, 120);
    if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(rawName)) {
      res.status(404).end();
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, rawName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).end();
      return;
    }
    try {
      await fs.access(resolved);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=2592000');
      res.sendFile(resolved);
    } catch {
      res.status(404).end();
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', cafe: 'Cafe de Bella' });
  });

  app.get('/api/catalog', async (_req, res) => {
    try {
      const store = await ensureStore();
      res.json({
        items: getActiveMenuItems(store),
        categories: MENU_CATEGORIES,
        zones: SEATING_ZONES,
        settings: getActiveSettings(store),
      });
    } catch {
      res.status(500).json({ error: 'Unable to load catalog.' });
    }
  });

  app.get('/api/menu', async (req, res) => {
    const store = await ensureStore();
    const activeItems = getActiveMenuItems(store);
    const category = sanitizeText(req.query.category, 60);
    const moment = sanitizeText(req.query.moment, 60);
    const search = sanitizeText(req.query.search, 80).toLowerCase();

    const filtered = activeItems.filter((item) => {
      if (category && category !== 'All' && item.category !== category) return false;
      if (moment && moment !== 'All' && item.bestMoment !== moment) return false;
      if (search) {
        const hay = [
          item.name,
          item.tagline,
          item.origin,
          ...item.tastingNotes,
          ...item.ingredients.map((i) => i.name),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    res.json({ items: filtered, zones: SEATING_ZONES });
  });

  app.post('/api/orders', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const customerName = sanitizeText(body.customerName, 80);
      const customerEmail = sanitizeText(body.customerEmail, 120);
      const serviceMode =
        body.serviceMode === 'dine-in'
          ? 'dine-in'
          : body.serviceMode === 'pickup'
            ? 'pickup'
            : body.serviceMode === 'delivery'
              ? 'delivery'
              : null;
      const pickupTimeOrTable = sanitizeText(body.pickupTimeOrTable, 60);
      const deliveryAddress = sanitizeText(body.deliveryAddress, 220);
      const deliveryPhone = sanitizeText(body.deliveryPhone, 24);
      const validPaymentMethods = new Set(['cash', 'upi', 'card', 'wallet']);
      const rawPayment = typeof body.paymentMethod === 'string' ? body.paymentMethod.trim().toLowerCase() : '';
      const paymentMethod = validPaymentMethods.has(rawPayment)
        ? (rawPayment as 'cash' | 'upi' | 'card' | 'wallet')
        : null;
      const rawItems = Array.isArray(body.items) ? body.items : [];

      if (customerName.length < 2) {
        res.status(400).json({ error: 'Please provide your name (at least 2 characters).' });
        return;
      }
      if (!isValidEmail(customerEmail)) {
        res.status(400).json({ error: 'Please provide a valid email address for your receipt.' });
        return;
      }
      if (!serviceMode) {
        res.status(400).json({ error: 'Please select pickup, dine-in, or home delivery.' });
        return;
      }
      if (pickupTimeOrTable.length < 1) {
        res.status(400).json({
          error:
            serviceMode === 'dine-in'
              ? 'Please enter your table or zone.'
              : serviceMode === 'delivery'
                ? 'Please select a delivery time window.'
                : 'Please select a pickup time.',
        });
        return;
      }
      if (serviceMode === 'delivery') {
        if (deliveryAddress.length < 8) {
          res.status(400).json({
            error: 'Please enter your complete delivery address (at least 8 characters).',
          });
          return;
        }
        if (deliveryPhone.replace(/\D/g, '').length < 8) {
          res.status(400).json({
            error: 'Please enter a valid phone number for delivery updates.',
          });
          return;
        }
      }
      if (!paymentMethod) {
        res.status(400).json({ error: 'Please choose a payment method (Cash, Card, UPI, or Wallet).' });
        return;
      }
      if (rawItems.length === 0 || rawItems.length > 30) {
        res.status(400).json({ error: 'Your order bag must contain between 1 and 30 line items.' });
        return;
      }

      const storeSnapshot = await ensureStore();
      const liveMenuById = new Map<string, MenuItem>(
        getActiveMenuItems(storeSnapshot).map((item) => [item.id, item])
      );

      const resolvedItems: StoredOrderItem[] = [];
      let subtotal = 0;

      for (const entry of rawItems) {
        if (!entry || typeof entry !== 'object') {
          res.status(400).json({ error: 'Invalid order item format.' });
          return;
        }
        const rec = entry as Record<string, unknown>;
        const itemId = sanitizeText(rec.itemId, 60);
        const menuItem = liveMenuById.get(itemId);
        if (!menuItem) {
          res.status(400).json({ error: `Unknown menu item: ${itemId}` });
          return;
        }

        const quantity = typeof rec.quantity === 'number' && Number.isInteger(rec.quantity) ? rec.quantity : 0;
        if (quantity < 1 || quantity > 20) {
          res.status(400).json({ error: `Quantity for ${menuItem.name} must be between 1 and 20.` });
          return;
        }

        const sizeId = sanitizeText(rec.sizeId, 40);
        const sizeOpt = menuItem.sizeOptions.find((s) => s.id === sizeId) ?? menuItem.sizeOptions[0];

        let milkLabel: string | undefined;
        let milkDelta = 0;
        if (menuItem.milkOptions && menuItem.milkOptions.length > 0) {
          const milkId = sanitizeText(rec.milkId, 40);
          const milkOpt = menuItem.milkOptions.find((m) => m.id === milkId) ?? menuItem.milkOptions[0];
          milkLabel = milkOpt.label;
          milkDelta = milkOpt.priceDelta;
        }

        const requestedAddonIds = Array.isArray(rec.addonIds)
          ? rec.addonIds.filter((a): a is string => typeof a === 'string')
          : [];
        const uniqueAddonIds = Array.from(new Set(requestedAddonIds));
        const addonLabels: string[] = [];
        let addonDelta = 0;
        for (const addonId of uniqueAddonIds) {
          const addonOpt = menuItem.addonOptions.find((a) => a.id === addonId);
          if (addonOpt) {
            addonLabels.push(addonOpt.label);
            addonDelta += addonOpt.priceDelta;
          }
        }

        const unitPrice = Number((menuItem.price + sizeOpt.priceDelta + milkDelta + addonDelta).toFixed(2));
        const lineTotal = Number((unitPrice * quantity).toFixed(2));
        subtotal = Number((subtotal + lineTotal).toFixed(2));

        resolvedItems.push({
          itemId: menuItem.id,
          name: menuItem.name,
          quantity,
          sizeLabel: sizeOpt.label,
          milkLabel,
          addonLabels,
          unitPrice,
          lineTotal,
          specialInstructions: sanitizeText(rec.specialInstructions, 140) || undefined,
        });
      }

      const deliveryFee = serviceMode === 'delivery' ? (subtotal >= 499 ? 0 : 40) : 0;
      const tax = Number((subtotal * 0.0825).toFixed(2));
      const total = Number((subtotal + tax + deliveryFee).toFixed(2));

      const createdOrder = await withStoreMutation((store) => {
        const seq = store.nextOrderSeq++;
        const order: StoredOrder = {
          orderCode: `CDB-${seq}`,
          customerName,
          customerEmail: customerEmail.toLowerCase(),
          serviceMode,
          pickupTimeOrTable,
          deliveryAddress: serviceMode === 'delivery' ? deliveryAddress : undefined,
          deliveryPhone: serviceMode === 'delivery' ? deliveryPhone : undefined,
          deliveryFee: serviceMode === 'delivery' ? deliveryFee : undefined,
          paymentMethod,
          items: resolvedItems,
          subtotal,
          tax,
          total,
          status: 'Confirmed',
          createdAt: new Date().toISOString(),
        };
        store.orders.unshift(order);
        if (store.orders.length > 500) store.orders.length = 500;
        return order;
      });

      res.status(201).json({
        order: {
          orderCode: createdOrder.orderCode,
          customerName: createdOrder.customerName,
          serviceMode: createdOrder.serviceMode,
          pickupTimeOrTable: createdOrder.pickupTimeOrTable,
          deliveryAddress: createdOrder.deliveryAddress,
          deliveryFee: createdOrder.deliveryFee,
          paymentMethod: createdOrder.paymentMethod,
          items: createdOrder.items,
          subtotal: createdOrder.subtotal,
          tax: createdOrder.tax,
          total: createdOrder.total,
          status: createdOrder.status,
          createdAt: createdOrder.createdAt,
        },
      });
    } catch {
      res.status(500).json({ error: 'Unable to process your order right now. Please try again.' });
    }
  });

  app.get('/api/orders/:orderCode', async (req, res) => {
    const code = sanitizeText(req.params.orderCode, 24).toUpperCase();
    if (!code) {
      res.status(400).json({ error: 'Order code is required.' });
      return;
    }
    const store = await ensureStore();
    const found = store.orders.find((o) => o.orderCode.toUpperCase() === code);
    if (!found) {
      res.status(404).json({ error: `No order found with code ${code}.` });
      return;
    }
    const existingFeedback = store.feedbacks.find((f) => f.orderCode.toUpperCase() === code) ?? null;
    res.json({
      order: {
        orderCode: found.orderCode,
        customerName: found.customerName,
        serviceMode: found.serviceMode,
        pickupTimeOrTable: found.pickupTimeOrTable,
        deliveryAddress: found.deliveryAddress,
        deliveryFee: found.deliveryFee,
        paymentMethod: found.paymentMethod,
        items: found.items,
        subtotal: found.subtotal,
        tax: found.tax,
        total: found.total,
        status: computeDynamicOrderStatus(found),
        createdAt: found.createdAt,
      },
      feedback: existingFeedback,
    });
  });

  app.post('/api/orders/:orderCode/feedback', async (req, res) => {
    try {
      const code = sanitizeText(req.params.orderCode, 24).toUpperCase();
      if (!code) {
        res.status(400).json({ error: 'Order code is required.' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const rating =
        typeof body.rating === 'number' && Number.isInteger(body.rating) ? body.rating : 0;
      if (rating < 1 || rating > 5) {
        res.status(400).json({ error: 'Please select a star rating between 1 and 5.' });
        return;
      }

      const allowedHighlights = new Set([
        'Drink temperature',
        'Flavor balance',
        'Pickup speed',
        'Pastry freshness',
        'Barista warmth',
      ]);
      const rawHighlights = Array.isArray(body.highlights) ? body.highlights : [];
      const highlights = Array.from(
        new Set(
          rawHighlights
            .filter((h): h is string => typeof h === 'string')
            .map((h) => sanitizeText(h, 40))
            .filter((h) => allowedHighlights.has(h))
        )
      ).slice(0, 5);

      const suggestion = sanitizeText(body.suggestion, 500);

      const result = await withStoreMutation((store) => {
        const order = store.orders.find((o) => o.orderCode.toUpperCase() === code);
        if (!order) return { error: 'not_found' as const };

        const existingIdx = store.feedbacks.findIndex((f) => f.orderCode.toUpperCase() === code);
        if (existingIdx !== -1) {
          const updated: StoredOrderFeedback = {
            ...store.feedbacks[existingIdx],
            rating,
            highlights,
            suggestion,
            createdAt: new Date().toISOString(),
          };
          store.feedbacks[existingIdx] = updated;
          return { feedback: updated };
        }

        const seq = store.nextFeedbackSeq++;
        const created: StoredOrderFeedback = {
          feedbackCode: `FDB-${seq}`,
          orderCode: order.orderCode,
          rating,
          highlights,
          suggestion,
          createdAt: new Date().toISOString(),
        };
        store.feedbacks.unshift(created);
        if (store.feedbacks.length > 500) store.feedbacks.length = 500;
        return { feedback: created };
      });

      if ('error' in result) {
        res.status(404).json({ error: `No order found with code ${code}.` });
        return;
      }

      res.status(201).json({ feedback: result.feedback });
    } catch {
      res.status(500).json({ error: 'Unable to save feedback right now. Please try again.' });
    }
  });

  app.post('/api/reservations', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const zoneId = sanitizeText(body.zoneId, 40);
      const zone = zoneById.get(zoneId);
      const date = sanitizeText(body.date, 20);
      const timeSlot = sanitizeText(body.timeSlot, 30);
      const partySize = typeof body.partySize === 'number' && Number.isInteger(body.partySize) ? body.partySize : 0;
      const guestName = sanitizeText(body.guestName, 80);
      const guestEmail = sanitizeText(body.guestEmail, 120);
      const notes = sanitizeText(body.notes, 240);

      if (!zone) {
        res.status(400).json({ error: 'Please select a valid Cafe de Bella seating zone.' });
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        res.status(400).json({ error: 'Please choose a valid reservation date.' });
        return;
      }
      if (timeSlot.length < 3) {
        res.status(400).json({ error: 'Please select a reservation time slot.' });
        return;
      }
      if (partySize < zone.minGuests || partySize > zone.maxGuests) {
        res.status(400).json({
          error: `${zone.name} accommodates ${zone.minGuests} to ${zone.maxGuests} guests.`,
        });
        return;
      }
      if (guestName.length < 2) {
        res.status(400).json({ error: 'Please enter the primary guest name.' });
        return;
      }
      if (!isValidEmail(guestEmail)) {
        res.status(400).json({ error: 'Please enter a valid email address for confirmation.' });
        return;
      }

      const created = await withStoreMutation((store) => {
        const seq = store.nextReservationSeq++;
        const reservation: StoredReservation = {
          reservationCode: `RES-${seq}`,
          zoneId: zone.id,
          zoneName: zone.name,
          date,
          timeSlot,
          partySize,
          guestName,
          guestEmail: guestEmail.toLowerCase(),
          notes,
          status: 'Confirmed',
          createdAt: new Date().toISOString(),
        };
        store.reservations.unshift(reservation);
        if (store.reservations.length > 500) store.reservations.length = 500;
        return reservation;
      });

      res.status(201).json({
        reservation: {
          reservationCode: created.reservationCode,
          zoneId: created.zoneId,
          zoneName: created.zoneName,
          date: created.date,
          timeSlot: created.timeSlot,
          partySize: created.partySize,
          guestName: created.guestName,
          notes: created.notes,
          status: created.status,
          createdAt: created.createdAt,
        },
      });
    } catch {
      res.status(500).json({ error: 'Unable to confirm reservation right now.' });
    }
  });

  app.get('/api/reservations/:code', async (req, res) => {
    const code = sanitizeText(req.params.code, 24).toUpperCase();
    const store = await ensureStore();
    const found = store.reservations.find((r) => r.reservationCode.toUpperCase() === code);
    if (!found) {
      res.status(404).json({ error: `No reservation found for code ${code}.` });
      return;
    }
    res.json({
      reservation: {
        reservationCode: found.reservationCode,
        zoneId: found.zoneId,
        zoneName: found.zoneName,
        date: found.date,
        timeSlot: found.timeSlot,
        partySize: found.partySize,
        guestName: found.guestName,
        notes: found.notes,
        status: found.status,
        createdAt: found.createdAt,
      },
    });
  });

  app.patch('/api/reservations/:code/cancel', async (req, res) => {
    const code = sanitizeText(req.params.code, 24).toUpperCase();
    const body = req.body as Record<string, unknown>;
    const email = sanitizeText(body.guestEmail, 120).toLowerCase();

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please provide the booking email address to verify cancellation.' });
      return;
    }

    const updated = await withStoreMutation((store) => {
      const target = store.reservations.find((r) => r.reservationCode.toUpperCase() === code);
      if (!target) return { error: 'not_found' as const };
      if (target.guestEmail !== email) return { error: 'forbidden' as const };
      target.status = 'Cancelled';
      return { reservation: target };
    });

    if ('error' in updated) {
      if (updated.error === 'not_found') {
        res.status(404).json({ error: `No reservation found for code ${code}.` });
        return;
      }
      res.status(403).json({ error: 'The email provided does not match this reservation.' });
      return;
    }

    res.json({
      reservation: {
        reservationCode: updated.reservation.reservationCode,
        zoneId: updated.reservation.zoneId,
        zoneName: updated.reservation.zoneName,
        date: updated.reservation.date,
        timeSlot: updated.reservation.timeSlot,
        partySize: updated.reservation.partySize,
        guestName: updated.reservation.guestName,
        notes: updated.reservation.notes,
        status: updated.reservation.status,
        createdAt: updated.reservation.createdAt,
      },
    });
  });

  app.post('/api/contact', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const name = sanitizeText(body.name, 80);
      const email = sanitizeText(body.email, 120);
      const topic = sanitizeText(body.topic, 60) || 'General Inquiry';
      const message = sanitizeText(body.message, 2000);

      if (name.length < 2) {
        res.status(400).json({ error: 'Please enter your name.' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (message.length < 10) {
        res.status(400).json({ error: 'Please write a brief message (at least 10 characters).' });
        return;
      }

      const saved = await withStoreMutation((store) => {
        const seq = store.nextMessageSeq++;
        const record: StoredMessage = {
          ticketCode: `MSG-${seq}`,
          name,
          email: email.toLowerCase(),
          topic,
          message,
          createdAt: new Date().toISOString(),
        };
        store.messages.unshift(record);
        if (store.messages.length > 500) store.messages.length = 500;
        return record;
      });

      res.status(201).json({
        ticket: {
          ticketCode: saved.ticketCode,
          topic: saved.topic,
          createdAt: saved.createdAt,
        },
      });
    } catch {
      res.status(500).json({ error: 'Unable to send your message right now.' });
    }
  });

  app.get('/api/moments', async (_req, res) => {
    try {
      const store = await ensureStore();
      res.json({ moments: store.guestMoments });
    } catch {
      res.status(500).json({ error: 'Unable to load guest moments right now.' });
    }
  });

  app.post('/api/moments', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const guestName = sanitizeText(body.guestName, 80);
      const momentTitle = sanitizeText(body.momentTitle, 80) || 'Cafe Moment';
      const message = sanitizeText(body.message, 500);

      if (guestName.length < 2) {
        res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
        return;
      }
      if (message.length < 8) {
        res.status(400).json({ error: 'Please share a few words about your moment (at least 8 characters).' });
        return;
      }

      const saved = await withStoreMutation((store) => {
        const seq = store.nextMomentSeq++;
        const record: StoredGuestMoment = {
          momentCode: `MOM-${seq}`,
          guestName,
          momentTitle,
          message,
          createdAt: new Date().toISOString(),
        };
        store.guestMoments.unshift(record);
        if (store.guestMoments.length > 200) store.guestMoments.length = 200;
        return record;
      });

      res.status(201).json({ moment: saved });
    } catch {
      res.status(500).json({ error: 'Unable to save your moment right now. Please try again.' });
    }
  });

  // --- AI Customer Support Chat (Rate-limited, server-side Gemini) ---
  const supportChatRateBuckets = new Map<string, { count: number; resetAt: number }>();
  function checkSupportChatRateLimit(ip: string): boolean {
    const now = Date.now();
    const entry = supportChatRateBuckets.get(ip);
    if (!entry || entry.resetAt <= now) {
      supportChatRateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
      return true;
    }
    if (entry.count >= 20) return false;
    entry.count += 1;
    return true;
  }

  app.post('/api/support-chat', async (req, res) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkSupportChatRateLimit(ip)) {
      res.status(429).json({
        error: 'You have sent several messages quickly. Please wait a minute and try again.',
      });
      return;
    }

    try {
      const body = req.body as Record<string, unknown>;
      const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
      if (rawMessages.length === 0) {
        res.status(400).json({ error: 'Please type a message to start chatting.' });
        return;
      }

      const cleanMessages: SupportChatMessage[] = [];
      for (const entry of rawMessages.slice(-12)) {
        if (!entry || typeof entry !== 'object') continue;
        const rec = entry as Record<string, unknown>;
        const role = rec.role === 'assistant' ? 'assistant' : rec.role === 'user' ? 'user' : null;
        const text = sanitizeText(rec.text, 600);
        if (role && text) {
          cleanMessages.push({ role, text });
        }
      }

      if (cleanMessages.length === 0 || cleanMessages[cleanMessages.length - 1].role !== 'user') {
        res.status(400).json({ error: 'Please send a valid customer message.' });
        return;
      }

      const store = await ensureStore();
      const latestUserText = cleanMessages[cleanMessages.length - 1].text;
      const mentionedCodes = Array.from(
        new Set((latestUserText.toUpperCase().match(/\bCDB-\d{3,8}\b/g) ?? []).slice(0, 3))
      );
      const orderSnapshots: OrderStatusSnapshot[] = [];
      for (const code of mentionedCodes) {
        const found = store.orders.find((o) => o.orderCode.toUpperCase() === code);
        if (found) {
          orderSnapshots.push({
            orderCode: found.orderCode,
            status: computeDynamicOrderStatus(found),
            serviceMode: found.serviceMode,
            pickupTimeOrTable: found.pickupTimeOrTable,
            paymentMethod: found.paymentMethod,
            total: found.total,
            itemSummary: found.items.map((i) => `${i.quantity}x ${i.name}`).join(', '),
          });
        }
      }

      const reply = await runSupportChat({
        messages: cleanMessages,
        settings: store.siteSettings
          ? { ...DEFAULT_SITE_SETTINGS, ...store.siteSettings }
          : DEFAULT_SITE_SETTINGS,
        menuItems: getActiveMenuItems(store),
        seatingZones: SEATING_ZONES,
        orderSnapshots,
      });

      res.json({ reply });
    } catch (err) {
      if (err instanceof SupportChatError) {
        res.status(err.statusCode).json({ error: err.message, code: err.code });
        return;
      }
      res.status(500).json({
        error: 'Unable to reach the support assistant right now. Please contact admin@cafedebella.com.',
      });
    }
  });

  // --- Admin Auth & Management API ---
  app.get('/api/admin/status', async (_req, res) => {
    const envPass = process.env.ADMIN_PASSWORD?.trim() ?? '';
    if (envPass.length > 0) {
      res.json({ configured: true, source: 'env' });
      return;
    }
    const store = await ensureStore();
    if (store.adminCredential) {
      res.json({ configured: true, source: 'claimed' });
      return;
    }
    res.json({ configured: false, source: 'none' });
  });

  app.post('/api/admin/setup', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkLoginRateLimit(ip)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }
    const envPass = process.env.ADMIN_PASSWORD?.trim() ?? '';
    if (envPass.length > 0) {
      res.status(409).json({ error: 'Admin password is already managed by server configuration.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const password = typeof body.password === 'string' ? body.password : '';
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Choose a password between 8 and 128 characters.' });
      return;
    }

    const result = await withStoreMutation((store) => {
      if (store.adminCredential) {
        return { error: 'already_claimed' as const };
      }
      const { salt, hash } = hashPassword(password);
      store.adminCredential = {
        salt,
        hash,
        updatedAt: new Date().toISOString(),
      };
      return { ok: true as const };
    });

    if ('error' in result) {
      res.status(409).json({ error: 'Admin password has already been claimed. Please sign in.' });
      return;
    }

    const token = createAdminSession();
    res.status(201).json({ token, source: 'claimed' });
  });

  app.post('/api/admin/login', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkLoginRateLimit(ip)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const password = typeof body.password === 'string' ? body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Please enter the admin password.' });
      return;
    }

    const envPass = process.env.ADMIN_PASSWORD?.trim() ?? '';
    if (envPass.length > 0) {
      if (!verifyEnvPassword(password, envPass)) {
        res.status(401).json({ error: 'Incorrect admin password.' });
        return;
      }
      loginAttempts.delete(ip);
      const token = createAdminSession();
      res.json({ token, source: 'env' });
      return;
    }

    const store = await ensureStore();
    if (!store.adminCredential) {
      res.status(400).json({ error: 'No admin password has been set up yet.' });
      return;
    }
    if (!verifyHashPassword(password, store.adminCredential)) {
      res.status(401).json({ error: 'Incorrect admin password.' });
      return;
    }
    loginAttempts.delete(ip);
    const token = createAdminSession();
    res.json({ token, source: 'claimed' });
  });

  app.post('/api/admin/logout', (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      adminSessions.delete(authHeader.slice(7).trim());
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/dashboard', requireAdmin, async (_req, res) => {
    const store = await ensureStore();
    const envPass = process.env.ADMIN_PASSWORD?.trim() ?? '';
    res.json({
      items: getActiveMenuItems(store),
      isCustomMenu: Array.isArray(store.customMenuItems),
      settings: getActiveSettings(store),
      orders: store.orders.map((o) => ({
        ...o,
        status: computeDynamicOrderStatus(o),
      })),
      reservations: store.reservations,
      messages: store.messages,
      feedbacks: store.feedbacks,
      guestMoments: store.guestMoments,
      passwordSource: envPass.length > 0 ? 'env' : 'claimed',
    });
  });

  app.post('/api/admin/upload', requireAdmin, async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl.trim() : '';
      const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({ error: 'Please upload a valid JPG, PNG, or WEBP image.' });
        return;
      }
      const declared = match[1].toLowerCase();
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) {
        res.status(400).json({ error: 'Image must be smaller than 4 MB.' });
        return;
      }

      // Magic byte verification
      const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
      const isPng =
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47;
      const isWebp =
        buffer.length >= 12 &&
        buffer.toString('ascii', 0, 4) === 'RIFF' &&
        buffer.toString('ascii', 8, 12) === 'WEBP';

      let ext = '';
      if ((declared === 'jpeg' || declared === 'jpg') && isJpeg) ext = 'jpg';
      else if (declared === 'png' && isPng) ext = 'png';
      else if (declared === 'webp' && isWebp) ext = 'webp';

      if (!ext) {
        res.status(400).json({ error: 'The uploaded file content does not match a valid image.' });
        return;
      }

      await fs.mkdir(UPLOADS_DIR, { recursive: true });
      const filename = `menu_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, filename);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }
      await fs.writeFile(targetPath, buffer);
      res.status(201).json({ url: `/uploads/${filename}` });
    } catch {
      res.status(500).json({ error: 'Unable to save image upload.' });
    }
  });

  app.post('/api/admin/menu', requireAdmin, async (req, res) => {
    const parsed = parseMenuItemInput(req.body as Record<string, unknown>);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const updated = await withStoreMutation((store) => {
      const current = Array.isArray(store.customMenuItems)
        ? [...store.customMenuItems]
        : [...MENU_ITEMS];
      let uniqueId = parsed.item.id;
      let suffix = 2;
      while (current.some((item) => item.id === uniqueId)) {
        uniqueId = `${parsed.item.id}-${suffix++}`;
      }
      const created: MenuItem = { ...parsed.item, id: uniqueId };
      current.unshift(created);
      store.customMenuItems = current;
      return { item: created, items: current };
    });

    res.status(201).json(updated);
  });

  app.put('/api/admin/menu/:id', requireAdmin, async (req, res) => {
    const targetId = sanitizeText(req.params.id, 60);
    const parsed = parseMenuItemInput(req.body as Record<string, unknown>, targetId);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const result = await withStoreMutation((store) => {
      const current = Array.isArray(store.customMenuItems)
        ? [...store.customMenuItems]
        : [...MENU_ITEMS];
      const idx = current.findIndex((item) => item.id === targetId);
      if (idx === -1) return { error: 'not_found' as const };
      const existing = current[idx];
      const merged: MenuItem = {
        ...existing,
        ...parsed.item,
        id: existing.id,
        baristaTip: existing.baristaTip,
      };
      current[idx] = merged;
      store.customMenuItems = current;
      return { item: merged, items: current };
    });

    if ('error' in result) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    res.json(result);
  });

  app.delete('/api/admin/menu/:id', requireAdmin, async (req, res) => {
    const targetId = sanitizeText(req.params.id, 60);
    const result = await withStoreMutation((store) => {
      const current = Array.isArray(store.customMenuItems)
        ? [...store.customMenuItems]
        : [...MENU_ITEMS];
      const next = current.filter((item) => item.id !== targetId);
      if (next.length === current.length) return { error: 'not_found' as const };
      store.customMenuItems = next;
      return { items: next };
    });

    if ('error' in result) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    res.json(result);
  });

  app.post('/api/admin/menu/reset', requireAdmin, async (_req, res) => {
    await withStoreMutation((store) => {
      store.customMenuItems = null;
    });
    res.json({ items: MENU_ITEMS, isCustomMenu: false });
  });

  app.patch('/api/admin/orders/:orderCode/status', requireAdmin, async (req, res) => {
    const code = sanitizeText(req.params.orderCode, 24).toUpperCase();
    const status = sanitizeText((req.body as Record<string, unknown>).status, 20);
    if (status !== 'Confirmed' && status !== 'Preparing' && status !== 'Ready') {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }

    const result = await withStoreMutation((store) => {
      const order = store.orders.find((o) => o.orderCode.toUpperCase() === code);
      if (!order) return { error: 'not_found' as const };
      order.status = status;
      return { order };
    });

    if ('error' in result) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json(result);
  });

  app.delete('/api/admin/orders/:orderCode', requireAdmin, async (req, res) => {
    const code = sanitizeText(req.params.orderCode, 24).toUpperCase();
    const result = await withStoreMutation((store) => {
      const before = store.orders.length;
      store.orders = store.orders.filter((o) => o.orderCode.toUpperCase() !== code);
      if (store.orders.length === before) return { error: 'not_found' as const };
      store.feedbacks = store.feedbacks.filter((f) => f.orderCode.toUpperCase() !== code);
      return { ok: true as const };
    });

    if ('error' in result) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json(result);
  });

  app.patch('/api/admin/reservations/:code/status', requireAdmin, async (req, res) => {
    const code = sanitizeText(req.params.code, 24).toUpperCase();
    const status = sanitizeText((req.body as Record<string, unknown>).status, 20);
    if (status !== 'Confirmed' && status !== 'Cancelled') {
      res.status(400).json({ error: 'Invalid reservation status.' });
      return;
    }

    const result = await withStoreMutation((store) => {
      const target = store.reservations.find((r) => r.reservationCode.toUpperCase() === code);
      if (!target) return { error: 'not_found' as const };
      target.status = status;
      return { reservation: target };
    });

    if ('error' in result) {
      res.status(404).json({ error: 'Reservation not found.' });
      return;
    }
    res.json(result);
  });

  app.delete('/api/admin/reservations/:code', requireAdmin, async (req, res) => {
    const code = sanitizeText(req.params.code, 24).toUpperCase();
    const result = await withStoreMutation((store) => {
      const before = store.reservations.length;
      store.reservations = store.reservations.filter((r) => r.reservationCode.toUpperCase() !== code);
      if (store.reservations.length === before) return { error: 'not_found' as const };
      return { ok: true as const };
    });

    if ('error' in result) {
      res.status(404).json({ error: 'Reservation not found.' });
      return;
    }
    res.json(result);
  });

  app.delete('/api/admin/messages/:ticketCode', requireAdmin, async (req, res) => {
    const code = sanitizeText(req.params.ticketCode, 24).toUpperCase();
    const result = await withStoreMutation((store) => {
      const before = store.messages.length;
      store.messages = store.messages.filter((m) => m.ticketCode.toUpperCase() !== code);
      if (store.messages.length === before) return { error: 'not_found' as const };
      return { ok: true as const };
    });

    if ('error' in result) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    res.json(result);
  });

  app.delete('/api/admin/moments/:momentCode', requireAdmin, async (req, res) => {
    const code = sanitizeText(req.params.momentCode, 24).toUpperCase();
    const result = await withStoreMutation((store) => {
      const before = store.guestMoments.length;
      store.guestMoments = store.guestMoments.filter((m) => m.momentCode.toUpperCase() !== code);
      if (store.guestMoments.length === before) return { error: 'not_found' as const };
      return { ok: true as const };
    });

    if ('error' in result) {
      res.status(404).json({ error: 'Moment not found.' });
      return;
    }
    res.json(result);
  });

  app.put('/api/admin/settings', requireAdmin, async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const nextSettings: CafeSiteSettings = {
      cafeName: sanitizeText(body.cafeName, 80) || DEFAULT_SITE_SETTINGS.cafeName,
      tagline: sanitizeText(body.tagline, 100) || DEFAULT_SITE_SETTINGS.tagline,
      address: sanitizeText(body.address, 200) || DEFAULT_SITE_SETTINGS.address,
      weekdayHours: sanitizeText(body.weekdayHours, 100) || DEFAULT_SITE_SETTINGS.weekdayHours,
      weekendHours: sanitizeText(body.weekendHours, 100) || DEFAULT_SITE_SETTINGS.weekendHours,
      kitchenNote: sanitizeText(body.kitchenNote, 160) || DEFAULT_SITE_SETTINGS.kitchenNote,
      email: sanitizeText(body.email, 120) || DEFAULT_SITE_SETTINGS.email,
      phone: sanitizeText(body.phone, 40) || DEFAULT_SITE_SETTINGS.phone,
      heroHeadline: sanitizeText(body.heroHeadline, 120) || DEFAULT_SITE_SETTINGS.heroHeadline,
      heroSubheadline: sanitizeText(body.heroSubheadline, 400) || DEFAULT_SITE_SETTINGS.heroSubheadline,
    };

    if (!isValidEmail(nextSettings.email)) {
      res.status(400).json({ error: 'Please enter a valid contact email address.' });
      return;
    }

    await withStoreMutation((store) => {
      store.siteSettings = nextSettings;
    });
    res.json({ settings: nextSettings });
  });

  app.post('/api/admin/password', requireAdmin, async (req, res) => {
    const envPass = process.env.ADMIN_PASSWORD?.trim() ?? '';
    if (envPass.length > 0) {
      res.status(409).json({
        error: 'Password is set via the ADMIN_PASSWORD environment variable on your server.',
      });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }

    const result = await withStoreMutation((store) => {
      if (!store.adminCredential || !verifyHashPassword(currentPassword, store.adminCredential)) {
        return { error: 'invalid_current' as const };
      }
      const { salt, hash } = hashPassword(newPassword);
      store.adminCredential = {
        salt,
        hash,
        updatedAt: new Date().toISOString(),
      };
      return { ok: true as const };
    });

    if ('error' in result) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Public Dynamic SEO Assets & Blog API ---
  const getRequestOrigin = (req: Request): string => {
    const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'http';
    const host = req.get('host');
    return host ? `${proto}://${host}` : resolveSiteBaseUrl();
  };

  app.get('/robots.txt', async (req, res) => {
    try {
      const txt = await buildRobotsTxt(getRequestOrigin(req));
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(txt);
    } catch {
      res.status(500).type('text/plain').send('User-agent: *\nAllow: /\n');
    }
  });

  app.get('/sitemap.xml', async (req, res) => {
    try {
      const store = await ensureStore();
      const xml = await buildSitemapXml(
        getActiveMenuItems(store),
        getActiveSettings(store),
        getRequestOrigin(req)
      );
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      res.send(xml);
    } catch {
      res.status(500).type('text/plain').send('Unable to generate sitemap.');
    }
  });

  app.get('/api/blogs', async (req, res) => {
    try {
      const category = sanitizeText(req.query.category, 60);
      const q = sanitizeText(req.query.q, 80).toLowerCase();
      const seoStore = await ensureSeoStore();
      const posts = seoStore.blog_posts
        .filter((b) => b.status === 'published')
        .filter((b) => {
          if (category && category !== 'All' && b.category !== category) return false;
          if (q) {
            const hay = [b.title, b.excerpt, b.primaryKeyword, b.topicTag, ...b.secondaryKeywords]
              .join(' ')
              .toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        })
        .sort((a, b) => (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt));
      res.json({ blogs: posts });
    } catch {
      res.status(500).json({ error: 'Unable to load blog posts.' });
    }
  });

  app.get('/api/blogs/:slug', async (req, res) => {
    try {
      const slug = sanitizeText(req.params.slug, 120).toLowerCase();
      const seoStore = await ensureSeoStore();
      const post = seoStore.blog_posts.find((b) => b.slug === slug && b.status === 'published');
      if (!post) {
        res.status(404).json({ error: 'Article not found.' });
        return;
      }
      const related = seoStore.blog_posts
        .filter((b) => b.status === 'published' && b.id !== post.id)
        .slice(0, 3);
      res.json({ blog: post, related });
    } catch {
      res.status(500).json({ error: 'Unable to load article.' });
    }
  });

  app.get('/api/seo/page-meta', async (req, res) => {
    try {
      const rawPath = sanitizeText(req.query.path, 200) || '/';
      const cleanPath = rawPath.startsWith('/') ? rawPath.split('#')[0] : '/';
      const baseUrl = resolveSiteBaseUrl(getRequestOrigin(req));
      const cafeStore = await ensureStore();
      const menuItems = getActiveMenuItems(cafeStore);
      const settings = getActiveSettings(cafeStore);
      await withSeoMutation((s) => {
        syncWebsitePagesIntoStore(s, menuItems, settings, baseUrl);
      });
      const seoStore = await ensureSeoStore();
      const meta =
        seoStore.seo_metadata.find((m) => m.path === cleanPath) ||
        seoStore.seo_metadata.find((m) => m.path === '/');

      if (!meta) {
        res.status(404).json({ error: 'SEO metadata not found.' });
        return;
      }

      res.json({
        meta: {
          path: cleanPath,
          seoTitle: meta.seoTitle,
          metaDescription: meta.metaDescription,
          canonicalUrl: meta.canonicalUrl,
          robotsDirective: cleanPath.startsWith('/admin') ? 'noindex,nofollow' : meta.robotsDirective,
          ogTitle: meta.ogTitle,
          ogDescription: meta.ogDescription,
          ogType: meta.ogType,
          schemaJsonLd: meta.schemaJsonLd,
        },
      });
    } catch {
      res.status(500).json({ error: 'Unable to resolve SEO metadata.' });
    }
  });

  // --- Protected Admin AI SEO Engine API ---
  app.get('/api/seo/dashboard', requireAdmin, async (req, res) => {
    try {
      const cafeStore = await ensureStore();
      const payload = await buildSeoDashboardPayload(
        getActiveMenuItems(cafeStore),
        getActiveSettings(cafeStore),
        resolveSiteBaseUrl(getRequestOrigin(req))
      );
      res.json(payload);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to load SEO dashboard.' });
    }
  });

  app.post('/api/seo/generate-blog', requireAdmin, async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const cafeStore = await ensureStore();
      const result = await generateAndOptimizeBlog(
        {
          topic: sanitizeText(body.topic, 180) || undefined,
          category: sanitizeText(body.category, 60) || undefined,
          authorName: sanitizeText(body.authorName, 80) || undefined,
          publishImmediately: typeof body.publishImmediately === 'boolean' ? body.publishImmediately : true,
        },
        getActiveMenuItems(cafeStore),
        getActiveSettings(cafeStore),
        resolveSiteBaseUrl(getRequestOrigin(req))
      );
      res.status(201).json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate blog post.';
      const status = msg.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/seo/blogs', requireAdmin, async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const cafeStore = await ensureStore();
      const blog = await createManualSeoBlog(
        {
          title: sanitizeText(body.title, 160),
          content: typeof body.content === 'string' ? body.content.slice(0, 15000) : '',
          category: sanitizeText(body.category, 60) || undefined,
          authorName: sanitizeText(body.authorName, 80) || undefined,
          primaryKeyword: sanitizeText(body.primaryKeyword, 100) || undefined,
          metaDescription: sanitizeText(body.metaDescription, 180) || undefined,
          imageUrl: sanitizeText(body.imageUrl, 400) || undefined,
          imageAlt: sanitizeText(body.imageAlt, 180) || undefined,
        },
        getActiveMenuItems(cafeStore),
        getActiveSettings(cafeStore),
        resolveSiteBaseUrl(getRequestOrigin(req))
      );
      res.status(201).json({ blog });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to publish blog post.' });
    }
  });

  app.post('/api/seo/optimize-blog', requireAdmin, async (req, res) => {
    try {
      const blogId = sanitizeText((req.body as Record<string, unknown>).blogId, 80);
      if (!blogId) {
        res.status(400).json({ error: 'blogId is required.' });
        return;
      }
      const cafeStore = await ensureStore();
      const blog = await reoptimizeExistingBlog(
        blogId,
        getActiveMenuItems(cafeStore),
        getActiveSettings(cafeStore),
        resolveSiteBaseUrl(getRequestOrigin(req))
      );
      res.json({ blog });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to re-optimize blog post.' });
    }
  });

  app.patch('/api/seo/blogs/:id', requireAdmin, async (req, res) => {
    try {
      const blogId = sanitizeText(req.params.id, 80);
      const body = req.body as Record<string, unknown>;
      const nextStatus = sanitizeText(body.status, 30);
      const result = await withSeoMutation((seoStore) => {
        const blog = seoStore.blog_posts.find((b) => b.id === blogId);
        if (!blog) return { error: 'not_found' as const };
        const now = new Date().toISOString();
        if (nextStatus === 'published' || nextStatus === 'review_queue' || nextStatus === 'draft') {
          blog.status = nextStatus;
          if (nextStatus === 'published' && !blog.originalPublishedAt) {
            blog.originalPublishedAt = now;
            blog.publishedAt = now;
          } else if (nextStatus === 'published' && !blog.publishedAt) {
            blog.publishedAt = now;
          }
          const page = seoStore.seo_pages.find((p) => p.id === `page_blog_${blog.id}`);
          if (page) {
            page.indexable = nextStatus === 'published';
            page.updatedAt = now;
          }
          const meta = seoStore.seo_metadata.find((m) => m.pageId === `page_blog_${blog.id}`);
          if (meta) {
            meta.robotsDirective = nextStatus === 'published' ? 'index,follow' : 'noindex,nofollow';
            meta.updatedAt = now;
          }
        }
        if (typeof body.seoTitle === 'string' && body.seoTitle.trim()) {
          blog.seoTitle = sanitizeText(body.seoTitle, 80);
        }
        if (typeof body.metaDescription === 'string' && body.metaDescription.trim()) {
          blog.metaDescription = sanitizeText(body.metaDescription, 180);
        }
        blog.lastModifiedAt = now;
        blog.updatedAt = now;
        appendAuditLog(seoStore, {
          pageId: `page_blog_${blog.id}`,
          path: `/blog/${blog.slug}`,
          action: 'BLOG_UPDATED',
          category: 'blog_pipeline',
          summary: `Updated "${blog.title}" (status: ${blog.status}).`,
          actor: 'admin',
        });
        return { blog };
      });
      if ('error' in result) {
        res.status(404).json({ error: 'Blog post not found.' });
        return;
      }
      res.json(result);
    } catch {
      res.status(500).json({ error: 'Unable to update blog post.' });
    }
  });

  app.delete('/api/seo/blogs/:id', requireAdmin, async (req, res) => {
    const blogId = sanitizeText(req.params.id, 80);
    const result = await withSeoMutation((seoStore) => {
      const target = seoStore.blog_posts.find((b) => b.id === blogId);
      if (!target) return { error: 'not_found' as const };
      seoStore.blog_posts = seoStore.blog_posts.filter((b) => b.id !== blogId);
      const pageId = `page_blog_${blogId}`;
      seoStore.seo_pages = seoStore.seo_pages.filter((p) => p.id !== pageId);
      seoStore.seo_metadata = seoStore.seo_metadata.filter((m) => m.pageId !== pageId);
      seoStore.seo_internal_links = seoStore.seo_internal_links.filter(
        (l) => l.sourcePath !== `/blog/${target.slug}` && l.targetPath !== `/blog/${target.slug}`
      );
      appendAuditLog(seoStore, {
        pageId: null,
        path: `/blog/${target.slug}`,
        action: 'BLOG_DELETED',
        category: 'blog_pipeline',
        summary: `Deleted blog post "${target.title}".`,
        actor: 'admin',
      });
      return { ok: true as const };
    });
    if ('error' in result) {
      res.status(404).json({ error: 'Blog post not found.' });
      return;
    }
    res.json(result);
  });

  app.post('/api/seo/audit-page', requireAdmin, async (req, res) => {
    try {
      const pageId = sanitizeText((req.body as Record<string, unknown>).pageId, 120);
      if (!pageId) {
        res.status(400).json({ error: 'pageId is required.' });
        return;
      }
      const cafeStore = await ensureStore();
      const result = await optimizeSinglePageWithAi(
        pageId,
        getActiveMenuItems(cafeStore),
        getActiveSettings(cafeStore),
        resolveSiteBaseUrl(getRequestOrigin(req))
      );
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to optimize page.';
      const status = msg.includes('GEMINI_API_KEY') ? 503 : 400;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/seo/audit-website', requireAdmin, async (req, res) => {
    try {
      const cafeStore = await ensureStore();
      const job = await runWebsiteAudit(
        getActiveMenuItems(cafeStore),
        getActiveSettings(cafeStore),
        resolveSiteBaseUrl(getRequestOrigin(req)),
        'manual',
        'admin'
      );
      res.json({ job });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Audit failed.' });
    }
  });

  app.get('/api/seo/issues', requireAdmin, async (_req, res) => {
    const seoStore = await ensureSeoStore();
    res.json({ issues: seoStore.seo_issues });
  });

  app.patch('/api/seo/issues/:id/apply', requireAdmin, async (req, res) => {
    const issueId = sanitizeText(req.params.id, 80);
    const result = await withSeoMutation((seoStore) => {
      const issue = seoStore.seo_issues.find((i) => i.id === issueId);
      if (!issue) return { error: 'not_found' as const };
      const now = new Date().toISOString();
      if (issue.pageId) {
        if (issue.issueType === 'long_title' || issue.issueType === 'short_title' || issue.issueType === 'missing_title' || issue.issueType === 'duplicate_title') {
          saveMetadataWithHistory(seoStore, issue.pageId, { seoTitle: issue.proposedValue, ogTitle: issue.proposedValue }, 'admin', `Applied fix for: ${issue.title}`);
        } else if (issue.issueType === 'long_description' || issue.issueType === 'short_description' || issue.issueType === 'missing_description' || issue.issueType === 'duplicate_description') {
          saveMetadataWithHistory(seoStore, issue.pageId, { metaDescription: issue.proposedValue, ogDescription: issue.proposedValue }, 'admin', `Applied fix for: ${issue.title}`);
        } else if (issue.issueType === 'missing_h1') {
          saveMetadataWithHistory(seoStore, issue.pageId, { h1Heading: issue.proposedValue }, 'admin', `Applied fix for: ${issue.title}`);
        } else if (issue.issueType === 'missing_alt') {
          saveMetadataWithHistory(seoStore, issue.pageId, { imageAlt: issue.proposedValue }, 'admin', `Applied fix for: ${issue.title}`);
        } else if (issue.issueType === 'invalid_canonical') {
          saveMetadataWithHistory(seoStore, issue.pageId, { canonicalUrl: issue.proposedValue }, 'admin', `Approved canonical URL update`);
        } else if (issue.issueType === 'private_page_indexable') {
          saveMetadataWithHistory(seoStore, issue.pageId, { robotsDirective: 'noindex,nofollow' }, 'admin', 'Protected private page');
        }
      }
      issue.status = 'applied';
      issue.resolvedAt = now;
      appendAuditLog(seoStore, {
        pageId: issue.pageId,
        path: issue.path,
        action: 'ISSUE_FIX_APPLIED',
        category: 'auto_fix',
        summary: `Applied SEO fix "${issue.title}" on ${issue.path}.`,
        actor: 'admin',
      });
      return { issue };
    });
    if ('error' in result) {
      res.status(404).json({ error: 'Issue not found.' });
      return;
    }
    res.json(result);
  });

  app.patch('/api/seo/issues/:id/dismiss', requireAdmin, async (req, res) => {
    const issueId = sanitizeText(req.params.id, 80);
    const result = await withSeoMutation((seoStore) => {
      const issue = seoStore.seo_issues.find((i) => i.id === issueId);
      if (!issue) return { error: 'not_found' as const };
      issue.status = 'dismissed';
      issue.resolvedAt = new Date().toISOString();
      appendAuditLog(seoStore, {
        pageId: issue.pageId,
        path: issue.path,
        action: 'ISSUE_DISMISSED',
        category: 'audit',
        summary: `Dismissed SEO issue "${issue.title}" on ${issue.path}.`,
        actor: 'admin',
      });
      return { issue };
    });
    if ('error' in result) {
      res.status(404).json({ error: 'Issue not found.' });
      return;
    }
    res.json(result);
  });

  app.get('/api/seo/keywords', requireAdmin, async (_req, res) => {
    const seoStore = await ensureSeoStore();
    res.json({ keywords: seoStore.seo_keywords });
  });

  app.post('/api/seo/keywords', requireAdmin, async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const keyword = sanitizeText(body.keyword, 120).toLowerCase();
    const validIntents = new Set<SeoIntent>([
      'Informational',
      'Navigational',
      'Commercial investigation',
      'Transactional',
      'Local SEO',
    ]);
    const intentRaw = sanitizeText(body.intent, 40) as SeoIntent;
    const intent: SeoIntent = validIntents.has(intentRaw) ? intentRaw : 'Informational';
    const roleRaw = sanitizeText(body.role, 24);
    const role: SeoKeyword['role'] =
      roleRaw === 'primary' || roleRaw === 'secondary' || roleRaw === 'long_tail' || roleRaw === 'semantic' || roleRaw === 'local'
        ? roleRaw
        : 'secondary';
    const assignedPageId = sanitizeText(body.assignedPageId, 120) || null;
    if (keyword.length < 3) {
      res.status(400).json({ error: 'Keyword must be at least 3 characters.' });
      return;
    }
    const created = await withSeoMutation((seoStore) => {
      const now = new Date().toISOString();
      const page = assignedPageId ? seoStore.seo_pages.find((p) => p.id === assignedPageId) : null;
      const existing = seoStore.seo_keywords.find((k) => k.keyword === keyword);
      if (existing) {
        existing.intent = intent;
        existing.role = role;
        existing.assignedPageId = page?.id ?? existing.assignedPageId;
        existing.assignedPath = page?.path ?? existing.assignedPath;
        existing.updatedAt = now;
        return existing;
      }
      const record: SeoKeyword = {
        id: makeId('kw'),
        keyword,
        intent,
        role,
        assignedPageId: page?.id ?? null,
        assignedPath: page?.path ?? null,
        source: 'manual',
        isCannibalized: false,
        cannibalizedPageIds: [],
        searchVolume: null,
        keywordDifficulty: null,
        cpc: null,
        currentPosition: null,
        createdAt: now,
        updatedAt: now,
      };
      seoStore.seo_keywords.unshift(record);
      return record;
    });
    res.status(201).json({ keyword: created });
  });

  app.get('/api/seo/history', requireAdmin, async (_req, res) => {
    const seoStore = await ensureSeoStore();
    res.json({ history: seoStore.seo_optimization_history });
  });

  app.post('/api/seo/history/:id/restore', requireAdmin, async (req, res) => {
    const historyId = sanitizeText(req.params.id, 80);
    const result = await withSeoMutation((seoStore) => restoreMetadataFromHistory(seoStore, historyId));
    if (!result.ok) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/seo/metadata/:pageId', requireAdmin, async (req, res) => {
    const pageId = sanitizeText(req.params.pageId, 120);
    const body = req.body as Record<string, unknown>;
    const result = await withSeoMutation((seoStore) => {
      const page = seoStore.seo_pages.find((p) => p.id === pageId);
      if (!page) return { error: 'not_found' as const };
      const saved = saveMetadataWithHistory(
        seoStore,
        pageId,
        {
          seoTitle: sanitizeText(body.seoTitle, 120) || undefined,
          metaDescription: sanitizeText(body.metaDescription, 220) || undefined,
          h1Heading: sanitizeText(body.h1Heading, 160) || undefined,
          primaryKeyword: sanitizeText(body.primaryKeyword, 120).toLowerCase() || undefined,
          imageAlt: typeof body.imageAlt === 'string' ? sanitizeText(body.imageAlt, 200) : undefined,
          ogTitle: sanitizeText(body.seoTitle, 120) || undefined,
          ogDescription: sanitizeText(body.metaDescription, 220) || undefined,
        },
        'admin',
        'Manual SEO metadata edit from Admin Portal'
      );
      if (!saved) return { error: 'not_found' as const };
      appendAuditLog(seoStore, {
        pageId,
        path: page.path,
        action: 'METADATA_EDITED',
        category: 'metadata',
        summary: `Updated SEO metadata for ${page.path} (v${saved.version}).`,
        actor: 'admin',
      });
      return { metadata: saved };
    });
    if ('error' in result) {
      res.status(404).json({ error: 'Page metadata not found.' });
      return;
    }
    res.json(result);
  });

  app.post('/api/seo/automation/run', requireAdmin, async (req, res) => {
    try {
      const cadenceRaw = sanitizeText((req.body as Record<string, unknown>).cadence, 24);
      const cadence: JobCadence =
        cadenceRaw === 'daily' || cadenceRaw === 'weekly' || cadenceRaw === 'monthly' ? cadenceRaw : 'manual';
      const cafeStore = await ensureStore();
      const job = await runWebsiteAudit(
        getActiveMenuItems(cafeStore),
        getActiveSettings(cafeStore),
        resolveSiteBaseUrl(getRequestOrigin(req)),
        cadence,
        'admin'
      );
      res.json({ job });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to run job.' });
    }
  });

  app.post('/api/seo/automation/settings', requireAdmin, async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const updated = await withSeoMutation((seoStore) => {
      if (typeof body.dailyAuditEnabled === 'boolean') seoStore.settings.dailyAuditEnabled = body.dailyAuditEnabled;
      if (typeof body.weeklyAuditEnabled === 'boolean') seoStore.settings.weeklyAuditEnabled = body.weeklyAuditEnabled;
      if (typeof body.monthlyAuditEnabled === 'boolean') seoStore.settings.monthlyAuditEnabled = body.monthlyAuditEnabled;
      if (typeof body.autoBlogEnabled === 'boolean') seoStore.settings.autoBlogEnabled = body.autoBlogEnabled;
      if (typeof body.autoPublishEnabled === 'boolean') seoStore.settings.autoPublishEnabled = body.autoPublishEnabled;
      if (typeof body.autoFixLowRiskEnabled === 'boolean') seoStore.settings.autoFixLowRiskEnabled = body.autoFixLowRiskEnabled;
      if (typeof body.autoBlogFrequencyDays === 'number') {
        seoStore.settings.autoBlogFrequencyDays = Math.max(1, Math.min(30, Math.round(body.autoBlogFrequencyDays)));
      }
      if (typeof body.autoPublishMinReadability === 'number') {
        seoStore.settings.autoPublishMinReadability = Math.max(30, Math.min(90, Math.round(body.autoPublishMinReadability)));
      }
      appendAuditLog(seoStore, {
        pageId: null,
        path: null,
        action: 'AUTOMATION_SETTINGS_UPDATED',
        category: 'scheduler',
        summary: 'Updated autonomous SEO scheduler and auto-publish preferences.',
        actor: 'admin',
      });
      return seoStore.settings;
    });
    res.json({ settings: updated });
  });

  app.get('/api/seo/performance', requireAdmin, async (_req, res) => {
    const seoStore = await ensureSeoStore();
    const providers = await getExternalProviderStatus();
    res.json({ performance: seoStore.seo_performance, providers });
  });

  app.get('/api/seo/performance/export', requireAdmin, async (_req, res) => {
    const seoStore = await ensureSeoStore();
    const header = 'date,source,internal_checklist_score,clicks,impressions,ctr,avg_position,organic_sessions';
    const rows = seoStore.seo_performance.map((p) =>
      [
        p.date,
        p.source,
        p.internalChecklistScore ?? '',
        p.clicks ?? '',
        p.impressions ?? '',
        p.ctr ?? '',
        p.avgPosition ?? '',
        p.organicSessions ?? '',
      ].join(',')
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="cafe-de-bella-seo-performance.csv"');
    res.send([header, ...rows].join('\n'));
  });

  const distPath = path.resolve(process.cwd(), 'dist');
  const hasBuiltDist = fsSync.existsSync(path.join(distPath, 'index.html'));
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (process.env.npm_lifecycle_event === 'start' && hasBuiltDist);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use('/api', (_req, res) => {
      res.status(404).json({ error: 'API endpoint not found.' });
    });
    app.use(
      express.static(distPath, {
        index: false,
        maxAge: '7d',
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cafe de Bella server listening on http://0.0.0.0:${PORT}`);
    // Bootstrap SEO page registry & start background scheduler without blocking server start
    ensureStore()
      .then((store) => runInitialSeoBootstrap(getActiveMenuItems(store), getActiveSettings(store)))
      .catch(() => {});
    startSeoScheduler(async () => {
      const store = await ensureStore();
      return {
        menuItems: getActiveMenuItems(store),
        settings: getActiveSettings(store),
      };
    });
  });
}

startServer().catch((err) => {
  console.error('Failed to start Cafe de Bella server:', err);
  process.exit(1);
});
