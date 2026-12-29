# DriveSphere REST API Contracts (Spring Boot Ready)

All frontend service modules in `frontend/src/services/` target `VITE_API_BASE_URL` (default `http://localhost:8080/api`).

## Endpoint Groups

| Service File | Base Endpoint | Planned Operations |
|---|---|---|
| `authService.ts` | `/api/auth` | `POST /login`, `POST /logout`, `POST /register`, `GET /check-email`, `POST /forgot-password`, `POST /verify-otp` |
| `userService.ts` | `/api/users`, `/api/customers` | `GET /customers/me`, `PUT /customers/me`, `POST /customers/me/driving-licence`, `GET /customers`, `PATCH /customers/{id}`, `GET /users/staff` |
| `favoriteService.ts` | `/api/customers/me/favorites` | `GET /customers/me/favorites`, `POST /customers/me/favorites/{vehicleId}`, `DELETE /customers/me/favorites/{vehicleId}` |
| `ownerService.ts` | `/api/owners` | `GET /owners`, `GET /owners/{id}/vehicles`, `POST /vehicles` |
| `vehicleService.ts` | `/api/vehicles` | `GET /vehicles` (approved/active catalog & query filters), `GET /vehicles/{id}` |
| `recommendationService.ts` | `/api/customers/me/recommendations`, `/api/customers/me/recently-viewed`, `/api/vehicles/{id}/similar` | `GET /customers/me/recommendations`, `GET /vehicles/{id}/similar`, `GET /customers/me/recently-viewed`, `POST /customers/me/recently-viewed/{vehicleId}`, `DELETE /customers/me/recently-viewed` |
| `bookingService.ts` | `/api/bookings`, `/api/pricing` | `GET /bookings`, `POST /bookings`, `PATCH /bookings/{id}/status`, `POST /pricing/calculate` |
| `couponService.ts` | `/api/promotions`, `/api/customers/me/coupons` | `GET /promotions/coupons`, `POST /promotions/coupons/validate`, `GET /customers/me/coupons/history` |
| `loyaltyService.ts` | `/api/loyalty`, `/api/customers/me/loyalty` | `GET /customers/me/loyalty`, `GET /loyalty/rewards`, `POST /loyalty/rewards/{rewardId}/redeem`, `POST /loyalty/bookings/{bookingId}/award` |
| `addressService.ts` | `/api/customers/me/addresses` | `GET /customers/me/addresses`, `POST /customers/me/addresses`, `PUT /customers/me/addresses/{id}`, `DELETE /customers/me/addresses/{id}`, `PATCH /customers/me/addresses/{id}/default` |
| `availabilityService.ts` | `/api/availability` | `GET /availability/check?vehicleId&pickupDate&returnDate`, `GET /availability/calendar?vehicleId&month` |
| `fleetService.ts` | `/api/fleet` | `GET /fleet/branches`, `PATCH /fleet/vehicles/{id}/status`, `POST /fleet/transfers` |
| `inspectionService.ts` | `/api/inspections` | `GET /inspections`, `POST /inspections` |
| `maintenanceService.ts` | `/api/maintenance` | `GET /maintenance`, `POST /maintenance`, `PATCH /maintenance/{id}` |
| `paymentService.ts` | `/api/payments`, `/api/refunds`, `/api/payouts` | `GET /payments`, `POST /payments` |
| `invoiceService.ts` | `/api/invoices` | `GET /invoices/booking/{bookingId}` |
| `supportService.ts` | `/api/support` | `GET /support/tickets`, `GET /support/tickets/my`, `POST /support/tickets`, `POST /support/tickets/{id}/messages`, `PATCH /support/tickets/{id}/close`, `PATCH /support/tickets/{id}` |
| `analyticsService.ts` | `/api/analytics`, `/api/customers/me/analytics` | `GET /analytics/revenue-forecast`, `GET /analytics/summary`, `GET /customers/me/analytics?period` |
| `notificationService.ts` | `/api/notifications`, `/api/customers/me/notification-preferences` | `GET /notifications`, `PATCH /notifications/{id}/read`, `PATCH /notifications/read-all`, `DELETE /notifications/{id}`, `GET /customers/me/notification-preferences`, `PUT /customers/me/notification-preferences` |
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

## Pending Backend Integration: Driving Licence Upload & Verification

