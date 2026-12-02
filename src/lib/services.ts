import { Vehicle, Booking, UserProfile, Sedan, SUV, PickupTruck, MediumBus } from './models';

export class VehicleFactory {
  static create(data: any): Vehicle {
    const common = {
      id: data.id?.toString(),
      vehicleId: data.vehicleId,
      brand: data.brand,
      plate: data.plate,
      dailyRate: Number(data.dailyRate || 0),
      status: data.status || 'AVAILABLE',
      type: data.type || 'Sedan',
      imageUrl: data.imageUrl,
      description: data.description,
      currentKm: data.currentKm || 0,
      lastServiceKm: data.lastServiceKm || 0,
      nextServiceKm: data.nextServiceKm || 5000,
      ...data,
    };
    switch (data.type) {
      case 'SUV':
        return new SUV(common);
      case 'PickupTruck':
        return new PickupTruck(common);
      case 'MediumBus':
        return new MediumBus(common);
      case 'Sedan':
      default:
        return new Sedan(common);
    }
  }
}

export class VehicleService {
  private static apiUrl = '/api/vehicles';

  static async getAllVehicles(): Promise<Vehicle[]> {
    try {
      const response = await fetch(this.apiUrl);
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) console.warn('API vehicles ditolak: sesi Firebase tidak valid atau akun bukan admin.');
        return [];
      }
      const ct = response.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return [];
      const data = await response.json();
      if (!Array.isArray(data)) return [];
      return data.map((v: any) => VehicleFactory.create(v));
    } catch (error) {
      console.error('Error fetching vehicles:', error);
      return [];
    }
  }

  static async getVehicleById(id: string): Promise<Vehicle | null> {
    try {
      const response = await fetch(`${this.apiUrl}/${id}`);
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) console.warn('API vehicle ditolak: sesi Firebase tidak valid atau akun bukan admin.');
        return null;
      }
      const ct = response.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return null;
      const v = await response.json();
      return VehicleFactory.create(v);
    } catch (error) {
      console.error('Error fetching vehicle by id:', error);
      return null;
    }
  }

  static async addVehicle(vehicle: Vehicle, extra: Record<string, any> = {}): Promise<string> {
    try {
      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...vehicle.toJSON(), ...extra }),
      });
      const ct = response.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return '';
      const data = await response.json();
      return data.id ? data.id.toString() : '';
    } catch (error) {
      console.error('Error adding vehicle:', error);
      return '';
    }
  }

  static async updateVehicle(id: string, vehicle: Partial<Vehicle>): Promise<void> {
    try {
      await fetch(`${this.apiUrl}/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(vehicle),
      });
    } catch (error) {
      console.error('Error updating vehicle:', error);
    }
  }

  static async deleteVehicle(id: string): Promise<void> {
    try {
      await fetch(`${this.apiUrl}/${id}`, {
        method: 'DELETE',
      });
    } catch (error) {
      console.error('Error deleting vehicle:', error);
      throw error;
    }
  }

  static async updateStatus(id: string, status: string): Promise<void> {
    await this.updateVehicle(id, { status } as any);
  }

  static async updateOdometer(id: string, km: number): Promise<void> {
    await this.updateVehicle(id, { currentKm: km } as any);
  }

  static async seedVehicles() {
    // Handled by server
  }
}

export class BookingService {
  private static apiUrl = '/api/transactions';

  static async createBooking(booking: Booking): Promise<string> {
    try {
      const payload = {
        ...booking.toJSON(),
        startDate: booking.startDate.toISOString(),
        endDate: booking.endDate.toISOString(),
      };

      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Failed to create booking: ${errText}`);
      }
      const ct = response.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return `tx-${Date.now()}`;
      const data = await response.json();
      return data.id ? data.id.toString() : `tx-${Date.now()}`;
    } catch (error) {
      console.error('Error creating booking:', error);
      throw error;
    }
  }

  static async getMyBookings(userId: string): Promise<Booking[]> {
    try {
      const url = userId === 'all' ? this.apiUrl : `${this.apiUrl}?userId=${userId}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch bookings');
      const ct = response.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return [];
      const data = await response.json();

      const filtered = userId === 'all' ? data : data.filter((b: any) => b.userId === userId);
      return filtered.map((b: any) => new Booking({
        id: b.id.toString(),
        ...b,
        startDate: new Date(b.startDate),
        endDate: new Date(b.endDate),
      }));
    } catch (error) {
      console.error('Error fetching bookings:', error);
      return [];
    }
  }

  static async updateBookingStatus(id: string, status: string): Promise<void> {
    try {
      await fetch(`${this.apiUrl}/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
    } catch (error) {
      console.error('Error updating booking status:', error);
    }
  }

  static async returnBooking(id: string, returnDetails: any): Promise<void> {
    try {
      await fetch(`${this.apiUrl}/${id}/return`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ returnDetails }),
      });
    } catch (error) {
      console.error('Error processing return:', error);
      throw error;
    }
  }
}

export class MaintenanceService {
  private static apiUrl = '/api/service-logs';

