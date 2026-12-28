import React, { useState } from 'react';
import { MessageSquarePlus } from 'lucide-react';
import { useMockRepository } from '../../mocks/mockRepository';
import { useAppStore } from '../../store/appStore';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Input } from '../../components/ui/Input';
import { toast } from 'sonner';

export { CustomerBrowsePage } from './CustomerBrowsePage';
export { CustomerFavoritesPage } from './CustomerFavoritesPage';
export { CustomerPaymentsPage } from './CustomerPaymentsPage';

export const CustomerSupportPage: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const { tickets, reviews, addTicket } = useMockRepository();
  const [subject, setSubject] = useState('');
  const [desc, setDesc] = useState('');

  const myTickets = tickets.filter((t) => t.customerId === 'cust-01' || t.customerName === currentUser?.name);
  const myReviews = reviews.slice(0, 6);

  return (
    <div className="space-y-6">
      <PageHeader title="Support Tickets & My Reviews" subtitle="Raise an issue or review past rental feedback." />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <MessageSquarePlus className="h-4 w-4 text-[#2563EB]" /> Raise Support Ticket
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!subject.trim()) return;
              addTicket({
                id: `tkt-${Date.now()}`,
                ticketNumber: `TKT-${Math.floor(9000 + Math.random() * 999)}`,
                customerId: 'cust-01',
                customerName: currentUser?.name || 'Aarav Sharma',
                category: 'BOOKING',
                priority: 'MEDIUM',
                status: 'OPEN',
                assignedTo: 'Meera Joshi',
                subject,
                description: desc,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                slaDueAt: '2026-12-20T18:00:00.000Z',
                messages: [
                  {
                    id: `m-${Date.now()}`,
                    senderName: currentUser?.name || 'Customer',
                    senderRole: 'CUSTOMER',
                    message: desc,
                    timestamp: new Date().toISOString(),
                  },
                ],
              });
              setSubject('');
              setDesc('');
              toast.success('Support ticket created and queued in Customer Support Dashboard!');
            }}
            className="space-y-3"
          >
            <Input label="Subject" required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Need invoice copy or pickup help" />
            <textarea
              required
              rows={4}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Describe your request..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm"
            />
            <Button type="submit" className="w-full">Submit Ticket</Button>
          </form>
        </Card>

        <Card className="lg:col-span-7 space-y-4">
          <h2 className="text-base font-bold">My Support Tickets ({myTickets.length})</h2>
          <div className="space-y-3">
            {myTickets.slice(0, 5).map((t) => (
              <div key={t.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold">{t.ticketNumber}: {t.subject}</p>
                  <p className="text-xs text-slate-500">Assigned: {t.assignedTo}</p>
                </div>
                <StatusBadge status={t.status} />
              </div>
            ))}
          </div>

          <h2 className="text-base font-bold pt-4 border-t border-slate-200 dark:border-slate-800">Recent Vehicle Reviews</h2>
          <div className="space-y-2">
            {myReviews.slice(0, 3).map((r) => (
              <div key={r.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 text-xs">
                <p className="font-bold">{r.vehicleName} — {r.rating}★</p>
                <p className="text-slate-600 dark:text-slate-300 mt-0.5">{r.comment}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};

export { CustomerProfilePage } from './CustomerProfilePage';
