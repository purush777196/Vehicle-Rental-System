import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { OwnerVehicleImagesPage } from '../dashboards/owner/OwnerVehicleImagesPage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';

describe('OwnerVehicleImagesPage', () => {
  beforeEach(() => {
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('VEHICLE_OWNER');
  });

  it('blocks unauthorized owner from managing another owner vehicle images', async () => {
    const repo = useMockRepository.getState();
    const otherVehicle = repo.vehicles.find((v) => v.ownerId !== repo.owners[0].id)!;

    render(
      <MemoryRouter initialEntries={[`/owner/vehicles/${otherVehicle.id}/images`]}>
        <Routes>
          <Route path="/owner/vehicles/:vehicleId/images" element={<OwnerVehicleImagesPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/unauthorized/i)).toBeInTheDocument();
  });

  it('validates file type and size and uploads valid images', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const repo = useMockRepository.getState();
    const ownVehicle = repo.vehicles.find((v) => v.ownerId === repo.owners[0].id)!;

    render(
      <MemoryRouter initialEntries={[`/owner/vehicles/${ownVehicle.id}/images`]}>
        <Routes>
          <Route path="/owner/vehicles/:vehicleId/images" element={<OwnerVehicleImagesPage />} />
        </Routes>
      </MemoryRouter>
    );

    const input = await screen.findByTestId('vehicle-images-input');
    const badFile = new File(['abc'], 'doc.pdf', { type: 'application/pdf' });
    await user.upload(input, badFile);
    expect(await screen.findByRole('alert')).toHaveTextContent(/only jpg, jpeg, png, and webp/i);

    const validImg = new File(['img'], 'front.webp', { type: 'image/webp' });
    await user.upload(input, validImg);
    expect(await screen.findByText('front.webp')).toBeInTheDocument();
  });
});