> **Status:** Pending — `backend/` does not yet contain the shared Spring Boot document & KYC verification service. Frontend `userService.submitDrivingLicence` stores fictional document metadata labels only (never real identity document binaries or data URLs in `localStorage`) when `VITE_USE_MOCK_API=true`, and sends `multipart/form-data` to `POST /api/customers/me/driving-licence` when `VITE_USE_MOCK_API=false`.

### Endpoints
- `POST /api/customers/me/driving-licence` (`multipart/form-data`): Accepts `licenceNumber`, `issueDate`, `expiryDate`, `category`, `frontDocument`, and `backDocument`.
- Server-side validation:
  - Enforce allowed MIME types & magic bytes (`image/jpeg`, `image/png`, `application/pdf`) and max 5 MB per file.
  - Enforce non-expired `expiryDate > today` and `issueDate <= today`.
  - Store uploaded documents in private object storage (S3/MinIO) with pre-signed short-lived access URLs for Operations/Admin review.
- Ownership & Verification Integrity:
  - Derive customer identity strictly from the authenticated Spring Security principal (`@PreAuthorize("hasRole('CUSTOMER')")`).
  - Always set `verificationStatus = PENDING` on submission; customers must never be able to approve or override their own verification status (`VERIFIED` / `REJECTED` transitions are restricted to `OPERATIONS_STAFF` / `SUPER_ADMIN`).

## Pending Backend Integration: Vehicle Catalog & Browsing

> **Status:** Pending — `backend/` does not yet contain the Spring Boot vehicle catalog service. Frontend `vehicleService.listVehicles` queries `GET /api/vehicles` when `VITE_USE_MOCK_API=false` and falls back to `useMockRepository` when `VITE_USE_MOCK_API=true`.

### Endpoint
- `GET /api/vehicles`: Returns approved and active vehicle listings (`approvalStatus=APPROVED`, `activeOnly=true`, excluding `INACTIVE`, `PENDING_APPROVAL`, and `archived` records) with optional filters:
  - `search`: Case-insensitive partial/tokenized keyword match across `brand`, `model`, `name`, `category`, `locationName` (pickup location), and `city`.
  - `category`: Vehicle category (`CAR`, `BIKE`, `SUV`, `SCOOTER`, `LUXURY`, `ELECTRIC`, `VAN`, `COMMERCIAL`).
  - `fuelType`: Comma-separated or single fuel type (`PETROL`, `DIESEL`, `ELECTRIC`, `CNG`, `HYBRID`).
  - `transmission`: Comma-separated or single transmission (`MANUAL`, `AUTOMATIC`).
  - `brand`, `model`, `city`: Comma-separated brand/city filters and partial model match.
  - `minPrice`, `maxPrice`, `minSeats`, `minRating`: Numeric range/threshold filters.
  - `pickupDate`, `returnDate`: ISO date window checked against overlapping bookings & blocked dates in PostgreSQL.
  - `sortBy`: `POPULAR`, `PRICE_ASC`, `PRICE_DESC`, `RATING`.
- `GET /api/vehicles/{id}`: Returns full details for a single approved, active vehicle.

## Pending Backend Integration: Customer Favorites & Wishlist

> **Status:** Pending — `backend/` does not yet contain the Spring Boot wishlist/favorites controller. Frontend `favoriteService.ts` connects to `/api/customers/me/favorites` when `VITE_USE_MOCK_API=false` and persists non-sensitive demo favorites locally in `useMockRepository` when `VITE_USE_MOCK_API=true`.

### Endpoints
- `GET /api/customers/me/favorites`: Returns the authenticated customer's saved approved, active favorite vehicles ordered by most recently added.
- `POST /api/customers/me/favorites/{vehicleId}`: Idempotently adds a vehicle to the authenticated customer's wishlist (PostgreSQL unique constraint on `(customer_id, vehicle_id)` prevents duplicate entries).
- `DELETE /api/customers/me/favorites/{vehicleId}`: Removes a vehicle from the authenticated customer's wishlist.

### Ownership & Security Rules
- Derive `customer_id` exclusively from the Spring Security `Authentication` principal (`@PreAuthorize("hasRole('CUSTOMER')")`); never accept `customerId` from request parameters or body.

## Pending Backend Integration: Vehicle Availability Calendar

