import React, { useState } from 'react';
import { Download, PieChart as PieIcon, SlidersHorizontal, Sparkles, TrendingUp, Users } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMockRepository } from '../../mocks/mockRepository';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { ChartCard } from '../../components/charts/ChartCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { exportToCsv } from '../../utils/csvExport';
import { formatINR } from '../../utils/formatters';
import { toast } from 'sonner';

const FORECAST_DATA = [
  { month: 'Jul', actual: 1420000, simulatedForecast: 1380000 },
  { month: 'Aug', actual: 1580000, simulatedForecast: 1510000 },
  { month: 'Sep', actual: 1690000, simulatedForecast: 1650000 },
  { month: 'Oct', actual: 1940000, simulatedForecast: 1890000 },
  { month: 'Nov', actual: 2180000, simulatedForecast: 2100000 },
  { month: 'Dec', actual: 2450000, simulatedForecast: 2390000 },
  { month: 'Jan (Sim)', actual: null, simulatedForecast: 2620000 },
  { month: 'Feb (Sim)', actual: null, simulatedForecast: 2790000 },
  { month: 'Mar (Sim)', actual: null, simulatedForecast: 3040000 },
];

const PEAK_HOURS = [
  { slot: '6-9 AM', bookings: 112 },
  { slot: '9-12 PM', bookings: 184 },
  { slot: '12-3 PM', bookings: 96 },
  { slot: '3-6 PM', bookings: 148 },
  { slot: '6-9 PM', bookings: 210 },
];

