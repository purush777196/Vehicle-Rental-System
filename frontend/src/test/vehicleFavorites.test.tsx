import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { CustomerFavoritesPage } from '../dashboards/customer/CustomerFavoritesPage';
import { CustomerBrowsePage } from '../dashboards/customer/CustomerBrowsePage';
import { CustomerOverviewPage } from '../dashboards/customer/CustomerOverviewPage';
import { VehicleDetailsPage } from '../pages/public/VehicleDetailsPage';
import { useMockRepository } from '../mocks/mockRepository';
import { favoriteService } from '../services/favoriteService';
import { toast } from 'sonner';

const PathDisplay: React.FC = () => {
  const location = useLocation();
  return <div data-testid="current-path">{location.pathname}</div>;
};

describe('Favorite Vehicles & Wishlist Management', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useMockRepository.getState().resetDemoData();
  });

  it('prevents duplicate favorites and persists across repository state', async () => {
    await favoriteService.addFavorite('veh-001');
    await favoriteService.addFavorite('veh-001');
    await favoriteService.addFavorite('veh-002');

    const ids = useMockRepository.getState().favoriteVehicleIds;
    expect(ids.filter((id) => id === 'veh-001')).toHaveLength(1);
    expect(ids[0]).toBe('veh-002'); // Most recently added first

    const persisted = localStorage.getItem('drivesphere-demo-repo-v1') || '';
    expect(persisted).toContain('veh-002');
  });

  it('renders CustomerFavoritesPage with total count, search, category filter, sorting, and removal toast', async () => {
    const user = userEvent.setup();
    const toastSpy = vi.spyOn(toast, 'success');

    render(
      <MemoryRouter initialEntries={['/customer/favorites']}>
        <Routes>
          <Route path="/customer/favorites" element={<CustomerFavoritesPage />} />
          <Route path="/customer/browse" element={<PathDisplay />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByTestId('favorites-total-count')).toHaveTextContent('3 Saved Vehicles');
    const grid = screen.getByTestId('favorites-grid');
    expect(within(grid).getAllByRole('link', { name: /view details/i })).toHaveLength(3);
    expect(within(grid).getAllByRole('link', { name: /book now/i }).length).toBeGreaterThanOrEqual(1);

    // Search within favorites
    const searchInput = screen.getByLabelText(/search favorites/i);
    await user.type(searchInput, 'Creta');
    expect(within(screen.getByTestId('favorites-grid')).getAllByRole('link', { name: /view details/i })).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: /clear favorites search/i }));

    // Category filter
    await user.selectOptions(screen.getByLabelText(/filter favorites by category/i), 'ELECTRIC');
    expect(within(screen.getByTestId('favorites-grid')).getAllByRole('link', { name: /view details/i })).toHaveLength(1);
    await user.selectOptions(screen.getByLabelText(/filter favorites by category/i), 'ALL');

    // Sort by price low-to-high and recently added
    await user.selectOptions(screen.getByLabelText(/sort favorites/i), 'PRICE_ASC');
    await user.selectOptions(screen.getByLabelText(/sort favorites/i), 'RECENT');

    // Remove one favorite via heart icon
    const removeButtons = screen.getAllByRole('button', { name: /remove from favorites/i });
    await user.click(removeButtons[0]);

    await waitFor(() => {
      expect(screen.getByTestId('favorites-total-count')).toHaveTextContent('2 Saved Vehicles');
      expect(toastSpy).toHaveBeenCalledWith(expect.stringMatching(/removed .* from favorites/i));
    });
  });

  it('shows empty wishlist state with Browse Vehicles navigation when no favorites exist', async () => {
    const user = userEvent.setup();
    useMockRepository.getState().setFavoriteVehicleIds([]);

    render(
      <MemoryRouter initialEntries={['/customer/favorites']}>
        <Routes>
          <Route path="/customer/favorites" element={<CustomerFavoritesPage />} />
          <Route path="/customer/browse" element={<PathDisplay />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Your wishlist is empty')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /browse vehicles/i }));
    expect(await screen.findByTestId('current-path')).toHaveTextContent('/customer/browse');
  });

  it('synchronizes favorite status across catalog, vehicle details, wishlist, and dashboard summary', async () => {
    const user = userEvent.setup();
    useMockRepository.getState().setFavoriteVehicleIds([]);

    // 1. Add favorite from VehicleDetailsPage
    const { unmount: unmountDetails } = render(
      <MemoryRouter initialEntries={['/vehicles/veh-001']}>
        <Routes>
          <Route path="/vehicles/:id" element={<VehicleDetailsPage />} />
        </Routes>
      </MemoryRouter>
    );

    await user.click(await screen.findByRole('button', { name: /^favorite$/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^saved$/i })).toBeInTheDocument();
    });
    unmountDetails();

    // 2. Verify catalog reflects favorited status for veh-001
    const { unmount: unmountCatalog } = render(
      <MemoryRouter initialEntries={['/customer/browse?q=Hyundai%20Creta']}>
        <CustomerBrowsePage />
      </MemoryRouter>
    );
    await screen.findByTestId('vehicle-catalog-container');
    expect(screen.getAllByRole('button', { name: /remove from favorites/i }).length).toBeGreaterThanOrEqual(1);
    unmountCatalog();

    // 3. Verify CustomerOverviewPage favorites summary updates dynamically
    const { unmount: unmountOverview } = render(
      <MemoryRouter>
        <CustomerOverviewPage />
      </MemoryRouter>
    );
    expect(screen.getByTestId('dashboard-favorites-summary')).toHaveTextContent('1 Favorite Vehicle');
    unmountOverview();

    // 4. Verify Wishlist displays the favorited vehicle
    render(
      <MemoryRouter>
        <CustomerFavoritesPage />
      </MemoryRouter>
    );
    expect(screen.getByTestId('favorites-total-count')).toHaveTextContent('1 Saved Vehicle');
    expect(screen.getByText('Hyundai Creta SX(O)')).toBeInTheDocument();
  });
});