> **Status:** Pending — `backend/` does not yet contain the Spring Boot availability service. Frontend `availabilityService.ts` targets `/api/availability/calendar` and `/api/availability/check` when `VITE_USE_MOCK_API=false`, and derives booked/blocked/maintenance periods from `useMockRepository` when `VITE_USE_MOCK_API=true`.

### Endpoints
- `GET /api/availability/calendar?vehicleId={id}&month={YYYY-MM}`: Returns `{ vehicleId, periods: [{ startDate, endDate, type: 'BOOKED' | 'BLOCKED' | 'MAINTENANCE', reference }] }`.
- `GET /api/availability/check?vehicleId={id}&pickupDate={iso}&returnDate={iso}`: Checks overlapping reservations, owner-blocked dates, and scheduled/in-progress maintenance windows, returning `{ available, conflictRef, reason }`.

### Concurrency & Revalidation Rules
- Frontend calendar checks are UX previews only; the backend **must** revalidate availability inside a PostgreSQL transaction (`SELECT ... FOR UPDATE` or exclusion constraint) before confirming any booking.

## Pending Backend Integration: Multi-Step Booking Wizard (`POST /api/bookings`)

> **Status:** Pending — `backend/` does not yet contain the Spring Boot booking controller. Frontend `bookingService.createBooking` posts to `POST /api/bookings` when `VITE_USE_MOCK_API=false` and creates clearly labeled demo bookings via `useMockRepository` when `VITE_USE_MOCK_API=true`.

### Endpoint & Guarantees
- `POST /api/bookings`: Creates a new reservation with initial status `PENDING` and a server-generated unique `referenceCode` (`UNIQUE` database constraint on `bookings.reference_code`; retries on collision). `CONFIRMED` status is only assigned after Booking Manager approval workflow completion.
- **Status & Notification Integrity:** Persist `status` (`PENDING`) and `paymentStatus` separately, return `createdAt` timestamp from the database, and dispatch customer + manager confirmation notifications upon creation.
- **Authenticated Ownership:** Derive `customerId` strictly from the Spring Security `Authentication` principal (`@PreAuthorize("hasRole('CUSTOMER')")`); never trust client-submitted `customerId`.
- **Server-Side Pricing:** Recompute base rental, add-ons, additional driver charge, insurance, coupon discounts, 18% GST, and security deposit on the server rather than trusting client-computed totals.
- **Transactional Concurrency Control:** Lock the vehicle row / date interval in PostgreSQL (`SELECT ... FOR UPDATE` or `EXCLUDE USING gist`) to prevent overlapping bookings and duplicate submissions.

## Pending Backend Integration: Customer Booking History (`GET /api/customers/me/bookings`)

> **Status:** Pending — `backend/` does not yet contain the Spring Boot customer booking history controller. Frontend `bookingService.listCustomerBookings` queries `GET /api/customers/me/bookings` when `VITE_USE_MOCK_API=false` and scopes `useMockRepository` records by authenticated customer ID when `VITE_USE_MOCK_API=true`.

### Endpoint & Guarantees
- `GET /api/customers/me/bookings`: Returns the authenticated customer's booking history with vehicle metadata, pickup/return schedule, separate booking & payment statuses, itemized charges, and `timeline` events (with optional `status`, `search`, `fromDate`, `toDate`, `sortBy`, `page`, and `pageSize` parameters).
- **Authenticated Ownership:** Derive `customerId` strictly from the Spring Security `Authentication` principal (`@PreAuthorize("hasRole('CUSTOMER')")`); customers must never read another customer's reservations.
- **Book Again Validation:** Rebooking always performs fresh vehicle eligibility, date overlap (`GET /api/availability/check`), and pricing (`POST /api/pricing/calculate`) validation before checkout.

## Pending Backend Integration: Booking Cancellation & Policy (`POST /api/bookings/{id}/cancel`)

> **Status:** Pending — `backend/` does not yet contain the Spring Boot booking cancellation controller. Frontend `bookingService.cancelBooking` posts to `POST /api/bookings/{id}/cancel` when `VITE_USE_MOCK_API=false` and delegates to `useMockRepository.cancelBooking` when `VITE_USE_MOCK_API=true` (without executing real payment gateway refunds).

