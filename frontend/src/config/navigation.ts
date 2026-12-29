import type { UserRole } from './roles';

export interface NavItem {
  label: string;
  path: string;
  iconName: string;
  badge?: string;
}

export const DASHBOARD_NAVIGATION: Record<UserRole, NavItem[]> = {
  CUSTOMER: [
    { label: 'Overview', path: '/customer', iconName: 'LayoutDashboard' },
    { label: 'Browse Vehicles', path: '/customer/browse', iconName: 'Car' },
    { label: 'Book a Vehicle', path: '/customer/book', iconName: 'CalendarPlus' },
    { label: 'My Bookings', path: '/customer/bookings', iconName: 'CalendarCheck' },
    { label: 'Favorites & Compare', path: '/customer/favorites', iconName: 'Heart' },
    { label: 'Payments & Invoices', path: '/customer/payments', iconName: 'Receipt' },
    { label: 'Rental Analytics', path: '/customer/analytics', iconName: 'BarChart3' },
    { label: 'Offers & Coupons', path: '/customer/offers', iconName: 'Tag' },
    { label: 'Loyalty & Rewards', path: '/customer/loyalty', iconName: 'Award' },
    { label: 'Saved Addresses', path: '/customer/addresses', iconName: 'MapPin' },
    { label: 'Notifications', path: '/customer/notifications', iconName: 'Bell' },
    { label: 'Notification Settings', path: '/customer/notification-preferences', iconName: 'BellRing' },
    { label: 'Support & Reviews', path: '/customer/support', iconName: 'LifeBuoy' },
    { label: 'Profile & KYC', path: '/customer/profile', iconName: 'UserCheck' },
  ],
  VEHICLE_OWNER: [
    { label: 'Overview', path: '/owner', iconName: 'LayoutDashboard' },
    { label: 'My Vehicles', path: '/owner/vehicles', iconName: 'CarFront' },
    { label: 'Pricing & Calendar', path: '/owner/pricing', iconName: 'IndianRupee' },
    { label: 'Booking Requests', path: '/owner/bookings', iconName: 'ClipboardList' },
    { label: 'Earnings & Payouts', path: '/owner/earnings', iconName: 'Wallet' },
    { label: 'Reviews & Profile', path: '/owner/profile', iconName: 'Building2' },
    { label: 'Onboarding', path: '/owner/onboarding', iconName: 'ClipboardCheck' },
    { label: 'Documents', path: '/owner/documents', iconName: 'FileText' },
    { label: 'Verification', path: '/owner/verification', iconName: 'ShieldCheck' },
  ],
  FLEET_MANAGER: [
    { label: 'Fleet Overview', path: '/fleet', iconName: 'LayoutDashboard' },
    { label: 'Vehicle Inventory', path: '/fleet/inventory', iconName: 'Car' },
    { label: 'Branches & Transfers', path: '/fleet/branches', iconName: 'MapPin' },
    { label: 'Mileage & Fuel Logs', path: '/fleet/telemetry', iconName: 'Gauge' },
    { label: 'Compliance & Alerts', path: '/fleet/compliance', iconName: 'ShieldAlert' },
    { label: 'Fleet Analytics', path: '/fleet/reports', iconName: 'BarChart3' },
  ],
  BOOKING_MANAGER: [
    { label: 'Reservation Hub', path: '/booking-manager', iconName: 'LayoutDashboard' },
    { label: 'All Reservations', path: '/booking-manager/reservations', iconName: 'CalendarDays' },
    { label: 'Schedule & Calendar', path: '/booking-manager/schedule', iconName: 'Clock' },
    { label: 'Waitlist & Requests', path: '/booking-manager/requests', iconName: 'ListChecks' },
    { label: 'Manual Booking', path: '/booking-manager/create', iconName: 'PlusCircle' },
    { label: 'Booking Reports', path: '/booking-manager/reports', iconName: 'FileSpreadsheet' },
  ],
  OPERATIONS_STAFF: [
    { label: 'Operations Desk', path: '/operations', iconName: 'LayoutDashboard' },
    { label: 'Pickup Handovers', path: '/operations/pickups', iconName: 'KeyRound' },
    { label: 'Return Inspections', path: '/operations/returns', iconName: 'ClipboardCheck' },
    { label: 'KYC & OTP Lookup', path: '/operations/verification', iconName: 'BadgeCheck' },
    { label: 'Handover History', path: '/operations/history', iconName: 'History' },
  ],
  MAINTENANCE_MANAGER: [
    { label: 'Maintenance Hub', path: '/maintenance', iconName: 'LayoutDashboard' },
    { label: 'Service Jobs', path: '/maintenance/jobs', iconName: 'Wrench' },
    { label: 'Preventive Calendar', path: '/maintenance/calendar', iconName: 'CalendarRange' },
    { label: 'Spare Parts & Workshops', path: '/maintenance/parts', iconName: 'PackageCheck' },
    { label: 'Vehicle Health & Costs', path: '/maintenance/health', iconName: 'Activity' },
  ],
  FINANCE_MANAGER: [
    { label: 'Finance Overview', path: '/finance', iconName: 'LayoutDashboard' },
    { label: 'Transactions & Invoices', path: '/finance/transactions', iconName: 'ReceiptIndianRupee' },
    { label: 'Refunds & Deposits', path: '/finance/refunds', iconName: 'RotateCcw' },
    { label: 'Owner Payouts', path: '/finance/payouts', iconName: 'Landmark' },
    { label: 'Tax & Reconciliation', path: '/finance/reports', iconName: 'FileBarChart' },
  ],
  CUSTOMER_SUPPORT: [
    { label: 'Support Desk', path: '/support', iconName: 'LayoutDashboard' },
    { label: 'Ticket Queue', path: '/support/tickets', iconName: 'Ticket' },
    { label: 'Disputes & Escalations', path: '/support/disputes', iconName: 'AlertTriangle' },
    { label: 'Roadside Assistance', path: '/support/roadside', iconName: 'PhoneCall' },
    { label: 'Knowledge Base & FAQs', path: '/support/knowledge-base', iconName: 'BookOpen' },
  ],
  ANALYTICS_MANAGER: [
    { label: 'Executive Insights', path: '/analytics', iconName: 'LayoutDashboard' },
    { label: 'Demand & AI Forecasts', path: '/analytics/forecasting', iconName: 'TrendingUp' },
    { label: 'Fleet & Owner Metrics', path: '/analytics/performance', iconName: 'PieChart' },
    { label: 'Customer Intelligence', path: '/analytics/customers', iconName: 'Users' },
    { label: 'Custom Report Builder', path: '/analytics/reports', iconName: 'SlidersHorizontal' },
  ],
  SUPER_ADMIN: [
    { label: 'Command Center', path: '/admin', iconName: 'LayoutDashboard' },
    { label: 'Users & Roles', path: '/admin/users', iconName: 'UsersCog' },
    { label: 'Verifications & Fleet', path: '/admin/verifications', iconName: 'ShieldCheck' },
    { label: 'Bookings & Finance', path: '/admin/oversight', iconName: 'Briefcase' },
    { label: 'Promotions & Content', path: '/admin/promotions', iconName: 'Megaphone' },
    { label: 'Audit Logs & Settings', path: '/admin/settings', iconName: 'Settings' },
  ],
};
