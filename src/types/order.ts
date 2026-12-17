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

export interface OrderReceipt {
  orderCode: string;
  customerName: string;
  serviceMode: 'pickup' | 'dine-in';
  pickupTimeOrTable: string;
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
