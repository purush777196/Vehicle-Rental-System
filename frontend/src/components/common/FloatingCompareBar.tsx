import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Scale, Trash2, X } from 'lucide-react';
import { useMockRepository } from '../../mocks/mockRepository';
import { isApprovedActiveVehicle } from '../../services/vehicleService';
import { CATEGORY_IMAGE_MAP } from '../../utils/vehicleImages';
import { Button } from '../ui/Button';

export const FloatingCompareBar: React.FC = () => {
  const location = useLocation();
  const { vehicles, compareVehicleIds, toggleCompare, clearCompare } = useMockRepository();

  if (
    location.pathname === '/compare' ||
    location.pathname === '/login' ||
    location.pathname === '/register'
  ) {
    return null;
  }

  const dedupedIds = Array.from(new Set(compareVehicleIds)).slice(0, 4);
  const compared = dedupedIds
    .map((id) => vehicles.find((v) => v.id === id))
    .filter((v): v is NonNullable<typeof v> => Boolean(v && isApprovedActiveVehicle(v)));

  if (compared.length === 0) return null;

  return (
    <div
      data-testid="floating-compare-bar"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-4xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md shadow-2xl px-4 py-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#2563EB] text-xs font-bold shrink-0">
            <Scale className="h-3.5 w-3.5" />
            Compare ({compared.length}/4)
          </span>

          <div className="flex items-center gap-2 flex-wrap">
            {compared.map((v) => (
              <span
                key={v.id}
                className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-100"
              >
                <img
                  src={v.images[0] || CATEGORY_IMAGE_MAP[v.category]}
                  alt={v.name}
                  className="h-5 w-7 rounded object-cover shrink-0"
                />
                <span className="truncate max-w-[120px]">{v.name}</span>
                <button
                  type="button"
                  aria-label={`Remove ${v.name} from compare bar`}
                  onClick={() => toggleCompare(v.id)}
                  className="p-0.5 rounded-full text-slate-400 hover:text-[#DC2626]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={clearCompare}
          >
            Clear All
          </Button>
          <Link to="/compare">
            <Button size="sm">Compare Now</Button>
          </Link>
        </div>
      </div>
    </div>
  );
};
