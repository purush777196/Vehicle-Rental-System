import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BatteryCharging,
  Bike,
  Building2,
  Car,
  CheckCircle2,
  ChevronDown,
  Clock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Truck,
  Zap,
} from 'lucide-react';
import { useMockRepository } from '../../mocks/mockRepository';
import { VehicleCard } from '../../components/common/VehicleCard';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { formatINR } from '../../utils/formatters';
import { toast } from 'sonner';

const CATEGORIES = [
  { id: 'CAR', label: 'Cars & Sedans', desc: 'City hatchbacks & executive sedans', icon: Car },
  { id: 'SUV', label: 'SUVs & Crossovers', desc: 'Highway & hill-station ready', icon: Car },
  { id: 'ELECTRIC', label: 'Electric Vehicles', desc: 'Zero-emission long-range EVs', icon: BatteryCharging },
  { id: 'LUXURY', label: 'Luxury Fleet', desc: 'BMW, Mercedes & Audi', icon: Sparkles },
  { id: 'BIKE', label: 'Motorcycles', desc: 'Tourers & adventure bikes', icon: Bike },
  { id: 'SCOOTER', label: 'Scooters', desc: 'Nimble urban daily commutes', icon: Zap },
  { id: 'VAN', label: 'Vans & MPVs', desc: '7 to 13-seater group travel', icon: UsersIcon },
  { id: 'COMMERCIAL', label: 'Commercial', desc: 'EV cargo & logistics pickups', icon: Truck },
];

