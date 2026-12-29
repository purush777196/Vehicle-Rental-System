import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import type {
  CustomerTicketCreatePayload,
  SupportTicket,
  TicketStatus,
} from '../types/domain';
import { apiClient } from './apiClient';
import { syncDashboardFromBackend } from './backendSync';

function resolveActiveCustomer() {
  const currentUser = useAppStore.getState().currentUser;
  const customerId = currentUser?.id?.startsWith('cust-') ? currentUser.id : 'cust-01';
  const customerName = currentUser?.name || 'Aarav Sharma';
  return { customerId, customerName };
}

/**
 * Customer & Operations Support Ticket Service.
 *
 * Backend Integration Status:
 * - Pending Spring Boot endpoints:
 *   GET   /api/support/tickets/my
 *   POST  /api/support/tickets
 *   POST  /api/support/tickets/{id}/messages
 *   PATCH /api/support/tickets/{id}/close
 *   GET   /api/support/tickets
 *   PATCH /api/support/tickets/{id}
 * - Enforces customer ownership & status checks in mock mode while backend endpoints are pending.
 */
export const supportService = {
  async listTickets(): Promise<SupportTicket[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<SupportTicket[]>('/support/tickets');
      return data;
    }
    return useMockRepository.getState().tickets;
  },

  async listMyTickets(customerId?: string): Promise<SupportTicket[]> {
    const active = resolveActiveCustomer();
    const targetId = customerId || active.customerId;
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<SupportTicket[]>('/support/tickets/my');
      return data;
    }
    return useMockRepository.getState().tickets.filter((t) => t.customerId === targetId);
  },

  async createCustomerTicket(
    payload: CustomerTicketCreatePayload,
    customer?: { id: string; name: string }
  ): Promise<SupportTicket> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<SupportTicket>('/support/tickets', payload);
      await syncDashboardFromBackend();
      return data;
    }
    const active = resolveActiveCustomer();
    const res = useMockRepository.getState().createCustomerTicket({
      customerId: customer?.id || active.customerId,
      customerName: customer?.name || active.customerName,
      payload,
    });
    if (!res.ok || !res.ticket) {
      throw new Error(res.error || 'Unable to submit support ticket.');
    }
    return res.ticket;
  },

  async replyToCustomerTicket(
    ticketId: string,
    message: string,
    customer?: { id: string; name: string }
  ): Promise<SupportTicket> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<SupportTicket>(
        `/support/tickets/${ticketId}/messages`,
        { message }
      );
      await syncDashboardFromBackend();
      return data;
    }
    const active = resolveActiveCustomer();
    const res = useMockRepository.getState().replyToCustomerTicket({
      ticketId,
      customerId: customer?.id || active.customerId,
      customerName: customer?.name || active.customerName,
      message,
    });
    if (!res.ok || !res.ticket) {
      throw new Error(res.error || 'Unable to send reply.');
    }
    return res.ticket;
  },

  async closeCustomerTicket(
    ticketId: string,
    customer?: { id: string; name: string }
  ): Promise<SupportTicket> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.patch<SupportTicket>(`/support/tickets/${ticketId}/close`);
      await syncDashboardFromBackend();
      return data;
    }
    const active = resolveActiveCustomer();
    const res = useMockRepository.getState().closeCustomerTicket({
      ticketId,
      customerId: customer?.id || active.customerId,
      customerName: customer?.name || active.customerName,
    });
    if (!res.ok || !res.ticket) {
      throw new Error(res.error || 'Unable to close ticket.');
    }
    return res.ticket;
  },

  async createTicket(ticket: SupportTicket): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.post('/support/tickets', ticket);
      await syncDashboardFromBackend();
      return;
    }
    useMockRepository.getState().addTicket(ticket);
  },

  async addTicketMessage(ticketId: string, message: string, isInternal = false): Promise<SupportTicket> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<SupportTicket>(`/support/tickets/${ticketId}/messages`, {
        message,
        isInternal,
      });
      await syncDashboardFromBackend();
      return data;
    }
    const sender = useAppStore.getState().currentUser?.name || 'Support Agent';
    useMockRepository.getState().addTicketMessage(
      ticketId,
      sender,
      isInternal ? 'INTERNAL_NOTE' : 'SUPPORT',
      message
    );
    const found = useMockRepository.getState().tickets.find((t) => t.id === ticketId);
    if (!found) throw new Error('Ticket not found');
    return found;
  },

  async updateStatus(ticketId: string, status: TicketStatus): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.patch(`/support/tickets/${ticketId}`, { status });
      await syncDashboardFromBackend();
      return;
    }
    useMockRepository.getState().updateTicketStatus(ticketId, status);
  },
};
