import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Mail, MapPin, Phone, ShieldAlert } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useMockRepository } from '../../mocks/mockRepository';
import { formatINR } from '../../utils/formatters';
import { toast } from 'sonner';

export const AboutPage: React.FC = () => (
  <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-8">
    <div className="space-y-3">
      <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">About DriveSphere</h1>
      <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
        DriveSphere (Project TCMAJA1289) is an end-to-end vehicle rental and multi-branch fleet automation platform built for the Indian mobility market. It connects verified vehicle owners, renters, branch operations teams, maintenance engineers, finance controllers, and platform administrators in one unified system.
      </p>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      <Card>
        <h3 className="font-bold text-base">60+ Multi-Class Vehicles</h3>
        <p className="text-xs text-slate-500 mt-1">Hatchbacks, SUVs, EVs, luxury cars, motorcycles, scooters, vans, and commercial cargo units.</p>
      </Card>
      <Card>
        <h3 className="font-bold text-base">10 Role Dashboards</h3>
        <p className="text-xs text-slate-500 mt-1">Dedicated operational portals from Customer booking wizards to Super Admin governance.</p>
      </Card>
      <Card>
        <h3 className="font-bold text-base">Spring Boot Ready</h3>
        <p className="text-xs text-slate-500 mt-1">Clean TypeScript API contracts ready for Java Spring Boot + PostgreSQL integration.</p>
      </Card>
    </div>
  </div>
);

export const ContactPage: React.FC = () => {
  const [sent, setSent] = useState(false);
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-2 gap-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-extrabold">Contact DriveSphere</h1>
        <p className="text-sm text-slate-500">Reach our Bengaluru HQ or branch support desks.</p>
        <Card className="space-y-3 text-sm">
          <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-[#2563EB]" /> 100 Feet Rd, Indiranagar, Bengaluru 560038</p>
          <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-[#2563EB]" /> +91 80 4123 7800 (24/7 Support)</p>
          <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-[#2563EB]" /> support@drivesphere.example.in</p>
        </Card>
      </div>
      <Card>
        {sent ? (
          <div className="text-center py-8 space-y-3">
            <CheckCircle2 className="h-10 w-10 text-[#16A34A] mx-auto" />
            <h3 className="font-bold">Message Recorded (Demo)</h3>
            <p className="text-xs text-slate-500">Our support team will respond in your customer portal.</p>
            <Button size="sm" onClick={() => setSent(false)}>Send Another</Button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSent(true);
              toast.success('Inquiry submitted (Demo Mode)');
            }}
            className="space-y-4"
          >
            <Input label="Full Name" required placeholder="Aarav Sharma" />
            <Input label="Email Address" type="email" required placeholder="aarav@example.in" />
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300 mb-1">Message</label>
              <textarea required rows={4} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm" placeholder="How can we help?" />
            </div>
            <Button type="submit" className="w-full">Send Message</Button>
          </form>
        )}
      </Card>
    </div>
  );
};

export const HowItWorksPage: React.FC = () => (
  <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-8">
    <h1 className="text-3xl font-extrabold">How DriveSphere Works</h1>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {[
        ['1. Browse & Compare', 'Select from 60+ inspected vehicles across 7 Indian cities with transparent INR pricing.'],
        ['2. Configure Trip & Add-ons', 'Choose hourly, daily, weekly, or monthly plans plus GPS, child seats, and Zero-Dep cover.'],
        ['3. Owner & Booking Confirmation', 'Owners or booking managers confirm availability with overlap prevention.'],
        ['4. OTP Pickup, Trip & Return', 'Operations staff complete digital pre/post inspections and finance settles your invoice.'],
      ].map(([title, desc]) => (
        <Card key={title}>
          <h3 className="font-bold text-base text-[#2563EB]">{title}</h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{desc}</p>
        </Card>
      ))}
    </div>
  </div>
);

export const BecomeOwnerPage: React.FC = () => (
  <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-8">
    <div className="rounded-3xl bg-gradient-to-r from-[#0F172A] to-[#1E3A8A] text-white p-8 sm:p-10 space-y-4">
      <h1 className="text-3xl font-extrabold">Turn Your Idle Vehicle into Steady Monthly Income</h1>
      <p className="text-slate-300 max-w-2xl text-sm">
        Join 15+ verified fleet partners earning up to ₹65,000/month per vehicle with automated booking approvals, digital inspections, and scheduled INR payouts.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link to="/register?role=VEHICLE_OWNER">
          <Button className="bg-[#F59E0B] hover:bg-[#D97706] text-slate-950 font-bold">Register as Vehicle Owner</Button>
        </Link>
        <Link to="/owner">
          <Button variant="outline" className="border-slate-500 text-white">Preview Owner Dashboard</Button>
        </Link>
      </div>
    </div>
  </div>
);