export const AnalyticsOverviewPage: React.FC = () => {
  const { vehicles, bookings, customers, owners } = useMockRepository();
  const [range, setRange] = useState('LAST_6_MONTHS');

  const categoryDemand = ['SUV', 'CAR', 'ELECTRIC', 'LUXURY', 'BIKE', 'SCOOTER', 'VAN', 'COMMERCIAL'].map((cat) => ({
    category: cat,
    bookings: bookings.filter((b) => b.vehicleCategory === cat).length,
    revenue: bookings.filter((b) => b.vehicleCategory === cat).reduce((s, b) => s + b.totalAmount, 0),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Business Intelligence & AI Insights (Simulated)"
        subtitle="Clearly labeled simulated forecasting, demand heatmaps, dynamic pricing, and cohort analytics."
        actions={
          <div className="flex gap-2">
            <select
              value={range}
              onChange={(e) => setRange(e.target.value)}
              className="h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold"
            >
              <option value="LAST_30_DAYS">Last 30 Days</option>
              <option value="LAST_6_MONTHS">Last 6 Months</option>
              <option value="FY_2026">FY 2026-27</option>
            </select>
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Download className="h-4 w-4" />}
              onClick={() => {
                exportToCsv('drivesphere-analytics-category.csv', categoryDemand);
                toast.success('Exported analytics report CSV');
              }}
            >
              Export CSV
            </Button>
          </div>
        }
      />

      <div className="p-3 rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800 text-xs text-violet-900 dark:text-violet-200 flex items-center gap-2">
        <Sparkles className="h-4 w-4 shrink-0" />
        <span>
          <strong>Simulation Notice:</strong> AI demand forecasts and dynamic pricing suggestions below use simulated demo datasets. No live ML model is deployed in this frontend phase.
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard title="Platform Revenue" value={formatINR(11260000, true)} trend="+18.4%" icon={<TrendingUp className="h-5 w-5" />} />
        <StatCard title="Booking Growth" value="+22.6%" accentColor="green" icon={<TrendingUp className="h-5 w-5" />} />
        <StatCard title="Customers" value={customers.length} trend="+14%" accentColor="blue" icon={<Users className="h-5 w-5" />} />
        <StatCard title="Partner Owners" value={owners.length} trend="+9%" accentColor="amber" icon={<Users className="h-5 w-5" />} />
        <StatCard title="Fleet Utilization" value={`${Math.round((vehicles.filter((v) => v.status === 'RENTED' || v.status === 'RESERVED').length / vehicles.length) * 100)}%`} accentColor="blue" icon={<PieIcon className="h-5 w-5" />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <ChartCard title="Revenue & Simulated AI Forecast (INR)" subtitle="Actuals vs simulated Q1 projection">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={FORECAST_DATA}>
                <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                <XAxis dataKey="month" fontSize={11} />
                <YAxis fontSize={11} tickFormatter={(v) => `₹${v / 100000}L`} />
                <Tooltip formatter={(val: number) => formatINR(val)} />
                <Legend />
                <Line type="monotone" dataKey="actual" name="Actual Revenue" stroke="#2563EB" strokeWidth={3} />
                <Line type="monotone" dataKey="simulatedForecast" name="Simulated Forecast" stroke="#F59E0B" strokeDasharray="5 5" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <div className="lg:col-span-5">
          <ChartCard title="Peak Booking Windows" subtitle="Hourly pickup demand curve">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={PEAK_HOURS}>
                <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                <XAxis dataKey="slot" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip />
                <Bar dataKey="bookings" fill="#3B82F6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      </div>
    </div>
  );
};

export const AnalyticsForecastingPage: React.FC = () => {
  const { vehicles, branches } = useMockRepository();
  const cityDemand = branches.map((b, i) => ({
    city: b.city,
    demandIndex: 68 + ((i * 11) % 30),
    activeVehicles: b.activeVehicles,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title="Simulated Demand Heatmap & Dynamic Pricing" subtitle="Location-based demand intensity and simulated tariff recommendations." />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-3">
          <h2 className="text-base font-bold">City Demand Heatmap (Simulated)</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {cityDemand.map((c) => (
              <div
                key={c.city}
                className={`p-3 rounded-xl border ${
                  c.demandIndex > 85
                    ? 'bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-900'
                    : c.demandIndex > 75
                      ? 'bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-900'
                      : 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-900'
                }`}
              >
                <p className="font-bold text-sm">{c.city}</p>
                <p className="text-xs">Demand Score: <strong>{c.demandIndex}/100</strong></p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-base font-bold">Dynamic Pricing Recommendations (Simulated)</h2>
          <div className="space-y-2 text-xs">
            {vehicles.slice(0, 5).map((v, idx) => {
              const suggested = Math.round(v.pricing.dailyRate * (idx % 2 === 0 ? 1.12 : 0.95));
              return (
                <div key={v.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 flex justify-between items-center">
                  <div>
                    <p className="font-bold">{v.name} ({v.city})</p>
                    <p className="text-slate-500">Current: {formatINR(v.pricing.dailyRate)}/day</p>
                  </div>
                  <span className="font-bold text-[#2563EB]">Suggested: {formatINR(suggested)}/day</span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
};

export const AnalyticsPerformancePage: React.FC = () => {
  const { owners, vehicles, maintenance } = useMockRepository();
  const topModels = [...vehicles].sort((a, b) => b.totalTrips - a.totalTrips).slice(0, 6);
  const maintTotal = maintenance.reduce((s, m) => s + (m.actualCost || m.estimatedCost), 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Fleet Profitability & Owner Performance" subtitle="Top-performing models, owner comparison, and maintenance cost ratios." />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-3">
          <h2 className="text-base font-bold">Most Profitable Models</h2>
          {topModels.map((v) => (
            <div key={v.id} className="flex justify-between text-xs py-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
              <span className="font-semibold">{v.name} ({v.category})</span>
              <span className="font-bold tabular-nums">{v.totalTrips} trips • Est. {formatINR(v.totalTrips * v.pricing.dailyRate * 1.8, true)}</span>
            </div>
          ))}
        </Card>
        <Card className="space-y-3">
          <h2 className="text-base font-bold">Owner Performance Leaderboard</h2>
          <p className="text-xs text-slate-500">Total Maintenance Cost Tracked: {formatINR(maintTotal)}</p>
          {owners.slice(0, 6).map((o) => (
            <div key={o.id} className="flex justify-between text-xs py-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
              <span className="font-semibold">{o.businessName}</span>
              <span className="font-bold text-[#16A34A]">{o.rating}★ • {o.acceptanceRate}% accept</span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
};

export const AnalyticsCustomersPage: React.FC = () => {
  const { customers, bookings } = useMockRepository();
  const repeatCustomers = customers.filter((c) => c.totalBookings >= 3).length;
  const cancelRate = Math.round((bookings.filter((b) => b.status === 'CANCELLED').length / Math.max(1, bookings.length)) * 100);

  return (
    <div className="space-y-6">
      <PageHeader title="Customer Segmentation & Retention" subtitle="Repeat booking behavior, loyalty tiers, and cancellation analysis." />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="Repeat Customers (3+ trips)" value={repeatCustomers} accentColor="green" icon={<Users className="h-5 w-5" />} />
        <StatCard title="Retention Rate (Sim)" value="74%" accentColor="blue" icon={<TrendingUp className="h-5 w-5" />} />
        <StatCard title="Cancellation Rate" value={`${cancelRate}%`} accentColor="amber" icon={<SlidersHorizontal className="h-5 w-5" />} />
      </div>
    </div>
  );
};

export const AnalyticsReportsPage: React.FC = () => {
  const { bookings, vehicles } = useMockRepository();
  const [entity, setEntity] = useState<'BOOKINGS' | 'VEHICLES'>('BOOKINGS');

  return (
    <div className="space-y-6">
      <PageHeader title="Custom Report Builder" subtitle="Select dataset and export clean CSV analytics reports." />
      <Card className="max-w-xl space-y-4">
        <select
          value={entity}
          onChange={(e) => setEntity(e.target.value as 'BOOKINGS' | 'VEHICLES')}
          className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
        >
          <option value="BOOKINGS">Booking Duration & Revenue Dataset ({bookings.length} rows)</option>
          <option value="VEHICLES">Vehicle Utilization & Health Dataset ({vehicles.length} rows)</option>
        </select>
        <Button
          leftIcon={<Download className="h-4 w-4" />}
          onClick={() => {
            if (entity === 'BOOKINGS') {
              exportToCsv(
                'custom-bookings-report.csv',
                bookings.map((b) => ({
                  ref: b.referenceCode,
                  category: b.vehicleCategory,
                  days: b.durationUnits,
                  status: b.status,
                  totalINR: b.totalAmount,
                }))
              );
            } else {
              exportToCsv(
                'custom-vehicles-report.csv',
                vehicles.map((v) => ({
                  name: v.name,
                  city: v.city,
                  trips: v.totalTrips,
                  health: v.healthScore,
                  dailyRateINR: v.pricing.dailyRate,
                }))
              );
            }
            toast.success('Custom CSV report generated');
          }}
        >
          Generate & Download CSV Report
        </Button>
      </Card>
    </div>
  );
};