### Endpoint & Guarantees
- `POST /api/bookings/{id}/cancel`: Accepts `{ reason, remarks }` and transitions the reservation to `CANCELLED`, recording `cancellationReason`, `cancellationRemarks`, `cancelledAt`, `cancellationFeeAmount`, and `refundAmount`.
- **Authenticated Ownership & Eligibility:** Verify the authenticated customer owns the booking (`@PreAuthorize("hasRole('CUSTOMER')")`) and reject cancellations for `ACTIVE`, `COMPLETED`, `CANCELLED`, `REJECTED`, `NO_SHOW`, or `READY_FOR_PICKUP` statuses — allowing customer cancellation strictly for `PENDING` or `CONFIRMED` bookings.
- **Transactional Release & Policy Calculation:** Lock the booking and vehicle rows (`SELECT ... FOR UPDATE`), compute cancellation fee and refundable amount from server-side policy (>24 hrs free, <=24 hrs 20% fee, no-show 50% fee), release vehicle availability, set refund status (`REFUNDED` / `REFUND_INITIATED`) separately from `CANCELLED` booking status, and emit cancellation notifications.

## Pending Backend Integration: Booking Rescheduling (`POST` / `PATCH /api/bookings/{id}/reschedule`)

> **Status:** Pending — `backend/` does not yet contain the Spring Boot rescheduling controller. Frontend `bookingService.requestReschedule` and `bookingService.resolveReschedule` target `/api/bookings/{id}/reschedule` when `VITE_USE_MOCK_API=false` and delegate to `useMockRepository` when `VITE_USE_MOCK_API=true`.

### Endpoints & Guarantees
- `POST /api/bookings/{id}/reschedule`: Accepts `{ newPickupDate, newReturnDate, reason }`.
  - Validates authenticated customer ownership, restricts to `PENDING` or `CONFIRMED` bookings strictly before pickup, rejects past dates/invalid durations, checks overlap against non-cancelled bookings/maintenance/blocked dates (excluding `{id}`), computes original vs revised INR total, preserves original booking dates/total while recording a `PENDING` rescheduling request, and maintains `rescheduleHistory`.
- `PATCH /api/bookings/{id}/reschedule`: Accepts `{ approved, note }` restricted to authorized `BOOKING_MANAGER`, `OWNER`, or `SUPER_ADMIN` roles.
  - Revalidates vehicle availability inside a PostgreSQL transaction (`SELECT ... FOR UPDATE`) before applying approved schedule & price updates; if rejected, preserves original booking dates/charges and records the `REJECTED` outcome in `rescheduleHistory` + notifications.

## Pending Backend Integration: Rental Extension (`POST` / `PATCH /api/bookings/{id}/extend`)

> **Status:** Pending — `backend/` does not yet contain the Spring Boot rental extension controller. Frontend `bookingService.requestExtension` and `bookingService.resolveExtension` target `/api/bookings/{id}/extend` when `VITE_USE_MOCK_API=false` and delegate to `useMockRepository` when `VITE_USE_MOCK_API=true`.

### Endpoints & Guarantees
- `POST /api/bookings/{id}/extend`: Accepts `{ newReturnDate, reason }`.
  - Enforces customer ownership, restricts extensions to `ACTIVE` bookings, prevents duplicate `PENDING` extension requests, calculates additional hours & incremental INR charges using server-side rates + GST, checks overlap against upcoming reservations, owner-blocked dates, and scheduled maintenance (`excluding {id}`), and preserves the original `returnDate` & `totalAmount` while recording `extensionHistory`.
- `PATCH /api/bookings/{id}/extend`: Accepts `{ approved, note }` restricted to authorized `VEHICLE_OWNER` (of that vehicle), `BOOKING_MANAGER`, or `SUPER_ADMIN` roles.
  - Revalidates availability (`SELECT ... FOR UPDATE`) before applying approved `returnDate` & additional charges, updates customer spend & notifications, or preserves the original booking if rejected.

## Pending Backend Integration: Booking Status Tracking & Lifecycle Timeline (`GET /api/bookings/{bookingId}/timeline`)

> **Status:** Pending — `backend/` does not yet contain the Spring Boot booking timeline controller. Frontend `bookingService.getBookingTimeline` queries `GET /api/bookings/{bookingId}/timeline` when `VITE_USE_MOCK_API=false` and reads from `useMockRepository` when `VITE_USE_MOCK_API=true`.

