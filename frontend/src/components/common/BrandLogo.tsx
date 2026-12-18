import React from 'react';
import { CarFront } from 'lucide-react';
import { Link } from 'react-router-dom';

export const BrandLogo: React.FC<{ to?: string; compact?: boolean; lightText?: boolean }> = ({
  to = '/',
  compact = false,
  lightText = false,
}) => (
  <Link to={to} className="inline-flex items-center gap-2.5 group shrink-0">
    <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0F172A] flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition-transform">
      <CarFront className="h-5 w-5" />
    </span>
    {!compact && (
      <span className="flex flex-col leading-none">
        <span
          className={`text-lg font-extrabold tracking-tight ${
            lightText ? 'text-white' : 'text-[#0F172A] dark:text-white'
          }`}
        >
          Drive<span className="text-[#3B82F6]">Sphere</span>
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
          India Mobility
        </span>
      </span>
    )}
  </Link>
);
