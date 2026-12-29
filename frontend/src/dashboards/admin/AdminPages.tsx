import React, { useState } from 'react';
import {
  Briefcase,
  Car,
  CheckCircle2,
  IndianRupee,
  Megaphone,
  Settings,
  ShieldCheck,
  Ticket,
  Users,
} from 'lucide-react';
import { useMockRepository } from '../../mocks/mockRepository';
import { adminService } from '../../services/adminService';
import { ALL_ROLES } from '../../config/roles';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Input } from '../../components/ui/Input';
import { Switch } from '../../components/ui/Switch';
import { Tabs } from '../../components/ui/Tabs';
import { formatDateTime, formatINR } from '../../utils/formatters';
import { toast } from 'sonner';

export const AdminOverviewPage: React.FC = () => {
  const { customers, owners, staff, vehicles, bookings, payments, tickets, auditLogs } = useMockRepository();
  const totalUsers = customers.length + owners.length + staff.length;
  const pendingVerifications =
    owners.filter((o) => o.verificationStatus === 'PENDING').length +
    vehicles.filter(v => v.approvalStatus === 'PENDING' || v.approvalStatus === 'UNDER_REVIEW').length;
  const openComplaints = tickets.filter((t) => t.status === 'OPEN' || t.status === 'ESCALATED').length;
  const revenue = payments.filter((p) => p.type === 'RENTAL_PAYMENT').reduce((s, p) => s + p.amount, 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Super Admin Command Center" subtitle="Full platform governance across users, verifications, commissions, coupons, and audit trails." />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard title="Registered Users" value={totalUsers} icon={<Users className="h-5 w-5" />} subtitle={`${customers.length} Cust • ${owners.length} Owners • ${staff.length} Staff`} />
        <StatCard title="Total Vehicles" value={vehicles.length} accentColor="blue" icon={<Car className="h-5 w-5" />} />
        <StatCard title="Total Bookings" value={bookings.length} accentColor="green" icon={<Briefcase className="h-5 w-5" />} />
        <StatCard title="Platform Revenue" value={formatINR(revenue, true)} accentColor="green" icon={<IndianRupee className="h-5 w-5" />} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <StatCard title="Pending Verification Requests" value={pendingVerifications} accentColor="amber" icon={<ShieldCheck className="h-5 w-5" />} />
        <StatCard title="Open / Escalated Tickets" value={openComplaints} accentColor="red" icon={<Ticket className="h-5 w-5" />} />
      </div>

      <Card className="space-y-3">
        <h2 className="text-base font-bold">Recent Platform Audit Logs</h2>
        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          {auditLogs.slice(0, 6).map((a) => (
            <div key={a.id} className="py-2.5 flex justify-between gap-4">
              <div>
                <p className="font-bold">{a.action} • <span className="text-[#2563EB]">{a.entityType} ({a.entityId})</span></p>
                <p className="text-slate-500">{a.details}</p>
              </div>
              <span className="text-slate-400 whitespace-nowrap">{formatDateTime(a.timestamp)}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

export const AdminUsersPage: React.FC = () => {
  const { customers, owners, staff, addAuditLog } = useMockRepository();
  const [tab, setTab] = useState('CUSTOMERS');

  return (
    <div className="space-y-6">
      <PageHeader title="Users, Staff & Role Permissions" subtitle="Manage customers, vehicle owners, internal staff, suspensions, and role permissions." />

      <Tabs
        items={[
          { id: 'CUSTOMERS', label: 'Customers', count: customers.length },
          { id: 'OWNERS', label: 'Vehicle Owners', count: owners.length },
          { id: 'STAFF', label: 'Staff', count: staff.length },
          { id: 'ROLES', label: 'Roles & Permissions', count: ALL_ROLES.length },
        ]}
        activeId={tab}
        onChange={setTab}
      />

      {tab === 'CUSTOMERS' && (
        <Card className="divide-y divide-slate-100 dark:divide-slate-800">
          {customers.slice(0, 12).map((c) => (
            <div key={c.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <p className="font-bold">{c.name} <span className="text-xs text-slate-400">({c.city})</span></p>
                <p className="text-xs text-slate-500">{c.email} • {c.drivingLicenceNumber}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={c.verificationStatus} />
                <StatusBadge status={c.status} />
                <Button
                  size="sm"
                  variant={c.status === 'ACTIVE' ? 'danger' : 'success'}
                  onClick={async () => {
                    const next = c.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
                    try {
                      await adminService.updateCustomerStatus(c.id, next);
                      addAuditLog({ actorName: 'Aditya Menon', actorRole: 'SUPER_ADMIN', action: `CUSTOMER_${next}`, entityType: 'Customer', entityId: c.id, details: `${c.name} set to ${next}` });
                      toast.info(`${c.name} is now ${next}`);
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Unable to update customer status');
                    }
                  }}
                >
                  {c.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                </Button>
              </div>
            </div>
          ))}
        </Card>
      )}

      {tab === 'OWNERS' && (
        <Card className="divide-y divide-slate-100 dark:divide-slate-800">
          {owners.map((o) => (
            <div key={o.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <p className="font-bold">{o.businessName} — {o.name}</p>
                <p className="text-xs text-slate-500">{o.city} • GST: {o.gstNumber}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={o.verificationStatus} />
                <StatusBadge status={o.status} />
                <Button
                  size="sm"
                  variant={o.status === 'ACTIVE' ? 'danger' : 'success'}
                  onClick={async () => {
                    const next = o.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
                    try {
                      await adminService.updateOwnerStatus(o.id, next);
                      toast.info(`${o.businessName} set to ${next}`);
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Unable to update owner status');
                    }
                  }}
                >
                  {o.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                </Button>
              </div>
            </div>
          ))}
        </Card>
      )}

      {tab === 'STAFF' && (
        <Card className="divide-y divide-slate-100 dark:divide-slate-800">
          {staff.map((s) => (
            <div key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <p className="font-bold">{s.name}</p>
                <p className="text-xs text-slate-500">{s.email} • {s.branchName}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">{s.role}</span>
                <StatusBadge status={s.status} />
              </div>
            </div>
          ))}
        </Card>
      )}

      {tab === 'ROLES' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ALL_ROLES.map((r) => (
            <Card key={r.role} className="space-y-2">
              <div className="flex justify-between items-center">
                <h3 className="font-bold text-sm">{r.label}</h3>
                <span className="font-mono text-[11px] text-slate-400">{r.role}</span>
              </div>
              <p className="text-xs text-slate-500">{r.description}</p>
              <div className="flex flex-wrap gap-1 pt-1">
                {r.permissions.map((perm) => (
                  <span key={perm} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono">
                    {perm}
                  </span>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export const AdminVerificationsPage: React.FC = () => {
  const { vehicles, owners, customers, addAuditLog } = useMockRepository();
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const pendingVehicles = vehicles.filter(v => v.approvalStatus === 'PENDING' || v.approvalStatus === 'UNDER_REVIEW');
  const pendingOwners = owners.filter((o) => o.verificationStatus === 'PENDING');
  const pendingCustomers = customers.filter((c) => c.verificationStatus === 'PENDING');

  return (
    <div className="space-y-6">
      <PageHeader title="KYC, Owner & Vehicle Approvals" subtitle="Approve or reject pending customer KYC, owner businesses, and newly listed vehicles." />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="space-y-3">
          <h2 className="text-base font-bold">Pending Vehicles ({pendingVehicles.length})</h2>
          {pendingVehicles.map((v) => (
            <div key={v.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <p className="font-bold">{v.name} ({v.registrationNumber})</p>
              <p className="text-slate-500">Owner: {v.ownerName} • {v.city}</p>
              <StatusBadge status={v.approvalStatus} />
              {v.approvalStatus === 'PENDING' && (
                <Button size="sm" variant="outline" onClick={async () => {
                  try { await adminService.approveVehicle(v.id, 'UNDER_REVIEW'); }
                  catch (err) { toast.error(err instanceof Error ? err.message : 'Unable to start review'); }
                }}>Start review</Button>
              )}
              <Input id={`reason-${v.id}`} label="Reason if rejecting" value={reasons[v.id] ?? ''}
                onChange={e => setReasons({ ...reasons, [v.id]: e.target.value })} />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="success"
                  onClick={async () => {
                    try {
                      await adminService.approveVehicle(v.id, 'APPROVED');
                      addAuditLog({ actorName: 'Aditya Menon', actorRole: 'SUPER_ADMIN', action: 'APPROVE_VEHICLE', entityType: 'Vehicle', entityId: v.id, details: `Approved ${v.name}` });
                      toast.success(`Approved ${v.name}`);
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Unable to approve vehicle');
                    }
                  }}
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={async () => {
                    try {
                      const reason = reasons[v.id]?.trim();
                      if (!reason) { toast.error('Enter a rejection reason'); return; }
                      await adminService.approveVehicle(v.id, 'REJECTED', reason);
                      toast.info(`Rejected ${v.name}`);
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Unable to reject vehicle');
                    }
                  }}
                >
                  Reject
                </Button>
              </div>
            </div>
          ))}
        </Card>

        <Card className="space-y-3">
          <h2 className="text-base font-bold">Pending Owners ({pendingOwners.length})</h2>
          {pendingOwners.map((o) => (
            <div key={o.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <p className="font-bold">{o.businessName}</p>
              <p className="text-slate-500">{o.name} • GST: {o.gstNumber}</p>
              <Button
                size="sm"
                variant="success"
                onClick={async () => {
                  try {
                    await adminService.verifyOwner(o.id, 'VERIFIED');
                    toast.success(`Verified ${o.businessName}`);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : 'Unable to verify owner');
                  }
                }}
              >
                Verify Owner KYC
              </Button>
            </div>
          ))}
        </Card>

        <Card className="space-y-3">
          <h2 className="text-base font-bold">Pending Customer DL ({pendingCustomers.length})</h2>
          {pendingCustomers.map((c) => (
            <div key={c.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <p className="font-bold">{c.name}</p>
              <p className="text-slate-500">DL: {c.drivingLicenceNumber}</p>
              <Button
                size="sm"
                variant="success"
                onClick={async () => {
                  try {
                    await adminService.verifyCustomer(c.id, 'VERIFIED');
                    toast.success(`Verified ${c.name}`);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : 'Unable to verify customer');
                  }
                }}
              >
                Approve Licence
              </Button>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
};

export const AdminOversightPage: React.FC = () => {
  const { bookings, payments, tickets } = useMockRepository();
  return (
    <div className="space-y-6">
      <PageHeader title="Platform Booking, Payment & Dispute Oversight" subtitle="Cross-functional summary across all branches." />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="Active Reservations" value={bookings.filter((b) => b.status === 'ACTIVE').length} icon={<Briefcase className="h-5 w-5" />} />
        <StatCard title="Successful Settlements" value={payments.filter((p) => p.status === 'SUCCESS').length} accentColor="green" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard title="Disputed Tickets" value={tickets.filter((t) => t.category.includes('DISPUTE')).length} accentColor="amber" icon={<Ticket className="h-5 w-5" />} />
      </div>
    </div>
  );
};

export const AdminPromotionsPage: React.FC = () => {
  const { coupons } = useMockRepository();
  const [code, setCode] = useState('');
  const [desc, setDesc] = useState('');
  const [val, setVal] = useState(15);

  return (
    <div className="space-y-6">
      <PageHeader title="Coupons, Banners & Announcements" subtitle="Create promotional campaigns and toggle active discount codes." />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2"><Megaphone className="h-4 w-4 text-[#2563EB]" /> Create Coupon</h2>
          <Input label="Coupon Code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="MONSOON15" />
          <Input label="Description" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="15% off on SUV weekend trips" />
          <Input label="Discount (%)" type="number" value={val} onChange={(e) => setVal(Number(e.target.value))} />
          <Button
            onClick={async () => {
              if (!code.trim()) return;
              try {
                await adminService.createCoupon({
                  id: `cpn-${Date.now()}`,
                  code,
                  description: desc || `${val}% discount`,
                  discountType: 'PERCENT',
                  discountValue: val,
                  minOrderAmount: 2000,
                  maxDiscount: 2000,
                  validUntil: '2027-06-30',
                  usageLimit: 500,
                });
                setCode('');
                setDesc('');
                toast.success('Coupon created');
              } catch (err) {
                toast.error(err instanceof Error ? err.message : 'Unable to create coupon');
              }
            }}
          >
            Publish Coupon
          </Button>
        </Card>

        <Card className="lg:col-span-7 space-y-3">
          <h2 className="text-base font-bold">Active & Scheduled Coupons</h2>
          {coupons.map((c) => (
            <div key={c.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <div>
                <p className="font-mono font-bold text-[#2563EB]">{c.code}</p>
                <p className="text-slate-500">{c.description}</p>
              </div>
              <Switch
                checked={c.active}
                onChange={async () => {
                  try {
                    await adminService.toggleCoupon(c.code);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : 'Unable to toggle coupon');
                  }
                }}
              />
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
};

export const AdminSettingsPage: React.FC = () => {
  const { platformCommissionPercent, auditLogs } = useMockRepository();
  const [rate, setRate] = useState(platformCommissionPercent);
  const [mfaRequired, setMfaRequired] = useState(true);
  const [strictConcurrency, setStrictConcurrency] = useState(true);

  return (
    <div className="space-y-6">
      <PageHeader title="System Configuration, Security & Audit Logs" subtitle="Platform commission, security policy placeholders, and audit viewer." />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2"><Settings className="h-4 w-4 text-[#2563EB]" /> Commission & Security</h2>
          <Input label="Default Platform Commission (%)" type="number" value={rate} onChange={(e) => setRate(Number(e.target.value))} />
          <Switch checked={mfaRequired} onChange={setMfaRequired} label="Enforce 2FA for Staff Roles (Spring Security Ready)" />
          <Switch checked={strictConcurrency} onChange={setStrictConcurrency} label="PostgreSQL Pessimistic Booking Lock Flag" />
          <Button
            onClick={async () => {
              try {
                await adminService.updateSetting('PLATFORM_COMMISSION_PERCENT', String(rate));
                toast.success(`Commission updated to ${rate}%`);
              } catch (err) {
                toast.error(err instanceof Error ? err.message : 'Unable to update commission');
              }
            }}
          >
            Save Platform Settings
          </Button>
        </Card>

        <Card className="lg:col-span-7 space-y-3">
          <h2 className="text-base font-bold">Full Audit Log Stream ({auditLogs.length})</h2>
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {auditLogs.map((a) => (
              <div key={a.id} className="py-2">
                <p className="font-bold">{a.actorName} — {a.action}</p>
                <p className="text-slate-500">{a.details} ({formatDateTime(a.timestamp)})</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
