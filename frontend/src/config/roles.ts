export type UserRole =
  | 'CUSTOMER'
  | 'VEHICLE_OWNER'
  | 'FLEET_MANAGER'
  | 'BOOKING_MANAGER'
  | 'OPERATIONS_STAFF'
  | 'MAINTENANCE_MANAGER'
  | 'FINANCE_MANAGER'
  | 'CUSTOMER_SUPPORT'
  | 'ANALYTICS_MANAGER'
  | 'SUPER_ADMIN';

export interface RoleDefinition {
  role: UserRole;
  label: string;
  shortLabel: string;
  dashboardPath: string;
  description: string;
  badgeColor: string;
  demoUserId: string;
  demoEmail: string;
  demoName: string;
  permissions: string[];
}

export const ROLE_DEFINITIONS: Record<UserRole, RoleDefinition> = {
  CUSTOMER: {
    role: 'CUSTOMER',
    label: 'Customer',
    shortLabel: 'Customer',
    dashboardPath: '/customer',
    description: 'Browse fleet, create bookings, manage trips, payments, and support.',
    badgeColor: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
    demoUserId: 'cust-01',
    demoEmail: 'aarav.sharma@example.in',
    demoName: 'Aarav Sharma',
    permissions: ['vehicles:read', 'bookings:create', 'bookings:read_own', 'reviews:create', 'tickets:create'],
  },
  VEHICLE_OWNER: {
    role: 'VEHICLE_OWNER',
    label: 'Vehicle Owner',
    shortLabel: 'Owner',
    dashboardPath: '/owner',
    description: 'List vehicles, set pricing & availability, accept requests, and track payouts.',
    badgeColor: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
    demoUserId: 'own-01',
    demoEmail: 'rajesh.kapoor@example.in',
    demoName: 'Rajesh Kapoor',
    permissions: ['vehicles:manage_own', 'pricing:manage_own', 'bookings:approve_own', 'payouts:read_own'],
  },
  FLEET_MANAGER: {
    role: 'FLEET_MANAGER',
    label: 'Fleet Manager',
    shortLabel: 'Fleet',
    dashboardPath: '/fleet',
    description: 'Oversee multi-branch vehicle inventory, transfers, odometer, and compliance alerts.',
    badgeColor: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
    demoUserId: 'staff-01',
    demoEmail: 'vikram.nair@drivesphere.in',
    demoName: 'Vikram Nair',
    permissions: ['fleet:read', 'fleet:assign', 'fleet:transfer', 'branches:manage', 'fleet:export'],
  },
  BOOKING_MANAGER: {
    role: 'BOOKING_MANAGER',
    label: 'Booking Manager',
    shortLabel: 'Bookings',
    dashboardPath: '/booking-manager',
    description: 'Manage reservation pipeline, conflict detection, extensions, waitlists, and no-shows.',
    badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    demoUserId: 'staff-02',
    demoEmail: 'priya.deshmukh@drivesphere.in',
    demoName: 'Priya Deshmukh',
    permissions: ['bookings:read_all', 'bookings:approve', 'bookings:reschedule', 'bookings:manual_create'],
  },
  OPERATIONS_STAFF: {
    role: 'OPERATIONS_STAFF',
    label: 'Pickup & Return Operations',
    shortLabel: 'Operations',
    dashboardPath: '/operations',
    description: 'Execute pickup handovers, KYC/DL verification, pre/post inspections, and return settlements.',
    badgeColor: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300',
    demoUserId: 'staff-03',
    demoEmail: 'rohan.verma@drivesphere.in',
    demoName: 'Rohan Verma',
    permissions: ['inspections:create', 'handovers:execute', 'bookings:pickup_return', 'kyc:verify'],
  },
  MAINTENANCE_MANAGER: {
    role: 'MAINTENANCE_MANAGER',
    label: 'Maintenance Manager',
    shortLabel: 'Maintenance',
    dashboardPath: '/maintenance',
    description: 'Schedule preventive services, repairs, technicians, workshops, and spare parts.',
    badgeColor: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300',
    demoUserId: 'staff-04',
    demoEmail: 'suresh.iyer@drivesphere.in',
    demoName: 'Suresh Iyer',
    permissions: ['maintenance:manage', 'workshops:manage', 'parts:manage', 'fleet:maintenance_status'],
  },
  FINANCE_MANAGER: {
    role: 'FINANCE_MANAGER',
    label: 'Finance Manager',
    shortLabel: 'Finance',
    dashboardPath: '/finance',
    description: 'Track INR revenue, invoices, refunds, security deposits, commissions, and payouts.',
    badgeColor: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
    demoUserId: 'staff-05',
    demoEmail: 'ananya.bose@drivesphere.in',
    demoName: 'Ananya Bose',
    permissions: ['payments:read', 'invoices:generate', 'refunds:approve', 'payouts:release', 'finance:export'],
  },
  CUSTOMER_SUPPORT: {
    role: 'CUSTOMER_SUPPORT',
    label: 'Customer Support',
    shortLabel: 'Support',
    dashboardPath: '/support',
    description: 'Resolve tickets, disputes, roadside emergencies, FAQs, and customer feedback.',
    badgeColor: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
    demoUserId: 'staff-06',
    demoEmail: 'meera.joshi@drivesphere.in',
    demoName: 'Meera Joshi',
    permissions: ['tickets:manage', 'disputes:resolve', 'rsa:dispatch', 'kb:manage'],
  },
  ANALYTICS_MANAGER: {
    role: 'ANALYTICS_MANAGER',
    label: 'Analytics & AI',
    shortLabel: 'Analytics',
    dashboardPath: '/analytics',
    description: 'Explore demand heatmaps, simulated forecasts, dynamic pricing suggestions, and custom reports.',
    badgeColor: 'bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300',
    demoUserId: 'staff-07',
    demoEmail: 'kabir.malhotra@drivesphere.in',
    demoName: 'Kabir Malhotra',
    permissions: ['analytics:read', 'reports:build', 'analytics:export'],
  },
  SUPER_ADMIN: {
    role: 'SUPER_ADMIN',
    label: 'Super Admin',
    shortLabel: 'Admin',
    dashboardPath: '/admin',
    description: 'Full platform governance: users, roles, KYC/vehicle approvals, commissions, coupons, and audit logs.',
    badgeColor: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
    demoUserId: 'admin-01',
    demoEmail: 'aditya.menon@drivesphere.in',
    demoName: 'Aditya Menon',
    permissions: ['*'],
  },
};

export const ALL_ROLES = Object.values(ROLE_DEFINITIONS);
