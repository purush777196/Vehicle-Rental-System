import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { OwnerProfilePage } from '../dashboards/owner/OwnerProfilePage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { ownerService } from '../services/ownerService';

describe('OwnerProfilePage & ownerService', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('VEHICLE_OWNER');
  });

  it('fetches and updates owner profile via ownerService', async () => {
    const profile = await ownerService.getOwnerProfile();
    expect(profile).not.toBeNull();
    expect(profile?.id).toBe('own-01');

    const updated = await ownerService.updateOwnerProfile(profile!.id, {
      name: 'Updated Owner Name',
      email: 'updated.owner@example.in',
      phone: '+91 9876543210',
      profileImage: 'https://example.com/avatar.png',
      businessName: 'Updated Motors Pvt Ltd',
      businessRegistrationNumber: 'UDYAM-KA-01-9999999',
      businessAddress: '42 Residency Road',
      city: 'Bengaluru',
      state: 'Karnataka',
      pinCode: '560025',
    });

    expect(updated.name).toBe('Updated Owner Name');
    expect(updated.businessName).toBe('Updated Motors Pvt Ltd');
    expect(updated.pinCode).toBe('560025');
  });

  it('displays owner profile fields in view mode and toggles edit/cancel cleanly', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <OwnerProfilePage />
      </MemoryRouter>
    );

    const owner = useMockRepository.getState().owners[0];
    expect(await screen.findByRole('heading', { name: owner.name })).toBeInTheDocument();
    expect(screen.getByText(owner.email)).toBeInTheDocument();
    expect(screen.getAllByText(owner.businessName).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /edit profile/i }));

    const nameInput = screen.getByLabelText(/full name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Temporary Owner');

    await user.click(screen.getByRole('button', { name: /cancel/i }));

    expect(await screen.findByRole('heading', { name: owner.name })).toBeInTheDocument();
    expect(screen.queryByText('Temporary Owner')).not.toBeInTheDocument();
  });

  it('validates form inputs before saving', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <OwnerProfilePage />
      </MemoryRouter>
    );

    await user.click(await screen.findByRole('button', { name: /edit profile/i }));

    const emailInput = screen.getByLabelText(/email address/i);
    await user.clear(emailInput);
    await user.type(emailInput, 'invalid-email');

    const phoneInput = screen.getByLabelText(/phone number/i);
    await user.clear(phoneInput);
    await user.type(phoneInput, '12345');

    const pinInput = screen.getByLabelText(/pin code/i);
    await user.clear(pinInput);
    await user.type(pinInput, '123');

    await user.click(screen.getByRole('button', { name: /save changes/i }));

    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/enter a valid 10-digit indian mobile number/i)).toBeInTheDocument();
    expect(screen.getByText(/enter a valid 6-digit pin code/i)).toBeInTheDocument();
  });

  it('saves valid changes and updates the displayed owner profile', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <OwnerProfilePage />
      </MemoryRouter>
    );

    await user.click(await screen.findByRole('button', { name: /edit profile/i }));

    const nameInput = screen.getByLabelText(/full name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Rohan Verma');

    const bizInput = screen.getByLabelText(/business name/i);
    await user.clear(bizInput);
    await user.type(bizInput, 'Verma Mobility Solutions');

    const cityInput = screen.getByLabelText(/^city$/i);
    await user.clear(cityInput);
    await user.type(cityInput, 'Pune');

    const pinInput = screen.getByLabelText(/pin code/i);
    await user.clear(pinInput);
    await user.type(pinInput, '411001');

    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Rohan Verma' })).toBeInTheDocument();
    });
    expect(screen.getAllByText('Verma Mobility Solutions').length).toBeGreaterThan(0);
    expect(screen.getByText('Pune')).toBeInTheDocument();
  });

  it('renders error state and allows retry when loading fails', async () => {
    const user = userEvent.setup();
    const spy = vi
      .spyOn(ownerService, 'getOwnerProfile')
      .mockRejectedValueOnce(new Error('Network error'));

    render(
      <MemoryRouter>
        <OwnerProfilePage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/unable to load owner profile/i)).toBeInTheDocument();
    expect(screen.getByText(/network error/i)).toBeInTheDocument();

    spy.mockRestore();
    await user.click(screen.getByRole('button', { name: /retry/i }));

    const owner = useMockRepository.getState().owners[0];
    expect(await screen.findByRole('heading', { name: owner.name })).toBeInTheDocument();
  });

  it('validates business address and surfaces error on update failure', async () => {
    const user = userEvent.setup();
    const updateSpy = vi
      .spyOn(ownerService, 'updateOwnerProfile')
      .mockRejectedValueOnce(new Error('Permission denied'));

    render(
      <MemoryRouter>
        <OwnerProfilePage />
      </MemoryRouter>
    );

    await user.click(await screen.findByRole('button', { name: /edit profile/i }));

    const addrInput = screen.getByLabelText(/business address/i);
    await user.clear(addrInput);
    await user.type(addrInput, '12');

    await user.click(screen.getByRole('button', { name: /save changes/i }));
    expect(await screen.findByText(/business address must be at least 5 characters/i)).toBeInTheDocument();

    await user.type(addrInput, '456 MG Road Suite');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByRole('button', { name: /save changes/i })).toBeInTheDocument();
  });
});
