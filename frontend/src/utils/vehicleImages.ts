import { ENV } from '../config/env';
import type { VehicleCategory } from '../types/domain';

export const CATEGORY_IMAGE_MAP: Record<VehicleCategory, string> = {
  CAR: '/images/car.svg',
  SUV: '/images/suv.svg',
  LUXURY: '/images/luxury.svg',
  ELECTRIC: '/images/ev.svg',
  EV: '/images/ev.svg',
  BIKE: '/images/bike.svg',
  SCOOTER: '/images/scooter.svg',
  VAN: '/images/van.svg',
  COMMERCIAL: '/images/commercial.svg',
  PICKUP: '/images/commercial.svg',
};

export function getVehicleGalleryImages(category: VehicleCategory, vehicleName: string): string[] {
  const primary = CATEGORY_IMAGE_MAP[category];
  return [
    primary,
    `/images/gallery-interior.svg?v=${encodeURIComponent(vehicleName)}`,
    `/images/gallery-cockpit.svg?v=${encodeURIComponent(vehicleName)}`,
  ];
}

export function vehicleImageUrl(url: string): string {
  return url.startsWith('/vehicles/') ? ENV.API_BASE_URL.replace(/\/$/, '') + url : url;
}
