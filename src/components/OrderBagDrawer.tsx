import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Search,
  Clock,
  Bell,
  BellRing,
  Banknote,
  CreditCard,
  Smartphone,
  Wallet,
} from 'lucide-react';
import {
  FREE_DELIVERY_THRESHOLD,
  PAYMENT_METHOD_OPTIONS,
  calculateDeliveryFee,
  formatPaymentMethod,
  type CartItem,
  type OrderFeedback,
  type OrderReceipt,
  type OrderServiceMode,
  type PaymentMethod,
} from '../types/order';
import type { BrowserNotificationState } from '../hooks/useOrderReadyNotifier';
import { SEATING_ZONES } from '../data/cafeData';
import { OrderStatusTracker } from './OrderStatusTracker';
import { createOrder, fetchOrderStatus } from '../utils/cafeApi';
import { formatCurrency } from '../utils/currency';

const ASAP_PICKUP_VALUE = 'ASAP (10–12 min)';
const ASAP_DELIVERY_VALUE = 'ASAP (30–40 min)';

function formatClockLabel(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function buildPickupTimeSlots(now: Date): { today: string[]; tomorrow: string[] } {
  const today: string[] = [];
  const start = new Date(now.getTime() + 20 * 60 * 1000);
  const remainder = start.getMinutes() % 15;
  if (remainder !== 0) {
    start.setMinutes(start.getMinutes() + (15 - remainder));
  }
  start.setSeconds(0, 0);

  const cursor = new Date(start);
  while (cursor.getDate() === now.getDate() && today.length < 16) {
    if (cursor.getHours() >= 7) {
      today.push(`Today · ${formatClockLabel(cursor)}`);
    }
    cursor.setMinutes(cursor.getMinutes() + 15);
  }

  const tomorrow: string[] = [];
  const tomorrowBase = new Date(now);
  tomorrowBase.setDate(tomorrowBase.getDate() + 1);
  tomorrowBase.setHours(7, 30, 0, 0);

  for (let i = 0; i < 10; i++) {
    const slot = new Date(tomorrowBase.getTime() + i * 30 * 60 * 1000);
    tomorrow.push(`Tomorrow · ${formatClockLabel(slot)}`);
  }
  for (const hour of [13, 14, 15, 16, 17]) {
    const slot = new Date(tomorrowBase);
    slot.setHours(hour, 0, 0, 0);
    tomorrow.push(`Tomorrow · ${formatClockLabel(slot)}`);
  }

  return { today, tomorrow };
}

interface OrderBagDrawerProps {
  isOpen: boolean;
  initialTab?: 'bag' | 'track';
  selectedTrackOrder?: OrderReceipt | null;
  items: CartItem[];
  feedbackByOrder?: Record<string, OrderFeedback>;
  notificationPermission?: BrowserNotificationState;
  notificationAlertsEnabled?: boolean;
  onClose: () => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onClearBag: () => void;
  onOrderTracked?: (order: OrderReceipt) => void;
  onOrderPlaced?: (order: OrderReceipt) => void;
  onFeedbackSubmitted?: (feedback: OrderFeedback) => void;
  onToggleOrderAlerts?: () => void;
}

export function OrderBagDrawer({
  isOpen,
  initialTab = 'bag',
  selectedTrackOrder = null,
  items,
  feedbackByOrder = {},
  notificationPermission = 'default',
  notificationAlertsEnabled = false,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearBag,
  onOrderTracked,
  onOrderPlaced,
  onFeedbackSubmitted,
  onToggleOrderAlerts,
}: OrderBagDrawerProps) {
  const [activeTab, setActiveTab] = useState<'bag' | 'track'>(initialTab);
  const [serviceMode, setServiceMode] = useState<OrderServiceMode>('pickup');
  const [pickupTimeOrTable, setPickupTimeOrTable] = useState(ASAP_PICKUP_VALUE);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryPhone, setDeliveryPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);

  const pickupSlots = useMemo(
    () => (isOpen ? buildPickupTimeSlots(new Date()) : { today: [], tomorrow: [] }),
    [isOpen]
  );

  const [lookupCode, setLookupCode] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<OrderReceipt | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    if (initialTab === 'track' && selectedTrackOrder) {
      setTrackedOrder(selectedTrackOrder);
      setLookupCode(selectedTrackOrder.orderCode);
      setLookupError(null);
    }
  }, [isOpen, initialTab, selectedTrackOrder]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'track' || !trackedOrder || trackedOrder.status === 'Ready') {
      return;
    }
    const poll = window.setInterval(async () => {
      try {
        const result = await fetchOrderStatus(trackedOrder.orderCode);
        if (!result.ok) return;
        if (result.feedback) {
          onFeedbackSubmitted?.(result.feedback);
        }
        setTrackedOrder(result.order);
        onOrderTracked?.(result.order);
      } catch {
        // Keep client timer ticking cleanly even on transient network drop
      }
    }, 8000);
    return () => window.clearInterval(poll);
  }, [isOpen, activeTab, trackedOrder, onOrderTracked, onFeedbackSubmitted]);

  if (!isOpen) return null;

  const subtotal = Number(items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0).toFixed(2));
  const deliveryFee = calculateDeliveryFee(serviceMode, subtotal);
  const tax = Number((subtotal * 0.0825).toFixed(2));
  const total = Number((subtotal + tax + deliveryFee).toFixed(2));

  const handleModeSwitch = (mode: OrderServiceMode) => {
    setServiceMode(mode);
    setPickupTimeOrTable(
      mode === 'pickup'
        ? ASAP_PICKUP_VALUE
        : mode === 'delivery'
          ? ASAP_DELIVERY_VALUE
          : SEATING_ZONES[0].name
    );
  };

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const result = await createOrder({
        customerName,
        customerEmail,
        serviceMode,
        pickupTimeOrTable,
        deliveryAddress: serviceMode === 'delivery' ? deliveryAddress : undefined,
        deliveryPhone: serviceMode === 'delivery' ? deliveryPhone : undefined,
        paymentMethod,
        items: items.map((i) => ({
          itemId: i.itemId,
          quantity: i.quantity,
          sizeId: i.sizeId,
          milkId: i.milkId,
          addonIds: i.addonIds,
          specialInstructions: i.specialInstructions,
        })),
      });
      if (!result.ok) {
        setErrorMsg(result.error);
        return;
      }
      setReceipt(result.order);
      setLookupCode(result.order.orderCode);
      setTrackedOrder(result.order);
      onOrderTracked?.(result.order);
      onOrderPlaced?.(result.order);
      onClearBag();
    } catch {
      setErrorMsg('Unable to submit your order right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrackLookup = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = lookupCode.trim().toUpperCase();
    if (!cleaned) return;
    setLookupLoading(true);
    setLookupError(null);
    try {
      const result = await fetchOrderStatus(cleaned);
      if (!result.ok) {
        setTrackedOrder(null);
        setLookupError(result.error);
        return;
      }
      if (result.feedback) {
        onFeedbackSubmitted?.(result.feedback);
      }
      setTrackedOrder(result.order);
      onOrderTracked?.(result.order);
    } catch {
      setLookupError('Unable to check order status right now.');
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-drawer-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-zinc-900/10 bg-[var(--cafe-canvas)] shadow-2xl cafe-theme-transition"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-900/10 px-6 py-4">
          <h2 id="order-drawer-title" className="font-display text-xl font-semibold text-zinc-900">
            Cafe Order
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order drawer"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-950"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Segmented Switch: Order Bag vs Track Order */}
        <div className="border-b border-zinc-900/10 px-6 py-3">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#EDE8E4] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('bag')}
              className={`rounded-md py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'bag'
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Current Bag ({items.reduce((s, i) => s + i.quantity, 0)})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('track')}
              className={`rounded-md py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'track'
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Track Order
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {activeTab === 'bag' ? (
            receipt && items.length === 0 ? (
              <div className="rounded-xl border border-zinc-900/10 bg-white p-5">
                <div className="flex items-center gap-2.5 text-[#B80C0C]">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <span className="text-sm font-semibold">Order Confirmed</span>
                </div>
                <p className="font-mono-tabular mt-2 text-2xl font-medium text-zinc-900">
                  {receipt.orderCode}
                </p>
                <p className="mt-1 text-sm text-zinc-600">
                  Prepared for {receipt.customerName} ·{' '}
                  {receipt.serviceMode === 'pickup'
                    ? `Pickup (${receipt.pickupTimeOrTable})`
                    : receipt.serviceMode === 'delivery'
                      ? `Home Delivery (${receipt.pickupTimeOrTable})`
                      : `Table (${receipt.pickupTimeOrTable})`}
                </p>
                {receipt.serviceMode === 'delivery' && receipt.deliveryAddress && (
                  <p className="mt-1 text-xs text-zinc-500">
                    Delivering to: <span className="font-medium text-zinc-800">{receipt.deliveryAddress}</span>
                  </p>
                )}
                <p className="mt-1 text-xs text-zinc-500">
                  Payment: <span className="font-medium text-zinc-800">{formatPaymentMethod(receipt.paymentMethod)}</span>
                  {' '}·{' '}
                  {receipt.serviceMode === 'pickup'
                    ? 'Pay at the counter on pickup'
                    : receipt.serviceMode === 'delivery'
                      ? 'Pay on delivery'
                      : 'Pay at your table when served'}
                </p>

                <div className="mt-4">
                  <OrderStatusTracker
                    order={receipt}
                    compact
                    existingFeedback={feedbackByOrder[receipt.orderCode] ?? null}
                    onFeedbackSubmitted={onFeedbackSubmitted}
                    notificationPermission={notificationPermission}
                    notificationAlertsEnabled={notificationAlertsEnabled}
                    onToggleOrderAlerts={onToggleOrderAlerts}
                  />
                </div>

                <div className="mt-4 divide-y divide-zinc-900/10 border-y border-zinc-900/10 py-2 text-sm">
                  {receipt.items.map((item, idx) => (
                    <div key={`${item.itemId}-${idx}`} className="flex justify-between gap-3 py-2">
                      <div>
                        <p className="font-medium text-zinc-900">
                          {item.quantity} × {item.name}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {[item.sizeLabel, item.milkLabel, ...item.addonLabels].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <span className="font-mono-tabular text-zinc-900">
                        {formatCurrency(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 space-y-1 text-sm">
                  <div className="flex justify-between text-zinc-600">
                    <span>Subtotal</span>
                    <span className="font-mono-tabular">{formatCurrency(receipt.subtotal)}</span>
                  </div>
                  {receipt.serviceMode === 'delivery' && (
                    <div className="flex justify-between text-zinc-600">
                      <span>Delivery Fee</span>
                      <span className="font-mono-tabular">
                        {(receipt.deliveryFee ?? 0) === 0
                          ? 'FREE'
                          : formatCurrency(receipt.deliveryFee ?? 0)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-zinc-600">
                    <span>Tax</span>
                    <span className="font-mono-tabular">{formatCurrency(receipt.tax)}</span>
                  </div>
                  <div className="flex justify-between pt-1 font-semibold text-zinc-900">
                    <span>Total</span>
                    <span className="font-mono-tabular">{formatCurrency(receipt.total)}</span>
                  </div>
                </div>

                <div className="mt-5 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('track')}
                    className="flex-1 rounded-lg bg-[#B80C0C] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#940909]"
                  >
                    Track Live Status
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReceipt(null);
                      onClose();
                    }}
                    className="rounded-lg border border-zinc-900/15 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : items.length === 0 ? (
              <div className="py-16 text-center">
                <p className="text-base font-medium text-zinc-900">Your order bag is empty.</p>
                <p className="mt-1.5 text-sm text-zinc-600">
                  Explore our coffees, matcha, and bakery plates to start an order for pickup or table service.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-5 rounded-lg bg-[#B80C0C] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#940909]"
                >
                  Browse Menu
                </button>
              </div>
            ) : (
              <div>
                <div className="divide-y divide-zinc-900/10 border-b border-zinc-900/10">
                  {items.map((item) => (
                    <div key={item.cartKey} className="py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-zinc-900">{item.name}</p>
                          <p className="mt-0.5 text-xs text-zinc-500">
                            {[item.sizeLabel, item.milkLabel, ...item.addonLabels].filter(Boolean).join(' · ')}
                          </p>
                          {item.specialInstructions && (
                            <p className="mt-1 text-xs italic text-zinc-600">
                              Note: {item.specialInstructions}
                            </p>
                          )}
                        </div>
                        <span className="font-mono-tabular text-sm font-medium text-zinc-900">
                          {formatCurrency(item.unitPrice * item.quantity)}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-md border border-zinc-900/15 bg-white">
                          <button
                            type="button"
                            aria-label={`Decrease ${item.name} quantity`}
                            onClick={() => onUpdateQty(item.cartKey, -1)}
                            className="inline-flex h-8 w-8 items-center justify-center text-zinc-700 hover:text-zinc-950"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="font-mono-tabular w-7 text-center text-xs font-medium text-zinc-900">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase ${item.name} quantity`}
                            onClick={() => onUpdateQty(item.cartKey, 1)}
                            className="inline-flex h-8 w-8 items-center justify-center text-zinc-700 hover:text-zinc-950"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.cartKey)}
                          className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Checkout Form */}
                <form onSubmit={handleCheckout} className="mt-6 space-y-4">
                  <div>
                    <span className="block text-xs font-semibold text-zinc-900">Service Preference</span>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => handleModeSwitch('pickup')}
                        className={`rounded-lg border px-2 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          serviceMode === 'pickup'
                            ? 'border-[#B80C0C] bg-[#B80C0C]/5 text-zinc-900'
                            : 'border-zinc-900/15 bg-white text-zinc-600'
                        }`}
                      >
                        Pickup
                      </button>
                      <button
                        type="button"
                        onClick={() => handleModeSwitch('dine-in')}
                        className={`rounded-lg border px-2 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          serviceMode === 'dine-in'
                            ? 'border-[#B80C0C] bg-[#B80C0C]/5 text-zinc-900'
                            : 'border-zinc-900/15 bg-white text-zinc-600'
                        }`}
                      >
                        Table Service
                      </button>
                      <button
                        type="button"
                        onClick={() => handleModeSwitch('delivery')}
                        className={`rounded-lg border px-2 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          serviceMode === 'delivery'
                            ? 'border-[#B80C0C] bg-[#B80C0C]/5 text-zinc-900'
                            : 'border-zinc-900/15 bg-white text-zinc-600'
                        }`}
                      >
                        Home Delivery
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="pickup-or-table"
                      className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900"
                    >
                      {(serviceMode === 'pickup' || serviceMode === 'delivery') && (
                        <Clock className="h-3.5 w-3.5 text-[#B80C0C]" aria-hidden="true" />
                      )}
                      <span>
                        {serviceMode === 'pickup'
                          ? 'Pickup Time'
                          : serviceMode === 'delivery'
                            ? 'Delivery Time'
                            : 'Cafe Zone / Table'}
                      </span>
                    </label>
                    {serviceMode === 'pickup' || serviceMode === 'delivery' ? (
                      <>
                        <select
                          id="pickup-or-table"
                          value={pickupTimeOrTable}
                          onChange={(e) => setPickupTimeOrTable(e.target.value)}
                          className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                        >
                          <option
                            value={serviceMode === 'delivery' ? ASAP_DELIVERY_VALUE : ASAP_PICKUP_VALUE}
                          >
                            {serviceMode === 'delivery' ? ASAP_DELIVERY_VALUE : ASAP_PICKUP_VALUE}
                          </option>
                          {pickupSlots.today.length > 0 && (
                            <optgroup label="Schedule Later Today">
                              {pickupSlots.today.map((slot) => (
                                <option key={slot} value={slot}>
                                  {slot}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          <optgroup label="Schedule for Tomorrow">
                            {pickupSlots.tomorrow.map((slot) => (
                              <option key={slot} value={slot}>
                                {slot}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                        {pickupTimeOrTable !==
                          (serviceMode === 'delivery' ? ASAP_DELIVERY_VALUE : ASAP_PICKUP_VALUE) && (
                          <p className="mt-1.5 text-xs text-zinc-600">
                            {serviceMode === 'delivery'
                              ? `Dispatched fresh to arrive around ${pickupTimeOrTable}.`
                              : `Prepared fresh so your order is ready right at ${pickupTimeOrTable}.`}
                          </p>
                        )}
                      </>
                    ) : (
                      <select
                        id="pickup-or-table"
                        value={pickupTimeOrTable}
                        onChange={(e) => setPickupTimeOrTable(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                      >
                        {SEATING_ZONES.map((z) => (
                          <option key={z.id} value={z.name}>
                            {z.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {serviceMode === 'delivery' && (
                    <div className="space-y-3 rounded-lg border border-[#4C2F24]/15 bg-white p-3.5">
                      <div>
                        <label
                          htmlFor="delivery-phone"
                          className="block text-xs font-semibold text-zinc-900"
                        >
                          Phone Number for Delivery
                        </label>
                        <input
                          id="delivery-phone"
                          type="tel"
                          required
                          value={deliveryPhone}
                          onChange={(e) => setDeliveryPhone(e.target.value)}
                          placeholder="+91 98XXXXXXXX"
                          className="mt-1 w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3 py-2 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="delivery-address"
                          className="block text-xs font-semibold text-zinc-900"
                        >
                          Full Delivery Address
                        </label>
                        <textarea
                          id="delivery-address"
                          required
                          rows={2}
                          minLength={8}
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          placeholder="House / Flat no., Street, Landmark, Rajouri Garden"
                          className="mt-1 w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3 py-2 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                        />
                        <p className="mt-1 text-[11px] text-zinc-500">
                          {subtotal >= FREE_DELIVERY_THRESHOLD
                            ? 'Free delivery unlocked on this order!'
                            : `₹40 delivery fee · Free on orders of ₹${FREE_DELIVERY_THRESHOLD}+`}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3">
                    <div>
                      <label htmlFor="order-name" className="block text-xs font-semibold text-zinc-900">
                        Your Name
                      </label>
                      <input
                        id="order-name"
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Maya Lin"
                        className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="order-email" className="block text-xs font-semibold text-zinc-900">
                        Email for Receipt
                      </label>
                      <input
                        id="order-email"
                        type="email"
                        required
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="maya@example.com"
                        className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-zinc-900">
                      How will you pay?
                    </span>
                    <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Payment method">
                      {PAYMENT_METHOD_OPTIONS.map((option) => {
                        const selected = paymentMethod === option.id;
                        const Icon =
                          option.id === 'upi'
                            ? Smartphone
                            : option.id === 'card'
                              ? CreditCard
                              : option.id === 'cash'
                                ? Banknote
                                : Wallet;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => setPaymentMethod(option.id)}
                            className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-left transition-colors ${
                              selected
                                ? 'border-[#B80C0C] bg-[#B80C0C]/5 text-zinc-900'
                                : 'border-zinc-900/15 bg-white text-zinc-700 hover:border-zinc-900/30'
                            }`}
                          >
                            <Icon
                              className={`mt-0.5 h-4 w-4 shrink-0 ${
                                selected ? 'text-[#B80C0C]' : 'text-zinc-500'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="min-w-0">
                              <span className="block text-xs font-semibold leading-tight text-zinc-900">
                                {option.label}
                              </span>
                              <span className="mt-0.5 block text-[11px] leading-tight text-zinc-500">
                                {option.hint}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-1.5 text-[11px] text-zinc-500">
                      {serviceMode === 'pickup'
                        ? `Pay via ${formatPaymentMethod(paymentMethod)} at the counter when picking up your order.`
                        : serviceMode === 'delivery'
                          ? `Pay via ${formatPaymentMethod(paymentMethod)} when your order arrives at your doorstep.`
                          : `Pay via ${formatPaymentMethod(paymentMethod)} at your table when your order is served.`}
                    </p>
                  </div>

                  <div className="space-y-1.5 rounded-lg bg-[#F4F1EF] p-4 text-sm">
                    <div className="flex justify-between text-zinc-600">
                      <span>Subtotal</span>
                      <span className="font-mono-tabular">{formatCurrency(subtotal)}</span>
                    </div>
                    {serviceMode === 'delivery' && (
                      <div className="flex justify-between text-zinc-600">
                        <span>Delivery Fee</span>
                        <span className="font-mono-tabular">
                          {deliveryFee === 0 ? 'FREE' : formatCurrency(deliveryFee)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-zinc-600">
                      <span>Estimated Tax (8.25%)</span>
                      <span className="font-mono-tabular">{formatCurrency(tax)}</span>
                    </div>
                    <div className="flex justify-between border-t border-zinc-900/10 pt-2 font-semibold text-zinc-900">
                      <span>Order Total</span>
                      <span className="font-mono-tabular">{formatCurrency(total)}</span>
                    </div>
                  </div>

                  {onToggleOrderAlerts && (
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-900/10 bg-white px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {notificationPermission === 'granted' && notificationAlertsEnabled ? (
                          <BellRing className="h-4 w-4 shrink-0 text-[#B80C0C]" aria-hidden="true" />
                        ) : (
                          <Bell className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-zinc-900">
                            Ready-for-Pickup Browser Alert
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            {notificationPermission === 'denied' ||
                            notificationPermission === 'unsupported'
                              ? 'Notifications blocked — tab title will alert you instead.'
                              : notificationPermission === 'granted' && notificationAlertsEnabled
                                ? 'We’ll notify you even if you switch tabs.'
                                : 'Get alerted when your order is ready without watching this tab.'}
                          </p>
                        </div>
                      </div>
                      {notificationPermission !== 'denied' &&
                        notificationPermission !== 'unsupported' && (
                          <button
                            type="button"
                            onClick={onToggleOrderAlerts}
                            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                              notificationPermission === 'granted' && notificationAlertsEnabled
                                ? 'border-[#B80C0C]/25 bg-[#B80C0C]/10 text-[#B80C0C]'
                                : 'border-zinc-900/15 bg-[#FAF9F7] text-zinc-800 hover:border-[#B80C0C]'
                            }`}
                          >
                            {notificationPermission === 'granted' && notificationAlertsEnabled
                              ? 'Enabled'
                              : 'Enable'}
                          </button>
                        )}
                    </div>
                  )}

                  {errorMsg && (
                    <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                      {errorMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-lg bg-[#B80C0C] py-3 text-sm font-medium text-white transition-colors hover:bg-[#940909] disabled:opacity-60"
                  >
                    {submitting ? 'Submitting Order...' : `Place Order — ${formatCurrency(total)}`}
                  </button>
                </form>
              </div>
            )
          ) : (
            <div>
              <form onSubmit={handleTrackLookup} className="flex gap-2">
                <input
                  type="text"
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                  placeholder="Enter order code (e.g. CDB-1042)"
                  aria-label="Order confirmation code"
                  className="font-mono-tabular flex-1 rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#B80C0C] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#940909]"
                >
                  <Search className="h-4 w-4" />
                  <span>Find</span>
                </button>
              </form>

              {lookupError && (
                <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                  {lookupError}
                </p>
              )}

              {trackedOrder && (
                <div className="mt-5 space-y-4">
                  <OrderStatusTracker
                    order={trackedOrder}
                    existingFeedback={feedbackByOrder[trackedOrder.orderCode] ?? null}
                    onFeedbackSubmitted={onFeedbackSubmitted}
                    notificationPermission={notificationPermission}
                    notificationAlertsEnabled={notificationAlertsEnabled}
                    onToggleOrderAlerts={onToggleOrderAlerts}
                  />

                  <div className="rounded-xl border border-zinc-900/10 bg-white p-5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-zinc-900">Order Receipt</span>
                      <span className="font-mono-tabular text-xs text-zinc-500">
                        {trackedOrder.orderCode}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-500">
                      {trackedOrder.customerName} · {trackedOrder.pickupTimeOrTable}
                    </p>
                    <div className="mt-4 divide-y divide-zinc-900/10 border-y border-zinc-900/10 py-2 text-sm">
                      {trackedOrder.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between py-2">
                          <span className="text-zinc-800">
                            {item.quantity} × {item.name}
                          </span>
                          <span className="font-mono-tabular text-zinc-900">
                            {formatCurrency(item.lineTotal)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs text-zinc-600">
                      <span>Payment Method</span>
                      <span className="font-medium text-zinc-900">
                        {formatPaymentMethod(trackedOrder.paymentMethod)}
                      </span>
                    </div>
                    <div className="mt-2 flex justify-between text-sm font-semibold text-zinc-900">
                      <span>Order Total</span>
                      <span className="font-mono-tabular">{formatCurrency(trackedOrder.total)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
