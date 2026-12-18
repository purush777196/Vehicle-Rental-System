import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, MessageSquarePlus, Scale, Sparkles } from 'lucide-react';
import { useMockRepository } from '../../mocks/mockRepository';
import { useAppStore } from '../../store/appStore';
import { PageHeader } from '../../components/common/PageHeader';
import { VehicleCard } from '../../components/common/VehicleCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { FileUploadPreview } from '../../components/common/FileUploadPreview';
import { Input } from '../../components/ui/Input';
import { Switch } from '../../components/ui/Switch';
import { InvoicePreviewModal } from '../../components/common/InvoicePreviewModal';
import type { Booking } from '../../types/domain';
import { formatDate, formatINR } from '../../utils/formatters';
import { toast } from 'sonner';

export const CustomerBrowsePage: React.FC = () => {
  const { vehicles, favoriteVehicleIds, compareVehicleIds, recentlyViewedIds, toggleFavorite, toggleCompare } =
    useMockRepository();
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('ALL');

  const filtered = vehicles
    .filter((v) => !v.archived)
    .filter((v) => (cat === 'ALL' ? true : v.category === cat))
    .filter((v) =>
      search.trim()
        ? v.name.toLowerCase().includes(search.toLowerCase()) || v.city.toLowerCase().includes(search.toLowerCase())
        : true
    );

  const recent = vehicles.filter((v) => recentlyViewedIds.includes(v.id)).slice(0, 3);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Discover Fleet"
        subtitle="Browse, compare, and save vehicles directly from your Customer portal."
        actions={
          <Link to="/compare">
            <Button variant="outline" size="sm" leftIcon={<Scale className="h-4 w-4" />}>
              Compare ({compareVehicleIds.length})
            </Button>
          </Link>
        }
      />

      <Card className="flex flex-col sm:flex-row gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search model or city..."
          className="flex-1 h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
        />
        <select
          value={cat}
          onChange={(e) => setCat(e.target.value)}
          className="h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
        >
          <option value="ALL">All Categories</option>
          <option value="CAR">Cars</option>
          <option value="SUV">SUVs</option>
          <option value="ELECTRIC">Electric</option>
          <option value="LUXURY">Luxury</option>
          <option value="BIKE">Bikes</option>
          <option value="SCOOTER">Scooters</option>
          <option value="VAN">Vans</option>
          <option value="COMMERCIAL">Commercial</option>
        </select>
      </Card>

      {recent.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-[#F59E0B]" /> Recently Viewed & Personalized Picks
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {recent.map((v) => (
              <VehicleCard
                key={v.id}
                vehicle={v}
                isFavorite={favoriteVehicleIds.includes(v.id)}
                isCompared={compareVehicleIds.includes(v.id)}
                onToggleFavorite={toggleFavorite}
                onToggleCompare={toggleCompare}
              />
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.slice(0, 18).map((v) => (
          <VehicleCard
            key={v.id}
            vehicle={v}
            isFavorite={favoriteVehicleIds.includes(v.id)}
            isCompared={compareVehicleIds.includes(v.id)}
            onToggleFavorite={toggleFavorite}
            onToggleCompare={toggleCompare}
          />
        ))}
      </div>
    </div>
  );
};

export const CustomerFavoritesPage: React.FC = () => {
  const { vehicles, favoriteVehicleIds, compareVehicleIds, toggleFavorite, toggleCompare } = useMockRepository();
  const favs = vehicles.filter((v) => favoriteVehicleIds.includes(v.id));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Favorites & Comparison"
        subtitle="Your saved shortlist and side-by-side comparison tray."
        actions={
          <Link to="/compare">
            <Button size="sm" leftIcon={<Scale className="h-4 w-4" />}>
              Open Full Comparison ({compareVehicleIds.length})
            </Button>
          </Link>
        }
      />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {favs.map((v) => (
          <VehicleCard
            key={v.id}
            vehicle={v}
            isFavorite
            isCompared={compareVehicleIds.includes(v.id)}
            onToggleFavorite={toggleFavorite}
            onToggleCompare={toggleCompare}
          />
        ))}
      </div>
    </div>
  );
};

export const CustomerPaymentsPage: React.FC = () => {
  const { payments, bookings } = useMockRepository();
  const myPayments = payments.filter((p) => p.customerId === 'cust-01' || p.customerId === 'cust-02');
  const refunds = myPayments.filter((p) => p.type === 'REFUND');
  const [invoiceBooking, setInvoiceBooking] = useState<Booking | null>(null);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments, Invoices & Refund Tracking"
        subtitle="Simulated payment history and downloadable GST tax invoices."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 space-y-4">
          <h2 className="text-base font-bold">Payment History</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {myPayments.map((p) => {
              const linked = bookings.find((b) => b.id === p.bookingId);
              return (
                <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-bold">{p.invoiceNumber} • {p.type.replace(/_/g, ' ')}</p>
                    <p className="text-xs text-slate-500">Ref: {p.bookingRef} • {formatDate(p.createdAt)} • {p.method}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold tabular-nums">{formatINR(p.amount)}</span>
                    <StatusBadge status={p.status} />
                    {linked && (
                      <Button size="sm" variant="ghost" leftIcon={<FileText className="h-3.5 w-3.5" />} onClick={() => setInvoiceBooking(linked)}>
                        Invoice
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-base font-bold">Refund Tracker</h2>
          {refunds.length === 0 ? (
            <p className="text-xs text-slate-500">No pending refunds.</p>
          ) : (
            refunds.map((r) => (
              <div key={r.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 text-xs space-y-1">
                <div className="flex justify-between font-bold">
                  <span>{r.bookingRef}</span>
                  <span>{formatINR(r.amount)}</span>
                </div>
                <StatusBadge status={r.status} />
              </div>
            ))
          )}
        </Card>
      </div>

      <InvoicePreviewModal
        open={Boolean(invoiceBooking)}
        onClose={() => setInvoiceBooking(null)}
        booking={invoiceBooking || undefined}
      />
    </div>
  );
};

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

export const CustomerProfilePage: React.FC = () => {
  const { customers, updateCustomer } = useMockRepository();
  const profile = customers[0];
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [address, setAddress] = useState(profile.address);
  const [emergencyPhone, setEmergencyPhone] = useState(profile.emergencyContactPhone);
  const [smsAlerts, setSmsAlerts] = useState(true);
  const [emailInvoices, setEmailInvoices] = useState(true);

  return (
    <div className="space-y-6">
      <PageHeader title="Customer Profile, KYC & Preferences" subtitle="Manage driving licence preview, address, emergency contact, and notifications." />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Personal & Address Details</h2>
            <StatusBadge status={profile.verificationStatus} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} />
            <Input label="Mobile Number" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <Input label="Residential Address" value={address} onChange={(e) => setAddress(e.target.value)} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Emergency Contact" value={profile.emergencyContactName} readOnly />
            <Input label="Emergency Phone" value={emergencyPhone} onChange={(e) => setEmergencyPhone(e.target.value)} />
          </div>
          <FileUploadPreview label="Driving Licence Upload Preview" initialFileName={profile.licencePreviewLabel} />
          <Button
            onClick={() => {
              updateCustomer(profile.id, { name, phone, address, emergencyContactPhone: emergencyPhone });
              toast.success('Profile updated in demo repository');
            }}
          >
            Save Profile Changes
          </Button>
        </Card>

        <Card className="lg:col-span-5 space-y-5">
          <div className="space-y-2">
            <h2 className="text-base font-bold">Saved Payment Placeholders</h2>
            <p className="text-xs text-slate-500">Masked demo identifiers only — no real card numbers stored.</p>
            {profile.savedPaymentMasks.map((mask) => (
              <div key={mask} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-mono">
                {mask}
              </div>
            ))}
          </div>
          <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-bold">Notification Preferences</h2>
            <Switch checked={smsAlerts} onChange={setSmsAlerts} label="SMS Pickup & OTP Alerts" />
            <Switch checked={emailInvoices} onChange={setEmailInvoices} label="Email GST Invoices" />
          </div>
        </Card>
      </div>
    </div>
  );
};
