export type VehicleType = 'Sedan' | 'SUV' | 'PickupTruck' | 'MediumBus';
export type VehicleStatus = 'AVAILABLE' | 'RENTED' | 'MAINTENANCE';

export abstract class Vehicle {
  id?: string;
  vehicleId: string = '';
  plate: string = '';
  brand: string = '';
  dailyRate: number = 0;
  status: VehicleStatus = 'AVAILABLE';
  type: VehicleType = 'Sedan';
  imageUrl: string = '';
  images: string[] = [];
  model: string = '';
  description: string = '';
  currentKm: number = 0;
  lastServiceKm: number = 0;
  nextServiceKm: number = 5000;
  fuelLevel?: number;
  batteryHealth?: string;
  tirePressure?: string;
  brakePadCondition?: string;
  location?: string;
  gpsStatus?: string;
  stnkExpiry?: string;
  insurancePolicy?: string;
  lastServiceDate?: string;
  features?: string[];
  fuelType?: string;
  consumption?: string;
  luggageCapacity?: number;

  constructor(data?: Partial<Vehicle>) {
    if (data) Object.assign(this, data);
    if (!this.images || this.images.length === 0) {
      if (this.imageUrl) this.images = [this.imageUrl];
    }
  }

  toJSON() {
    return { ...this };
  }

  abstract getSpecs(): string;
}

export abstract class PassengerVehicle extends Vehicle {
  seatCapacity: number = 5;
  transmission: string = 'Automatic';
  getSpecs(): string {
    return `${this.seatCapacity} Seats, ${this.transmission}`;
  }
}

export class Sedan extends PassengerVehicle {
  trunkSize: string = '450L';
  getSpecs(): string {
    return `${super.getSpecs()}, ${this.trunkSize} Trunk`;
  }
}

export class SUV extends PassengerVehicle {
  awdMode: boolean = true;
  groundClearance: number = 210;
  getSpecs(): string {
    return `${super.getSpecs()}, ${this.groundClearance}mm Clearance, ${this.awdMode ? 'AWD' : '2WD'}`;
  }
}

export class PickupTruck extends PassengerVehicle {
  bedLength: number = 1.5;
  payloadTon: number = 1.0;
  getSpecs(): string {
    return `${super.getSpecs()}, ${this.bedLength}m Bed, ${this.payloadTon}t Payload`;
  }
}

export class MediumBus extends PassengerVehicle {
  passengerCapacity: number = 25;
  routeType: string = 'Intercity';
  getSpecs(): string {
    return `${this.passengerCapacity} Pass., ${this.routeType} Route`;
  }
}

export abstract class RentalContract {
  constructor(public dailyRate: number, public durationDays: number) {}
  abstract calculateTotal(): number;
  abstract getContractType(): string;
  abstract getDiscountDescription(): string;
}

export class DailyRentalContract extends RentalContract {
  lateFeePerHour: number = 25;
  calculateTotal(): number {
    return this.dailyRate * this.durationDays;
  }
  getContractType(): string { return 'Daily Rental'; }
  getDiscountDescription(): string { return 'Standard Rate'; }
}

export class WeeklyRentalContract extends RentalContract {
  freeKmPerDay: number = 150;
  discountRate: number = 0.15;
  calculateTotal(): number {
    const base = this.dailyRate * this.durationDays;
    return base * (1 - this.discountRate);
  }
  getContractType(): string { return 'Weekly Plan'; }
  getDiscountDescription(): string { return '15% Weekly Discount'; }
}

export class MonthlyRentalContract extends RentalContract {
  freeKmPerDay: number = 150;
  discountRate: number = 0.25;
  calculateTotal(): number {
    return this.dailyRate * this.durationDays * (1 - this.discountRate);
  }
  getContractType(): string { return 'Monthly Plan'; }
  getDiscountDescription(): string { return '25% Monthly Discount'; }
}

/** @deprecated ERD v8 has no corporate customers; kept only so existing UI imports compile. Server stores it as Monthly. */
export class CorporateLeaseContract extends RentalContract {
  poNumber: string = '';
  calculateTotal(): number {
    const base = this.dailyRate * this.durationDays;
    const discount = this.durationDays >= 30 ? 0.25 : 0.10;
    return base * (1 - discount);
  }
  getContractType(): string { return 'Corporate Lease'; }
  getDiscountDescription(): string {
    return this.durationDays >= 30 ? '25% Corp Discount' : '10% Business Discount';
  }
}

export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'paid';
export type RentalType = 'Daily' | 'Weekly' | 'Monthly' | 'CorporateLease'; // 'CorporateLease' is a legacy alias of 'Monthly'

export interface KycVerificationData {
  documentType: 'KTP' | 'SIM';
  documentNumber: string;
  fullName: string;
  birthDate?: string;
  address?: string;
  idCardPhotoUrl: string;
  facePhotoUrl: string;
  matchScore: number;
  livenessVerified: boolean;
  verifiedAt: string;
  status: 'verified' | 'pending' | 'rejected';
}

export class Booking {
  id?: string;
  vehicleId: string = '';
  userId: string = '';
  customerName?: string;
  customerType: 'Individual' | 'Corporate' = 'Individual';
  rentalType: RentalType = 'Daily';
  startDate: Date = new Date();
  endDate: Date = new Date();
  totalPrice: number = 0;
  status: BookingStatus = 'pending';
  poNumber?: string;
  paymentMethod?: string;
  invoiceNumber?: string;
  paidAt?: string;
  customerDetails?: any;
  returnDetails?: any;
  isKycVerified?: boolean = false;
  kycVerification?: KycVerificationData;

  constructor(data?: Partial<Booking>) {
    if (data) {
      Object.assign(this, data);
      if ((data as any).totalAmount !== undefined && data.totalPrice === undefined) {
        this.totalPrice = Number((data as any).totalAmount);
      }
      if (data.startDate) this.startDate = new Date(data.startDate);
      if (data.endDate) this.endDate = new Date(data.endDate);
    }
  }

  toJSON() {
    return { ...this };
  }
}

export class UserProfile {
  id: string = '';
  displayName: string = '';
  email: string = '';
  photoURL: string = '';
  role: 'admin' | 'customer' = 'customer';
  phoneNumber?: string = '';
  address?: string = '';
  identityNo?: string = '';
  isKycVerified?: boolean = false;
  kycVerification?: KycVerificationData;

  constructor(data?: Partial<UserProfile>) {
    if (data) Object.assign(this, data);
  }
}
