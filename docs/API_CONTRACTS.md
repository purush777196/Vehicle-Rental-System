# DriveSphere REST API Contracts (Spring Boot Ready)

All frontend service modules in `frontend/src/services/` target `VITE_API_BASE_URL` (default `http://localhost:8080/api`).

## Endpoint Groups

| Service File | Base Endpoint | Planned Operations |
|---|---|---|
| `authService.ts` | `/api/auth` | `POST /login`, `POST /register`, `POST /forgot-password`, `POST /verify-otp` |
| `userService.ts` | `/api/users`, `/api/customers` | `GET /customers`, `PATCH /customers/{id}`, `GET /users/staff` |
| `ownerService.ts` | `/api/owners` | `GET /owners`, `GET /owners/{id}/vehicles`, `POST /vehicles` |
| `vehicleService.ts` | `/api/vehicles` | `GET /vehicles` (with query filters), `GET /vehicles/{id}` |
| `bookingService.ts` | `/api/bookings` | `GET /bookings`, `POST /bookings`, `PATCH /bookings/{id}/status` |
| `availabilityService.ts` | `/api/availability` | `GET /availability/check?vehicleId&pickupDate&returnDate` |
| `fleetService.ts` | `/api/fleet` | `GET /fleet/branches`, `PATCH /fleet/vehicles/{id}/status`, `POST /fleet/transfers` |
| `inspectionService.ts` | `/api/inspections` | `GET /inspections`, `POST /inspections` |
| `maintenanceService.ts` | `/api/maintenance` | `GET /maintenance`, `POST /maintenance`, `PATCH /maintenance/{id}` |
| `paymentService.ts` | `/api/payments`, `/api/refunds`, `/api/payouts` | `GET /payments`, `POST /payments` |
| `invoiceService.ts` | `/api/invoices` | `GET /invoices/booking/{bookingId}` |
| `supportService.ts` | `/api/support` | `GET /support/tickets`, `POST /support/tickets`, `PATCH /support/tickets/{id}` |
| `analyticsService.ts` | `/api/analytics` | `GET /analytics/revenue-forecast`, `GET /analytics/summary` |
| `notificationService.ts` | `/api/notifications` | `GET /notifications`, `PATCH /notifications/{id}/read` |
| `adminService.ts` | `/api/admin` | `GET /admin/audit-logs`, `GET /admin/coupons` |
