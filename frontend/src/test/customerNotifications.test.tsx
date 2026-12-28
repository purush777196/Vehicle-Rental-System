import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { CustomerNotificationsPage } from '../dashboards/customer/CustomerNotificationsPage';
import { CustomerNotificationPreferencesPage } from '../dashboards/customer/CustomerNotificationPreferencesPage';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { filterCustomerNotifications, notificationService } from '../services/notificationService';

describe('PR 024: Customer Notifications and Notification Preferences', () => {
  beforeEach(() => {
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('displays unread count on customer header bell and updates immediately on mark read, delete, and mark all read', async () => {
    const expectedInitialUnread = filterCustomerNotifications(
      useMockRepository.getState().notifications,
      'cust-01'
    ).filter((n) => !n.read).length;

    render(
      <MemoryRouter initialEntries={['/customer/notifications']}>
        <Routes>
          <Route path="/customer" element={<DashboardLayout role="CUSTOMER" />}>
            <Route path="notifications" element={<div>Notification Slot</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    const badge = screen.getByTestId('notification-unread-badge');
    expect(badge).toHaveTextContent(String(expectedInitialUnread));

    // Open dropdown
    const bellBtn = screen.getByRole('button', { name: /Notifications \(/i });
    fireEvent.click(bellBtn);

    expect(screen.getByText('Booking Confirmed')).toBeInTheDocument();

    // Mark first unread notification as read from dropdown
    fireEvent.click(screen.getByRole('button', { name: 'Mark Booking Confirmed as read' }));
    await waitFor(() => {
      expect(screen.getByTestId('notification-unread-badge')).toHaveTextContent(
        String(expectedInitialUnread - 1)
      );
    });

    // Delete notification from dropdown
    fireEvent.click(screen.getByRole('button', { name: 'Delete Payment Receipt Generated' }));
    await waitFor(() => {
      expect(screen.getByTestId('notification-unread-badge')).toHaveTextContent(
        String(expectedInitialUnread - 2)
      );
    });

    // Mark all read
    fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
    await waitFor(() => {
      expect(screen.queryByTestId('notification-unread-badge')).not.toBeInTheDocument();
    });
  });

  it('filters All/Unread/Read and categories, marks read, deletes, and shows empty states on CustomerNotificationsPage', async () => {
    render(
      <MemoryRouter initialEntries={['/customer/notifications']}>
        <Routes>
          <Route path="/customer/notifications" element={<CustomerNotificationsPage />} />
        </Routes>
      </MemoryRouter>
    );

    // All 7 customer notification categories are seeded and visible
    expect(screen.getByText('Booking Confirmed')).toBeInTheDocument();
    expect(screen.getByText('Payment Receipt Generated')).toBeInTheDocument();
    expect(screen.getByText('Cancellation & Refund Update')).toBeInTheDocument();
    expect(screen.getByText('Rescheduling Request Approved')).toBeInTheDocument();
    expect(screen.getByText('Rental Extension Confirmed')).toBeInTheDocument();
    expect(screen.getByText('Upcoming Vehicle Pickup Reminder')).toBeInTheDocument();
    expect(screen.getByText('Weekend Offer: 15% Off Road Trips')).toBeInTheDocument();

    // Filter to Read only -> unread item should not show
    fireEvent.click(screen.getByRole('tab', { name: /^Read\s+\d+/i }));
    expect(screen.queryByText('Booking Confirmed')).not.toBeInTheDocument();
    expect(screen.getByText('Upcoming Vehicle Pickup Reminder')).toBeInTheDocument();

    // Filter to Unread -> read item should not show
    fireEvent.click(screen.getByRole('tab', { name: /^Unread\s+\d+/i }));
    expect(screen.getByText('Booking Confirmed')).toBeInTheDocument();
    expect(screen.queryByText('Upcoming Vehicle Pickup Reminder')).not.toBeInTheDocument();

    // Category filter for Promotional Offers (all seeded promo is read, so Unread + Promotion shows empty state)
    fireEvent.change(screen.getByLabelText('Filter by notification category'), {
      target: { value: 'PROMOTION' },
    });
    expect(screen.getByText('All caught up!')).toBeInTheDocument();

    // Reset via empty-state action button
    fireEvent.click(screen.getByRole('button', { name: 'Show All Notifications' }));
    expect(screen.getByText('Booking Confirmed')).toBeInTheDocument();

    // Mark All as Read updates Unread tab count to 0
    fireEvent.click(screen.getByRole('button', { name: 'Mark All as Read' }));
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /^Unread\s+0$/i })).toBeInTheDocument();
    });

    // Delete notification removes it immediately
    fireEvent.click(screen.getByRole('button', { name: 'Delete Booking Confirmed' }));
    await waitFor(() => {
      expect(screen.queryByText('Booking Confirmed')).not.toBeInTheDocument();
    });
  });

  it('allows enabling/disabling Email, SMS, and In-App notification preferences and persists via mock service', async () => {
    render(
      <MemoryRouter initialEntries={['/customer/notification-preferences']}>
        <Routes>
          <Route
            path="/customer/notification-preferences"
            element={<CustomerNotificationPreferencesPage />}
          />
        </Routes>
      </MemoryRouter>
    );

    const emailSwitch = await screen.findByRole('switch', { name: /Email Notifications/i });
    const smsSwitch = screen.getByRole('switch', { name: /SMS Notifications/i });
    const inAppSwitch = screen.getByRole('switch', { name: /In-App Notifications/i });

    expect(emailSwitch).toHaveAttribute('aria-checked', 'true');
    expect(smsSwitch).toHaveAttribute('aria-checked', 'true');
    expect(inAppSwitch).toHaveAttribute('aria-checked', 'true');

    // Disable SMS and In-App
    fireEvent.click(smsSwitch);
    fireEvent.click(inAppSwitch);
    expect(smsSwitch).toHaveAttribute('aria-checked', 'false');
    expect(inAppSwitch).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(screen.getByRole('button', { name: /Save Preferences/i }));

    await waitFor(() => {
      expect(screen.getByText('Notification preferences saved successfully.')).toBeInTheDocument();
    });

    const persisted = await notificationService.getCustomerPreferences('cust-01');
    expect(persisted.emailEnabled).toBe(true);
    expect(persisted.smsEnabled).toBe(false);
    expect(persisted.inAppEnabled).toBe(false);
  });
});
