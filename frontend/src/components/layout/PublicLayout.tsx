import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Menu, Moon, Scale, Sun, X, LogIn, LayoutDashboard } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';
import { FloatingCompareBar } from '../common/FloatingCompareBar';
import { Button } from '../ui/Button';
import { useAppStore } from '../../store/appStore';
import { useMockRepository } from '../../mocks/mockRepository';
import { ROLE_DEFINITIONS } from '../../config/roles';

const PUBLIC_NAV = [
  { label: 'Vehicles', to: '/vehicles' },
  { label: 'How It Works', to: '/how-it-works' },
  { label: 'Packages', to: '/packages' },
  { label: 'Offers', to: '/offers' },
  { label: 'Become Owner', to: '/become-owner' },
  { label: 'Help', to: '/help' },
];

export const PublicLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, toggleTheme, currentUser } = useAppStore();
  const compareCount = useMockRepository((s) => s.compareVehicleIds.length);
  const navigate = useNavigate();

  const dashboardHref = currentUser ? ROLE_DEFINITIONS[currentUser.role].dashboardPath : '/login';

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#080D1A]">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <BrandLogo />

          <nav className="hidden lg:flex items-center gap-6" aria-label="Primary navigation">
            {PUBLIC_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `text-sm font-medium transition-colors ${
                    isActive
                      ? 'text-[#2563EB] font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#2563EB]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/compare"
              aria-label="Compare vehicles"
              className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Scale className="h-5 w-5" />
              {compareCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-[#2563EB] text-white text-[10px] font-bold flex items-center justify-center">
                  {compareCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>

            {currentUser ? (
              <Button
                size="sm"
                leftIcon={<LayoutDashboard className="h-4 w-4" />}
                onClick={() => navigate(dashboardHref)}
                className="hidden sm:inline-flex"
              >
                {ROLE_DEFINITIONS[currentUser.role].shortLabel} Portal
              </Button>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link to="/login">
                  <Button variant="outline" size="sm" leftIcon={<LogIn className="h-4 w-4" />}>
                    Login
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">Get Started</Button>
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle mobile menu"
              className="lg:hidden p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-4 py-4 space-y-2">
            {PUBLIC_NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex gap-2">
              <Link to={dashboardHref} onClick={() => setMobileOpen(false)} className="flex-1">
                <Button className="w-full" size="sm">
                  {currentUser ? 'Open Dashboard' : 'Login / Demo Roles'}
                </Button>
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <FloatingCompareBar />

      <footer className="bg-[#0F172A] text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <BrandLogo lightText />
            <p className="text-xs text-slate-400 leading-relaxed">
              DriveSphere automates multi-category vehicle rentals, owner fleet management, and branch operations across India in INR (₹).
            </p>
            <p className="text-[11px] text-slate-500">Project TCMAJA1289 • Demo Frontend Phase</p>
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">Explore Fleet</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/vehicles?category=CAR" className="hover:text-white">Hatchbacks & Sedans</Link></li>
              <li><Link to="/vehicles?category=SUV" className="hover:text-white">SUVs & MUVs</Link></li>
              <li><Link to="/vehicles?category=ELECTRIC" className="hover:text-white">Electric Vehicles</Link></li>
              <li><Link to="/vehicles?category=LUXURY" className="hover:text-white">Luxury Chauffeur & Self-Drive</Link></li>
              <li><Link to="/vehicles?category=BIKE" className="hover:text-white">Motorcycles & Scooters</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">Company & Partners</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/about" className="hover:text-white">About Us</Link></li>
              <li><Link to="/become-owner" className="hover:text-white">Become a Vehicle Owner</Link></li>
              <li><Link to="/packages" className="hover:text-white">Rental Packages</Link></li>
              <li><Link to="/offers" className="hover:text-white">Offers & Discounts</Link></li>
              <li><Link to="/contact" className="hover:text-white">Contact Us</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">Support & Policies</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/help" className="hover:text-white">Help Center</Link></li>
              <li><Link to="/faq" className="hover:text-white">FAQ</Link></li>
              <li><Link to="/cancellation-policy" className="hover:text-white">Cancellation Policy</Link></li>
              <li><Link to="/terms" className="hover:text-white">Terms & Conditions</Link></li>
              <li><Link to="/privacy" className="hover:text-white">Privacy Policy</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-500">
          © 2026 DriveSphere Mobility Platform (TCMAJA1289). Frontend Demo Ready for Java Spring Boot + PostgreSQL.
        </div>
      </footer>
    </div>
  );
};
