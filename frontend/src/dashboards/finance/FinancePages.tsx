import React, { useState } from 'react';
import {
  CheckCircle,
  Download,
  FileBarChart,
  IndianRupee,
  Landmark,
  ReceiptIndianRupee,
  RotateCcw,
} from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useMockRepository } from '../../mocks/mockRepository';
import type { Booking, PaymentTransaction } from '../../types/domain';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { ChartCard } from '../../components/charts/ChartCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DataTable, type ColumnDef } from '../../components/tables/DataTable';
import { InvoicePreviewModal } from '../../components/common/InvoicePreviewModal';
import { exportToCsv } from '../../utils/csvExport';
import { formatDate, formatINR } from '../../utils/formatters';
import { toast } from 'sonner';

const FINANCE_TREND = [
  { month: 'Jul', income: 1420000, expense: 410000 },
  { month: 'Aug', income: 1580000, expense: 430000 },
  { month: 'Sep', income: 1690000, expense: 465000 },
  { month: 'Oct', income: 1940000, expense: 495000 },
  { month: 'Nov', income: 2180000, expense: 520000 },
  { month: 'Dec', income: 2450000, expense: 560000 },
];

export const FinanceOverviewPage: React.FC = () => {
  const { payments, bookings, owners } = useMockRepository();
  const totalRevenue = payments.filter((p) => p.type === 'RENTAL_PAYMENT' && p.status === 'SUCCESS').reduce((s, p) => s + p.amount, 0);
  const outstanding = bookings.filter((b) => b.paymentStatus === 'PENDING').reduce((s, b) => s + b.totalAmount, 0);
  const depositsHeld = bookings.filter((b) => ['ACTIVE', 'CONFIRMED', 'READY_FOR_PICKUP'].includes(b.status)).reduce((s, b) => s + b.securityDeposit, 0);
  const pendingRefunds = payments.filter((p) => p.type === 'REFUND' && p.status === 'PENDING').length;
  const ownerPayoutDue = owners.reduce((s, o) => s + o.pendingPayout, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance & INR Settlement Control"
        subtitle="Simulated payment reconciliation, GST billing, security deposits, and owner payouts."
        actions={
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={() => {
              exportToCsv(
                'drivesphere-finance-ledger.csv',
                payments.map((p) => ({
                  invoice: p.invoiceNumber,
                  bookingRef: p.bookingRef,
                  type: p.type,
                  method: p.method,
                  amountINR: p.amount,
                  gstINR: p.taxAmount,
                  status: p.status,
                }))
              );
              toast.success('Exported finance ledger CSV');
            }}
          >
            Export Ledger CSV
          </Button>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard title="Total Revenue" value={formatINR(totalRevenue, true)} accentColor="green" icon={<IndianRupee className="h-5 w-5" />} />
        <StatCard title="Dec Revenue" value={formatINR(2450000, true)} accentColor="blue" icon={<ReceiptIndianRupee className="h-5 w-5" />} />
        <StatCard title="Outstanding" value={formatINR(outstanding, true)} accentColor="amber" icon={<IndianRupee className="h-5 w-5" />} />
        <StatCard title="Pending Refunds" value={pendingRefunds} accentColor="red" icon={<RotateCcw className="h-5 w-5" />} />
        <StatCard title="Deposits Held" value={formatINR(depositsHeld, true)} accentColor="slate" icon={<Landmark className="h-5 w-5" />} />
        <StatCard title="Owner Payouts Due" value={formatINR(ownerPayoutDue, true)} accentColor="amber" icon={<Landmark className="h-5 w-5" />} />
      </div>

      <ChartCard title="Monthly Income vs Operational Expenditure (INR)" subtitle="Simulated demo financial trend">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={FINANCE_TREND}>
            <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
            <XAxis dataKey="month" fontSize={12} />
            <YAxis fontSize={12} tickFormatter={(v) => `₹${v / 100000}L`} />
            <Tooltip formatter={(val: number) => formatINR(val)} />
            <Area type="monotone" dataKey="income" name="Gross Income" stroke="#2563EB" fill="#3B82F6" fillOpacity={0.2} />
            <Area type="monotone" dataKey="expense" name="Expenses" stroke="#F59E0B" fill="#F59E0B" fillOpacity={0.18} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
};

export const FinanceTransactionsPage: React.FC = () => {
  const { payments, bookings } = useMockRepository();
  const [invoiceBooking, setInvoiceBooking] = useState<Booking | null>(null);

  const columns: ColumnDef<PaymentTransaction>[] = [
    { key: 'inv', header: 'Invoice #', render: (p) => <span className="font-mono text-xs font-bold text-[#2563EB]">{p.invoiceNumber}</span> },
    { key: 'ref', header: 'Booking Ref', render: (p) => <span className="font-mono text-xs">{p.bookingRef}</span> },
    { key: 'cust', header: 'Customer', render: (p) => <span>{p.customerName}</span> },
    { key: 'type', header: 'Type', render: (p) => <span className="text-xs font-semibold">{p.type.replace(/_/g, ' ')}</span> },
    { key: 'method', header: 'Method', render: (p) => <span className="text-xs">{p.method}</span> },
    { key: 'amt', header: 'Amount', render: (p) => <span className="font-bold tabular-nums">{formatINR(p.amount)}</span> },
    { key: 'status', header: 'Status', render: (p) => <StatusBadge status={p.status} /> },
    {
      key: 'act',
      header: 'Invoice',
      render: (p) => {
        const b = bookings.find((x) => x.id === p.bookingId);
        return b ? (
          <Button size="sm" variant="outline" onClick={() => setInvoiceBooking(b)}>
            Preview / Print
          </Button>
        ) : null;
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Transactions & Printable GST Invoices" subtitle="All payment records are simulated for frontend demonstration." />
      <DataTable data={payments} columns={columns} keyExtractor={(p) => p.id} searchKeys={(p) => `${p.invoiceNumber} ${p.bookingRef} ${p.customerName}`} />
      <InvoicePreviewModal open={Boolean(invoiceBooking)} onClose={() => setInvoiceBooking(null)} booking={invoiceBooking || undefined} />
    </div>
  );
};

export const FinanceRefundsDepositsPage: React.FC = () => {
  const { payments, updatePaymentStatus } = useMockRepository();
  const refunds = payments.filter((p) => p.type === 'REFUND' || p.type === 'SECURITY_DEPOSIT');

  return (
    <div className="space-y-6">
      <PageHeader title="Refund Approvals & Security Deposit Tracking" subtitle="Approve simulated refund batches and track deposit releases." />
      <Card className="divide-y divide-slate-100 dark:divide-slate-800">
        {refunds.map((r) => (
          <div key={r.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
            <div>
              <p className="font-bold">{r.invoiceNumber} — {r.type.replace(/_/g, ' ')}</p>
              <p className="text-xs text-slate-500">{r.customerName} • {r.bookingRef} • {formatDate(r.createdAt)}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-bold tabular-nums">{formatINR(r.amount)}</span>
              <StatusBadge status={r.status} />
              {r.status !== 'SUCCESS' && (
                <Button
                  size="sm"
                  variant="success"
                  leftIcon={<CheckCircle className="h-3.5 w-3.5" />}
                  onClick={() => {
                    updatePaymentStatus(r.id, 'SUCCESS');
                    toast.success(`Simulated ${r.type.toLowerCase()} cleared for ${r.bookingRef}`);
                  }}
                >
                  Approve Release
                </Button>
              )}
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
};

export const FinancePayoutsPage: React.FC = () => {
  const { owners, updateOwner, addPayment } = useMockRepository();
  return (
    <div className="space-y-6">
      <PageHeader title="Owner Commission & Payout Releases" subtitle="Settle pending owner earnings after platform commission." />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {owners.map((o) => (
          <Card key={o.id} className="space-y-3">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-bold text-sm">{o.businessName}</h3>
                <p className="text-xs text-slate-500">{o.name} • {o.bankAccountMasked}</p>
              </div>
              <span className="text-xs font-semibold text-[#2563EB]">{o.commissionRatePercent}% Fee</span>
            </div>
            <div className="flex justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
              <span>Pending Payout:</span>
              <span className="font-extrabold text-sm tabular-nums">{formatINR(o.pendingPayout)}</span>
            </div>
            <Button
              size="sm"
              className="w-full"
              disabled={o.pendingPayout <= 0}
              onClick={() => {
                addPayment({
                  id: `pay-${Date.now()}`,
                  invoiceNumber: `PAYOUT-${Date.now().toString().slice(-5)}`,
                  bookingId: 'bkg-001',
                  bookingRef: 'BATCH-PAYOUT',
                  customerId: o.id,
                  customerName: o.businessName,
                  ownerId: o.id,
                  type: 'OWNER_PAYOUT',
                  method: 'BANK_TRANSFER',
                  amount: o.pendingPayout,
                  taxAmount: 0,
                  commissionAmount: 0,
                  status: 'SUCCESS',
                  createdAt: new Date().toISOString(),
                  referenceId: `SIM-NEFT-${Date.now()}`,
                });
                updateOwner(o.id, { pendingPayout: 0 });
                toast.success(`Simulated payout released to ${o.businessName}`);
              }}
            >
              Release Payout (Simulated)
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
};

export const FinanceReportsPage: React.FC = () => {
  const { payments, coupons } = useMockRepository();
  const gstCollected = payments.reduce((s, p) => s + p.taxAmount, 0);
  const commissionEarned = payments.reduce((s, p) => s + p.commissionAmount, 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Tax Summary, Coupons & Reconciliation" subtitle="GST (18%) summary, promotional discount impact, and monthly reconciliation." />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="GST Collected (18%)" value={formatINR(gstCollected)} accentColor="blue" icon={<FileBarChart className="h-5 w-5" />} />
        <StatCard title="Platform Commission" value={formatINR(commissionEarned)} accentColor="green" icon={<IndianRupee className="h-5 w-5" />} />
        <StatCard title="Active Coupons" value={coupons.filter((c) => c.active).length} accentColor="amber" icon={<ReceiptIndianRupee className="h-5 w-5" />} />
      </div>
    </div>
  );
};
