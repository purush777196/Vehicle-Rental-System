import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  PhoneCall,
  Plus,
  Send,
  Star,
  Ticket,
} from 'lucide-react';
import { useMockRepository } from '../../mocks/mockRepository';
import { supportService } from '../../services/supportService';
import type { SupportTicket, TicketPriority, TicketStatus } from '../../types/domain';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DataTable, type ColumnDef } from '../../components/tables/DataTable';
import { Drawer } from '../../components/ui/Drawer';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { formatDateTime } from '../../utils/formatters';
import { toast } from 'sonner';

const RESPONSE_TEMPLATES = [
  'We have verified your booking details and initiated a priority check with the branch operations desk.',
  'Your refundable security deposit release has been scheduled and will reflect within 24–48 hours.',
  'Roadside Assistance (RSA) van has been dispatched to your GPS coordinates. ETA 25 minutes.',
];

export const SupportOverviewPage: React.FC = () => {
  const { tickets } = useMockRepository();
  const open = tickets.filter((t) => t.status === 'OPEN').length;
  const pending = tickets.filter((t) => t.status === 'PENDING_CUSTOMER' || t.status === 'IN_PROGRESS').length;
  const resolved = tickets.filter((t) => t.status === 'RESOLVED' || t.status === 'CLOSED').length;
  const escalated = tickets.filter((t) => t.status === 'ESCALATED').length;

  return (
    <div className="space-y-6">
      <PageHeader title="Customer Support Command" subtitle="Resolve booking, payment, damage disputes, and emergency roadside tickets." />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
        <StatCard title="Total Tickets" value={tickets.length} icon={<Ticket className="h-5 w-5" />} />
        <StatCard title="Open" value={open} accentColor="blue" icon={<Ticket className="h-5 w-5" />} />
        <StatCard title="Pending" value={pending} accentColor="amber" icon={<Clock className="h-5 w-5" />} />
        <StatCard title="Resolved" value={resolved} accentColor="green" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard title="Escalated" value={escalated} accentColor="red" icon={<AlertTriangle className="h-5 w-5" />} />
        <StatCard title="Avg Response" value="14m" accentColor="blue" icon={<Clock className="h-5 w-5" />} />
        <StatCard title="CSAT Score" value="4.7/5" accentColor="green" icon={<Star className="h-5 w-5" />} />
      </div>

      <Card className="space-y-3">
        <h2 className="text-base font-bold">Urgent & Escalated Queue</h2>
        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          {tickets
            .filter((t) => t.priority === 'URGENT' || t.status === 'ESCALATED')
            .slice(0, 6)
            .map((t) => (
              <div key={t.id} className="py-2.5 flex justify-between items-center">
                <div>
                  <p className="font-bold">{t.ticketNumber}: {t.subject}</p>
                  <p className="text-slate-500">{t.customerName} • {t.category.replace(/_/g, ' ')} • Agent: {t.assignedTo}</p>
                </div>
                <div className="flex gap-2">
                  <StatusBadge status={t.priority} />
                  <StatusBadge status={t.status} />
                </div>
              </div>
            ))}
        </div>
      </Card>
    </div>
  );
};

