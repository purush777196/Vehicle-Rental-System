import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { CustomerProfilePage } from '../dashboards/customer/CustomerProfilePage';
import { CustomerOverviewPage } from '../dashboards/customer/CustomerOverviewPage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { userService } from '../services/userService';

describe('CustomerProfilePage & Dashboard Profile Summary', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('displays customer profile fields in view mode and toggles edit/cancel cleanly', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CustomerProfilePage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Aarav Sharma')).toBeInTheDocument();
    expect(screen.getByText('aarav.sharma@example.in')).toBeInTheDocument();
    expect(screen.getByText('560011')).toBeInTheDocument();

    const editBtn = screen.getAllByRole('button', { name: /edit profile/i })[0];
    await user.click(editBtn);

    const emailInput = screen.getByLabelText(/email address/i) as HTMLInputElement;
    expect(emailInput).toBeDisabled();
    expect(emailInput).toHaveAttribute('readonly');

    const nameInput = screen.getByLabelText(/full name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Temporary Name');

    await user.click(screen.getByRole('button', { name: /cancel/i }));

    expect(await screen.findByText('Aarav Sharma')).toBeInTheDocument();
    expect(screen.queryByText('Temporary Name')).not.toBeInTheDocument();
  });

  it('validates form inputs before saving', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CustomerProfilePage />
      </MemoryRouter>
    );

    const editBtn = (await screen.findAllByRole('button', { name: /edit profile/i }))[0];
    await user.click(editBtn);

    const pinInput = screen.getByLabelText(/pin code/i);
    await user.clear(pinInput);
    await user.type(pinInput, '123');

    const phoneInput = screen.getByLabelText(/mobile number/i);
    await user.clear(phoneInput);
    await user.type(phoneInput, '12345');

    await user.click(screen.getByRole('button', { name: /save changes/i }));

    expect(await screen.findByText(/enter a valid 6-digit pin code/i)).toBeInTheDocument();
    expect(screen.getByText(/enter a valid 10-digit indian mobile number/i)).toBeInTheDocument();
  });

  it('saves valid changes and updates the customer dashboard profile summary', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <MemoryRouter>
        <CustomerProfilePage />
      </MemoryRouter>
    );

    const editBtn = (await screen.findAllByRole('button', { name: /edit profile/i }))[0];
    await user.click(editBtn);

    const nameInput = screen.getByLabelText(/full name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Aarav R. Sharma');

    const cityInput = screen.getByLabelText(/^city$/i);
    await user.clear(cityInput);
    await user.type(cityInput, 'Pune');

    const stateInput = screen.getByLabelText(/^state$/i);
    await user.clear(stateInput);
    await user.type(stateInput, 'Maharashtra');

    const pinInput = screen.getByLabelText(/pin code/i);
    await user.clear(pinInput);
    await user.type(pinInput, '411001');

    const dobInput = screen.getByLabelText(/date of birth/i);
    await user.clear(dobInput);
    await user.type(dobInput, '1994-07-15');

    const addressInput = screen.getByLabelText(/^address$/i);
    await user.clear(addressInput);
    await user.type(addressInput, '22 Koregaon Park Lane 4');

    const emergencyNameInput = screen.getByLabelText(/emergency contact name/i);
    await user.clear(emergencyNameInput);
    await user.type(emergencyNameInput, 'Meera Sharma');

    const emergencyPhoneInput = screen.getByLabelText(/emergency contact phone/i);
    await user.clear(emergencyPhoneInput);
    await user.type(emergencyPhoneInput, '+91 9811223344');

    await user.click(screen.getByRole('button', { name: /save changes/i }));

    expect(await screen.findByText(/your profile changes have been saved/i)).toBeInTheDocument();
    expect(useAppStore.getState().currentUser?.name).toBe('Aarav R. Sharma');

    unmount();

    render(
      <MemoryRouter>
        <CustomerOverviewPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Welcome back, Aarav R. Sharma')).toBeInTheDocument();
    expect(screen.getByText(/Pune, Maharashtra - 411001/i)).toBeInTheDocument();
    expect(screen.getByText(/Emergency: Meera Sharma/i)).toBeInTheDocument();
  });

  it('shows inline error alert and keeps edit mode open when save fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(userService, 'updateMyProfile').mockRejectedValueOnce(new Error('Backend validation rejected update'));

    render(
      <MemoryRouter>
        <CustomerProfilePage />
      </MemoryRouter>
    );

    const editBtn = (await screen.findAllByRole('button', { name: /edit profile/i }))[0];
    await user.click(editBtn);

    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Backend validation rejected update');
    });
    expect(screen.getByRole('button', { name: /save changes/i })).toBeInTheDocument();
  });
});