function UsersIcon({ className }: { className?: string }) {
  return <Building2 className={className} />;
}

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { vehicles, branches, faqs, favoriteVehicleIds, compareVehicleIds, toggleFavorite, toggleCompare } =
    useMockRepository();

  const [city, setCity] = useState('Bengaluru');
  const [category, setCategory] = useState('ALL');
  const [pickupDate, setPickupDate] = useState('2026-12-20T09:00');
  const [returnDate, setReturnDate] = useState('2026-12-22T18:00');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [openFaqId, setOpenFaqId] = useState<string | null>(faqs[0]?.id || null);

  const featured = vehicles.filter((v) => v.isFeatured && !v.archived).slice(0, 4);
  const recommended = vehicles.filter((v) => v.isRecommended && !v.archived).slice(0, 4);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({
      city,
      category,
      pickup: pickupDate,
      return: returnDate,
    });
    navigate(`/vehicles?${params.toString()}`);
  };

  return (
    <div className="space-y-16 pb-16">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-[#0F172A] via-[#0F172A] to-[#1E3A8A] text-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-200 text-xs font-semibold">
              <ShieldCheck className="h-3.5 w-3.5 text-[#F59E0B]" />
              Pan-India Verified Fleet • Transparent INR (₹) Pricing
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Drive Every Journey Across India with{' '}
              <span className="text-[#3B82F6]">DriveSphere</span>
            </h1>
            <p className="text-slate-300 text-base sm:text-lg max-w-2xl leading-relaxed">
              Book inspected hatchbacks, SUVs, EVs, luxury sedans, two-wheelers, and commercial vans by the hour, day, or month—backed by 24/7 roadside assistance.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/vehicles">
                <Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Explore 60+ Vehicles
                </Button>
              </Link>
              <Link to="/login">
                <Button variant="outline" size="lg" className="border-slate-600 text-white bg-white/5 hover:bg-white/10">
                  Open 10 Demo Dashboards
                </Button>
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-800 max-w-lg">
              <div>
                <p className="text-2xl font-extrabold tabular-nums">60+</p>
                <p className="text-xs text-slate-400">Active Vehicles</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold tabular-nums">7 Cities</p>
                <p className="text-xs text-slate-400">Smart Hub Branches</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold tabular-nums">4.8★</p>
                <p className="text-xs text-slate-400">Customer Rating</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <form
              onSubmit={handleSearch}
              className="rounded-2xl bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
            >
              <div>
                <h2 className="text-lg font-bold">Quick Vehicle Search</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Instant availability across our Indian hubs</p>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Pickup City</label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                  >
                    <option value="ALL">All Cities</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.city}>
                        {b.city} — {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Vehicle Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                  >
                    <option value="ALL">All Categories</option>
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Pickup Date & Time</label>
                    <input
                      type="datetime-local"
                      value={pickupDate}
                      onChange={(e) => setPickupDate(e.target.value)}
                      className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Return Date & Time</label>
                    <input
                      type="datetime-local"
                      value={returnDate}
                      onChange={(e) => setReturnDate(e.target.value)}
                      className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
                    />
                  </div>
                </div>
              </div>
              <Button type="submit" className="w-full" size="lg">
                Find Available Vehicles
              </Button>
            </form>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">Popular Vehicle Categories</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">Choose from 8 curated mobility classes</p>
          </div>
          <Link to="/vehicles" className="text-sm font-semibold text-[#2563EB] hover:underline">
            View all →
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.id}
                to={`/vehicles?category=${cat.id}`}
                className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 hover:border-[#2563EB] hover:shadow-elevated transition-all"
              >
                <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{cat.label}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{cat.desc}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Vehicles */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">Featured Rental Fleet</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">Top-rated cars, SUVs, EVs and two-wheelers ready now</p>
          </div>
          <Link to="/vehicles" className="text-sm font-semibold text-[#2563EB] hover:underline">
            Browse catalog →
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {featured.map((v) => (
            <VehicleCard
              key={v.id}
              vehicle={v}
              isFavorite={favoriteVehicleIds.includes(v.id)}
              isCompared={compareVehicleIds.includes(v.id)}
              onToggleFavorite={toggleFavorite}
              onToggleCompare={toggleCompare}
            />
          ))}
        </div>
      </section>

      {/* Recommended & Trending Destinations */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">Recommended for Your Next Trip</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">High-demand picks with zero hidden charges</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {recommended.map((v) => (
            <VehicleCard
              key={v.id}
              vehicle={v}
              isFavorite={favoriteVehicleIds.includes(v.id)}
              isCompared={compareVehicleIds.includes(v.id)}
              onToggleFavorite={toggleFavorite}
              onToggleCompare={toggleCompare}
            />
          ))}
        </div>
      </section>

      {/* Destinations & Packages */}
      <section className="bg-slate-100/80 dark:bg-slate-900/50 py-14 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="space-y-5">
            <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">Trending Rental Destinations</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
              {branches.map((b) => (
                <Link
                  key={b.id}
                  to={`/vehicles?city=${encodeURIComponent(b.city)}`}
                  className="rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 p-3.5 hover:border-[#2563EB] transition-colors"
                >
                  <MapPin className="h-4 w-4 text-[#2563EB] mb-1.5" />
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{b.city}</p>
                  <p className="text-[11px] text-slate-500">{b.activeVehicles} vehicles</p>
                </Link>
              ))}
            </div>
          </div>

          <div className="space-y-5">
            <div className="flex items-end justify-between">
              <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">Affordable Rental Packages</h2>
              <Link to="/packages" className="text-sm font-semibold text-[#2563EB] hover:underline">
                Compare plans →
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                { title: 'City Commute Flex', price: 480, unit: 'per day', points: ['Scooters & Hatchbacks', '150 km/day allowance', 'Free 1-hour grace return'] },
                { title: 'Weekend Explorer', price: 3200, unit: '2-day bundle', points: ['Compact SUVs & EVs', 'FASTag highway pass option', 'Zero-Dep add-on available'] },
                { title: 'Monthly Subscription', price: 29900, unit: 'per month', points: ['Zero maintenance cost', 'Priority branch swaps', '24/7 pan-India RSA'] },
              ].map((pkg) => (
                <Card key={pkg.title} className="flex flex-col justify-between space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{pkg.title}</h3>
                    <p className="text-2xl font-extrabold text-[#2563EB] mt-2 tabular-nums">
                      {formatINR(pkg.price)} <span className="text-xs font-normal text-slate-500">{pkg.unit}</span>
                    </p>
                    <ul className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-300">
                      {pkg.points.map((pt) => (
                        <li key={pt} className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-[#16A34A] shrink-0" />
                          {pt}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Link to="/vehicles">
                    <Button variant="outline" className="w-full">
                      Choose Vehicle
                    </Button>
                  </Link>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How It Works & Benefits */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
        <div className="space-y-5">
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">How DriveSphere Works</h2>
          <div className="space-y-3">
            {[
              { step: '01', title: 'Search & Compare', desc: 'Filter 60+ vehicles by city, fuel type, seats, and INR budget.' },
              { step: '02', title: 'Instant KYC & Booking', desc: 'Select add-ons, insurance cover, and confirm with simulated payment.' },
              { step: '03', title: 'OTP Pickup & Inspection', desc: 'Verify handover OTP with branch ops staff and start your journey.' },
              { step: '04', title: 'Seamless Return & Deposit Release', desc: 'Complete post-trip check and receive your itemized GST invoice.' },
            ].map((s) => (
              <Card key={s.step} padding="sm" className="flex items-start gap-4">
                <span className="h-9 w-9 rounded-xl bg-[#2563EB] text-white font-bold text-sm flex items-center justify-center shrink-0">
                  {s.step}
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{s.title}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{s.desc}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>

        <div className="space-y-5">
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">Why Rent with DriveSphere</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { icon: ShieldCheck, title: '100% Verified Owners', desc: 'RC, insurance & health inspected before listing.' },
              { icon: Clock, title: 'Flexible Extensions', desc: 'Extend trips digitally from your dashboard.' },
              { icon: Award, title: 'Transparent GST Billing', desc: 'Itemized INR breakdowns with zero surprises.' },
              { icon: Zap, title: 'EV & Hybrid Ready', desc: 'Long-range electric fleet across metro hubs.' },
            ].map((b) => {
              const Icon = b.icon;
              return (
                <Card key={b.title} padding="sm" className="space-y-2">
                  <Icon className="h-5 w-5 text-[#F59E0B]" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{b.title}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{b.desc}</p>
                </Card>
              );
            })}
          </div>
          <Card className="bg-gradient-to-r from-[#0F172A] to-[#1E3A8A] text-white border-0">
            <h3 className="text-lg font-bold">Own a Car, Bike, or Fleet?</h3>
            <p className="text-xs text-slate-300 mt-1">
              Partner with DriveSphere to earn predictable monthly payouts with full digital booking control.
            </p>
            <div className="mt-4 flex gap-3">
              <Link to="/become-owner">
                <Button size="sm" className="bg-[#F59E0B] hover:bg-[#D97706] text-slate-950 font-bold">
                  Become a Vehicle Owner
                </Button>
              </Link>
            </div>
          </Card>
        </div>
      </section>

      {/* Testimonials, FAQ & Newsletter */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">Frequently Asked Questions</h2>
          <div className="space-y-2.5">
            {faqs.map((faq) => {
              const open = openFaqId === faq.id;
              return (
                <Card key={faq.id} padding="none" className="overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(open ? null : faq.id)}
                    className="w-full px-5 py-3.5 text-left flex items-center justify-between gap-3 font-semibold text-sm text-slate-900 dark:text-white"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                  </button>
                  {open && <p className="px-5 pb-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{faq.answer}</p>}
                </Card>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <Card className="space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Customer Stories</h3>
            <blockquote className="text-xs text-slate-600 dark:text-slate-300 italic leading-relaxed">
              “Booked a Tata Nexon EV from Indiranagar Hub for a Coorg weekend. OTP handover took under 4 minutes and my security deposit was released cleanly on return.”
            </blockquote>
            <p className="text-xs font-bold text-slate-900 dark:text-white">— Aarav Sharma, Bengaluru</p>
          </Card>

          <Card className="space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Get Exclusive INR Offers</h3>
            <p className="text-xs text-slate-500">Subscribe for weekend coupon codes and new EV launches (Demo).</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newsletterEmail.trim()) return;
                toast.success(`Subscribed ${newsletterEmail} (Demo Mode)`);
                setNewsletterEmail('');
              }}
              className="flex gap-2"
            >
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="you@example.in"
                className="flex-1 h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              />
              <Button type="submit" size="md">
                Join
              </Button>
            </form>
          </Card>
        </div>
      </section>
    </div>
  );
};
