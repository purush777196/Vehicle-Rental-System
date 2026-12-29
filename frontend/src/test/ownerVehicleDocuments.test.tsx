import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useAppStore } from '../store/appStore';
import { useMockRepository } from '../mocks/mockRepository';
import { OwnerVehicleDocumentsPage } from '../dashboards/owner/OwnerVehicleDocumentsPage';

function show(id: string) {
  render(<MemoryRouter initialEntries={[`/owner/vehicles/${id}/documents`]}>
    <Routes><Route path="/owner/vehicles/:vehicleId/documents" element={<OwnerVehicleDocumentsPage />} /></Routes>
  </MemoryRouter>);
}

describe('Private vehicle documents', () => {
  beforeEach(() => {
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('VEHICLE_OWNER');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('rejects another owner’s vehicle', () => {
    const { vehicles, owners } = useMockRepository.getState();
    show(vehicles.find(v => v.ownerId !== owners[0].id)!.id);
    expect(screen.getByText(/unauthorized/i)).toBeInTheDocument();
  });

  it('uploads, previews and replaces an RC with an expiry date', async () => {
    const user = userEvent.setup();
    const { vehicles, owners } = useMockRepository.getState();
    const revoke = vi.fn();
    class PreviewURL extends URL {
      static createObjectURL = () => 'blob:preview';
      static revokeObjectURL = revoke;
    }
    vi.stubGlobal('URL', PreviewURL);
    show(vehicles.find(v => v.ownerId === owners[0].id)!.id);
    const input = await screen.findByLabelText('RC file');
    expect(screen.getByLabelText('PUC file')).toBeInTheDocument();
    expect(screen.getByLabelText('Insurance file')).toBeInTheDocument();
    await user.upload(input, new File(['img'], 'original.jpg', { type: 'image/jpeg' }));
    await user.type(screen.getByLabelText('RC expiry date'), '2035-01-01');
    await user.click(screen.getByRole('button', { name: 'Upload RC' }));
    expect(await screen.findByText('original.jpg')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Preview saved RC' }));
    expect(await screen.findByAltText('RC preview')).toHaveAttribute('src', 'blob:preview');
    await user.keyboard('{Escape}');
    expect(revoke).toHaveBeenCalledWith('blob:preview');
    await user.upload(screen.getByLabelText('RC file'), new File(['pdf'], 'replacement.pdf', { type: 'application/pdf' }));
    await user.click(screen.getByRole('button', { name: 'Replace RC' }));
    expect(await screen.findByText('replacement.pdf')).toBeInTheDocument();
    expect(screen.getByText('PENDING')).toBeInTheDocument();
    expect(screen.queryByText('original.jpg')).not.toBeInTheDocument();
  });
});
