import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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

    await user.upload(input, new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/5 MB/);

    const validImg = new File(['img'], 'front.webp', { type: 'image/webp' });
    const rear = new File(['second'], 'rear.jpg', { type: 'image/jpeg' });
    await user.upload(input, [validImg, rear]);
    expect(await screen.findByText('front.webp')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Set rear.jpg as primary' }));
    await user.click(screen.getByRole('button', { name: 'Remove front.webp' }));
    await user.click(screen.getByRole('button', { name: 'Save Gallery' }));
    await waitFor(() => {
      const saved = useMockRepository.getState().vehicles.find(v => v.id === ownVehicle.id)!;
      expect(saved.images[0]).toMatch(/^data:image\/jpeg/);
      expect(saved.images.slice(1)).toEqual(ownVehicle.images);
    });
  });
});
