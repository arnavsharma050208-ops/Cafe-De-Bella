import express from 'express';
import fsSync from 'fs';
import fs from 'fs/promises';
import path from 'path';
import {
  MENU_ITEMS,
  SEATING_ZONES,
  type MenuItem,
} from './src/data/cafeData.ts';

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
  serviceMode: 'pickup' | 'dine-in';
  pickupTimeOrTable: string;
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
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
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

const menuById = new Map<string, MenuItem>(MENU_ITEMS.map((item) => [item.id, item]));
const zoneById = new Map(SEATING_ZONES.map((zone) => [zone.id, zone]));

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', cafe: 'Cafe de Bella' });
  });

  app.get('/api/menu', (req, res) => {
    const category = sanitizeText(req.query.category, 60);
    const moment = sanitizeText(req.query.moment, 60);
    const search = sanitizeText(req.query.search, 80).toLowerCase();

    const filtered = MENU_ITEMS.filter((item) => {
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
      const serviceMode = body.serviceMode === 'dine-in' ? 'dine-in' : body.serviceMode === 'pickup' ? 'pickup' : null;
      const pickupTimeOrTable = sanitizeText(body.pickupTimeOrTable, 60);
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
        res.status(400).json({ error: 'Please select pickup or dine-in service.' });
        return;
      }
      if (pickupTimeOrTable.length < 1) {
        res.status(400).json({
          error: serviceMode === 'dine-in' ? 'Please enter your table or zone.' : 'Please select a pickup time.',
        });
        return;
      }
      if (rawItems.length === 0 || rawItems.length > 30) {
        res.status(400).json({ error: 'Your order bag must contain between 1 and 30 line items.' });
        return;
      }

      const resolvedItems: StoredOrderItem[] = [];
      let subtotal = 0;

      for (const entry of rawItems) {
        if (!entry || typeof entry !== 'object') {
          res.status(400).json({ error: 'Invalid order item format.' });
          return;
        }
        const rec = entry as Record<string, unknown>;
        const itemId = sanitizeText(rec.itemId, 60);
        const menuItem = menuById.get(itemId);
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

      const tax = Number((subtotal * 0.0825).toFixed(2));
      const total = Number((subtotal + tax).toFixed(2));

      const createdOrder = await withStoreMutation((store) => {
        const seq = store.nextOrderSeq++;
        const order: StoredOrder = {
          orderCode: `CDB-${seq}`,
          customerName,
          customerEmail: customerEmail.toLowerCase(),
          serviceMode,
          pickupTimeOrTable,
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
  });
}

startServer().catch((err) => {
  console.error('Failed to start Cafe de Bella server:', err);
  process.exit(1);
});
