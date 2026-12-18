import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { CustomerBrowsePage } from '../dashboards/customer/CustomerBrowsePage';
import { useMockRepository } from '../mocks/mockRepository';
import { matchesVehicleSearch } from '../services/vehicleService';
import { SEED_VEHICLES } from '../mocks/seedData';

const LocationDisplay: React.FC = () => {
  const location = useLocation();
  return <div data-testid="location-search">{location.search}</div>;
};

describe('Advanced Vehicle Search', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useMockRepository.getState().resetDemoData();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('matches brand, model, name, category, pickup location, and city case-insensitively and partially', () => {
    const sample = SEED_VEHICLES[0]; // Hyundai Creta SX(O), SUV, Indiranagar Hub, Bengaluru
    expect(matchesVehicleSearch(sample, 'hyun')).toBe(true);
    expect(matchesVehicleSearch(sample, 'CRETA')).toBe(true);
    expect(matchesVehicleSearch(sample, 'suv')).toBe(true);
    expect(matchesVehicleSearch(sample, 'indiranagar')).toBe(true);
    expect(matchesVehicleSearch(sample, 'bengal')).toBe(true);
    expect(matchesVehicleSearch(sample, 'creta bengaluru')).toBe(true);
    expect(matchesVehicleSearch(sample, 'nonexistent-xyz')).toBe(false);
  });

  it('debounces search by 300ms, updates matching count, and preserves query in URL params', async () => {
    vi.useFakeTimers();

    render(
      <MemoryRouter initialEntries={['/customer/browse']}>
        <CustomerBrowsePage />
        <LocationDisplay />
      </MemoryRouter>
    );

    // Flush initial effect
    await act(async () => {
      await vi.runAllTimersAsync();
    });

    const countEl = screen.getByTestId('matching-vehicle-count');
    const initialCountText = countEl.textContent || '';

    const searchInput = screen.getByLabelText(/search vehicles/i);
    fireEvent.change(searchInput, { target: { value: 'creta' } });

    // Before 300ms, debounced query has not updated URL yet
    expect(screen.getByTestId('location-search')).toHaveTextContent('');
    expect(screen.getByTestId('matching-vehicle-count').textContent).toBe(initialCountText);

    // Advance 300ms debounce timer
    await act(async () => {
      await vi.advanceTimersByTimeAsync(350);
    });

    expect(screen.getByTestId('location-search')).toHaveTextContent('?q=creta');
    expect(screen.getByTestId('matching-vehicle-count')).toHaveTextContent(/matching vehicle/i);
    expect(screen.getByTestId('matching-vehicle-count')).toHaveTextContent(/for "creta"/i);
  });

  it('shows autocomplete suggestions, records recent search history, and clears search cleanly', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/customer/browse']}>
        <CustomerBrowsePage />
        <LocationDisplay />
      </MemoryRouter>
    );

    await screen.findByTestId('vehicle-catalog-container');

    const searchInput = screen.getByLabelText(/search vehicles/i);
    await user.click(searchInput);
    await user.type(searchInput, 'Hyun');

    const listbox = await screen.findByRole('listbox', { name: /search suggestions/i });
    expect(listbox).toBeInTheDocument();

    const hyundaiOption = screen.getByRole('option', { name: /hyundai brand/i });
    await user.click(hyundaiOption);

    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('?q=Hyundai');
    });

    // Recent search history chip should be visible
    expect(screen.getByText(/recent searches:/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hyundai' })).toBeInTheDocument();

    // Clear search button resets query and URL
    await user.click(screen.getByRole('button', { name: /clear search/i }));
    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('');
    });
  });

  it('displays helpful suggestions on no-results and restores query from initial URL params with pagination', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/customer/browse?q=NoMatchXYZ']}>
        <CustomerBrowsePage />
        <LocationDisplay />
      </MemoryRouter>
    );

    expect(await screen.findByText(/no matching vehicles found/i)).toBeInTheDocument();
    expect(screen.getByTestId('matching-vehicle-count')).toHaveTextContent(/0 matching vehicles/i);

    // Click helpful suggestion
    await user.click(screen.getByRole('button', { name: 'SUV' }));

    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('?q=SUV');
      expect(screen.getByTestId('vehicle-catalog-container')).toBeInTheDocument();
    });
  });
});