### Endpoint & Guarantees
- `GET /api/bookings/{bookingId}/timeline`: Returns `{ booking, events }` containing the authoritative booking record, recorded `BookingStatusEvent[]` timestamps/actors/notes, reschedule/extension history, and current status.
- **Ownership & Authorization:** Enforce `@PreAuthorize` checks so customers only view their own bookings (`booking.customerId == authentication.principal.id`), owners only view bookings for their vehicles, and authorized `BOOKING_MANAGER` / `SUPER_ADMIN` staff can inspect operational timelines.
- **Event Integrity:** Never fabricate timestamps for uncompleted or skipped lifecycle stages; derive countdowns and overdue alerts deterministically from server timestamps.

## Pending Backend Integration: Customer Payment History (`GET /api/customers/me/payments`)

> **Status:** Pending — `backend/` does not yet contain the Spring Boot customer payment history controller. Frontend `paymentService.listCustomerPayments` queries `GET /api/customers/me/payments` when `VITE_USE_MOCK_API=false` and retrieves customer-scoped simulated payment records from `useMockRepository` when `VITE_USE_MOCK_API=true`.

### Endpoint & Guarantees
- `GET /api/customers/me/payments`: Returns the authenticated customer's payment & refund transactions (`SUCCESS`, `PENDING`, `FAILED`, `REFUNDED`), linked booking & vehicle breakdown (`baseAmount`, `addonsAmount`, `insuranceAmount`, `discountAmount`, `taxAmount`, `securityDeposit`, `refundAmount`), and supports search, status, date-range, sorting, and pagination parameters.
- **Authenticated Ownership & PCI Hygiene:** Derive `customerId` strictly from the Spring Security `Authentication` principal (`@PreAuthorize("hasRole('CUSTOMER')")`). Never process real payment credentials or store sensitive card/bank tokens in client state or `localStorage`.

## Pending Backend Integration: Customer Invoice Generation (`GET` / `POST /api/customers/me/invoices`)

> **Status:** Pending — `backend/` does not yet contain the Spring Boot invoice generation controller. Frontend `invoiceService` targets `/api/customers/me/invoices` and `/invoices/booking/{bookingId}` when `VITE_USE_MOCK_API=false`, and generates idempotent, clearly labeled demo invoices via `useMockRepository` when `VITE_USE_MOCK_API=true`.

### Endpoints & Guarantees
- `GET /api/customers/me/invoices`: Lists invoices belonging strictly to the authenticated customer (`@PreAuthorize("hasRole('CUSTOMER')")`), returning itemized rental charges, taxes, discounts, separate security deposits, paid amount, and payment status (`PAID`, `UNPAID`, `PARTIALLY_PAID`) derived from authoritative payment ledger records.
- `POST /api/customers/me/invoices`: Accepts `{ bookingId }`, enforces booking ownership and eligibility, prevents duplicate invoice generation per `bookingId` (`UNIQUE` constraint), assigns a server-generated unique `invoiceNumber`, and calculates all monetary totals server-side.

## Pending Backend Integration: Customer Vehicle Ratings & Reviews (`/api/reviews`, `/api/customers/me/reviews`)

> **Status:** Pending — `backend/` does not yet contain the Spring Boot review controller. Frontend `reviewService` targets `/api/customers/me/reviews`, `/api/vehicles/{vehicleId}/reviews`, and `/api/reviews` when `VITE_USE_MOCK_API=false`, and persists demo reviews in `useMockRepository` when `VITE_USE_MOCK_API=true`.

### Endpoints & Guarantees
- `GET /api/customers/me/reviews` and `GET /api/vehicles/{vehicleId}/reviews`: List customer-authored or vehicle-scoped reviews with category ratings, verified rental flag, timestamps (`createdAt`, `updatedAt`), and owner replies.
- `POST /api/reviews`: Accepts `{ bookingId, rating, categoryRatings: { condition, cleanliness, comfort, serviceQuality }, title, comment }`.
  - Enforce `@PreAuthorize("hasRole('CUSTOMER')")`, booking ownership, `COMPLETED` booking status eligibility, unique constraint on `reviews.booking_id` (one review per completed booking), `1..5` rating bounds, title (`3..80` chars) & comment (`10..500` chars) validation, and transactional recalculation of `vehicles.rating` and `vehicles.review_count`.
