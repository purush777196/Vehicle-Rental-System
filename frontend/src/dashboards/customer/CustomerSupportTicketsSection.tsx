import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  Clock,
  Eye,
  MessageSquare,
  Plus,
  Search,
  Send,
  Ticket,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMockRepository } from '../../mocks/mockRepository';
import { useAppStore } from '../../store/appStore';
import { supportService } from '../../services/supportService';
import type { SupportTicket, TicketCategory } from '../../types/domain';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatDateTime } from '../../utils/formatters';

const COMPLAINT_CATEGORIES = [
  { value: 'BOOKING', label: 'Booking' },
  { value: 'PAYMENT', label: 'Payment' },
  { value: 'VEHICLE', label: 'Vehicle' },
  { value: 'REFUND', label: 'Refund' },
  { value: 'CANCELLATION', label: 'Cancellation' },
  { value: 'OTHER', label: 'Other' },
] as const;

const PRIORITY_OPTIONS = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
] as const;

const STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All Statuses' },
  { value: 'OPEN', label: 'OPEN' },
  { value: 'IN_PROGRESS', label: 'IN_PROGRESS' },
  { value: 'RESOLVED', label: 'RESOLVED' },
  { value: 'CLOSED', label: 'CLOSED' },
] as const;

const createTicketSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(5, 'Subject must be at least 5 characters')
    .max(120, 'Subject must not exceed 120 characters'),
  category: z.enum(['BOOKING', 'PAYMENT', 'VEHICLE', 'REFUND', 'CANCELLATION', 'OTHER']),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  bookingRef: z.string().optional(),
  description: z
    .string()
    .trim()
    .min(15, 'Description must be at least 15 characters')
    .max(1000, 'Description must not exceed 1000 characters'),
});

type CreateTicketFormValues = z.infer<typeof createTicketSchema>;

function formatCategoryLabel(category: TicketCategory): string {
  switch (category) {
    case 'BOOKING':
      return 'Booking';
    case 'PAYMENT':
      return 'Payment';
    case 'VEHICLE':
      return 'Vehicle';
    case 'REFUND':
    case 'REFUND_DISPUTE':
      return 'Refund';
    case 'CANCELLATION':
      return 'Cancellation';
    case 'OTHER':
    case 'GENERAL':
      return 'Other';
    default:
      return category.replace(/_/g, ' ');
  }
}

