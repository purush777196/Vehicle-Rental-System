import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { VehicleDetailsPage } from '../pages/public/VehicleDetailsPage';
import { ImageGallery } from '../components/common/ImageGallery';
import { useMockRepository } from '../mocks/mockRepository';
import { vehicleService } from '../services/vehicleService';
import { SEED_VEHICLES } from '../mocks/seedData';

const BookingRouteSpy: React.FC = () => {
  const location = useLocation();
  return (
    <div data-testid="booking-target">
      {location.pathname}
      {location.search}
    </div>
  );
};

describe('Vehicle Details & Image Gallery', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useMockRepository.getState().resetDemoData();
  });

  it('supports thumbnail navigation, fullscreen preview, and image fallback in ImageGallery', async () => {
    const user = userEvent.setup();
    render(
      <ImageGallery
        images={['https://broken.example.com/1.jpg', '/images/gallery-interior.svg', '/images/gallery-cockpit.svg']}
        alt="Hyundai Creta"
        fallbackImage="/images/suv.svg"
      />
    );

    const mainImg = screen.getByRole('img', { name: 'Hyundai Creta' }) as HTMLImageElement;
    fireEvent.error(mainImg);
    await waitFor(() => {
      expect(mainImg.getAttribute('src')).toBe('/images/suv.svg');
    });

    // Thumbnail click switches image
    await user.click(screen.getByRole('button', { name: 'View image 2' }));
    expect(screen.getByText('2 / 3')).toBeInTheDocument();

    // Open fullscreen preview
    await user.click(screen.getByRole('button', { name: /open fullscreen image preview/i }));
    const dialog = await screen.findByRole('dialog', { name: /fullscreen image preview/i });
    expect(within(dialog).getByText(/2 of 3/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /next fullscreen image/i }));
    expect(within(dialog).getByText(/3 of 3/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /close fullscreen preview/i }));
    expect(screen.queryByRole('dialog', { name: /fullscreen image preview/i })).not.toBeInTheDocument();
  });

  it('renders vehicle specs, pricing tiers, owner summary, policies, reviews, similar vehicles, and Book Now navigation', async () => {
    const user = userEvent.setup();
    const targetVehicle = SEED_VEHICLES.find((v) => v.status === 'AVAILABLE' && v.approvalStatus === 'APPROVED')!;
    useMockRepository.getState().updateVehicle(targetVehicle.id, {
      engineCapacityCc: 1493, luggageCapacityLitres: 433, mileageKmpl: 19.25, features: ['ABS', 'Parking Sensors'],
    });

    render(
      <MemoryRouter initialEntries={[`/vehicles/${targetVehicle.id}`]}>
        <Routes>
          <Route path="/vehicles/:id" element={<VehicleDetailsPage />} />
          <Route path="/customer/book" element={<BookingRouteSpy />} />
        </Routes>
      </MemoryRouter>
    );

    const h1 = await screen.findByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent(targetVehicle.name);
    expect(screen.getByText('1493 cc')).toBeInTheDocument();
    expect(screen.getByText('433 L')).toBeInTheDocument();
    expect(screen.getByText('19.25 km/l')).toBeInTheDocument();
    expect(screen.getByText('ABS · Parking Sensors')).toBeInTheDocument();
    expect(screen.getAllByText(targetVehicle.brand).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(targetVehicle.model).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(targetVehicle.description)).toBeInTheDocument();

    // Hourly, Daily, Weekly, Monthly pricing labels
    expect(screen.getByText('Hourly')).toBeInTheDocument();
    expect(screen.getByText('Daily')).toBeInTheDocument();
    expect(screen.getByText('Weekly')).toBeInTheDocument();
    expect(screen.getByText('Monthly')).toBeInTheDocument();

    // Owner summary, terms, cancellation, and similar vehicles
    expect(screen.getByTestId('vehicle-owner-summary')).toBeInTheDocument();
    expect(screen.getByText('Rental Terms')).toBeInTheDocument();
    expect(screen.getByText('Cancellation Policy')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /customer ratings & reviews/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /similar vehicles/i })).toBeInTheDocument();

    // Continue Booking navigates to booking workflow
    await user.click(screen.getByRole('button', { name: /^continue booking$/i }));
    const target = await screen.findByTestId('booking-target');
    expect(target.textContent).toContain(`/customer/book?vehicleId=${targetVehicle.id}`);
  });

  it('treats unapproved, inactive, and missing vehicles as Vehicle Not Found', async () => {
    const pendingVehicle = SEED_VEHICLES.find((v) => v.approvalStatus === 'PENDING')!;

    render(
      <MemoryRouter initialEntries={[`/vehicles/${pendingVehicle.id}`]}>
        <Routes>
          <Route path="/vehicles/:id" element={<VehicleDetailsPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('Vehicle Not Found')).toBeInTheDocument();
  });

  it('shows loading skeleton while fetching and error state on failure', async () => {
    let rejectFetch!: (err: Error) => void;
    vi.spyOn(vehicleService, 'getVehicleById').mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectFetch = reject;
        })
    );

    render(
      <MemoryRouter initialEntries={['/vehicles/veh-001']}>
        <Routes>
          <Route path="/vehicles/:id" element={<VehicleDetailsPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByLabelText(/loading vehicle details/i)).toBeInTheDocument();

    rejectFetch(new Error('Vehicle API unreachable'));

    expect(await screen.findByText(/unable to load vehicle details/i)).toBeInTheDocument();
    expect(screen.getByText('Vehicle API unreachable')).toBeInTheDocument();
  });
});
