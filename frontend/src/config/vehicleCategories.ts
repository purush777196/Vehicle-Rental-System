import type { VehicleCategory } from '../types/domain';

export interface VehicleCategoryMeta {
  value: VehicleCategory;
  label: string;
  description: string;
  iconName: 'Car' | 'Bike' | 'Zap' | 'Truck' | 'Crown' | 'Bus';
}

export const VEHICLE_CATEGORIES: VehicleCategoryMeta[] = [
  { value: 'CAR', label: 'Car / Sedan', description: 'Everyday hatchbacks and sedans', iconName: 'Car' },
  { value: 'SUV', label: 'SUV', description: 'Spacious utility vehicles for family trips', iconName: 'Car' },
  { value: 'LUXURY', label: 'Luxury', description: 'Premium and executive vehicles', iconName: 'Crown' },
  { value: 'EV', label: 'Electric (EV)', description: 'Zero-emission electric vehicles', iconName: 'Zap' },
  { value: 'BIKE', label: 'Motorcycle', description: 'Geared and touring two-wheelers', iconName: 'Bike' },
  { value: 'SCOOTER', label: 'Scooter', description: 'City commuter automatic scooters', iconName: 'Bike' },
  { value: 'VAN', label: 'Van / MPV', description: 'Multi-passenger vans and shuttles', iconName: 'Bus' },
  { value: 'PICKUP', label: 'Pickup', description: 'Utility pickup trucks', iconName: 'Truck' },
];

export const VEHICLE_CATEGORY_VALUES: VehicleCategory[] = VEHICLE_CATEGORIES.map((c) => c.value);

export function getVehicleCategoryMeta(category: VehicleCategory): VehicleCategoryMeta {
  return (
    VEHICLE_CATEGORIES.find((c) => c.value === category) ?? VEHICLE_CATEGORIES[0]
  );
}

export function getVehicleCategoryLabel(category: VehicleCategory): string {
  return getVehicleCategoryMeta(category).label;
}

export function isValidVehicleCategory(value: string): value is VehicleCategory {
  return VEHICLE_CATEGORY_VALUES.includes(value as VehicleCategory);
}
