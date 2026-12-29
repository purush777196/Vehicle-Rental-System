import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, History, Tag, TicketPercent } from 'lucide-react';
import { toast } from 'sonner';
import { useMockRepository } from '../../mocks/mockRepository';
import { useAppStore } from '../../store/appStore';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatDate, formatDateTime, formatINR } from '../../utils/formatters';

export const CustomerOffersPage: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const { coupons, couponUsages } = useMockRepository();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const customerId = currentUser?.id?.startsWith('cust-') ? currentUser.id : 'cust-01';
  const todayKey = new Date().toISOString().slice(0, 10);

  const activeOffers = useMemo(
    () =>
      coupons.filter(
        (c) => c.active && c.validUntil >= todayKey && c.usageCount < c.usageLimit
      ),
    [coupons, todayKey]
  );

  const myHistory = useMemo(
    () => couponUsages.filter((u) => u.customerId === customerId),
    [couponUsages, customerId]
  );

  const totalSaved = useMemo(
    () => myHistory.reduce((sum, u) => sum + u.discountAmount, 0),
    [myHistory]
  );

  const handleCopy = (code: string) => {
    setCopiedCode(code);
    toast.success(`Copied coupon code ${code}`);
    try {
      void navigator.clipboard?.writeText(code);
    } catch {
      // Clipboard API may be unavailable in headless environments
    }
    window.setTimeout(() => {
      setCopiedCode((prev) => (prev === code ? null : prev));
    }, 2000);
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Offers, Coupons & Usage History"
        subtitle="Browse active promotional discounts, copy coupon codes, and review past coupon savings."
        actions={
          <Link to="/customer/book">
            <Button size="sm" leftIcon={<TicketPercent className="h-4 w-4" />}>
              Apply in New Booking
            </Button>
          </Link>
        }
      />

      {/* Available Offers Section */}
      <section className="space-y-4" aria-labelledby="customer-offers-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="customer-offers-heading" className="text-lg font-bold text-slate-900 dark:text-white">
            Available Offers ({activeOffers.length})
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Total Demo Savings: <strong className="text-[#16A34A]">{formatINR(totalSaved)}</strong>
          </span>
        </div>

        {activeOffers.length === 0 ? (
          <EmptyState
            icon={<Tag className="h-6 w-6" />}
            title="No promotional offers active right now"
            description="Check back soon for new weekend road-trip and electric vehicle discount coupons."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {activeOffers.map((coupon) => {
              const alreadyUsed =
                coupon.singleUsePerCustomer &&
                myHistory.some((u) => u.couponCode.toUpperCase() === coupon.code.toUpperCase());
              const discountLabel =
                coupon.discountType === 'PERCENT'
                  ? `${coupon.discountValue}% OFF (up to ${formatINR(coupon.maxDiscount)})`
                  : `${formatINR(coupon.discountValue)} FLAT OFF`;

              return (
                <Card
                  key={coupon.id}
                  className="flex flex-col justify-between gap-4 border-slate-200 dark:border-slate-800"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-300 text-xs font-extrabold tracking-wide">
                        {discountLabel}
                      </span>
                      {alreadyUsed ? (
                        <StatusBadge status="USED" />
                      ) : (
                        <StatusBadge status="ACTIVE" />
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700">
                      <span className="font-mono text-sm font-extrabold text-slate-900 dark:text-white tracking-wider">
                        {coupon.code}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-label={`Copy coupon ${coupon.code}`}
                        leftIcon={
                          copiedCode === coupon.code ? (
                            <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )
                        }
                        onClick={() => handleCopy(coupon.code)}
                      >
                        {copiedCode === coupon.code ? 'Copied' : 'Copy'}
                      </Button>
                    </div>

                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                      {coupon.description}
                    </p>

                    <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                      <p>
                        Min Booking: <strong>{formatINR(coupon.minOrderAmount)}</strong> • Expires:{' '}
                        <strong>{formatDate(coupon.validUntil)}</strong>
                      </p>
                      {coupon.eligibleCategories && coupon.eligibleCategories.length > 0 && (
                        <p>Eligible Categories: {coupon.eligibleCategories.join(', ')}</p>
                      )}
                      {coupon.singleUsePerCustomer && (
                        <p className="text-amber-600 dark:text-amber-400 font-medium">
                          Single-use per customer
                        </p>
                      )}
                    </div>
                  </div>

                  <Link to={`/customer/book?coupon=${encodeURIComponent(coupon.code)}`}>
                    <Button className="w-full" size="sm" disabled={Boolean(alreadyUsed)}>
                      {alreadyUsed ? 'Already Redeemed' : 'Use in Checkout'}
                    </Button>
                  </Link>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Coupon Usage History */}
      <section className="space-y-4" aria-labelledby="coupon-usage-history-heading">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-[#2563EB]" />
          <h2 id="coupon-usage-history-heading" className="text-lg font-bold text-slate-900 dark:text-white">
            Coupon Usage History ({myHistory.length})
          </h2>
        </div>

        {myHistory.length === 0 ? (
          <EmptyState
            icon={<TicketPercent className="h-6 w-6" />}
            title="No coupons redeemed yet"
            description="Apply an available offer during booking checkout to track your INR savings here."
          />
        ) : (
          <Card padding="none" className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Coupon Code</th>
                  <th className="px-4 py-3">Booking Ref</th>
                  <th className="px-4 py-3">Original Amount</th>
                  <th className="px-4 py-3">Discount Saved</th>
                  <th className="px-4 py-3">Final Paid</th>
                  <th className="px-4 py-3">Redeemed On</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {myHistory.map((usage) => (
                  <tr key={usage.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-bold text-[#2563EB]">{usage.couponCode}</td>
                    <td className="px-4 py-3 font-mono text-xs">{usage.bookingRef}</td>
                    <td className="px-4 py-3 tabular-nums">{formatINR(usage.originalAmount)}</td>
                    <td className="px-4 py-3 font-bold text-[#16A34A] tabular-nums">
                      -{formatINR(usage.discountAmount)}
                    </td>
                    <td className="px-4 py-3 font-bold tabular-nums">{formatINR(usage.finalAmount)}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(usage.usedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>
    </div>
  );
};
