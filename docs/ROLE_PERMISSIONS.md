# Role Permissions & Demo Access Matrix

DriveSphere models 10 distinct RBAC roles configured in `frontend/src/config/roles.ts`.

- `CUSTOMER`: Browse vehicles, create/cancel/extend own bookings, simulated checkout, reviews, support tickets.
- `VEHICLE_OWNER`: Manage own vehicles, pricing rules, blocked dates, accept/reject booking requests, view payouts.
- `FLEET_MANAGER`: Multi-branch fleet inventory, status changes, transfers, compliance alerts, CSV export.
- `BOOKING_MANAGER`: View all bookings, transition booking lifecycle statuses, manual booking creation, waitlists.
- `OPERATIONS_STAFF`: OTP & DL verification, pre-rental and post-rental inspections, late fee & damage capture.
- `MAINTENANCE_MANAGER`: Service/breakdown job management, workshop & technician assignment, spare parts inventory.
- `FINANCE_MANAGER`: Payment ledger, GST invoices, refund approvals, deposit tracking, owner payout releases.
- `CUSTOMER_SUPPORT`: Support ticket resolution, internal notes, dispute escalation, RSA coordination, KB.
- `ANALYTICS_MANAGER`: Revenue/demand forecasts (simulated), fleet & owner performance, custom CSV report builder.
- `SUPER_ADMIN`: Full cross-platform governance (`*`), user/owner suspension, KYC/vehicle approvals, coupons, audit logs.

> **Important:** `DemoProtectedRoute` only gates client-side UI routes in demo mode. Real authorization must be enforced per endpoint via Spring Security (`@PreAuthorize`) on the backend.