- `PUT /api/reviews/{reviewId}` & `DELETE /api/reviews/{reviewId}`: Enforce author ownership (`review.customerId == principal.id`) and atomically recalculate the vehicle's average rating and review count.

## Pending Backend Integration: Rental Price Calculation & Add-ons / Insurance (`POST /api/pricing/calculate`)

> **Status:** Pending — `backend/` does not yet contain the Spring Boot pricing, add-on, and insurance policy service. Frontend `bookingService.calculateQuote` posts to `POST /api/pricing/calculate` when `VITE_USE_MOCK_API=false` and uses `calculateBookingPrice` / `sanitizeAddonSelection` in `bookingCalculator.ts` when `VITE_USE_MOCK_API=true`.

### Endpoint & Guarantees
- `POST /api/pricing/calculate`: Accepts `{ vehicleId, pickupDate, returnDate, durationType, selectedAddonIds, addonQuantities, additionalDriver, insurancePlan, couponDiscountPercent, couponFlatDiscount }` and returns `{ validDates, totalHours, durationLabel, durationUnits, billableDays, baseAmount, weekendSurcharge, addonsAmount, additionalDriverAmount, insuranceAmount, subtotal, discountAmount, taxableAmount, taxRatePercent, taxAmount, securityDeposit, totalPayable }`.
- **Add-on Eligibility & Conflict Validation:** The backend must validate each add-on's category compatibility against the selected vehicle category, enforce availability flags and maximum allowed quantities per booking, reject incompatible/duplicate add-on combinations, and recompute add-on, insurance, and final payable totals before persisting any reservation.

## Pending Backend Integration: Customer Rental Expense Summary & Analytics (`GET /api/customers/me/analytics`)

> **Status:** Pending — `backend/` does not yet contain the Spring Boot customer rental analytics aggregation endpoint. Frontend `analyticsService.getCustomerRentalAnalytics` requests `GET /api/customers/me/analytics?period={MONTHLY|QUARTERLY|YEARLY}` when `VITE_USE_MOCK_API=false`, and derives all metrics deterministically from `bookingService.listCustomerBookings` and `paymentService.listCustomerPayments` via `computeCustomerRentalAnalytics` when `VITE_USE_MOCK_API=true`.

### Endpoint & Guarantees
- `GET /api/customers/me/analytics?period=MONTHLY|QUARTERLY|YEARLY`: Returns `{ period, totalBookings, completedRentals, cancelledBookings, totalRentalExpenses, averageRentalCost, totalRentalDays, totalDiscountsSaved, totalRefundedAmount, monthlyExpenses, statusDistribution, categoryUsage, frequentVehicles, expenseRows }`.
- **Authenticated Customer Ownership:** Enforce `@PreAuthorize("hasRole('CUSTOMER')")` and derive `customerId` exclusively from the Spring Security `Authentication` principal so customers can only query and export their own booking and payment aggregates.

## Pending Backend Integration: Personalized Recommendations & Recently Viewed (`recommendationService.ts`)

> **Status:** Pending — `backend/` does not yet contain the Spring Boot recommendation and viewing history controllers. When `VITE_USE_MOCK_API=false`, `recommendationService` targets `/api/customers/me/recommendations`, `/api/vehicles/{vehicleId}/similar`, and `/api/customers/me/recently-viewed`. In demo mode (`VITE_USE_MOCK_API=true`), rule-based recommendations and capped deduplicated viewing history (up to 10 vehicles) run on top of `useMockRepository`.

### Endpoints & Guarantees
- `GET /api/customers/me/recommendations?limit=6`: Derives rule-based personalized suggestions from the authenticated customer's booking history, favorites, and category/price preferences (falling back to popular available vehicles for new customers without history) and excludes inactive, archived, unapproved, or unavailable vehicles.
- `GET /api/vehicles/{vehicleId}/similar?limit=3`: Recommends active, available vehicles based on matching category, daily price band, and authenticated customer preferences.
- `GET /api/customers/me/recently-viewed`, `POST /api/customers/me/recently-viewed/{vehicleId}`, `DELETE /api/customers/me/recently-viewed`: Track up to 10 unique recently viewed vehicles per authenticated customer and support clearing viewing history.
