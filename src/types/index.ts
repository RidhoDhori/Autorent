export type VehicleType = 'Sedan' | 'SUV' | 'PickupTruck' | 'MediumBus';
export type VehicleStatus = 'AVAILABLE' | 'RENTED' | 'MAINTENANCE';

export interface Vehicle {
  id: string;
  vehicleId: string;
  brand: string;
  model: string;
  plate: string;
  dailyRate: number; // in USD or IDR equivalent
  status: VehicleStatus;
  type: VehicleType;
  imageUrl: string;
  description: string;
  seatCapacity: number;
  transmission: 'Automatic' | 'Manual';
  luggageCapacity: number;
  fuelType: 'Bensin' | 'Diesel' | 'Electric' | 'Hybrid';
  consumption: string;
  currentKm: number;
  lastServiceKm: number;
  nextServiceKm: number;
  features: string[];
  awdMode?: boolean;
  isPopular?: boolean;
}

export type RentalPlan = 'Daily' | 'Weekly' | 'Monthly' | 'CorporateLease'; // 'CorporateLease' = legacy alias of 'Monthly'
export type BookingStatus = 'pending' | 'paid' | 'confirmed' | 'active' | 'completed' | 'cancelled';
export type PaymentMethod = 'qris' | 'credit_card' | 'virtual_account' | 'bank_transfer';

export interface Booking {
  id: string;
  invoiceNumber: string;
  vehicleId: string;
  vehicle?: Vehicle;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerIdentityNo: string;
  startDate: string; // ISO
  endDate: string; // ISO
  durationDays: number;
  rentalPlan: RentalPlan;
  dailyRate: number;
  subtotal: number;
  discountRate: number;
  discountAmount: number;
  insuranceAmount: number;
  totalPrice: number;
  status: BookingStatus;
  paymentMethod?: PaymentMethod;
  paymentRef?: string;
  paidAt?: string;
  poNumber?: string;
  createdAt: string;
}

export interface PaymentProcessPayload {
  bookingId: string;
  vehicleId: string;
  customerName: string;
  customerEmail: string;
  amount: number;
  paymentMethod: PaymentMethod;
  cardDetails?: {
    cardNumber: string;
    cardHolder: string;
    expiryDate: string;
    cvv: string;
  };
  vaBank?: 'BCA' | 'Mandiri' | 'BNI' | 'BRI' | 'Permata';
  insuranceType?: string;
}

export interface PaymentReceipt {
  success: boolean;
  invoiceNumber: string;
  transactionId: string;
  paidAmount: number;
  paymentMethod: PaymentMethod;
  paymentMethodLabel: string;
  paymentTimestamp: string;
  status: 'PAID' | 'VERIFIED';
  authCode: string;
  securityHash: string;
  vehicleInfo: {
    brand: string;
    model: string;
    plate: string;
  };
  customerInfo: {
    name: string;
    email: string;
  };
  rentalPeriod: {
    startDate: string;
    endDate: string;
    durationDays: number;
  };
}

export type NotificationType = 'booking' | 'payment' | 'ai_recommendation' | 'maintenance' | 'promo' | 'system';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  actionUrl?: string;
  metadata?: Record<string, any>;
}

export interface UserTripPreference {
  tripPurpose: 'family' | 'business' | 'vacation' | 'offroad' | 'budget' | 'commercial';
  budgetMax: number;
  passengers: number;
  luggage: 'small' | 'medium' | 'large';
  transmission: 'any' | 'Automatic' | 'Manual';
  customPrompt?: string;
}

export interface AIRecommendationResult {
  isRefusal?: boolean;
  refusalReason?: 'off_topic' | 'security_violation' | 'sensitive_data' | null;
  refusalMessage?: string;
  topVehicleId: string;
  matchScore: number; // e.g. 96
  headline: string;
  rationale: string;
  highlightPoints: string[];
  recommendedAddons: string[];
  travelTips: string;
  rankedVehicles: Array<{
    vehicleId: string;
    score: number;
    fitReason: string;
  }>;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  isRefusal?: boolean;
  refusalReason?: 'off_topic' | 'security_violation' | 'sensitive_data' | null;
  suggestedVehicles?: Vehicle[];
}

export interface AIChatResponse {
  reply: string;
  isRefusal: boolean;
  refusalReason?: 'off_topic' | 'security_violation' | 'sensitive_data' | null;
  suggestedVehicles?: Vehicle[];
}