export const PackagesPage: React.FC = () => (
  <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-6">
    <h1 className="text-3xl font-extrabold">Rental Packages (INR)</h1>
    <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
      {[
        { name: 'Hourly Express', rate: 210, desc: 'Ideal for airport runs & short errands (min 4 hrs).' },
        { name: 'Daily Explorer', rate: 1650, desc: '24-hour flexible city & intercity driving.' },
        { name: 'Weekly Saver', rate: 10200, desc: '12% built-in discount for 7-day road trips.' },
        { name: 'Monthly Subscribe', rate: 37900, desc: 'Long-term zero-down-payment mobility.' },
      ].map((p) => (
        <Card key={p.name} className="space-y-3">
          <h3 className="font-bold text-base">{p.name}</h3>
          <p className="text-2xl font-extrabold text-[#2563EB] tabular-nums">From {formatINR(p.rate)}</p>
          <p className="text-xs text-slate-500">{p.desc}</p>
          <Link to="/vehicles" className="block pt-2">
            <Button size="sm" className="w-full">Explore Eligible Fleet</Button>
          </Link>
        </Card>
      ))}
    </div>
  </div>
);

export const OffersPage: React.FC = () => {
  const coupons = useMockRepository((s) => s.coupons);
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-extrabold">Offers & Discount Coupons</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {coupons.map((c) => (
          <Card key={c.id} className="flex items-center justify-between gap-4">
            <div>
              <span className="px-2.5 py-1 rounded-lg bg-blue-100 dark:bg-blue-950 text-[#2563EB] font-mono text-xs font-bold">
                {c.code}
              </span>
              <p className="text-sm font-semibold mt-2">{c.description}</p>
              <p className="text-xs text-slate-500">Min order {formatINR(c.minOrderAmount)} • Valid until {c.validUntil}</p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard?.writeText(c.code);
                toast.success(`Copied coupon ${c.code}`);
              }}
            >
              Copy
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
};

export const FaqPage: React.FC = () => {
  const faqs = useMockRepository((s) => s.faqs);
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-extrabold">Frequently Asked Questions</h1>
      <div className="space-y-3">
        {faqs.map((f) => (
          <Card key={f.id}>
            <span className="text-[11px] font-bold uppercase text-[#2563EB]">{f.category}</span>
            <h3 className="font-bold text-base mt-0.5">{f.question}</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{f.answer}</p>
          </Card>
        ))}
      </div>
    </div>
  );
};

export const HelpCenterPage: React.FC = () => (
  <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-6">
    <h1 className="text-3xl font-extrabold">DriveSphere Help Center</h1>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <Card className="space-y-2">
        <h3 className="font-bold">24/7 Roadside Assistance</h3>
        <p className="text-xs text-slate-500">Breakdown or tyre emergency? Call 1800-120-DRIVE or open a ticket in Support Portal.</p>
        <Link to="/support/roadside"><Button size="sm" variant="outline">Open RSA Desk</Button></Link>
      </Card>
      <Card className="space-y-2">
        <h3 className="font-bold">Booking & Refunds</h3>
        <p className="text-xs text-slate-500">Manage extensions, cancellations, and GST invoices in your Customer dashboard.</p>
        <Link to="/customer/bookings"><Button size="sm" variant="outline">My Bookings</Button></Link>
      </Card>
      <Card className="space-y-2">
        <h3 className="font-bold">Policy Documents</h3>
        <p className="text-xs text-slate-500">Review cancellation terms, KYC rules, and privacy disclosures.</p>
        <Link to="/cancellation-policy"><Button size="sm" variant="outline">View Policies</Button></Link>
      </Card>
    </div>
  </div>
);

export const LegalPage: React.FC<{ title: string; sections: Array<{ heading: string; body: string }> }> = ({
  title,
  sections,
}) => (
  <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
    <h1 className="text-3xl font-extrabold">{title}</h1>
    <div className="space-y-4">
      {sections.map((s) => (
        <Card key={s.heading}>
          <h2 className="font-bold text-base">{s.heading}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{s.body}</p>
        </Card>
      ))}
    </div>
  </div>
);

export const NotFoundPage: React.FC = () => (
  <div className="min-h-[65vh] flex flex-col items-center justify-center px-4 text-center space-y-4">
    <p className="text-6xl font-extrabold text-[#2563EB]">404</p>
    <h1 className="text-2xl font-bold">Page Not Found</h1>
    <p className="text-sm text-slate-500 max-w-md">The requested DriveSphere route does not exist or has moved.</p>
    <Link to="/">
      <Button>Return Home</Button>
    </Link>
  </div>
);

export const UnauthorizedPage: React.FC = () => (
  <div className="min-h-[65vh] flex flex-col items-center justify-center px-4 text-center space-y-4">
    <ShieldAlert className="h-12 w-12 text-[#DC2626]" />
    <p className="text-4xl font-extrabold text-[#DC2626]">403</p>
    <h1 className="text-2xl font-bold">Access Denied (Demo Role Guard)</h1>
    <p className="text-sm text-slate-500 max-w-md">
      Your active demo role does not match this dashboard. Switch your demo role on the Login page to explore this portal.
    </p>
    <div className="flex gap-3">
      <Link to="/login">
        <Button>Switch Demo Role</Button>
      </Link>
      <Link to="/">
        <Button variant="outline">Go Home</Button>
      </Link>
    </div>
  </div>
);
