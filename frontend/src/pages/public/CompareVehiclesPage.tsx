import React from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { useMockRepository } from '../../mocks/mockRepository';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatINR } from '../../utils/formatters';

export const CompareVehiclesPage: React.FC = () => {
  const { vehicles, compareVehicleIds, toggleCompare, clearCompare } = useMockRepository();
  const compared = vehicles.filter((v) => compareVehicleIds.includes(v.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Vehicle Comparison</h1>
          <p className="text-sm text-slate-500">Compare specifications, INR pricing, and deposit side by side</p>
        </div>
        {compared.length > 0 && (
          <Button variant="outline" size="sm" onClick={clearCompare} leftIcon={<Trash2 className="h-4 w-4" />}>
            Clear Comparison
          </Button>
        )}
      </div>

      {compared.length === 0 ? (
        <EmptyState
          title="No vehicles selected for comparison"
          description="Select up to 4 vehicles from the catalog using the scale icon."
          actionLabel="Browse Vehicles"
          onAction={() => (window.location.href = '/vehicles')}
        />
      ) : (
        <Card padding="none" className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800">
                <th className="p-4 text-xs uppercase text-slate-400 w-44">Specification</th>
                {compared.map((v) => (
                  <th key={v.id} className="p-4 min-w-[220px]">
                    <img src={v.images[0]} alt={v.name} className="w-full h-28 object-cover rounded-xl mb-2" />
                    <Link to={`/vehicles/${v.id}`} className="font-bold hover:text-[#2563EB] block">
                      {v.name}
                    </Link>
                    <button
                      type="button"
                      onClick={() => toggleCompare(v.id)}
                      className="text-xs text-[#DC2626] hover:underline mt-1"
                    >
                      Remove
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              <tr>
                <td className="p-4 font-semibold text-slate-500">Status</td>
                {compared.map((v) => (
                  <td key={v.id} className="p-4"><StatusBadge status={v.status} /></td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-500">Daily Rate</td>
                {compared.map((v) => (
                  <td key={v.id} className="p-4 font-bold text-[#2563EB] tabular-nums">{formatINR(v.pricing.dailyRate)}/day</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-500">Weekly / Monthly</td>
                {compared.map((v) => (
                  <td key={v.id} className="p-4 tabular-nums">
                    {formatINR(v.pricing.weeklyRate)} / {formatINR(v.pricing.monthlyRate, true)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-500">Security Deposit</td>
                {compared.map((v) => (
                  <td key={v.id} className="p-4 tabular-nums">{formatINR(v.pricing.securityDeposit)}</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-500">Fuel & Transmission</td>
                {compared.map((v) => (
                  <td key={v.id} className="p-4">{v.fuelType} • {v.transmission}</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-500">Seating & Rating</td>
                {compared.map((v) => (
                  <td key={v.id} className="p-4">{v.seatingCapacity} Seats • {v.rating}★</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-500">Action</td>
                {compared.map((v) => (
                  <td key={v.id} className="p-4">
                    <Link to={`/customer/book?vehicleId=${v.id}`}>
                      <Button size="sm" disabled={v.status !== 'AVAILABLE'}>
                        Book Now
                      </Button>
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
};
