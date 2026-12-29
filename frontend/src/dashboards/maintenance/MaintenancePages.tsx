import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertTriangle, CalendarRange, CheckCircle2, PackageCheck, Plus, Wrench } from 'lucide-react';
import { useMockRepository } from '../../mocks/mockRepository';
import { maintenanceService } from '../../services/maintenanceService';
import type { MaintenancePriority, MaintenanceRecord, MaintenanceStatus } from '../../types/domain';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ProgressBar } from '../../components/ui/Skeleton';
import { DataTable, type ColumnDef } from '../../components/tables/DataTable';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { formatINR } from '../../utils/formatters';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';

export const MaintenanceOverviewPage: React.FC = () => {
  const { maintenance, vehicles, spareParts } = useMockRepository();
  const [startDateInput, setStartDateInput] = useState('');
  const [endDateInput, setEndDateInput] = useState('');
  const [appliedRange, setAppliedRange] = useState<{ start: string; end: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | MaintenanceStatus>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | MaintenancePriority>('ALL');
  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<string[]>([]);
  const defaultSections = {
    summaryStats: true,
    breakdowns: true,
    requestsAndSchedule: true,
    analyticsAndWorkload: true,
    activityAndNotifications: true,
  };
  const [visibleSections, setVisibleSections] = useState(defaultSections);
  const [draftSections, setDraftSections] = useState(defaultSections);
  const [showCustomize, setShowCustomize] = useState(false);

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredMaintenance = maintenance.filter((m) => {
    if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
    if (priorityFilter !== 'ALL' && m.priority !== priorityFilter) return false;
    if (appliedRange) {
      const dateStr = (m.scheduledDate || '').slice(0, 10);
      if (appliedRange.start && dateStr < appliedRange.start) return false;
      if (appliedRange.end && dateStr > appliedRange.end) return false;
    }
    if (normalizedSearch) {
      const haystack = `${m.vehicleName} ${m.registrationNumber} ${m.notes || ''} ${m.type}`.toLowerCase();
      if (!haystack.includes(normalizedSearch)) return false;
    }
    return true;
  });

  const handleApplyDateFilter = () => {
    if (startDateInput && endDateInput && startDateInput > endDateInput) {
      toast.error('Start date cannot be after end date.');
      return;
    }
    if (!startDateInput && !endDateInput) {
      setAppliedRange(null);
      return;
    }
    setAppliedRange({ start: startDateInput, end: endDateInput });
  };

  const handleClearDateFilter = () => {
    setStartDateInput('');
    setEndDateInput('');
    setAppliedRange(null);
  };

  const handleExportCsv = () => {
    const escapeCsv = (val: string | number | undefined) => {
      const str = String(val ?? '');
      if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers = [
      'Vehicle',
      'Registration',
      'Type',
      'Status',
      'Scheduled Date',
      'Technician',
      'Estimated Cost',
      'Actual Cost',
    ];
    const rows = filteredMaintenance.map((m) =>
      [
        m.vehicleName,
        m.registrationNumber,
        m.type,
        m.status,
        m.scheduledDate,
        m.technicianName,
        m.estimatedCost,
        m.actualCost ?? '',
      ]
        .map(escapeCsv)
        .join(',')
    );
    const csvContent = [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'maintenance-report.csv';
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredMaintenance.length} maintenance records.`);
  };

  const inMaint = vehicles.filter((v) => v.status === 'MAINTENANCE').length;
  const upcoming = filteredMaintenance.filter((m) => m.status === 'SCHEDULED').length;
  const overdue = filteredMaintenance.filter((m) => m.status === 'OVERDUE' || m.status === 'EMERGENCY').length;
  const completed = filteredMaintenance.filter((m) => m.status === 'COMPLETED').length;
  const pendingRequests = filteredMaintenance.filter((m) => m.status === 'SCHEDULED' || m.status === 'IN_PROGRESS').length;
  const upcomingSchedule = filteredMaintenance
    .filter((m) => m.status === 'SCHEDULED')
    .sort((a, b) => new Date(a.scheduledDate).getTime() - new Date(b.scheduledDate).getTime())
    .slice(0, 3);
  const technicianAssignments = Object.entries(
    filteredMaintenance
      .filter((m) => m.status !== 'COMPLETED' && m.technicianName)
      .reduce<Record<string, number>>((acc, m) => {
        acc[m.technicianName] = (acc[m.technicianName] || 0) + 1;
        return acc;
      }, {})
  )
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
  const repairWorkflowCounts = (
    ['SCHEDULED', 'IN_PROGRESS', 'OVERDUE', 'EMERGENCY', 'COMPLETED'] as const
  ).map((status) => ({
    status,
    count: filteredMaintenance.filter((m) => m.status === status).length,
  }));
  const openBreakdowns = filteredMaintenance
    .filter((m) => (m.status === 'EMERGENCY' || m.type === 'BREAKDOWN_REPAIR') && m.status !== 'COMPLETED')
    .sort((a, b) => new Date(b.scheduledDate).getTime() - new Date(a.scheduledDate).getTime());
  const lowStockParts = spareParts.filter((p) => p.stockQty <= p.reorderLevel);
  const topCostRecords = [...filteredMaintenance]
    .sort((a, b) => (b.actualCost || b.estimatedCost) - (a.actualCost || a.estimatedCost))
    .slice(0, 3);
  const recentServiceHistory = filteredMaintenance
    .filter((m) => m.status === 'COMPLETED')
    .sort(
      (a, b) =>
        new Date(b.completedDate || b.scheduledDate).getTime() -
        new Date(a.completedDate || a.scheduledDate).getTime()
    )
    .slice(0, 3);
  const totalCost = filteredMaintenance.reduce((s, m) => s + (m.actualCost || m.estimatedCost), 0);
  const nowMs = Date.now();
  const sevenDaysMs = nowMs + 7 * 24 * 60 * 60 * 1000;
  const dueInSevenDays = filteredMaintenance
    .filter((m) => {
      if (m.status === 'COMPLETED') return false;
      const t = new Date(m.scheduledDate).getTime();
      return !Number.isNaN(t) && t >= nowMs && t <= sevenDaysMs;
    })
    .sort((a, b) => new Date(a.scheduledDate).getTime() - new Date(b.scheduledDate).getTime());
  const recentActivity = [...filteredMaintenance]
    .sort(
      (a, b) =>
        new Date(b.completedDate || b.scheduledDate).getTime() -
        new Date(a.completedDate || a.scheduledDate).getTime()
    )
    .slice(0, 5);
  const notifications = filteredMaintenance
    .filter((m) => m.status === 'OVERDUE' || m.status === 'EMERGENCY' || m.status === 'SCHEDULED')
    .filter((m) => !dismissedNotificationIds.includes(m.id))
    .slice(0, 5)
    .map((m) => ({
      id: m.id,
      vehicleLabel: `${m.vehicleName} (${m.registrationNumber})`,
      description:
        m.status === 'OVERDUE'
          ? `Overdue ${m.type.replace(/_/g, ' ')} (due ${m.scheduledDate})`
          : m.status === 'EMERGENCY'
            ? `Emergency breakdown report (${m.scheduledDate})`
            : `Scheduled ${m.type.replace(/_/g, ' ')} on ${m.scheduledDate}`,
    }));

  return (
    <div className="space-y-6">
      <PageHeader title="Maintenance Manager Hub" subtitle="Preventive service schedules, breakdown repairs, workshop load, and spare parts." />

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <Input
              label="Search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search maintenance records..."
            />
          </div>
          {searchQuery.trim() && (
            <Button type="button" size="md" variant="outline" onClick={() => setSearchQuery('')}>
              Clear Search
            </Button>
          )}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | MaintenanceStatus)}
              className="h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              <option value="ALL">All Statuses</option>
              <option value="SCHEDULED">SCHEDULED</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="OVERDUE">OVERDUE</option>
              <option value="EMERGENCY">EMERGENCY</option>
              <option value="COMPLETED">COMPLETED</option>
            </select>
          </div>
          {statusFilter !== 'ALL' && (
            <Button type="button" size="md" variant="outline" onClick={() => setStatusFilter('ALL')}>
              Reset Filter
            </Button>
          )}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Priority
            </label>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'ALL' | MaintenancePriority)}
              className="h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              <option value="ALL">All Priorities</option>
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
          </div>
          {priorityFilter !== 'ALL' && (
            <Button type="button" size="md" variant="outline" onClick={() => setPriorityFilter('ALL')}>
              Clear Priority
            </Button>
          )}
          <Input
            label="Start Date"
            type="date"
            value={startDateInput}
            onChange={(e) => setStartDateInput(e.target.value)}
          />
          <Input
            label="End Date"
            type="date"
            value={endDateInput}
            onChange={(e) => setEndDateInput(e.target.value)}
          />
          <div className="flex items-center gap-2">
            <Button type="button" size="md" onClick={handleApplyDateFilter}>
              Apply Filter
            </Button>
            {appliedRange && (
              <Button type="button" size="md" variant="outline" onClick={handleClearDateFilter}>
                Clear Filter
              </Button>
            )}
            <Button type="button" size="md" variant="outline" onClick={handleExportCsv}>
              Export CSV
            </Button>
            <Button
              type="button"
              size="md"
              variant="outline"
              onClick={() => {
                setDraftSections(visibleSections);
                setShowCustomize((prev) => !prev);
              }}
            >
              Customize Dashboard
            </Button>
          </div>
        </div>
      </Card>

      {showCustomize && (
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold">Customize Dashboard Sections</h2>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setDraftSections(defaultSections);
                  setVisibleSections(defaultSections);
                  setShowCustomize(false);
                }}
              >
                Reset
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  if (Object.values(draftSections).every((v) => !v)) {
                    toast.error('At least one dashboard section must remain visible.');
                    return;
                  }
                  setVisibleSections(draftSections);
                  setShowCustomize(false);
                }}
              >
                Apply
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
            {(
              [
                ['summaryStats', 'Summary Metrics'],
                ['breakdowns', 'Priority Breakdowns & Service Reminders'],
                ['requestsAndSchedule', 'Requests & Upcoming Schedule'],
                ['analyticsAndWorkload', 'Analytics & Technician Workload'],
                ['activityAndNotifications', 'Activity & Notifications'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={draftSections[key]}
                  onChange={(e) => setDraftSections((prev) => ({ ...prev, [key]: e.target.checked }))}
                  className="accent-[#2563EB]"
                />
                {label}
              </label>
            ))}
          </div>
        </Card>
      )}

      {visibleSections.summaryStats && (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard title="Under Maintenance" value={inMaint} accentColor="amber" icon={<Wrench className="h-5 w-5" />} />
        <StatCard title="Upcoming Services" value={upcoming} accentColor="blue" icon={<CalendarRange className="h-5 w-5" />} />
        <StatCard title="Overdue / Emergency" value={overdue} accentColor="red" icon={<AlertTriangle className="h-5 w-5" />} />
        <StatCard title="Completed Repairs" value={completed} accentColor="green" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard title="Maintenance Spend" value={formatINR(totalCost, true)} accentColor="slate" icon={<Activity className="h-5 w-5" />} />
      </div>
      )}

      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">Maintenance Requests</h2>
          <p className="text-xs text-slate-500">
            {pendingRequests} pending maintenance {pendingRequests === 1 ? 'request' : 'requests'} awaiting completion.
          </p>
        </div>
        <Link to="/maintenance/jobs" className="text-xs font-semibold text-[#2563EB] hover:underline">
          View Requests
        </Link>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-3">
          <h2 className="text-base font-bold">Priority Breakdowns & Overdue Jobs</h2>
          {filteredMaintenance
            .filter((m) => m.status === 'OVERDUE' || m.status === 'EMERGENCY' || m.priority === 'CRITICAL')
            .slice(0, 5)
            .length === 0 ? (
            <p className="text-xs text-slate-500 py-3 text-center">No matching priority or overdue maintenance records.</p>
          ) : (
            filteredMaintenance
              .filter((m) => m.status === 'OVERDUE' || m.status === 'EMERGENCY' || m.priority === 'CRITICAL')
              .slice(0, 5)
              .map((m) => (
                <div key={m.id} className="p-3 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/40 dark:bg-red-950/20 flex justify-between items-center text-xs">
                  <div>
                    <p className="font-bold">{m.vehicleName} ({m.registrationNumber})</p>
                    <p className="text-slate-500">{m.type.replace(/_/g, ' ')} • Tech: {m.technicianName}</p>
                  </div>
                  <StatusBadge status={m.status} />
                </div>
              ))
          )}
        </Card>

        <Card className="space-y-3">
          <h2 className="text-base font-bold">Service Reminders (Tyre, Oil & Battery)</h2>
          {vehicles.slice(0, 5).map((v) => (
            <div key={v.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 flex justify-between items-center text-xs">
              <div>
                <p className="font-bold">{v.name}</p>
                <p className="text-slate-500">Last Service: {v.lastServiceDate} • Next Due: {v.nextServiceDueKm.toLocaleString('en-IN')} km</p>
              </div>
              <span className="font-bold text-[#16A34A]">{v.healthScore}% Health</span>
            </div>
          ))}
        </Card>
      </div>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">Upcoming Maintenance</h2>
          <Link to="/maintenance/jobs" className="text-xs font-semibold text-[#2563EB] hover:underline">
            View Schedule
          </Link>
        </div>
        {upcomingSchedule.length === 0 ? (
          <p className="text-xs text-slate-500 py-3 text-center">No upcoming scheduled maintenance.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {upcomingSchedule.map((m) => (
              <div key={m.id} className="py-2.5 flex justify-between items-center">
                <div>
                  <p className="font-bold">{m.vehicleName}</p>
                  <p className="text-slate-500">Scheduled: {m.scheduledDate}</p>
                </div>
                <StatusBadge status={m.status} />
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">Technician Assignment</h2>
          <Link to="/maintenance/jobs" className="text-xs font-semibold text-[#2563EB] hover:underline">
            Manage Jobs
          </Link>
        </div>
        {technicianAssignments.length === 0 ? (
          <p className="text-xs text-slate-500 py-3 text-center">No active technician assignments.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {technicianAssignments.map((tech) => (
              <div key={tech.name} className="py-2.5 flex justify-between items-center">
                <p className="font-bold">{tech.name}</p>
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  {tech.count} {tech.count === 1 ? 'assigned job' : 'assigned jobs'}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">Repair Workflow</h2>
          <Link to="/maintenance/jobs" className="text-xs font-semibold text-[#2563EB] hover:underline">
            View Repairs
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          {repairWorkflowCounts.map((item) => (
            <div
              key={item.status}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 flex flex-col items-start gap-2"
            >
              <StatusBadge status={item.status} />
              <span className="text-lg font-extrabold">{item.count}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold">Breakdown Reports</h2>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              ({openBreakdowns.length} open)
            </span>
          </div>
          <Link to="/maintenance/jobs" className="text-xs font-semibold text-[#2563EB] hover:underline">
            View Reports
          </Link>
        </div>
        {openBreakdowns.length === 0 ? (
          <p className="text-xs text-slate-500 py-3 text-center">No open breakdown reports.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {openBreakdowns.slice(0, 2).map((m) => (
              <div key={m.id} className="py-2.5 flex justify-between items-center">
                <div>
                  <p className="font-bold">{m.vehicleName} ({m.registrationNumber})</p>
                  <p className="text-slate-500">Reported: {m.scheduledDate}</p>
                </div>
                <StatusBadge status={m.status} />
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold">Spare Parts Inventory</h2>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              ({lowStockParts.length} low stock)
            </span>
          </div>
          <Link to="/maintenance/parts" className="text-xs font-semibold text-[#2563EB] hover:underline">
            View Inventory
          </Link>
        </div>
        {lowStockParts.length === 0 ? (
          <p className="text-xs text-slate-500 py-3 text-center">All spare parts are at healthy stock levels.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {lowStockParts.slice(0, 3).map((part) => (
              <div key={part.id} className="py-2.5 flex justify-between items-center">
                <p className="font-bold">{part.name}</p>
                <span className="font-semibold text-[#DC2626]">
                  {part.stockQty} in stock
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold">Maintenance Cost Overview</h2>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Total: {formatINR(totalCost)}
            </span>
          </div>
          <Link to="/maintenance/jobs" className="text-xs font-semibold text-[#2563EB] hover:underline">
            View Cost Details
          </Link>
        </div>
        {topCostRecords.length === 0 ? (
          <p className="text-xs text-slate-500 py-3 text-center">No maintenance cost records available.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {topCostRecords.map((m) => (
              <div key={m.id} className="py-2.5 flex justify-between items-center">
                <div>
                  <p className="font-bold">{m.vehicleName}</p>
                  <p className="text-slate-500">{m.type.replace(/_/g, ' ')}</p>
                </div>
                <span className="font-semibold">{formatINR(m.actualCost || m.estimatedCost)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">Vehicle Service History</h2>
          <Link to="/maintenance/jobs" className="text-xs font-semibold text-[#2563EB] hover:underline">
            View Full History
          </Link>
        </div>
        {recentServiceHistory.length === 0 ? (
          <p className="text-xs text-slate-500 py-3 text-center">No completed service history available.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {recentServiceHistory.map((m) => (
              <div key={m.id} className="py-2.5 flex justify-between items-center gap-2">
                <div>
                  <p className="font-bold">{m.vehicleName} ({m.registrationNumber})</p>
                  <p className="text-slate-500">{m.notes || m.type.replace(/_/g, ' ')}</p>
                </div>
                <span className="text-slate-500 whitespace-nowrap">
                  {m.completedDate || m.scheduledDate}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">Maintenance Analytics</h2>
            <p className="text-xs text-slate-500">
              Total Jobs: <strong>{filteredMaintenance.length}</strong> • Completed: <strong>{completed}</strong> • Total Expenditure: <strong>{formatINR(totalCost)}</strong>
            </p>
          </div>
          <Link to="/maintenance/jobs" className="text-xs font-semibold text-[#2563EB] hover:underline">
            View All Maintenance
          </Link>
        </div>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={repairWorkflowCounts}>
              <XAxis dataKey="status" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">Technician Workload</h2>
          <Link to="/maintenance/jobs" className="text-xs font-semibold text-[#2563EB] hover:underline">
            View Assignments
          </Link>
        </div>
        {technicianAssignments.length === 0 ? (
          <p className="text-xs text-slate-500 py-3 text-center">No active technician workload to display.</p>
        ) : (
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={technicianAssignments}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">Upcoming Maintenance Alerts</h2>
          <Link to="/maintenance/jobs" className="text-xs font-semibold text-[#2563EB] hover:underline">
            View Maintenance Schedule
          </Link>
        </div>
        {dueInSevenDays.length === 0 ? (
          <p className="text-xs text-slate-500 py-3 text-center">No maintenance scheduled within the next 7 days.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {dueInSevenDays.map((m) => (
              <div key={m.id} className="py-2.5 flex justify-between items-center">
                <div>
                  <p className="font-bold">{m.vehicleName} ({m.registrationNumber})</p>
                  <p className="text-slate-500">Scheduled: {m.scheduledDate}</p>
                </div>
                <StatusBadge status={m.status} />
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="text-base font-bold">Quick Actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Link
            to="/maintenance/jobs"
            className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
          >
            <Wrench className="h-4 w-4 text-[#2563EB]" />
            View Maintenance Requests
          </Link>
          <Link
            to="/maintenance/jobs"
            className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
          >
            <CalendarRange className="h-4 w-4 text-[#2563EB]" />
            Schedule Maintenance
          </Link>
          <Link
            to="/maintenance/jobs"
            className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
          >
            <Activity className="h-4 w-4 text-[#2563EB]" />
            View Technician Assignments
          </Link>
          <Link
            to="/maintenance/jobs"
            className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
          >
            <CheckCircle2 className="h-4 w-4 text-[#2563EB]" />
            View Service History
          </Link>
        </div>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">Recent Maintenance Activity</h2>
          <Link to="/maintenance/jobs" className="text-xs font-semibold text-[#2563EB] hover:underline">
            View All Activity
          </Link>
        </div>
        {recentActivity.length === 0 ? (
          <p className="text-xs text-slate-500 py-3 text-center">No recent maintenance activity recorded.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {recentActivity.map((m) => (
              <div key={m.id} className="py-2.5 flex justify-between items-center gap-2">
                <div>
                  <p className="font-bold">{m.vehicleName} ({m.registrationNumber})</p>
                  <p className="text-slate-500">{m.notes || m.type.replace(/_/g, ' ')}</p>
                </div>
                <span className="text-slate-500 whitespace-nowrap">
                  {m.completedDate || m.scheduledDate}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">Maintenance Notifications</h2>
          {notifications.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setDismissedNotificationIds((prev) => [...prev, ...notifications.map((n) => n.id)])}
            >
              Clear All
            </Button>
          )}
        </div>
        {notifications.length === 0 ? (
          <p className="text-xs text-slate-500 py-3 text-center">No active maintenance notifications.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {notifications.map((n) => (
              <div key={n.id} className="py-2.5 flex justify-between items-center gap-2">
                <div>
                  <p className="font-bold">{n.vehicleLabel}</p>
                  <p className="text-slate-500">{n.description}</p>
                </div>
                <Link to="/maintenance/jobs" className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap">
                  View Job
                </Link>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

export const MaintenanceJobsPage: React.FC = () => {
  const { maintenance, vehicles } = useMockRepository();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<MaintenanceRecord | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [vehId, setVehId] = useState(vehicles[0]?.id || '');
  const [type, setType] = useState<MaintenanceRecord['type']>('PREVENTIVE_SERVICE');
  const [priority, setPriority] = useState<MaintenancePriority>('MEDIUM');
  const [tech, setTech] = useState('Suresh Iyer');
  const [workshop, setWorkshop] = useState('DriveSphere Central Garage, Bengaluru');
  const [cost, setCost] = useState(4500);
  const [desc, setDesc] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = vehicles.find((x) => x.id === vehId) || vehicles[0];
    try {
      await maintenanceService.createRecord({
        id: `mnt-${Date.now()}`,
        vehicleId: v.id,
        vehicleName: v.name,
        registrationNumber: v.registrationNumber,
        branchId: v.branchId,
        type,
        priority,
        status: priority === 'CRITICAL' ? 'EMERGENCY' : 'SCHEDULED',
        technicianName: tech,
        workshopName: workshop,
        scheduledDate: new Date().toISOString().slice(0, 10),
        estimatedCost: cost,
        actualCost: 0,
        odometerAtService: v.odometerKm,
        partsUsed: [],
        checklistItems: [{ label: 'Full Diagnostics', done: false }],
        description: desc || `${type.replace(/_/g, ' ')} scheduled`,
      });
      setModalOpen(false);
      toast.success('Maintenance job created');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to create maintenance job');
    }
  };

  const allSelected = maintenance.length > 0 && selectedIds.length === maintenance.length;
  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? [] : maintenance.map((m) => m.id));
  };
  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const columns: ColumnDef<MaintenanceRecord>[] = [
    {
      key: 'select',
      header: (
        <input
          type="checkbox"
          aria-label="Select all maintenance records"
          checked={allSelected}
          onChange={toggleSelectAll}
          className="accent-[#2563EB]"
        />
      ),
      render: (m) => (
        <input
          type="checkbox"
          aria-label={`Select ${m.vehicleName}`}
          checked={selectedIds.includes(m.id)}
          onChange={() => toggleSelectRow(m.id)}
          className="accent-[#2563EB]"
        />
      ),
    },
    {
      key: 'veh',
      header: 'Vehicle',
      render: (m) => (
        <div>
          <p className="font-bold">{m.vehicleName}</p>
          <p className="text-xs font-mono text-slate-500">{m.registrationNumber}</p>
        </div>
      ),
    },
    { key: 'type', header: 'Service Type', render: (m) => <span className="text-xs font-semibold">{m.type.replace(/_/g, ' ')}</span> },
    { key: 'tech', header: 'Technician / Workshop', render: (m) => <span className="text-xs">{m.technicianName} • {m.workshopName}</span> },
    { key: 'prio', header: 'Priority', render: (m) => <StatusBadge status={m.priority} /> },
    { key: 'status', header: 'Status', render: (m) => <StatusBadge status={m.status} /> },
    { key: 'cost', header: 'Cost', render: (m) => <span className="font-bold tabular-nums">{formatINR(m.actualCost || m.estimatedCost)}</span> },
    {
      key: 'act',
      header: 'Update',
      render: (m) => (
        <div className="flex gap-1.5">
          {m.status !== 'IN_PROGRESS' && m.status !== 'COMPLETED' && (
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                try {
                  await maintenanceService.updateRecord(m.id, { status: 'IN_PROGRESS' });
                  toast.success(`Started maintenance for ${m.vehicleName}`);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : 'Unable to start job');
                }
              }}
            >
              Start
            </Button>
          )}
          {m.status !== 'COMPLETED' && (
            <Button
              size="sm"
              variant="success"
              onClick={async () => {
                try {
                  await maintenanceService.updateRecord(m.id, {
                    status: 'COMPLETED',
                    actualCost: m.estimatedCost,
                    completedDate: new Date().toISOString().slice(0, 10),
                  });
                  toast.success(`Completed maintenance for ${m.vehicleName}`);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : 'Unable to complete job');
                }
              }}
            >
              Complete
            </Button>
          )}
          <Button type="button" size="sm" variant="outline" onClick={() => setSelectedRecord(m)}>
            View Details
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service & Repair Job Queue"
        subtitle="Assign technicians, workshops, and close completed maintenance tickets."
        actions={
          <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
            Create Maintenance Request
          </Button>
        }
      />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard
          title="Scheduled"
          value={maintenance.filter((m) => m.status === 'SCHEDULED').length}
          accentColor="blue"
          icon={<CalendarRange className="h-5 w-5" />}
        />
        <StatCard
          title="In Progress"
          value={maintenance.filter((m) => m.status === 'IN_PROGRESS').length}
          accentColor="amber"
          icon={<Wrench className="h-5 w-5" />}
        />
        <StatCard
          title="Overdue / Emergency"
          value={maintenance.filter((m) => m.status === 'OVERDUE' || m.status === 'EMERGENCY').length}
          accentColor="red"
          icon={<AlertTriangle className="h-5 w-5" />}
        />
        <StatCard
          title="Completed"
          value={maintenance.filter((m) => m.status === 'COMPLETED').length}
          accentColor="green"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="High Priority"
          value={maintenance.filter((m) => m.priority === 'HIGH').length}
          accentColor="red"
          icon={<AlertTriangle className="h-5 w-5" />}
        />
        <StatCard
          title="Medium Priority"
          value={maintenance.filter((m) => m.priority === 'MEDIUM').length}
          accentColor="amber"
          icon={<Wrench className="h-5 w-5" />}
        />
        <StatCard
          title="Low Priority"
          value={maintenance.filter((m) => m.priority === 'LOW').length}
          accentColor="slate"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
      </div>
      <Card className="space-y-3">
        <h2 className="text-sm font-bold">Workload Distribution by Status</h2>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={(['SCHEDULED', 'IN_PROGRESS', 'OVERDUE', 'EMERGENCY', 'COMPLETED'] as const).map((status) => ({
                status,
                count: maintenance.filter((m) => m.status === status).length,
              }))}
            >
              <XAxis dataKey="status" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
      {selectedIds.length > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-4 py-2 text-xs">
          <span className="font-semibold">{selectedIds.length} selected</span>
          <Button type="button" size="sm" variant="outline" onClick={() => setSelectedIds([])}>
            Clear Selection
          </Button>
        </div>
      )}
      <DataTable data={maintenance} columns={columns} keyExtractor={(m) => m.id} searchKeys={(m) => `${m.vehicleName} ${m.technicianName} ${m.type}`} />

      {selectedRecord && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#0F172A] h-full shadow-xl border-l border-slate-200 dark:border-slate-800 p-6 overflow-y-auto space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold">Maintenance Record Details</h3>
              <Button type="button" size="sm" variant="outline" onClick={() => setSelectedRecord(null)}>
                Close
              </Button>
            </div>
            <div className="space-y-2.5 text-xs">
              <p><strong>Vehicle:</strong> {selectedRecord.vehicleName} ({selectedRecord.registrationNumber})</p>
              <p><strong>Type:</strong> {selectedRecord.type.replace(/_/g, ' ')}</p>
              <p><strong>Status:</strong> <StatusBadge status={selectedRecord.status} /></p>
              <p><strong>Priority:</strong> {selectedRecord.priority}</p>
              <p><strong>Scheduled Date:</strong> {selectedRecord.scheduledDate}</p>
              {selectedRecord.completedDate && (
                <p><strong>Completed Date:</strong> {selectedRecord.completedDate}</p>
              )}
              <p><strong>Technician:</strong> {selectedRecord.technicianName}</p>
              <p><strong>Workshop:</strong> {selectedRecord.workshopName}</p>
              <p><strong>Estimated Cost:</strong> {formatINR(selectedRecord.estimatedCost)}</p>
              {selectedRecord.actualCost !== undefined && (
                <p><strong>Actual Cost:</strong> {formatINR(selectedRecord.actualCost)}</p>
              )}
              {selectedRecord.notes && (
                <p><strong>Notes:</strong> {selectedRecord.notes}</p>
              )}
            </div>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Maintenance / Breakdown Request">
        <form onSubmit={handleCreate} className="space-y-4">
          <select value={vehId} onChange={(e) => setVehId(e.target.value)} className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm">
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>{v.name} ({v.registrationNumber})</option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <select value={type} onChange={(e) => setType(e.target.value as MaintenanceRecord['type'])} className="h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm">
              <option value="PREVENTIVE_SERVICE">Preventive Service</option>
              <option value="OIL_CHANGE">Oil Change</option>
              <option value="TYRE_REPLACEMENT">Tyre Replacement</option>
              <option value="BATTERY_REPLACEMENT">Battery Replacement</option>
              <option value="BREAKDOWN">Emergency Breakdown</option>
            </select>
            <select value={priority} onChange={(e) => setPriority(e.target.value as MaintenancePriority)} className="h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm">
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Technician" value={tech} onChange={(e) => setTech(e.target.value)} />
            <Input label="Estimated Cost (INR)" type="number" value={cost} onChange={(e) => setCost(Number(e.target.value))} />
          </div>
          <Input label="Workshop" value={workshop} onChange={(e) => setWorkshop(e.target.value)} />
          <Input label="Notes" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Describe issue or checklist scope" />
          <Button type="submit" className="w-full">Schedule Maintenance Job</Button>
        </form>
      </Modal>
    </div>
  );
};

export const MaintenancePartsPage: React.FC = () => {
  const spareParts = useMockRepository((s) => s.spareParts);
  return (
    <div className="space-y-6">
      <PageHeader title="Spare Parts Inventory & Workshops" subtitle="Track stock levels, reorder thresholds, and supplier rates." />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {spareParts.map((part) => (
          <Card key={part.id} className="space-y-2">
            <div className="flex justify-between items-start">
              <div>
                <p className="font-mono text-xs text-[#2563EB]">{part.sku}</p>
                <h3 className="font-bold text-sm mt-0.5">{part.name}</h3>
              </div>
              <PackageCheck className="h-4 w-4 text-slate-400" />
            </div>
            <p className="text-xs text-slate-500">Supplier: {part.supplier} • Unit Cost: {formatINR(part.unitCost)}</p>
            <div className="flex justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
              <span>In Stock: <strong>{part.stockQty}</strong></span>
              <span className={part.stockQty <= part.reorderLevel ? 'text-[#DC2626] font-bold' : 'text-[#16A34A]'}>
                {part.stockQty <= part.reorderLevel ? 'Reorder Needed' : 'Healthy Stock'}
              </span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

export const MaintenanceHealthPage: React.FC = () => {
  const vehicles = useMockRepository((s) => s.vehicles);
  return (
    <div className="space-y-6">
      <PageHeader title="Vehicle Health Indicators & Downtime Analysis" subtitle="Monitor tyre, oil, battery health and service intervals across the fleet." />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {vehicles.slice(0, 12).map((v) => (
          <Card key={v.id} className="space-y-3">
            <div className="flex justify-between items-center">
              <div>
                <p className="font-bold text-sm">{v.name}</p>
                <p className="text-xs font-mono text-slate-500">{v.registrationNumber}</p>
              </div>
              <StatusBadge status={v.status} />
            </div>
            <ProgressBar
              label="Composite Health Score"
              value={v.healthScore}
              color={v.healthScore >= 85 ? 'green' : v.healthScore >= 70 ? 'amber' : 'red'}
            />
            <p className="text-xs text-slate-500">
              Odometer: {v.odometerKm.toLocaleString('en-IN')} km • Next Service: {v.nextServiceDueKm.toLocaleString('en-IN')} km
            </p>
          </Card>
        ))}
      </div>
    </div>
  );
};
