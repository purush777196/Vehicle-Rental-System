import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { SupportTicket, TicketStatus } from '../types/domain';
import { apiClient } from './apiClient';

export const supportService = {
  async listTickets(): Promise<SupportTicket[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<SupportTicket[]>('/support/tickets');
      return data;
    }
    return useMockRepository.getState().tickets;
  },

  async createTicket(ticket: SupportTicket): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.post('/support/tickets', ticket);
      return;
    }
    useMockRepository.getState().addTicket(ticket);
  },

  async updateStatus(ticketId: string, status: TicketStatus): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.patch(`/support/tickets/${ticketId}`, { status });
      return;
    }
    useMockRepository.getState().updateTicketStatus(ticketId, status);
  },
};
