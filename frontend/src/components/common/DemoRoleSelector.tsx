import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { ENV } from '../../config/env';
import { ALL_ROLES, type UserRole } from '../../config/roles';
import { useAppStore } from '../../store/appStore';
import { toast } from 'sonner';

export const DemoRoleSelector: React.FC<{ onSelected?: (role: UserRole) => void; compact?: boolean }> = ({
  onSelected,
  compact = false,
}) => {
  const navigate = useNavigate();
  const { currentUser, loginAsDemoRole } = useAppStore();

  if (!ENV.USE_MOCK_API || !ENV.ENABLE_DEMO_MODE) {
    return null;
  }

  const handleSelect = (role: UserRole) => {
    const user = loginAsDemoRole(role);
    const target = ALL_ROLES.find((r) => r.role === role)?.dashboardPath || '/customer';
    toast.success(`Switched to ${role.replace(/_/g, ' ')} Demo (${user.name})`);
    onSelected?.(role);
    navigate(target);
  };

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <select
          aria-label="Development Demo Role Selector"
          value={currentUser?.role || 'CUSTOMER'}
          onChange={(e) => handleSelect(e.target.value as UserRole)}
          className="h-9 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-2.5 text-xs font-semibold text-amber-900 dark:text-amber-200"
        >
          {ALL_ROLES.map((r) => (
            <option key={r.role} value={r.role}>
              Demo: {r.shortLabel}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-amber-300/80 dark:border-amber-800/80 bg-amber-50/70 dark:bg-amber-950/25 p-4 space-y-3">
      <div className="flex items-center gap-2 text-amber-900 dark:text-amber-300">
        <ShieldAlert className="h-4 w-4 shrink-0" />
        <div>
          <p className="text-xs font-bold uppercase tracking-wider">Development-Only Demo Role Selector</p>
          <p className="text-[11px] opacity-85">
            Instant role switching for frontend demonstration. Production access control will be enforced by Spring Security.
          </p>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {ALL_ROLES.map((r) => (
          <button
            key={r.role}
            type="button"
            onClick={() => handleSelect(r.role)}
            className={`text-left p-2.5 rounded-xl border transition-all ${
              currentUser?.role === r.role
                ? 'border-[#2563EB] bg-blue-50 dark:bg-blue-950/40'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#3B82F6]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white">{r.label}</span>
              <span className="text-[10px] font-mono text-slate-400">{r.dashboardPath}</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">{r.description}</p>
          </button>
        ))}
      </div>
    </div>
  );
};
