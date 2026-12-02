import { Vehicle } from './models';

export interface Filterable {
  filterByType(type: string): Vehicle[];
  filterByPriceRange(min: number, max: number): Vehicle[];
  sortByRate(ascending: boolean): Vehicle[];
}

export class FleetCatalog {
  private vehicles: Vehicle[] = [];

  constructor(vehicles: Vehicle[] = []) {
    this.vehicles = vehicles;
  }

  addVehicle(v: Vehicle): void {
    this.vehicles.push(v);
  }

  removeVehicle(vehicleId: string): boolean {
    const len = this.vehicles.length;
    this.vehicles = this.vehicles.filter((v) => v.id !== vehicleId);
    return this.vehicles.length < len;
  }

  findById(vehicleId: string): Vehicle | null {
    return this.vehicles.find((v) => v.id === vehicleId) || null;
  }

  getAvailableVehicles(): Vehicle[] {
    return this.vehicles.filter((v) => v.status === 'AVAILABLE');
  }

  updateVehicleStatus(vehicleId: string, status: 'AVAILABLE' | 'RENTED' | 'MAINTENANCE'): void {
    const v = this.findById(vehicleId);
    if (v) {
      v.status = status;
    }
  }

  getTotalFleetSize(): number {
    return this.vehicles.length;
  }

  getAll(): Vehicle[] {
    return this.vehicles;
  }
}

export class FilterCriteria {
  type: string | null = null;
  minRate: number | null = null;
  maxRate: number | null = null;
  availableOnly: boolean = false;

  constructor(data?: Partial<FilterCriteria>) {
    if (data) {
      Object.assign(this, data);
    }
  }

  matches(v: Vehicle): boolean {
    if (this.type && this.type !== 'All' && v.type?.toLowerCase() !== this.type.toLowerCase()) {
      return false;
    }
    if (this.minRate !== null && this.minRate !== undefined && v.dailyRate < this.minRate) {
      return false;
    }
    if (this.maxRate !== null && this.maxRate !== undefined && v.dailyRate > this.maxRate) {
      return false;
    }
    if (this.availableOnly && v.status !== 'AVAILABLE') {
      return false;
    }
    return true;
  }
}

export class FilterService implements Filterable {
  private catalog: FleetCatalog;

  constructor(catalog: FleetCatalog) {
    this.catalog = catalog;
  }

  filterByType(type: string): Vehicle[] {
    if (!type || type === 'All') return this.catalog.getAll();
    return this.catalog.getAll().filter((v) => v.type?.toLowerCase() === type.toLowerCase());
  }

  filterByPriceRange(min: number, max: number): Vehicle[] {
    return this.catalog.getAll().filter((v) => v.dailyRate >= min && v.dailyRate <= max);
  }

  sortByRate(ascending: boolean = true): Vehicle[] {
    return [...this.catalog.getAll()].sort((a, b) => {
      return ascending ? a.dailyRate - b.dailyRate : b.dailyRate - a.dailyRate;
    });
  }

  applyFilters(criteria: FilterCriteria): Vehicle[] {
    return this.catalog.getAll().filter((v) => criteria.matches(v));
  }
}
