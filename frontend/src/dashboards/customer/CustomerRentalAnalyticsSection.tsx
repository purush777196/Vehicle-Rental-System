import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CalendarCheck,
  CalendarDays,
  Car,
  CheckCircle2,
  Download,
  IndianRupee,
  RotateCcw,
  Tag,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { ENV } from '../../config/env';
import { useMockRepository } from '../../mocks/mockRepository';
import { analyticsService } from '../../services/analyticsService';
import { useAppStore } from '../../store/appStore';
import {
  buildCustomerExpenseCsvRows,
  computeCustomerRentalAnalytics,
  type AnalyticsPeriodFilter,
  type CustomerRentalAnalyticsSummary,
} from '../../utils/customerAnalytics';
import { exportToCsv } from '../../utils/csvExport';
import { formatDate, formatINR, formatNumberIN } from '../../utils/formatters';
import { ChartCard } from '../../components/charts/ChartCard';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';

const PERIOD_OPTIONS: Array<{ value: AnalyticsPeriodFilter; label: string }> = [
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'QUARTERLY', label: 'Quarterly' },
  { value: 'YEARLY', label: 'Yearly' },
];

const TABLE_PAGE_SIZE = 5;

export const CustomerRentalAnalyticsSection: React.FC = () => {
  const navigate = useNavigate();
  const currentUser = useAppStore((s) => s.currentUser);
  const bookings = useMockRepository((s) => s.bookings);
  const payments = useMockRepository((s) => s.payments);

  const customerId = currentUser?.id?.startsWith('cust-') ? currentUser.id : 'cust-01';

  const [period, setPeriod] = useState<AnalyticsPeriodFilter>('YEARLY');
  const [page, setPage] = useState(1);
  const [liveAnalytics, setLiveAnalytics] = useState<CustomerRentalAnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(!ENV.USE_MOCK_API);
  const [loadError, setLoadError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    setPage(1);
  }, [period]);

  useEffect(() => {
    if (ENV.USE_MOCK_API) {
      setLoading(false);
      setLoadError('');
      return;
    }

    let active = true;
    setLoading(true);
    setLoadError('');

    analyticsService
      .getCustomerRentalAnalytics(customerId, period)
      .then((data) => {
        if (active) setLiveAnalytics(data);
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load customer rental analytics.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [customerId, period, reloadTick]);

  const mockAnalytics = useMemo(
    () =>
      computeCustomerRentalAnalytics({
        customerId,
        bookings,
        payments,
        period,
      }),
    [customerId, bookings, payments, period]
  );

  const analytics = ENV.USE_MOCK_API ? mockAnalytics : liveAnalytics;

  const totalPages = Math.max(1, Math.ceil((analytics?.expenseRows.length ?? 0) / TABLE_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(() => {
    if (!analytics) return [];
    const start = (safePage - 1) * TABLE_PAGE_SIZE;
    return analytics.expenseRows.slice(start, start + TABLE_PAGE_SIZE);
  }, [analytics, safePage]);

  const handleExportCsv = () => {
    if (!analytics || analytics.expenseRows.length === 0) {
      toast.info('No rental expense records available to export for this period.');
      return;
    }
    const csvRows = buildCustomerExpenseCsvRows(analytics.expenseRows);
    const filename = `drivesphere-rental-expenses-${period.toLowerCase()}.csv`;
    exportToCsv(filename, csvRows);
    toast.success(`Exported ${analytics.expenseRows.length} rental expense records to CSV.`);
  };

  if (loading) {
    return (
      <Card className="p-8 text-center text-sm text-slate-500">
        Calculating your rental expense summary and booking analytics...
      </Card>
    );
  }

  if (loadError) {
    return <ErrorState message={loadError} onRetry={() => setReloadTick((t) => t + 1)} />;
  }

  const summary = analytics ?? mockAnalytics;

  return (
    <div className="space-y-6" data-testid="customer-rental-analytics">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 w-fit"
          role="group"
          aria-label="Analytics time period"
        >
          {PERIOD_OPTIONS.map((opt) => {
            const active = period === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                data-testid={`analytics-period-${opt.value}`}
                onClick={() => setPeriod(opt.value)}
                aria-pressed={active}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#2563EB] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            data-testid="analytics-export-csv"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={handleExportCsv}
          >
            Export Expense CSV
          </Button>
          <Link to="/customer/payments">
            <Button size="sm" variant="ghost">
              View Payment History →
            </Button>
          </Link>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Bookings"
          value={formatNumberIN(summary.totalBookings)}
          subtitle={`${period.charAt(0) + period.slice(1).toLowerCase()} window`}
          icon={<CalendarCheck className="h-5 w-5" />}
        />
        <StatCard
          title="Completed Rentals"
          value={formatNumberIN(summary.completedRentals)}
          subtitle="Finished trips"
          accentColor="green"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
        <StatCard
          title="Cancelled Bookings"
          value={formatNumberIN(summary.cancelledBookings)}
          subtitle="Cancelled reservations"
          accentColor="red"
          icon={<XCircle className="h-5 w-5" />}
        />
        <StatCard
          title="Total Rental Expenses"
          value={formatINR(summary.totalRentalExpenses)}
          subtitle="Net active & completed spend"
          accentColor="blue"
          icon={<IndianRupee className="h-5 w-5" />}
        />
      </div>

      {/* Secondary Cost, Usage, Discounts & Separate Refund Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Average Rental Cost"
          value={formatINR(summary.averageRentalCost)}
          subtitle="Per non-cancelled booking"
          accentColor="slate"
          icon={<TrendingUp className="h-5 w-5" />}
        />
        <StatCard
          title="Total Rental Days"
          value={formatNumberIN(summary.totalRentalDays)}
          subtitle="Booked rental duration"
          accentColor="blue"
          icon={<CalendarDays className="h-5 w-5" />}
        />
        <StatCard
          title="Discounts & Promo Savings"
          value={formatINR(summary.totalDiscountsSaved)}
          subtitle="Coupons & rewards applied"
          accentColor="amber"
          icon={<Tag className="h-5 w-5" />}
        />
        <StatCard
          title="Refunded Amounts"
          value={formatINR(summary.totalRefundedAmount)}
          subtitle="Tracked separately from spend"
          accentColor="green"
          icon={<RotateCcw className="h-5 w-5" />}
        />
      </div>

      {summary.totalBookings === 0 && summary.totalRefundedAmount === 0 ? (
        <EmptyState
          title="No rentals found for this period"
          description="Try switching to the Yearly filter or book your next DriveSphere vehicle to unlock spending insights."
          actionLabel={period !== 'YEARLY' ? 'Show Yearly Summary' : 'Browse Vehicles'}
          onAction={() => {
            if (period !== 'YEARLY') {
              setPeriod('YEARLY');
            } else {
              navigate('/customer/browse');
            }
          }}
          icon={<BarChart3 className="h-6 w-6" />}
        />
      ) : (
        <>
          {/* Charts Row 1: Monthly Expenses & Booking Status Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7" data-testid="monthly-expense-chart">
              <ChartCard
                title="Monthly Rental Expense Summary (INR)"
                subtitle="Calculated from your booking charges and payment records"
              >
                {summary.monthlyExpenses.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">
                    No monthly expense entries in this timeframe.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={summary.monthlyExpenses}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                      <XAxis dataKey="monthLabel" fontSize={11} />
                      <YAxis
                        fontSize={11}
                        tickFormatter={(val: number) =>
                          val >= 1000 ? `₹${Math.round(val / 1000)}k` : `₹${val}`
                        }
                      />
                      <Tooltip formatter={(val: number) => formatINR(val)} />
                      <Legend />
                      <Bar
                        dataKey="expense"
                        name="Rental Expense"
                        fill="#2563EB"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="discounts"
                        name="Promo Savings"
                        fill="#F59E0B"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="refunds"
                        name="Refunded"
                        fill="#16A34A"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </ChartCard>
            </div>

            <div className="lg:col-span-5" data-testid="status-distribution-chart">
              <ChartCard
                title="Booking Status Distribution"
                subtitle="Breakdown across completed, upcoming, and cancelled trips"
              >
                {summary.statusDistribution.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">
                    No booking status data available.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={summary.statusDistribution}
                        dataKey="count"
                        nameKey="label"
                        cx="50%"
                        cy="46%"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={3}
                      >
                        {summary.statusDistribution.map((entry) => (
                          <Cell key={entry.status} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val: number, name: string) => [
                          `${val} ${val === 1 ? 'booking' : 'bookings'}`,
                          name,
                        ]}
                      />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </ChartCard>
            </div>
          </div>

          {/* Charts Row 2: Vehicle Category Usage & Frequently Rented Vehicles */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6" data-testid="category-usage-chart">
              <ChartCard
                title="Vehicle Category Usage"
                subtitle="Number of bookings and rental days by vehicle category"
              >
                {summary.categoryUsage.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">
                    No vehicle category activity recorded.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={summary.categoryUsage}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                      <XAxis dataKey="category" fontSize={11} />
                      <YAxis fontSize={11} allowDecimals={false} />
                      <Tooltip />
                      <Legend />
                      <Bar
                        dataKey="bookingsCount"
                        name="Bookings"
                        fill="#3B82F6"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="rentalDays"
                        name="Rental Days"
                        fill="#16A34A"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </ChartCard>
            </div>

            <Card className="lg:col-span-6 space-y-4" data-testid="frequent-vehicles-list">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Most Frequently Rented Vehicles
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Ranked by completed and active/upcoming bookings
                  </p>
                </div>
                <Car className="h-4 w-4 text-[#2563EB] shrink-0" />
              </div>

              {summary.frequentVehicles.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  No active or completed vehicle rentals in this period yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {summary.frequentVehicles.map((item, idx) => (
                    <div
                      key={item.vehicleId}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-950/60 text-[11px] font-bold text-[#2563EB]">
                            {idx + 1}
                          </span>
                          <Link
                            to={`/vehicles/${item.vehicleId}`}
                            className="font-semibold text-slate-900 dark:text-white hover:text-[#2563EB] truncate"
                          >
                            {item.vehicleName}
                          </Link>
                        </div>
                        <p className="text-xs text-slate-500 pl-7">
                          {item.vehicleCategory} • {item.vehicleRegistration} • Last trip{' '}
                          {formatDate(item.lastRentedAt)}
                        </p>
                      </div>
                      <div className="pl-7 sm:pl-0 flex sm:flex-col sm:items-end justify-between gap-1 text-xs shrink-0">
                        <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                          {formatINR(item.totalSpend)}
                        </span>
                        <span className="text-slate-500">
                          {item.rentalsCount} {item.rentalsCount === 1 ? 'rental' : 'rentals'} •{' '}
                          {item.totalDays} {item.totalDays === 1 ? 'day' : 'days'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Recent Rental Expense Summary Table */}
          <Card className="space-y-4" data-testid="rental-expense-table">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Recent Rental Expense Summary
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Booking-level breakdown of charges, discounts, refunds, and net INR spend
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-500">
                {summary.expenseRows.length}{' '}
                {summary.expenseRows.length === 1 ? 'record' : 'records'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wide text-slate-500">
                    <th className="py-2.5 pr-4 font-semibold">Reference</th>
                    <th className="py-2.5 pr-4 font-semibold">Vehicle</th>
                    <th className="py-2.5 pr-4 font-semibold">Dates & Days</th>
                    <th className="py-2.5 pr-4 font-semibold">Status</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Discounts</th>
                    <th className="py-2.5 pr-4 font-semibold text-right">Refunded</th>
                    <th className="py-2.5 font-semibold text-right">Net Expense</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pagedRows.map((row) => (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                    >
                      <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#2563EB] whitespace-nowrap">
                        <Link to="/customer/bookings" className="hover:underline">
                          {row.referenceCode}
                        </Link>
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {row.vehicleName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {row.vehicleCategory} • {row.vehicleRegistration}
                        </p>
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">
                        <p>{formatDate(row.pickupDate)}</p>
                        <p className="text-[11px] text-slate-400">
                          {row.rentalDays} {row.rentalDays === 1 ? 'day' : 'days'}
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="py-3 pr-4 text-right tabular-nums text-amber-600 dark:text-amber-400 font-medium whitespace-nowrap">
                        {row.discountAmount > 0 ? `-${formatINR(row.discountAmount)}` : '—'}
                      </td>
                      <td className="py-3 pr-4 text-right tabular-nums text-[#16A34A] font-medium whitespace-nowrap">
                        {row.refundedAmount > 0 ? formatINR(row.refundedAmount) : '—'}
                      </td>
                      <td className="py-3 text-right tabular-nums font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatINR(row.netExpense)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              page={safePage}
              totalPages={totalPages}
              totalItems={summary.expenseRows.length}
              pageSize={TABLE_PAGE_SIZE}
              onPageChange={setPage}
            />
          </Card>
        </>
      )}
    </div>
  );
};
