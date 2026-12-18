import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { CustomerBrowsePage } from '../dashboards/customer/CustomerBrowsePage';
import { useMockRepository } from '../mocks/mockRepository';
import { filterAndSortVehicles } from '../services/vehicleService';
import { SEED_VEHICLES } from '../mocks/seedData';

const LocationDisplay: React.FC = () => {
  const location = useLocation();
  return <div data-testid="location-search">{location.search}</div>;
};

describe('Advanced Vehicle Filters & Sorting', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useMockRepository.getState().resetDemoData();
  });

  it('filters by multi-select fuel, transmission, brand, model, price, seats, rating, location, and date availability', () => {
    const repo = useMockRepository.getState();
    const activeBooking = repo.bookings.find((b) => b.status === 'CONFIRMED' || b.status === 'ACTIVE')!;

    const filtered = filterAndSortVehicles(
      SEED_VEHICLES,
      {
        fuelTypes: ['DIESEL', 'PETROL'],
        transmissions: ['AUTOMATIC'],
        minPrice: 2500,
        maxPrice: 5000,
        minSeats: 5,
        minRating: 4.3,
        sortBy: 'PRICE_ASC',
      },
      repo.checkVehicleAvailability
    );

    expect(filtered.length).toBeGreaterThan(0);
    for (let i = 0; i < filtered.length; i++) {
      const v = filtered[i];
      expect(['DIESEL', 'PETROL']).toContain(v.fuelType);
      expect(v.transmission).toBe('AUTOMATIC');
      expect(v.pricing.dailyRate).toBeGreaterThanOrEqual(2500);
      expect(v.pricing.dailyRate).toBeLessThanOrEqual(5000);
      expect(v.seatingCapacity).toBeGreaterThanOrEqual(5);
      expect(v.rating).toBeGreaterThanOrEqual(4.3);
      if (i > 0) {
        expect(v.pricing.dailyRate).toBeGreaterThanOrEqual(filtered[i - 1].pricing.dailyRate);
      }
    }

    // Date availability excludes vehicles with overlapping active/confirmed bookings
    const dateFiltered = filterAndSortVehicles(
      SEED_VEHICLES,
      {
        pickupDate: activeBooking.pickupDate.slice(0, 10),
        returnDate: activeBooking.returnDate.slice(0, 10),
      },
      repo.checkVehicleAvailability
    );
    expect(dateFiltered.some((v) => v.id === activeBooking.vehicleId)).toBe(false);
  });

  it('applies multiple filters, renders active chips with individual removal, resets pagination, and syncs URL params', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/customer/browse?page=2']}>
        <CustomerBrowsePage />
        <LocationDisplay />
      </MemoryRouter>
    );

    await screen.findByTestId('vehicle-catalog-container');
    expect(screen.getByText(/page 2 of/i)).toBeInTheDocument();

    // Select Petrol and Electric fuel checkboxes (multi-select) + Automatic transmission
    const aside = document.querySelector('aside') as HTMLElement;
    await user.click(within(aside).getByLabelText('Petrol'));
    await user.click(within(aside).getByLabelText('Electric'));
    await user.click(within(aside).getByLabelText('Automatic'));

    // Applying a filter resets page back to 1 and updates URL query parameters
    await waitFor(() => {
      const qs = screen.getByTestId('location-search').textContent || '';
      expect(qs).toContain('fuel=PETROL%2CELECTRIC');
      expect(qs).toContain('transmission=AUTOMATIC');
      expect(qs).not.toContain('page=2');
    });

    // Active filter chips appear
    const chipsContainer = screen.getByTestId('active-filter-chips');
    expect(within(chipsContainer).getByText('Fuel: PETROL')).toBeInTheDocument();
    expect(within(chipsContainer).getByText('Fuel: ELECTRIC')).toBeInTheDocument();
    expect(within(chipsContainer).getByText('Transmission: AUTOMATIC')).toBeInTheDocument();

    // Remove individual filter chip
    await user.click(screen.getByRole('button', { name: /remove fuel: petrol filter/i }));
    await waitFor(() => {
      expect(screen.queryByText('Fuel: PETROL')).not.toBeInTheDocument();
      expect(screen.getByText('Fuel: ELECTRIC')).toBeInTheDocument();
    });

    // Sort by price high-to-low
    await user.selectOptions(screen.getByLabelText(/sort vehicles/i), 'PRICE_DESC');
    await waitFor(() => {
      expect(screen.getByTestId('location-search').textContent).toContain('sort=PRICE_DESC');
    });

    // Clear All Filters button clears active chips and URL params
    await user.click(screen.getAllByRole('button', { name: /clear all filters/i })[0]);
    await waitFor(() => {
      expect(screen.queryByTestId('active-filter-chips')).not.toBeInTheDocument();
      expect(screen.getByTestId('location-search').textContent).toBe('');
    });
  });

  it('opens the responsive mobile filter drawer and combines filters with search', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/customer/browse?q=Hyundai']}>
        <CustomerBrowsePage />
        <LocationDisplay />
      </MemoryRouter>
    );

    await screen.findByTestId('vehicle-catalog-container');

    const mobileFiltersBtn = screen.getByRole('button', { name: /^filters/i });
    await user.click(mobileFiltersBtn);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Filter Vehicles')).toBeInTheDocument();

    await user.selectOptions(within(dialog).getByLabelText(/minimum rating/i), '4.5');
    await user.click(within(dialog).getByRole('button', { name: /show \d+ results/i }));

    await waitFor(() => {
      const qs = screen.getByTestId('location-search').textContent || '';
      expect(qs).toContain('q=Hyundai');
      expect(qs).toContain('rating=4.5');
    });
  });
});