  static async getLogs(): Promise<any[]> {
    try {
      const response = await fetch(this.apiUrl);
      if (!response.ok) return [];
      const ct = response.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return [];
      return await response.json();
    } catch (error) {
      console.error(error);
      return [];
    }
  }

  static async addLog(log: any): Promise<void> {
    try {
      await fetch(this.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(log),
      });
    } catch (error) {
      console.error(error);
    }
  }
}

export class UserService {
  private static apiUrl = '/api/users';

  static async ensureUser(user: { uid: string; email: string; displayName: string; photoURL: string }): Promise<UserProfile | null> {
    const response = await fetch(`${this.apiUrl}/ensure`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Gagal menyimpan akun (${response.status})`);
    return new UserProfile({
      id: data.id,
      email: data.email,
      displayName: data.displayName,
      photoURL: data.photoURL,
      role: data.role,
      phoneNumber: data.phoneNumber || '',
      address: data.address || '',
      identityNo: data.identityNo || '',
      isKycVerified: Boolean(data.isKycVerified),
      kycVerification: data.kycVerification || null,
    });
  }

  static async getProfile(userId: string): Promise<UserProfile | null> {
    try {
      const response = await fetch(`${this.apiUrl}/${userId}`);
      if (!response.ok) return null;
      const ct = response.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return null;
      const data = await response.json();
      return new UserProfile({
        id: data.id,
        email: data.email,
        displayName: data.displayName,
        photoURL: data.photoURL,
        role: data.role,
        phoneNumber: data.phoneNumber || '',
        address: data.address || '',
        identityNo: data.identityNo || '',
        isKycVerified: Boolean(data.isKycVerified),
        kycVerification: data.kycVerification || null,
      });
    } catch (error) {
      console.error('Error fetching user profile:', error);
      return null;
    }
  }

  static async updateProfile(userId: string, profileData: Partial<UserProfile>): Promise<UserProfile | null> {
    try {
      const response = await fetch(`${this.apiUrl}/${userId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profileData),
      });
      const ct = response.headers.get('content-type') || '';
      if (!response.ok) {
        if (ct.includes('application/json')) {
          const err = await response.json();
          throw new Error(err.error || 'Failed to update profile');
        }
        throw new Error('Failed to update profile');
      }
      if (!ct.includes('application/json')) return null;
      const data = await response.json();
      return new UserProfile({
        id: data.id,
        email: data.email,
        displayName: data.displayName,
        photoURL: data.photoURL,
        role: data.role,
        phoneNumber: data.phoneNumber || '',
        address: data.address || '',
        identityNo: data.identityNo || '',
        isKycVerified: Boolean(data.isKycVerified),
        kycVerification: data.kycVerification || null,
      });
    } catch (error) {
      console.error('Error updating profile:', error);
      throw error;
    }
  }

  static async getAllUsers(): Promise<UserProfile[]> {
    try {
      const response = await fetch(this.apiUrl);
      if (!response.ok) return [];
      const ct = response.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return [];
      const data = await response.json();
      return data.map((u: any) => new UserProfile({
        id: u.id,
        email: u.email,
        displayName: u.displayName,
        photoURL: u.photoURL,
        role: u.role,
        phoneNumber: u.phoneNumber || '',
        address: u.address || '',
        identityNo: u.identityNo || '',
      }));
    } catch (error) {
      console.error('Error fetching all users:', error);
      return [];
    }
  }

  static async ensureProfile(userId: string, email: string, displayName?: string, photoURL?: string) {
    try {
      await fetch(`${this.apiUrl}/ensure`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: userId, email, displayName, photoURL }),
      });
    } catch (error) {
      console.error('Error ensuring user profile:', error);
    }
  }
}

export class RentalHistory {
  private transactions: Booking[] = [];

  constructor(transactions: Booking[]) {
    this.transactions = transactions;
  }

  getByCustomer(customerId: string): Booking[] {
    if (!customerId) return this.transactions;
    return this.transactions.filter(
      (t) => (t.userId && t.userId.toLowerCase().includes(customerId.toLowerCase())) ||
             (t.customerName && t.customerName.toLowerCase().includes(customerId.toLowerCase()))
    );
  }

  getByDate(dateStr: string): Booking[] {
    if (!dateStr) return this.transactions;
    return this.transactions.filter((t) => {
      if (!t.startDate) return false;
      try {
        const tDate = new Date(t.startDate).toISOString().split('T')[0];
        return tDate === dateStr;
      } catch (e) {
        return false;
      }
    });
  }

  getByVehiclePlate(plate: string, vehicles: Vehicle[]): Booking[] {
    if (!plate) return this.transactions;
    const matchingVehicles = vehicles.filter(
      (v) => v.plate && v.plate.toLowerCase().includes(plate.toLowerCase())
    );
    const matchingIds = matchingVehicles.map((v) => String(v.id));
    return this.transactions.filter((t) => matchingIds.includes(String(t.vehicleId)));
  }

  getTotalRecord(): number {
    return this.transactions.length;
  }
}