export const CustomerSupportTicketsSection: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const { tickets, bookings } = useMockRepository();

  const customerId = currentUser?.id?.startsWith('cust-') ? currentUser.id : 'cust-01';
  const customerName = currentUser?.name || 'Aarav Sharma';

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState('');
  const [replying, setReplying] = useState(false);
  const [closing, setClosing] = useState(false);

  const myBookings = useMemo(
    () => bookings.filter((b) => b.customerId === customerId),
    [bookings, customerId]
  );

  const myTickets = useMemo(
    () => tickets.filter((t) => t.customerId === customerId),
    [tickets, customerId]
  );

  const totalCount = myTickets.length;
  const openCount = myTickets.filter((t) =>
    ['OPEN', 'IN_PROGRESS', 'PENDING_CUSTOMER', 'ESCALATED'].includes(t.status)
  ).length;
  const resolvedCount = myTickets.filter((t) => t.status === 'RESOLVED').length;

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return myTickets.filter((t) => {
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.ticketNumber.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        (t.bookingRef || '').toLowerCase().includes(q) ||
        formatCategoryLabel(t.category).toLowerCase().includes(q)
      );
    });
  }, [myTickets, searchQuery, statusFilter]);

  const activeTicket: SupportTicket | null = useMemo(
    () => myTickets.find((t) => t.id === selectedTicketId) || null,
    [myTickets, selectedTicketId]
  );

  const visibleMessages = useMemo(
    () => (activeTicket ? activeTicket.messages.filter((m) => m.senderRole !== 'INTERNAL_NOTE') : []),
    [activeTicket]
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateTicketFormValues>({
    resolver: zodResolver(createTicketSchema),
    defaultValues: {
      subject: '',
      category: 'BOOKING',
      priority: 'MEDIUM',
      bookingRef: '',
      description: '',
    },
  });

  const handleOpenCreate = () => {
    reset({
      subject: '',
      category: 'BOOKING',
      priority: 'MEDIUM',
      bookingRef: myBookings[0]?.referenceCode || '',
      description: '',
    });
    setCreateOpen(true);
  };

  const onCreateSubmit = async (values: CreateTicketFormValues) => {
    setSubmitting(true);
    try {
      const created = await supportService.createCustomerTicket(
        {
          subject: values.subject,
          description: values.description,
          category: values.category,
          priority: values.priority,
          bookingRef: values.bookingRef || undefined,
        },
        { id: customerId, name: customerName }
      );
      setCreateOpen(false);
      reset();
      toast.success(`Support ticket ${created.ticketNumber} submitted`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to submit ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket) return;
    const trimmed = replyText.trim();
    if (trimmed.length < 3) {
      setReplyError('Please enter at least 3 characters for your reply.');
      return;
    }
    setReplyError('');
    setReplying(true);
    try {
      await supportService.replyToCustomerTicket(activeTicket.id, trimmed, {
        id: customerId,
        name: customerName,
      });
      setReplyText('');
      toast.success('Reply sent to support team');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send reply.';
      setReplyError(msg);
      toast.error(msg);
    } finally {
      setReplying(false);
    }
  };

  const handleCloseTicket = async () => {
    if (!activeTicket) return;
    setClosing(true);
    try {
      const updated = await supportService.closeCustomerTicket(activeTicket.id, {
        id: customerId,
        name: customerName,
      });
      toast.success(`Ticket ${updated.ticketNumber} closed`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to close ticket.');
    } finally {
      setClosing(false);
    }
  };

  return (
    <section className="space-y-6" aria-labelledby="my-support-tickets-heading">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 id="my-support-tickets-heading" className="text-lg font-bold text-slate-900 dark:text-white">
            My Support Tickets
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track complaints, view support agent replies, respond on open tickets, or close resolved tickets.
          </p>
        </div>
        <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={handleOpenCreate}>
          Create Ticket
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total Tickets"
          value={totalCount}
          icon={<Ticket className="h-5 w-5" />}
          subtitle="All submitted complaints"
        />
        <StatCard
          title="Open & In Progress"
          value={openCount}
          accentColor="amber"
          icon={<Clock className="h-5 w-5" />}
          subtitle="Awaiting or active support"
        />
        <StatCard
          title="Resolved Tickets"
          value={resolvedCount}
          accentColor="green"
          icon={<CheckCircle2 className="h-5 w-5" />}
          subtitle="Ready to review or close"
        />
      </div>

      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Search support tickets"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ticket ID, subject, or booking ref..."
              className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="w-full sm:w-52">
            <label htmlFor="customer-ticket-status-filter" className="sr-only">
              Filter tickets by status
            </label>
            <select
              id="customer-ticket-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              {STATUS_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredTickets.length === 0 ? (
          <EmptyState
            icon={<Ticket className="h-6 w-6" />}
            title={myTickets.length === 0 ? 'No support tickets yet' : 'No matching support tickets'}
            description={
              myTickets.length === 0
                ? 'Need help with a booking, payment, vehicle, or refund? Create a support ticket anytime.'
                : 'Try adjusting your search keywords or status filter.'
            }
            actionLabel={myTickets.length === 0 ? 'Create Ticket' : 'Clear Filters'}
            onAction={
              myTickets.length === 0
                ? handleOpenCreate
                : () => {
                    setSearchQuery('');
                    setStatusFilter('ALL');
                  }
            }
          />
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            {filteredTickets.map((t) => {
              const publicMessagesCount = t.messages.filter((m) => m.senderRole !== 'INTERNAL_NOTE').length;
              return (
                <div
                  key={t.id}
                  className="p-4 sm:p-5 bg-white dark:bg-[#0F172A] hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#2563EB]">{t.ticketNumber}</span>
                      <StatusBadge status={t.status} />
                      <StatusBadge status={t.priority} />
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                        {formatCategoryLabel(t.category)}
                      </span>
                      {t.bookingRef && (
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          Booking: {t.bookingRef}
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                      {t.subject}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{t.description}</p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                      <span>Created: {formatDateTime(t.createdAt)}</span>
                      <span>Last Updated: {formatDateTime(t.updatedAt)}</span>
                      <span className="inline-flex items-center gap-1">
                        <MessageSquare className="h-3 w-3" /> {publicMessagesCount} message{publicMessagesCount === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {t.status === 'RESOLVED' && (
                      <Button
                        size="sm"
                        variant="success"
                        onClick={async () => {
                          setSelectedTicketId(t.id);
                          try {
                            const updated = await supportService.closeCustomerTicket(t.id, {
                              id: customerId,
                              name: customerName,
                            });
                            toast.success(`Ticket ${updated.ticketNumber} closed`);
                          } catch (err) {
                            toast.error(err instanceof Error ? err.message : 'Unable to close ticket');
                          }
                        }}
                      >
                        Close Ticket
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<Eye className="h-3.5 w-3.5" />}
                      onClick={() => {
                        setSelectedTicketId(t.id);
                        setReplyText('');
                        setReplyError('');
                      }}
                    >
                      View Details
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Create Ticket Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Support Ticket"
        subtitle="Submit a complaint or inquiry. A unique ticket reference will be generated automatically."
        size="lg"
      >
        <form onSubmit={handleSubmit(onCreateSubmit)} className="space-y-4" noValidate>
          <Input
            label="Complaint Subject"
            placeholder="e.g. Refund delay or vehicle AC inspection"
            {...register('subject')}
            error={errors.subject?.message}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Complaint Category"
              {...register('category')}
              options={COMPLAINT_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))}
              error={errors.category?.message}
            />
            <Select
              label="Priority"
              {...register('priority')}
              options={PRIORITY_OPTIONS.map((p) => ({ value: p.value, label: p.label }))}
              error={errors.priority?.message}
            />
          </div>

          <Select
            label="Associated Booking (Optional)"
            {...register('bookingRef')}
            options={[
              { value: '', label: 'General Inquiry / No specific booking' },
              ...myBookings.map((b) => ({
                value: b.referenceCode,
                label: `${b.referenceCode} — ${b.vehicleName} (${b.status})`,
              })),
            ]}
          />

          <div className="space-y-1.5">
            <label
              htmlFor="ticket-description"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
            >
              Complaint Description
            </label>
            <textarea
              id="ticket-description"
              rows={4}
              placeholder="Describe what happened, relevant dates, or transaction details..."
              {...register('description')}
              className={`w-full rounded-xl border bg-white dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 ${
                errors.description ? 'border-[#DC2626]' : 'border-slate-300 dark:border-slate-700'
              }`}
            />
            {errors.description && (
              <p className="text-xs text-[#DC2626] font-medium" role="alert">
                {errors.description.message}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Submit Ticket
            </Button>
          </div>
        </form>
      </Modal>

      {/* Ticket Details Modal */}
      <Modal
        open={Boolean(activeTicket)}
        onClose={() => setSelectedTicketId(null)}
        title={activeTicket ? `${activeTicket.ticketNumber} — ${activeTicket.subject}` : ''}
        subtitle={
          activeTicket
            ? `Category: ${formatCategoryLabel(activeTicket.category)} • Assigned Agent: ${activeTicket.assignedTo}`
            : ''
        }
        size="lg"
      >
        {activeTicket && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={activeTicket.status} />
                <StatusBadge status={activeTicket.priority} />
                {activeTicket.bookingRef && (
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-mono text-xs">
                    {activeTicket.bookingRef}
                  </span>
                )}
              </div>
              {activeTicket.status === 'RESOLVED' && (
                <Button
                  size="sm"
                  variant="success"
                  loading={closing}
                  onClick={() => void handleCloseTicket()}
                >
                  Close Ticket
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 p-3.5 text-xs">
              <div>
                <p className="text-slate-400 uppercase font-semibold">Created Date</p>
                <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {formatDateTime(activeTicket.createdAt)}
                </p>
              </div>
              <div>
                <p className="text-slate-400 uppercase font-semibold">Last Updated</p>
                <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {formatDateTime(activeTicket.updatedAt)}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Conversation History ({visibleMessages.length})
              </h3>
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1 scrollbar-thin">
                {visibleMessages.length === 0 ? (
                  <p className="text-xs text-slate-500">No responses recorded yet.</p>
                ) : (
                  visibleMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`p-3.5 rounded-xl text-xs space-y-1 ${
                        msg.senderRole === 'SUPPORT'
                          ? 'bg-blue-50 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900/50 mr-4'
                          : 'bg-slate-100 dark:bg-slate-800/80 ml-4'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                        <span>
                          {msg.senderName} ({msg.senderRole === 'SUPPORT' ? 'Support Agent' : 'You'})
                        </span>
                        <span className="text-[11px] font-normal text-slate-400">
                          {formatDateTime(msg.timestamp)}
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{msg.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            {activeTicket.status !== 'CLOSED' ? (
              <form onSubmit={handleSendReply} className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
                <label
                  htmlFor="customer-ticket-reply"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
                >
                  Reply to Support
                </label>
                <textarea
                  id="customer-ticket-reply"
                  rows={3}
                  value={replyText}
                  onChange={(e) => {
                    setReplyText(e.target.value);
                    if (replyError) setReplyError('');
                  }}
                  placeholder="Write a follow-up message for the support team..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs text-slate-900 dark:text-slate-100"
                />
                {replyError && (
                  <p className="text-xs text-[#DC2626] font-medium" role="alert">
                    {replyError}
                  </p>
                )}
                <div className="flex justify-end">
                  <Button type="submit" size="sm" loading={replying} leftIcon={<Send className="h-3.5 w-3.5" />}>
                    Send Reply
                  </Button>
                </div>
              </form>
            ) : (
              <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/70 text-xs text-slate-600 dark:text-slate-300">
                This ticket is <strong>CLOSED</strong>. Create a new ticket if you need further assistance.
              </div>
            )}
          </div>
        )}
      </Modal>
    </section>
  );
};
