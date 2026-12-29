import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Car,
  Download,
  Gauge,
  MapPin,
  Wrench,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useMockRepository } from '../../mocks/mockRepository';
import { fleetService } from '../../services/fleetService';
import type { Vehicle, VehicleStatus } from '../../types/domain';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { ChartCard } from '../../components/charts/ChartCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Button } from '../../components/ui/Button';
import { DataTable, type ColumnDef } from '../../components/tables/DataTable';
import { exportToCsv } from '../../utils/csvExport';
import { formatDate, formatINR } from '../../utils/formatters';
import { toast } from 'sonner';

export const FleetOverviewPage: React.FC = () => {
  const { vehicles, auditLogs } = useMockRepository();
  const active = vehicles.filter((v) => !v.archived);
  const available = active.filter((v) => v.status === 'AVAILABLE').length;
  const rented = active.filter((v) => v.status === 'RENTED').length;
  const reserved = active.filter((v) => v.status === 'RESERVED').length;
  const maint = active.filter((v) => v.status === 'MAINTENANCE').length;
  const inactive = active.filter((v) => v.status === 'INACTIVE').length;
  const utilizationPct = Math.round(((rented + reserved) / Math.max(1, active.length)) * 100);

  const byCategory = ['CAR', 'SUV', 'ELECTRIC', 'LUXURY', 'BIKE', 'SCOOTER', 'VAN', 'COMMERCIAL'].map((cat) => ({
    category: cat,
    total: active.filter((v) => v.category === cat).length,
    rented: active.filter((v) => v.category === cat && (v.status === 'RENTED' || v.status === 'RESERVED')).length,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fleet Manager Command"
        subtitle="Real-time fleet allocation, utilization, compliance alerts, and branch inventory."
        actions={
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={() => {
              exportToCsv(
                'drivesphere-fleet-inventory.csv',
                active.map((v) => ({
                  id: v.id,
                  name: v.name,
                  registration: v.registrationNumber,
                  city: v.city,
                  category: v.category,
                  status: v.status,
                  odometerKm: v.odometerKm,
                  dailyRateINR: v.pricing.dailyRate,
                }))
              );
              toast.success('Exported fleet inventory CSV');
            }}
          >
            Export CSV
          </Button>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <StatCard title="Total Fleet" value={active.length} icon={<Car className="h-5 w-5" />} />
        <StatCard title="Available" value={available} accentColor="green" icon={<Car className="h-5 w-5" />} />
        <StatCard title="Rented" value={rented} accentColor="blue" icon={<Activity className="h-5 w-5" />} />
        <StatCard title="Reserved" value={reserved} accentColor="amber" icon={<Car className="h-5 w-5" />} />
        <StatCard title="Maintenance" value={maint} accentColor="red" icon={<Wrench className="h-5 w-5" />} />
        <StatCard title="Inactive" value={inactive} accentColor="slate" icon={<Car className="h-5 w-5" />} />
        <StatCard title="Utilization" value={`${utilizationPct}%`} accentColor="blue" icon={<Gauge className="h-5 w-5" />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <ChartCard title="Fleet Distribution & Active Allocation by Category">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byCategory}>
                <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                <XAxis dataKey="category" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip />
                <Bar dataKey="total" name="Total Units" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="rented" name="Rented / Reserved" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <Card className="lg:col-span-5 space-y-3">
          <h2 className="text-base font-bold">Recent Fleet Activity Logs</h2>
          <div className="space-y-2.5 max-h-64 overflow-y-auto scrollbar-thin">
            {auditLogs.slice(0, 6).map((log) => (
              <div key={log.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 text-xs">
                <div className="flex justify-between font-bold">
                  <span>{log.action}</span>
                  <span className="text-slate-400">{formatDate(log.timestamp)}</span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 mt-0.5">{log.details}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};

export const FleetInventoryPage: React.FC = () => {
  const { vehicles } = useMockRepository();
  const [catFilter, setCatFilter] = useState('ALL');
  const filtered = vehicles.filter((v) => (catFilter === 'ALL' ? true : v.category === catFilter));

  const columns: ColumnDef<Vehicle>[] = [
    {
      key: 'veh',
      header: 'Vehicle',
      render: (v) => (
        <div>
          <p className="font-bold">{v.name}</p>
          <p className="text-xs text-slate-500 font-mono">{v.registrationNumber}</p>
        </div>
      ),
    },
    { key: 'branch', header: 'Branch', render: (v) => <span className="text-xs">{v.locationName}</span> },
    { key: 'odo', header: 'Odometer', render: (v) => <span className="tabular-nums text-xs">{v.odometerKm.toLocaleString('en-IN')} km</span> },
    { key: 'status', header: 'Current Status', render: (v) => <StatusBadge status={v.status} /> },
    {
      key: 'assign',
      header: 'Update Status',
      render: (v) => (
        <select
          aria-label={`Change status for ${v.name}`}
          value={v.status}
          onChange={async (e) => {
            const nextStatus = e.target.value as VehicleStatus;
            try {
              await fleetService.updateVehicleStatus(v.id, nextStatus);
              toast.success(`${v.name} marked ${nextStatus}`);
            } catch (err) {
              toast.error(err instanceof Error ? err.message : 'Unable to update vehicle status');
            }
          }}
          className="h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs"
        >
          <option value="AVAILABLE">AVAILABLE</option>
          <option value="RESERVED">RESERVED</option>
          <option value="RENTED">RENTED</option>
          <option value="MAINTENANCE">MAINTENANCE</option>
          <option value="INACTIVE">INACTIVE</option>
        </select>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Vehicle Inventory & Status Control" subtitle="Update unit availability across all 60 fleet vehicles." />
      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(v) => v.id}
        searchKeys={(v) => `${v.name} ${v.registrationNumber} ${v.city}`}
        toolbarExtra={
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold"
          >
            <option value="ALL">All Categories</option>
            <option value="CAR">CAR</option>
            <option value="SUV">SUV</option>
            <option value="ELECTRIC">ELECTRIC</option>
            <option value="LUXURY">LUXURY</option>
            <option value="BIKE">BIKE</option>
            <option value="SCOOTER">SCOOTER</option>
            <option value="VAN">VAN</option>
            <option value="COMMERCIAL">COMMERCIAL</option>
          </select>
        }
      />
    </div>
  );
};

export const FleetBranchesTransfersPage: React.FC = () => {
  const { branches, vehicles, transfers } = useMockRepository();
  const [vehId, setVehId] = useState(vehicles[0]?.id || '');
  const [toBranch, setToBranch] = useState(branches[1]?.name || '');
  const [reason, setReason] = useState('');

  return (
    <div className="space-y-6">
      <PageHeader title="Branches & Inter-City Vehicle Transfers" subtitle="Manage 7 regional hubs and dispatch fleet transfers." />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {branches.map((b) => (
          <Card key={b.id} className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#2563EB]" /> {b.city}
              </h3>
              <span className="text-xs font-semibold text-[#16A34A]">{b.activeVehicles}/{b.capacity} Units</span>
            </div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">{b.name}</p>
            <p className="text-xs text-slate-500">{b.address}</p>
            <p className="text-[11px] text-slate-400">Manager: {b.managerName} • {b.openingHours}</p>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 space-y-4">
          <h2 className="text-base font-bold">Request Vehicle Transfer</h2>
          <select
            value={vehId}
            onChange={(e) => setVehId(e.target.value)}
            className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
          >
            {vehicles.slice(0, 20).map((v) => (
              <option key={v.id} value={v.id}>{v.name} ({v.city})</option>
            ))}
          </select>
          <select
            value={toBranch}
            onChange={(e) => setToBranch(e.target.value)}
            className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.name}>{b.city} — {b.name}</option>
            ))}
          </select>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason (e.g. Festival demand balancing)"
            className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
          />
          <Button
            onClick={async () => {
              const v = vehicles.find((x) => x.id === vehId);
              if (!v) return;
              try {
                await fleetService.requestTransfer({
                  id: `trf-${Date.now()}`,
                  vehicleId: v.id,
                  vehicleName: v.name,
                  fromBranch: v.locationName,
                  toBranch,
                  requestedBy: 'Vikram Nair',
                  status: 'PENDING',
                  requestedDate: new Date().toISOString().slice(0, 10),
                  reason: reason || 'Demand reallocation',
                });
                setReason('');
                toast.success('Transfer request created');
              } catch (err) {
                toast.error(err instanceof Error ? err.message : 'Unable to dispatch transfer request');
              }
            }}
          >
            Dispatch Transfer Request
          </Button>
        </Card>

        <Card className="lg:col-span-7 space-y-3">
          <h2 className="text-base font-bold">Active Transfer Requests</h2>
          {transfers.map((t) => (
            <div key={t.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-sm">{t.vehicleName}</p>
                <p className="text-slate-500">{t.fromBranch} → {t.toBranch}</p>
                <p className="text-slate-400">{t.reason}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={t.status} />
                {t.status === 'PENDING' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      try {
                        await fleetService.completeTransfer(t.id);
                        toast.success('Transfer completed');
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : 'Unable to complete transfer');
                      }
                    }}
                  >
                    Mark Completed
                  </Button>
                )}
              </div>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
};

export const FleetTelemetryCompliancePage: React.FC = () => {
  const { vehicles, inspections, maintenance } = useMockRepository();
  const expiryAlerts = vehicles.filter((v) => v.insuranceExpiry.startsWith('2027-01') || v.registrationExpiry.startsWith('2027-01'));
  const totalMaintCost = maintenance.reduce((s, m) => s + (m.actualCost || m.estimatedCost), 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Telemetry, Compliance & Expense Reports" subtitle="Odometer logs, fuel levels, insurance/RC expiry alerts, and downtime analytics." />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="Compliance Alerts" value={expiryAlerts.length} accentColor="red" icon={<AlertTriangle className="h-5 w-5" />} subtitle="Expiring within 45 days" />
        <StatCard title="Inspection Logs" value={inspections.length} accentColor="blue" icon={<Gauge className="h-5 w-5" />} />
        <StatCard title="Fleet Service Spend" value={formatINR(totalMaintCost)} accentColor="amber" icon={<Wrench className="h-5 w-5" />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-3">
          <h2 className="text-base font-bold text-[#DC2626] flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" /> Insurance & Registration Expiry Alerts
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {expiryAlerts.map((v) => (
              <div key={v.id} className="py-2.5 flex justify-between">
                <div>
                  <p className="font-bold">{v.name} ({v.registrationNumber})</p>
                  <p className="text-slate-500">Ins: {v.insuranceExpiry} • RC: {v.registrationExpiry}</p>
                </div>
                <StatusBadge status="PENDING" />
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-base font-bold">Recent Inspection & Fuel Records</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {inspections.slice(0, 6).map((ins) => (
              <div key={ins.id} className="py-2.5 flex justify-between">
                <div>
                  <p className="font-bold">{ins.vehicleName} ({ins.type})</p>
                  <p className="text-slate-500">Odo: {ins.odometerKm.toLocaleString('en-IN')} km • Fuel: {ins.fuelLevelPercent}%</p>
                </div>
                <StatusBadge status={ins.exteriorCondition} />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
