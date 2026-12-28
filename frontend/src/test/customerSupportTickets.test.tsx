import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CustomerSupportTicketsSection } from '../dashboards/customer/CustomerSupportTicketsSection';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { supportService } from '../services/supportService';

describe('PR 025: Customer Support Tickets and Complaint Management', () => {
  beforeEach(() => {
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
  });

  it('displays total, open, and resolved counts, searches, filters by status, and creates a validated ticket synced to support repository', async () => {
    render(
      <MemoryRouter>
        <CustomerSupportTicketsSection />
      </MemoryRouter>
    );

    // Seeded cust-01 has 3 tickets: 1 OPEN, 1 IN_PROGRESS, 1 RESOLVED
    expect(screen.getByText('Total Tickets')).toBeInTheDocument();
    expect(screen.getByText('TKT-8098')).toBeInTheDocument();
    expect(screen.getByText('TKT-8099')).toBeInTheDocument();

    // Open Create Ticket modal and verify validation errors on empty submit
    fireEvent.click(screen.getByRole('button', { name: /Create Ticket/i }));
    fireEvent.click(screen.getByRole('button', { name: /Submit Ticket/i }));
    expect(await screen.findByText(/Subject must be at least 5 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/Description must be at least 15 characters/i)).toBeInTheDocument();

    // Fill valid complaint form
    fireEvent.change(screen.getByLabelText(/Complaint Subject/i), {
      target: { value: 'Refund amount discrepancy on trip' },
    });
    fireEvent.change(screen.getByLabelText(/Complaint Category/i), {
      target: { value: 'REFUND' },
    });
    fireEvent.change(screen.getByLabelText(/Priority/i), {
      target: { value: 'HIGH' },
    });
    fireEvent.change(screen.getByLabelText(/Complaint Description/i), {
      target: { value: 'The simulated refund shows ₹500 less than expected after cancellation.' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Submit Ticket/i }));

    await waitFor(() => {
      expect(screen.getByText('Refund amount discrepancy on trip')).toBeInTheDocument();
    });

    // Synchronized in shared mockRepository for Support Dashboard
    const repoTickets = useMockRepository.getState().tickets;
    const created = repoTickets.find((t) => t.subject === 'Refund amount discrepancy on trip');
    expect(created).toBeDefined();
    expect(created?.category).toBe('REFUND');
    expect(created?.priority).toBe('HIGH');
    expect(created?.status).toBe('OPEN');
    expect(created?.ticketNumber).toMatch(/^TKT-\d+$/);

    // Search & status filters
    fireEvent.change(screen.getByLabelText(/Search support tickets/i), {
      target: { value: 'discrepancy' },
    });
    expect(screen.getByText('Refund amount discrepancy on trip')).toBeInTheDocument();
    expect(screen.queryByText('TKT-8099')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Filter tickets by status/i), {
      target: { value: 'CLOSED' },
    });
    expect(screen.getByText('No matching support tickets')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Clear Filters' }));
    expect(screen.getByText('TKT-8099')).toBeInTheDocument();
  });

  it('opens ticket details modal, hides internal notes, lets customer reply to open tickets, and closes resolved tickets', async () => {
    // Inject an internal note on TKT-8098 to verify customer view hides internal notes
    useMockRepository.getState().addTicketMessage(
      'tkt-cust-001',
      'Meera Joshi',
      'INTERNAL_NOTE',
      'Secret internal escalation note'
    );

    render(
      <MemoryRouter>
        <CustomerSupportTicketsSection />
      </MemoryRouter>
    );

    // Open IN_PROGRESS ticket details
    const viewButtons = screen.getAllByRole('button', { name: /View Details/i });
    fireEvent.click(viewButtons[0]);

    expect(await screen.findByText(/Conversation History/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Hi Aarav, our finance desk is verifying your GSTIN update/i)
    ).toBeInTheDocument();
    expect(screen.queryByText('Secret internal escalation note')).not.toBeInTheDocument();

    // Send customer reply
    fireEvent.change(screen.getByLabelText(/Reply to Support/i), {
      target: { value: 'Thanks! Please also share the updated PDF via email.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send Reply/i }));

    await waitFor(() => {
      expect(
        screen.getByText('Thanks! Please also share the updated PDF via email.')
      ).toBeInTheDocument();
    });

    // Close modal and open RESOLVED ticket (TKT-8099)
    fireEvent.click(screen.getByRole('button', { name: /Close modal/i }));
    const updatedViewButtons = screen.getAllByRole('button', { name: /View Details/i });
    fireEvent.click(updatedViewButtons[1]);

    const dialog = await screen.findByRole('dialog');
    const closeTicketBtn = within(dialog).getByRole('button', { name: 'Close Ticket' });
    fireEvent.click(closeTicketBtn);

    await waitFor(() => {
      const closed = useMockRepository.getState().tickets.find((t) => t.id === 'tkt-cust-002');
      expect(closed?.status).toBe('CLOSED');
    });
  });

  it('enforces customer ownership and authorized status transitions in supportService', async () => {
    // Another customer's ticket (tkt-002 belongs to cust-02)
    await expect(
      supportService.replyToCustomerTicket('tkt-002', 'Unauthorized reply', {
        id: 'cust-01',
        name: 'Aarav Sharma',
      })
    ).rejects.toThrow(/not authorized/i);

    // Cannot close an IN_PROGRESS ticket directly as customer
    await expect(
      supportService.closeCustomerTicket('tkt-cust-001', {
        id: 'cust-01',
        name: 'Aarav Sharma',
      })
    ).rejects.toThrow(/Only RESOLVED tickets can be closed/i);
  });
});