export const SupportTicketsPage: React.FC = () => {
  const { tickets } = useMockRepository();
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newSubj, setNewSubj] = useState('');
  const [newCat, setNewCat] = useState<SupportTicket['category']>('BOOKING');
  const [newPrio, setNewPrio] = useState<TicketPriority>('MEDIUM');

  const activeTicket = tickets.find((t) => t.id === activeTicketId) || null;

  const columns: ColumnDef<SupportTicket>[] = [
    { key: 'num', header: 'Ticket #', render: (t) => <span className="font-mono text-xs font-bold text-[#2563EB]">{t.ticketNumber}</span> },
    { key: 'subj', header: 'Subject', render: (t) => <span className="font-semibold">{t.subject}</span> },
    { key: 'cust', header: 'Customer', render: (t) => <span className="text-xs">{t.customerName}</span> },
    { key: 'cat', header: 'Category', render: (t) => <span className="text-xs">{t.category.replace(/_/g, ' ')}</span> },
    { key: 'prio', header: 'Priority', render: (t) => <StatusBadge status={t.priority} /> },
    { key: 'status', header: 'Status', render: (t) => <StatusBadge status={t.status} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Support Ticket Queue"
        subtitle="Click any ticket to open customer conversation, internal notes, templates, and status transitions."
        actions={
          <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
            Create Ticket
          </Button>
        }
      />

      <DataTable
        data={tickets}
        columns={columns}
        keyExtractor={(t) => t.id}
        searchKeys={(t) => `${t.ticketNumber} ${t.subject} ${t.customerName} ${t.category}`}
        onRowClick={(t) => setActiveTicketId(t.id)}
      />

      <Drawer
        open={Boolean(activeTicket)}
        onClose={() => setActiveTicketId(null)}
        title={activeTicket ? `${activeTicket.ticketNumber} — ${activeTicket.subject}` : ''}
        subtitle={activeTicket ? `${activeTicket.customerName} • Assigned: ${activeTicket.assignedTo}` : ''}
      >
        {activeTicket && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <StatusBadge status={activeTicket.priority} />
                <StatusBadge status={activeTicket.status} />
              </div>
              <select
                value={activeTicket.status}
                onChange={async (e) => {
                  const next = e.target.value as TicketStatus;
                  try {
                    await supportService.updateStatus(activeTicket.id, next);
                    toast.success(`Ticket updated to ${next}`);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : 'Unable to update ticket status');
                  }
                }}
                className="h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs font-semibold"
              >
                <option value="OPEN">OPEN</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="PENDING_CUSTOMER">PENDING_CUSTOMER</option>
                <option value="ESCALATED">ESCALATED</option>
                <option value="RESOLVED">RESOLVED</option>
                <option value="CLOSED">CLOSED</option>
              </select>
            </div>

            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {activeTicket.messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-xl text-xs ${
                    m.senderRole === 'INTERNAL_NOTE'
                      ? 'bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800'
                      : m.senderRole === 'SUPPORT'
                        ? 'bg-blue-50 dark:bg-blue-950/30 ml-6'
                        : 'bg-slate-100 dark:bg-slate-800 mr-6'
                  }`}
                >
                  <div className="flex justify-between font-bold mb-1">
                    <span>{m.senderName} ({m.senderRole})</span>
                    <span className="text-[10px] text-slate-400">{formatDateTime(m.timestamp)}</span>
                  </div>
                  <p>{m.message}</p>
                </div>
              ))}
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <p className="text-[11px] font-bold uppercase text-slate-400">Quick Templates</p>
              <div className="flex flex-wrap gap-1.5">
                {RESPONSE_TEMPLATES.map((tpl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setReplyText(tpl)}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-100 text-left"
                  >
                    Template #{idx + 1}
                  </button>
                ))}
              </div>

              <textarea
                rows={3}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={isInternalNote ? 'Write internal note (hidden from customer)...' : 'Write reply to customer...'}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs"
              />
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={isInternalNote} onChange={(e) => setIsInternalNote(e.target.checked)} />
                  Internal Support Note
                </label>
                <Button
                  size="sm"
                  leftIcon={<Send className="h-3.5 w-3.5" />}
                  onClick={async () => {
                    if (!replyText.trim()) return;
                    try {
                      await supportService.addTicketMessage(activeTicket.id, replyText, isInternalNote);
                      setReplyText('');
                      toast.success(isInternalNote ? 'Internal note saved' : 'Reply sent to customer');
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Unable to post message');
                    }
                  }}
                >
                  Send
                </Button>
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Support Ticket">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await supportService.createTicket({
                id: `tkt-${Date.now()}`,
                ticketNumber: `TKT-${Math.floor(8500 + Math.random() * 999)}`,
                customerId: 'cust-01',
                customerName: 'Aarav Sharma',
                category: newCat,
                priority: newPrio,
                status: 'OPEN',
                assignedTo: 'Meera Joshi',
                subject: newSubj,
                description: newSubj,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                slaDueAt: '2026-12-20T18:00:00.000Z',
                messages: [],
              });
              setCreateOpen(false);
              setNewSubj('');
              toast.success('Ticket added');
            } catch (err) {
              toast.error(err instanceof Error ? err.message : 'Unable to create ticket');
            }
          }}
          className="space-y-4"
        >
          <Input label="Subject" required value={newSubj} onChange={(e) => setNewSubj(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <select value={newCat} onChange={(e) => setNewCat(e.target.value as SupportTicket['category'])} className="h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm">
              <option value="BOOKING">BOOKING</option>
              <option value="PAYMENT">PAYMENT</option>
              <option value="VEHICLE">VEHICLE</option>
              <option value="REFUND">REFUND</option>
              <option value="CANCELLATION">CANCELLATION</option>
              <option value="OTHER">OTHER</option>
              <option value="REFUND_DISPUTE">REFUND_DISPUTE</option>
              <option value="DAMAGE_DISPUTE">DAMAGE_DISPUTE</option>
              <option value="ROADSIDE_ASSISTANCE">ROADSIDE_ASSISTANCE</option>
            </select>
            <select value={newPrio} onChange={(e) => setNewPrio(e.target.value as TicketPriority)} className="h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm">
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="URGENT">URGENT</option>
            </select>
          </div>
          <Button type="submit" className="w-full">Create Ticket</Button>
        </form>
      </Modal>
    </div>
  );
};

export const SupportDisputesPage: React.FC = () => {
  const { tickets } = useMockRepository();
  const disputes = tickets.filter((t) => t.category.includes('DISPUTE') || t.status === 'ESCALATED');

  return (
    <div className="space-y-6">
      <PageHeader title="Refund & Damage Disputes Escalation" subtitle="Review escalated refund/damage claims and resolve with Finance or Operations." />
      <div className="space-y-3">
        {disputes.map((d) => (
          <Card key={d.id} className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-bold text-sm">{d.ticketNumber}: {d.subject}</p>
              <p className="text-xs text-slate-500">{d.customerName} • {d.category} • {d.description}</p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={d.status} />
              {d.status !== 'RESOLVED' && (
                <Button
                  size="sm"
                  variant="success"
                  onClick={async () => {
                    try {
                      await supportService.updateStatus(d.id, 'RESOLVED');
                      toast.success(`${d.ticketNumber} resolved`);
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Unable to resolve dispute');
                    }
                  }}
                >
                  Mark Resolved
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

export const SupportRoadsidePage: React.FC = () => (
  <div className="space-y-6">
    <PageHeader title="Emergency Roadside Assistance (RSA)" subtitle="24/7 pan-India emergency dispatch coordination (Demo)." />
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <Card className="border-red-200 dark:border-red-900/50 space-y-3">
        <div className="flex items-center gap-2 text-[#DC2626] font-bold">
          <PhoneCall className="h-5 w-5" /> Active RSA Hotline: 1800-120-DRIVE
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Immediate flatbed towing, jumpstart, puncture assistance, and replacement vehicle dispatch across Bengaluru, Mumbai, Delhi NCR, Hyderabad, Pune, Chennai & Goa.
        </p>
        <Button variant="danger" size="sm" onClick={() => toast.success('Simulated RSA partner van dispatched!')}>
          Simulate Emergency RSA Dispatch
        </Button>
      </Card>
      <Card className="space-y-2 text-xs">
        <h3 className="font-bold text-sm">Partner Tow Networks</h3>
        <p>• ReadyAssist India — Bengaluru, Hyderabad, Chennai</p>
        <p>• Crossroads Helpline — Delhi NCR, Mumbai, Pune</p>
        <p>• Coastal Rescue Goa — Panaji & Dabolim</p>
      </Card>
    </div>
  </div>
);

export const SupportKnowledgeBasePage: React.FC = () => {
  const faqs = useMockRepository((s) => s.faqs);
  return (
    <div className="space-y-6">
      <PageHeader title="Support Knowledge Base & FAQs" subtitle="Standard operating procedures and customer-facing FAQ answers." />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {faqs.map((f) => (
          <Card key={f.id} className="space-y-1.5">
            <span className="text-[11px] font-bold uppercase text-[#2563EB] flex items-center gap-1">
              <BookOpen className="h-3.5 w-3.5" /> {f.category}
            </span>
            <h3 className="font-bold text-sm">{f.question}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">{f.answer}</p>
          </Card>
        ))}
      </div>
    </div>
  );
};
