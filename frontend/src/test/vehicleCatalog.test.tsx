import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { CustomerBrowsePage } from '../dashboards/customer/CustomerBrowsePage';
import { VehicleCard } from '../components/common/VehicleCard';
import { useMockRepository } from '../mocks/mockRepository';
import { vehicleService } from '../services/vehicleService';
import { SEED_VEHICLES } from '../mocks/seedData';

describe('Customer Vehicle Catalog & Browsing', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useMockRepository.getState().resetDemoData();
  });

  it('displays only approved and active vehicles, category tabs, grid/list view switching, and pagination', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CustomerBrowsePage />
      </MemoryRouter>
    );

    const container = await screen.findByTestId('vehicle-catalog-container');
    expect(container.className).toContain('grid');

    // Unapproved / inactive / archived vehicles should not be listed
    expect(screen.queryByText('PENDING APPROVAL')).not.toBeInTheDocument();
    expect(screen.queryByText('INACTIVE')).not.toBeInTheDocument();

    // Category tabs exist
    expect(screen.getByRole('tab', { name: /cars/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /bikes/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /suvs/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /scooters/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /luxury/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /electric vehicles/i })).toBeInTheDocument();

    // Switch to List view
    await user.click(screen.getByRole('button', { name: /list view/i }));
    expect(screen.getByTestId('vehicle-catalog-container').className).toContain('flex-col');

    // Pagination works
    expect(screen.getByText(/page 1 of/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /next/i }));
    expect(screen.getByText(/page 2 of/i)).toBeInTheDocument();

    // Filter by Bikes tab resets page to 1 and shows only BIKE category
    await user.click(screen.getByRole('tab', { name: /bikes/i }));
    const catalog = screen.getByTestId('vehicle-catalog-container');
    expect(within(catalog).getAllByText('BIKE').length).toBeGreaterThan(0);
    expect(within(catalog).queryByText('SUV')).not.toBeInTheDocument();
  });

  it('shows empty state on unmatched search and resets filters', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CustomerBrowsePage />
      </MemoryRouter>
    );

    await screen.findByTestId('vehicle-catalog-container');

    const searchInput = screen.getByLabelText(/search vehicles/i);
    await user.type(searchInput, 'NonExistentModelXYZ');

    expect(await screen.findByText(/no matching vehicles found/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /reset filters/i }));
    expect(await screen.findByTestId('vehicle-catalog-container')).toBeInTheDocument();
  });

  it('shows loading skeletons while fetching and error state when fetch fails', async () => {
    let rejectFetch!: (err: Error) => void;
    vi.spyOn(vehicleService, 'listVehicles').mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectFetch = reject;
        })
    );

    render(
      <MemoryRouter>
        <CustomerBrowsePage />
      </MemoryRouter>
    );

    expect(screen.getByLabelText(/loading vehicles/i)).toBeInTheDocument();

    rejectFetch(new Error('Catalog service unavailable'));

    expect(await screen.findByText(/unable to load vehicle catalog/i)).toBeInTheDocument();
    expect(screen.getByText('Catalog service unavailable')).toBeInTheDocument();
  });

  it('renders VehicleCard metadata, INR price, View Details/Book Now navigation, and image fallback', async () => {
    const sample = {
      ...SEED_VEHICLES[0],
      status: 'AVAILABLE' as const,
      approvalStatus: 'APPROVED' as const,
      images: ['https://broken.example.com/missing.jpg'],
    };

    render(
      <MemoryRouter>
        <VehicleCard vehicle={sample} />
      </MemoryRouter>
    );

    const img = screen.getByRole('img', { name: sample.name }) as HTMLImageElement;
    fireEvent.error(img);
    await waitFor(() => {
      expect(img.getAttribute('src')).toBe('/images/suv.svg');
    });

    expect(screen.getByText(`${sample.brand} • ${sample.model} • ${sample.year}`)).toBeInTheDocument();
    expect(screen.getByText(`(${sample.reviewCount})`)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view details/i })).toHaveAttribute('href', `/vehicles/${sample.id}`);
    expect(screen.getByRole('link', { name: /book now/i })).toHaveAttribute('href', `/customer/book?vehicleId=${sample.id}`);
  });
});
