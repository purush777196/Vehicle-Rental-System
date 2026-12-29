import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CustomerAddressesPage } from '../dashboards/customer/CustomerAddressesPage';
import { CustomerBookingWizardPage } from '../dashboards/customer/CustomerBookingWizardPage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { addressService } from '../services/addressService';

describe('PR 028: Customer Saved Addresses and Pickup Location Management', () => {
  beforeEach(() => {
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('validates Indian PIN codes, prevents duplicates, enforces ownership, and sets default addresses', async () => {
    await expect(
      addressService.createAddress(
        {
          label: 'OTHER',
          addressLine: '22 MG Road, Camp',
          city: 'Pune',
          state: 'Maharashtra',
          pinCode: '012345',
        },
        'cust-01'
      )
    ).rejects.toThrow(/valid 6-digit Indian PIN code/i);

    // Duplicate of seeded addr-001
    await expect(
      addressService.createAddress(
        {
          label: 'HOME',
          addressLine: '14, Parkview Residency, 12th Main Indiranagar',
          city: 'Bengaluru',
          state: 'Karnataka',
          pinCode: '560038',
        },
        'cust-01'
      )
    ).rejects.toThrow(/already exists/i);

    // Unauthorized edit/delete on another customer's address (addr-003 belongs to cust-02)
    await expect(addressService.deleteAddress('addr-003', 'cust-01')).rejects.toThrow(
      /not authorized/i
    );

    // Set addr-002 as default
    const updated = await addressService.setDefaultAddress('addr-002', 'cust-01');
    expect(updated.isDefault).toBe(true);
    const cust01Addrs = await addressService.listMyAddresses('cust-01');
    expect(cust01Addrs.find((a) => a.id === 'addr-001')?.isDefault).toBe(false);
    expect(cust01Addrs.find((a) => a.id === 'addr-002')?.isDefault).toBe(true);
  });

  it('supports creating, editing, setting default, deleting with confirmation, and empty state in UI', async () => {
    render(
      <MemoryRouter>
        <CustomerAddressesPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/14, Parkview Residency, 12th Main Indiranagar/i)).toBeInTheDocument();
    expect(screen.getByText(/Tower B, EcoWorld Tech Park/i)).toBeInTheDocument();

    // Create new address
    fireEvent.click(screen.getByRole('button', { name: /Add New Address/i }));
    const dialog = await screen.findByRole('dialog');

    fireEvent.change(within(dialog).getByLabelText(/Address Label/i), {
      target: { value: 'OTHER' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Indian PIN Code/i), {
      target: { value: '411001' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Address Line/i), {
      target: { value: 'Lane 7, Koregaon Park Villa' },
    });
    fireEvent.change(within(dialog).getByLabelText(/City/i), {
      target: { value: 'Pune' },
    });
    fireEvent.change(within(dialog).getByLabelText(/State/i), {
      target: { value: 'Maharashtra' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Landmark/i), {
      target: { value: 'Near Osho Garden' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save Address' }));

    await waitFor(() => {
      expect(screen.getByText('Lane 7, Koregaon Park Villa')).toBeInTheDocument();
    });

    // Edit the newly added address
    fireEvent.click(screen.getByRole('button', { name: 'Edit Other address' }));
    const editDialog = await screen.findByRole('dialog');
    fireEvent.change(within(editDialog).getByLabelText(/Address Line/i), {
      target: { value: 'Lane 8, Updated Koregaon Villa' },
    });
    fireEvent.click(within(editDialog).getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => {
      expect(screen.getByText('Lane 8, Updated Koregaon Villa')).toBeInTheDocument();
    });

    // Set Work address as default
    const workCard = screen.getByTestId('address-card-addr-002');
    fireEvent.click(within(workCard).getByRole('button', { name: /Set as Default/i }));
    await waitFor(() => {
      expect(within(screen.getByTestId('address-card-addr-002')).getByText('Default')).toBeInTheDocument();
    });

    // Delete all 3 addresses via confirmation dialog to reach EmptyState
    for (let i = 0; i < 3; i += 1) {
      const deleteButtons = screen.getAllByRole('button', { name: /^Delete .* address$/i });
      fireEvent.click(deleteButtons[0]);
      const confirmModal = await screen.findByRole('dialog');
      fireEvent.click(within(confirmModal).getByRole('button', { name: 'Delete Address' }));
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });
    }

    await waitFor(() => {
      expect(screen.getByText('No saved addresses yet')).toBeInTheDocument();
    });
  });

  it('auto-populates saved address in booking checkout and preserves booking address record after saved address edits/deletes', async () => {
    render(
      <MemoryRouter initialEntries={['/customer/book?vehicleId=veh-001']}>
        <Routes>
          <Route path="/customer/book" element={<CustomerBookingWizardPage />} />
        </Routes>
      </MemoryRouter>
    );

    const pickupAddrSelect = await screen.findByLabelText(/Saved Pickup Address/i);
    fireEvent.change(pickupAddrSelect, { target: { value: 'addr-001' } });

    const preview = await screen.findByTestId('wizard-selected-address-preview');
    expect(preview).toHaveTextContent('14, Parkview Residency, 12th Main Indiranagar');
    expect(preview).toHaveTextContent('560038');

    // Step 1 -> Step 2 -> Step 3 -> Step 4 -> Submit
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => {
      expect(screen.getByTestId('wizard-duration')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    expect(screen.getByTestId('review-saved-address')).toHaveTextContent('560038');

    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Submit Booking/i }));

    await waitFor(() => {
      expect(
        useMockRepository
          .getState()
          .bookings.some((b) =>
            (b.pickupAddress || '').includes('14, Parkview Residency, 12th Main Indiranagar')
          )
      ).toBe(true);
    });

    const createdBooking = useMockRepository
      .getState()
      .bookings.find((b) =>
        (b.pickupAddress || '').includes('14, Parkview Residency, 12th Main Indiranagar')
      )!;
    const originalSnapshot = createdBooking.pickupAddress;

    // Now edit and delete addr-001 -> existing booking address snapshot must remain preserved
    await addressService.updateAddress(
      'addr-001',
      {
        label: 'HOME',
        addressLine: '999 Completely New Street',
        city: 'Mumbai',
        state: 'Maharashtra',
        pinCode: '400001',
      },
      'cust-01'
    );
    await addressService.deleteAddress('addr-001', 'cust-01');

    const preservedBooking = useMockRepository
      .getState()
      .bookings.find((b) => b.id === createdBooking.id);
    expect(preservedBooking?.pickupAddress).toBe(originalSnapshot);
  });
});
