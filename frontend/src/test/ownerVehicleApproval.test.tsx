import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { OwnerVehicleApprovalPage } from '../dashboards/owner/OwnerVehicleApprovalPage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { adminService } from '../services/adminService';
import { ownerService } from '../services/ownerService';

describe('OwnerVehicleApprovalPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('VEHICLE_OWNER');
  });

  it('displays Rejected state with rejection reason and no approve button', async () => {
    const repo = useMockRepository.getState();
    const ownVehicle = repo.vehicles.find((v) => v.ownerId === repo.owners[0].id)!;
    repo.updateVehicle(ownVehicle.id, {
      approvalStatus: 'REJECTED',
      approvalRejectionReason: 'Blurry RC document',
      approvalReviewedAt: '2026-12-20',
    });

    render(
      <MemoryRouter initialEntries={[`/owner/vehicles/${ownVehicle.id}/approval`]}>
        <Routes>
          <Route path="/owner/vehicles/:vehicleId/approval" element={<OwnerVehicleApprovalPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/vehicle rejected/i)).toBeInTheDocument();
    expect(screen.getByText(/blurry rc document/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /approve/i })).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: /resubmit for review/i }));
    expect(await screen.findByText(/pending admin review/i)).toBeInTheDocument();
    expect(screen.queryByText(/blurry rc/i)).not.toBeInTheDocument();
    const saved = await ownerService.getOwnerVehicleApprovalStatus('me', ownVehicle.id);
    expect(saved.approvalSubmittedAt).toBeTruthy();
    expect(saved.approvalReviewedAt).toBeUndefined();
    expect(saved.status).toBe('PENDING_APPROVAL');
    await expect(ownerService.resubmitVehicle(ownVehicle.id)).rejects.toThrow(/only rejected/i);
  });

  it('refreshes status when fresh API data is received', async () => {
    const user = userEvent.setup();
    const repo = useMockRepository.getState();
    const ownVehicle = repo.vehicles.find((v) => v.ownerId === repo.owners[0].id)!;
    repo.updateVehicle(ownVehicle.id, { approvalStatus: 'PENDING' });

    render(
      <MemoryRouter initialEntries={[`/owner/vehicles/${ownVehicle.id}/approval`]}>
        <Routes>
          <Route path="/owner/vehicles/:vehicleId/approval" element={<OwnerVehicleApprovalPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/pending admin review/i)).toBeInTheDocument();

    repo.updateVehicle(ownVehicle.id, { approvalStatus: 'UNDER_REVIEW', approvalSubmittedAt: undefined });
    await user.click(screen.getByRole('button', { name: /refresh/i }));
    expect(await screen.findByRole('heading', { name: 'Under Review' })).toBeInTheDocument();
    expect(screen.getByText('No submission date recorded')).toBeInTheDocument();
    expect(repo.checkVehicleAvailability(ownVehicle.id, '2030-01-01', '2030-01-02').available).toBe(false);
    await expect(adminService.approveVehicle(ownVehicle.id, 'APPROVED')).rejects.toThrow(/administrator/i);
    repo.updateVehicle(ownVehicle.id, { approvalStatus: 'APPROVED' });
    await user.click(screen.getByRole('button', { name: /refresh/i }));

    expect(await screen.findByText(/vehicle approved/i)).toBeInTheDocument();
  });

  it('shows error state and retries', async () => {
    const user = userEvent.setup();
    const repo = useMockRepository.getState();
    const ownVehicle = repo.vehicles.find((v) => v.ownerId === repo.owners[0].id)!;
    const spy = vi
      .spyOn(ownerService, 'getOwnerVehicleApprovalStatus')
      .mockRejectedValueOnce(new Error('Network down'));

    render(
      <MemoryRouter initialEntries={[`/owner/vehicles/${ownVehicle.id}/approval`]}>
        <Routes>
          <Route path="/owner/vehicles/:vehicleId/approval" element={<OwnerVehicleApprovalPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/unable to load approval status/i)).toBeInTheDocument();
    spy.mockRestore();

    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByText(/approval —/i)).toBeInTheDocument();
  });
});
