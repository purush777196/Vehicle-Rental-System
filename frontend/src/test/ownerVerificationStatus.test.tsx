import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { OwnerVerificationStatusPage } from '../dashboards/owner/OwnerVerificationStatusPage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { ownerService } from '../services/ownerService';

describe('OwnerVerificationStatusPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('VEHICLE_OWNER');
  });

  it('displays Approved state for verified owner with no approve button', async () => {
    render(
      <MemoryRouter>
        <OwnerVerificationStatusPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/account verified/i)).toBeInTheDocument();
    expect(screen.getAllByText('APPROVED').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /approve|verify/i })).not.toBeInTheDocument();
  });

  it('displays Pending state when verification is pending', async () => {
    const repo = useMockRepository.getState();
    repo.updateOwner(repo.owners[0].id, { verificationStatus: 'PENDING' });

    render(
      <MemoryRouter>
        <OwnerVerificationStatusPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/verification pending review/i)).toBeInTheDocument();
    expect(screen.getAllByText('PENDING').length).toBeGreaterThan(0);
  });

  it('displays Rejected state with rejection reason', async () => {
    const repo = useMockRepository.getState();
    repo.updateOwner(repo.owners[0].id, {
      verificationStatus: 'REJECTED',
      verificationRejectionReason: 'GST certificate expired',
    });

    render(
      <MemoryRouter>
        <OwnerVerificationStatusPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/verification rejected/i)).toBeInTheDocument();
    expect(screen.getByText(/gst certificate expired/i)).toBeInTheDocument();
    expect(screen.getAllByText('REJECTED').length).toBeGreaterThan(0);
  });

  it('renders error state and retries on click', async () => {
    const user = userEvent.setup();
    const spy = vi
      .spyOn(ownerService, 'getOwnerVerificationStatus')
      .mockRejectedValueOnce(new Error('Service unavailable'));

    render(
      <MemoryRouter>
        <OwnerVerificationStatusPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/unable to load verification status/i)).toBeInTheDocument();
    spy.mockRestore();

    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByText(/account verified/i)).toBeInTheDocument();
  });
});
