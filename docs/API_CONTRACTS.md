# DriveSphere REST API Contracts (Spring Boot Ready)

All frontend service modules in `frontend/src/services/` target `VITE_API_BASE_URL` (default `http://localhost:8080/api`).

## Endpoint Groups

| Service File | Base Endpoint | Planned Operations |
|---|---|---|
| `authService.ts` | `/api/auth` | `POST /login`, `POST /logout`, `POST /register`, `GET /check-email`, `POST /forgot-password`, `POST /verify-otp` |
| `userService.ts` | `/api/users`, `/api/customers` | `GET /customers/me`, `PUT /customers/me`, `GET /customers`, `PATCH /customers/{id}`, `GET /users/staff` |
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

## Pending Backend Integration: Customer Profile Management

> **Status:** Pending — `backend/` does not yet contain the shared Spring Boot + Spring Security foundation. Frontend `userService.ts` runs against `mockRepository` when `VITE_USE_MOCK_API=true` and routes to `GET /api/customers/me` and `PUT /api/customers/me` when `VITE_USE_MOCK_API=false`.

### Endpoints
- `GET /api/customers/me`: Returns `CustomerProfileResponse` for the authenticated customer resolved strictly from the security context (`Authentication` principal / JWT subject).
- `PUT /api/customers/me`: Accepts `UpdateCustomerProfileRequest`, validates fields server-side, updates the authenticated customer's record in PostgreSQL, and returns the updated `CustomerProfileResponse`.

### Expected Request DTO (`UpdateCustomerProfileRequest`)
- `name` (`@NotBlank`, `@Size(min = 2, max = 100)`)
- `phone` (`@NotBlank`, `@Pattern(regexp = "^(\\+91[\\s-]?)?[6-9]\\d{9}$")`)
- `dateOfBirth` (`@NotNull`, `@Past`, minimum age 18 enforced)
- `address` (`@NotBlank`, `@Size(min = 5, max = 250)`)
- `city` (`@NotBlank`, `@Size(min = 2, max = 80)`)
- `state` (`@NotBlank`, `@Size(min = 2, max = 80)`)
- `pinCode` (`@NotBlank`, `@Pattern(regexp = "^[1-9]\\d{5}$")`)
- `emergencyContactName` (`@NotBlank`, `@Size(min = 2, max = 100)`)
- `emergencyContactPhone` (`@NotBlank`, `@Pattern(regexp = "^(\\+91[\\s-]?)?[6-9]\\d{9}$")`)

### Security & Ownership Guarantees Required
- `@PreAuthorize("hasRole('CUSTOMER')")` on `/api/customers/me` endpoints.
- Never accept `customerId` or `email` from the request body for profile ownership or modification; `email` remains read-only.

## Pending Backend Integration: Customer Registration

> **Status:** Pending — `backend/` does not yet contain the shared Spring Boot + Spring Security foundation. Frontend `authService.ts` runs in mock mode when `VITE_USE_MOCK_API=true` (never persisting plaintext passwords) and routes to `POST /api/auth/register` when `VITE_USE_MOCK_API=false`.

### Endpoints
- `POST /api/auth/register`: Registers a new customer account after server-side validation, duplicate email check (`409 Conflict` if already registered), BCrypt password hashing (`PasswordEncoder`), and server-enforced `CUSTOMER` role assignment.
- `GET /api/auth/check-email?email=...`: Optional pre-submit availability check returning `{ "available": boolean }`.

### Expected Request DTO (`RegisterCustomerRequest`)
- `name` (`@NotBlank`, `@Size(min = 2, max = 100)`)
- `email` (`@NotBlank`, `@Email`, normalized lowercase + unique constraint in PostgreSQL)
- `phone` (`@NotBlank`, `@Pattern(regexp = "^(\\+91[\\s-]?)?[6-9]\\d{9}$")`)
- `password` (`@NotBlank`, `@Size(min = 8, max = 128)`, complexity enforced, hashed with BCrypt before persistence)
- `city` (optional `@Size(max = 80)`)
- `acceptedTerms` (`@AssertTrue`)

### Security Guarantees Required
- Never persist or log plaintext passwords; store only BCrypt password hashes in PostgreSQL.
- Assign `CUSTOMER` role server-side for customer registration regardless of any client-supplied role claim.

## Pending Backend Integration: Customer Login & Authentication

> **Status:** Pending — `backend/` does not yet contain the shared Spring Boot + Spring Security foundation. Frontend `authService.ts` uses mock demo authentication (`isDemoUser: true`) when `VITE_USE_MOCK_API=true` and routes to `POST /api/auth/login` and `POST /api/auth/logout` when `VITE_USE_MOCK_API=false`.

### Endpoints
- `POST /api/auth/login`: Verifies email + BCrypt password hash via Spring Security `AuthenticationManager`, issues an HttpOnly session cookie or short-lived JWT (`accessToken` held strictly in memory by `apiClient.ts`, never persisted in `localStorage`), and returns `{ user: { id, name, email, role }, accessToken? }`. Returns `401 Unauthorized` on invalid credentials.
- `POST /api/auth/logout`: Invalidates server session / refresh token cookie and clears authentication context.

### Security Guarantees Required
- Never store plaintext passwords or sensitive JWT/refresh tokens in browser `localStorage` or `sessionStorage`.
- On `401 Unauthorized` responses from protected endpoints, `apiClient.ts` triggers `expireSession()` so expired sessions redirect cleanly to `/login`.
