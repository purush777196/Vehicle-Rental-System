import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  VEHICLE_CATEGORIES,
  getVehicleCategoryLabel,
  isValidVehicleCategory,
} from '../config/vehicleCategories';
import { VehicleCategoryBadge } from '../components/common/VehicleCategoryBadge';

describe('Vehicle categories config & badge', () => {
  it('provides consistent categories with valid validation helper', () => {
    expect(VEHICLE_CATEGORIES.length).toBeGreaterThanOrEqual(8);
    expect(isValidVehicleCategory('SUV')).toBe(true);
    expect(isValidVehicleCategory('EV')).toBe(true);
    expect(isValidVehicleCategory('UNKNOWN')).toBe(false);
    expect(getVehicleCategoryLabel('EV')).toBe('Electric (EV)');
  });

  it('renders VehicleCategoryBadge with label and icon', () => {
    render(<VehicleCategoryBadge category="LUXURY" />);
    expect(screen.getByText('Luxury')).toBeInTheDocument();
  });
});
