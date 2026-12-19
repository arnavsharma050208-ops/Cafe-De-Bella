export interface CartItem {
  cartKey: string;
  itemId: string;
  name: string;
  category: string;
  imageUrl?: string;
  sizeId: string;
  sizeLabel: string;
  milkId?: string;
  milkLabel?: string;
  addonIds: string[];
  addonLabels: string[];
  unitPrice: number;
  quantity: number;
  specialInstructions?: string;
}

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'wallet';

export const PAYMENT_METHOD_OPTIONS: {
  id: PaymentMethod;
  label: string;
  hint: string;
}[] = [
  { id: 'upi', label: 'UPI', hint: 'GPay, PhonePe, Paytm' },
  { id: 'card', label: 'Card', hint: 'Credit / Debit card' },
  { id: 'cash', label: 'Cash', hint: 'Pay with cash' },
  { id: 'wallet', label: 'Net Banking / Wallet', hint: 'Digital wallet or bank' },
];

export function formatPaymentMethod(method?: PaymentMethod): string {
  switch (method) {
    case 'upi':
      return 'UPI';
    case 'card':
      return 'Card';
    case 'cash':
      return 'Cash';
    case 'wallet':
      return 'Net Banking / Wallet';
    default:
      return 'Pay at counter';
  }
}

export type OrderServiceMode = 'pickup' | 'dine-in' | 'delivery';

export const DELIVERY_FEE_AMOUNT = 40;
export const FREE_DELIVERY_THRESHOLD = 499;

export function calculateDeliveryFee(serviceMode: OrderServiceMode, subtotal: number): number {
  if (serviceMode !== 'delivery') return 0;
  return subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE_AMOUNT;
}

export function formatServiceModeLabel(mode: OrderServiceMode): string {
  if (mode === 'delivery') return 'Home Delivery';
  if (mode === 'dine-in') return 'Table Service';
  return 'Counter Pickup';
}

export interface OrderReceipt {
  orderCode: string;
  customerName: string;
  serviceMode: OrderServiceMode;
  pickupTimeOrTable: string;
  deliveryAddress?: string;
  deliveryPhone?: string;
  deliveryFee?: number;
  paymentMethod?: PaymentMethod;
  items: {
    itemId: string;
    name: string;
    quantity: number;
    sizeLabel: string;
    milkLabel?: string;
    addonLabels: string[];
    unitPrice: number;
    lineTotal: number;
    specialInstructions?: string;
  }[];
  subtotal: number;
  tax: number;
  total: number;
  status: 'Confirmed' | 'Preparing' | 'Ready';
  createdAt: string;
}

export interface ReservationRecord {
  reservationCode: string;
  zoneId: string;
  zoneName: string;
  date: string;
  timeSlot: string;
  partySize: number;
  guestName: string;
  notes: string;
  status: 'Confirmed' | 'Cancelled';
  createdAt: string;
}

export interface RewardsActivity {
  id: string;
  label: string;
  pointsDelta: number;
  dateLabel: string;
}

export interface UserRewardsProfile {
  memberName: string;
  points: number;
  freeDrinkCredits: number;
  history: RewardsActivity[];
}

export interface SavedOrderReceipt extends OrderReceipt {
  pointsEarned: number;
}

export interface OrderFeedback {
  feedbackCode: string;
  orderCode: string;
  rating: number;
  highlights: string[];
  suggestion: string;
  createdAt: string;
}
