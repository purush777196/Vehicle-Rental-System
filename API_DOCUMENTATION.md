# DriveSphere REST API Documentation

Base URL: `http://localhost:8080/api`  
Content-Type: `application/json` (except multipart uploads)

## Health
- `GET /api/health` — Public health status (`status`, `service`, `timestamp`)

## Authentication (`/api/auth`)
- `POST /api/auth/register` — Register new `CUSTOMER` (BCrypt password hashing, creates `CustomerProfileEntity`)
- `POST /api/auth/register-owner` — Register new `VEHICLE_OWNER` (creates `OwnerProfileEntity`)
- `POST /api/auth/login` — Authenticate user, returns JWT `accessToken` + user summary and sets `HttpOnly` refresh cookie
- `POST /api/auth/refresh` — Rotate refresh cookie and return fresh access token
- `POST /api/auth/logout` — Revoke refresh token and clear cookie
- `GET /api/auth/me` — Current authenticated user profile
- `GET /api/auth/check-email?email=...` — Check email availability
- `POST /api/auth/forgot-password` — Generate reset token
- `POST /api/auth/reset-password` — Reset password using token

## Customer (`/api/customers`)
- `GET /api/customers` — Staff/Admin customer list
- `PATCH /api/customers/{id}` — Admin/Staff update customer profile
- `GET /api/customers/me` / `PUT /api/customers/me` — Customer self-profile read/update
- `POST /api/customers/me/driving-licence` (`multipart/form-data`) — Upload KYC front/back docs (MIME & 5 MB size validated)
- `GET|POST /api/customers/me/addresses`, `PUT|DELETE /api/customers/me/addresses/{id}`, `PATCH /api/customers/me/addresses/{id}/default`
- `GET /api/customers/me/favorites`, `POST|DELETE /api/customers/me/favorites/{vehicleId}`
- `GET|POST|DELETE /api/customers/me/recently-viewed`
- `GET /api/customers/me/recommendations`
- `GET /api/customers/me/analytics`
- `GET /api/customers/me/bookings`
- `GET /api/customers/me/payments`
- `GET|POST /api/customers/me/invoices`
- `GET /api/customers/me/coupons/history`
- `GET /api/customers/me/loyalty`
- `GET /api/customers/me/reviews`
- `GET|PUT /api/customers/me/notification-preferences`

## Vehicles & Fleet (`/api/vehicles`, `/api/availability`, `/api/fleet`)
- `GET /api/vehicles` — Catalog with filters (`search`, `category`, `fuelType`, `transmission`, `city`, `brand`, `model`, `minPrice`, `maxPrice`, `minSeats`, `minRating`, `pickupDate`, `returnDate`, `onlyAvailable`, `includeAll`)
- `GET /api/vehicles/{id}` — Vehicle details
- `POST /api/vehicles/{id}/images` — Only the vehicle owner can save the ordered gallery. Supply a multipart JSON part named `gallery` with `previous` (current image list) and `order` (retained URLs and empty strings for new files). Each empty string consumes one `files` part in order. The first entry is the cover. Omitting an existing image removes it. A stale list returns 409.
- `GET /api/vehicles/{id}/images/{imageId}` — Public photo bytes. Resolve returned `/vehicles/` paths against the API base URL. Static `/images/` paths remain frontend assets.
- Apply Flyway V6 for PostgreSQL image storage. Allow multipart requests up to 41 MB at the proxy for eight JPG, PNG or WebP files of up to 5 MB each.
- `GET /api/vehicles/{id}/similar` — Similar available vehicles
- `POST /api/vehicles` — Owner/Fleet/Admin create vehicle
- `PUT /api/vehicles/{id}` — Owner (own vehicle) / Fleet / Maintenance / Admin update vehicle
- `GET /api/vehicles/{id}/availability` & `GET /api/availability/check` — Conflict detection
- `GET /api/availability/calendar?vehicleId=...` — Booked, blocked & maintenance periods
- `GET /api/fleet/branches` — Branch hubs
- `PATCH /api/fleet/vehicles/{id}/status` — Update operational vehicle status
- `GET|POST /api/fleet/transfers`, `PATCH /api/fleet/transfers/{id}/status` — Branch transfers

## Vehicle Owners (`/api/owners`)
- `GET /api/owners` — Staff/Admin list all owners; Owner returns self
- `GET|PUT /api/owners/{ownerId}/profile` & `/me/profile`
- `GET /api/owners/{ownerId}/onboarding`, `PUT /api/owners/{ownerId}/onboarding`, `POST /api/owners/{ownerId}/onboarding/submit`
- `GET /api/owners/{ownerId}/documents`, `POST /api/owners/{ownerId}/documents`, `POST /api/owners/{ownerId}/documents/{replaceDocId}`, `DELETE /api/owners/{ownerId}/documents/{docId}`
  - Only the profile owner and super admins can access these routes. Upload multipart fields `category`, `documentType` and `file` (PDF, JPG/JPEG or PNG, up to 5 MiB). Replacement resets both verification states to pending.
  - `GET /api/owners/{ownerId}/documents/{docId}` downloads the private attachment. Flyway V5 stores bytes in PostgreSQL. Older metadata-only records need a replacement upload before download.
  - Super admins can use `PATCH /api/owners/{ownerId}/documents/{docId}/verification` with the exact `uploadedAt` from the reviewed list entry, `status` (APPROVED or REJECTED), and optional rejection `reason`. A stale timestamp returns 409. Owner approval remains separate.
- `GET /api/owners/{ownerId}/verification` & `/verification-status`
- `GET /api/owners/{ownerId}/vehicles`, `PUT /api/owners/{ownerId}/vehicles/{vehicleId}`, `PATCH /api/owners/{ownerId}/vehicles/{vehicleId}/archive`, `GET /api/owners/{ownerId}/vehicles/{vehicleId}/approval-status`
- `GET /api/owners/{ownerId}/vehicles/{vehicleId}/documents` lists private RC, insurance and PUC records for the owner or a super admin. Append `/{docId}` to retrieve the file with authentication and no caching.
- Owners can POST multipart fields `documentType` (RC, INSURANCE or PUC), `expiryDate` (YYYY-MM-DD), and `file` (PDF, JPG or PNG up to 5 MB) to the same collection. Include the current `replaceId` to replace a document. A replacement gets a new ID and PENDING status.
- Super admins can PATCH `/api/owners/{ownerId}/vehicles/{vehicleId}/documents/{docId}/verification` with `status` (APPROVED or REJECTED) and optional `reason`.
- Apply Flyway V5 for private file storage and V7 for vehicle document metadata. Demo uploads remain in memory only.

## Pricing & Bookings (`/api/pricing`, `/api/bookings`)
- `POST /api/pricing/calculate` — Server-side `BigDecimal` quote (base rate, duration, weekend/seasonal multipliers, addons, insurance, coupon/loyalty discount, 18% GST, refundable deposit)
- `GET /api/bookings` — Role-scoped reservations (`CUSTOMER` -> own, `VEHICLE_OWNER` -> owned vehicles, Staff/Admin -> all)
- `POST /api/bookings` — Transactional reservation creation (`201 Created`) with pessimistic `SELECT FOR UPDATE` lock
- `GET /api/bookings/{id}`, `GET /api/bookings/{id}/timeline`
- `POST /api/bookings/{id}/approve`, `POST /api/bookings/{id}/reject`, `PATCH /api/bookings/{id}/status`
- `POST /api/bookings/{id}/cancel` — Policy-based cancellation & refund request creation
- `POST|PATCH /api/bookings/{id}/reschedule` — Reschedule request & approval with availability re-check
- `POST|PATCH /api/bookings/{id}/extend` — Active rental extension request & approval

## Operations (`/api/operations`, `/api/inspections`)
- `GET /api/operations/pickups`, `GET /api/operations/returns`
- `GET|POST /api/inspections`
- `POST /api/bookings/{id}/pickup` — Verify OTP, save pre-rental inspection, mark vehicle `RENTED` and booking `ACTIVE`
- `POST /api/bookings/{id}/return` — Record return odometer/fuel/damage/late fees, transition booking to `RETURN_PENDING`
- `POST /api/bookings/{id}/inspection` — Post-return inspection / clearance

## Finance (`/api/payments`, `/api/invoices`, `/api/refunds`, `/api/settlements`, `/api/payouts`)
- `GET|POST /api/payments`, `PATCH /api/payments/{id}/status` (idempotency-key protected sandbox payments)
- `GET /api/invoices`, `GET /api/invoices/booking/{bookingId}`
- `GET|POST /api/refunds`, `PATCH /api/refunds/{id}/status`
- `GET /api/settlements`, `POST /api/settlements/{bookingId}/settle`, `POST /api/payouts/{ownerId}/release`

## Maintenance (`/api/maintenance`)
- `GET|POST /api/maintenance`, `PATCH|PUT /api/maintenance/{id}`, `GET /api/maintenance/parts`, `GET /api/vehicles/{id}/maintenance-history`

## Support, Reviews, Promotions, Loyalty & Notifications
- `GET|POST /api/support/tickets`, `GET /api/support/tickets/my`, `GET /api/support/tickets/{id}`, `POST /api/support/tickets/{id}/messages`, `PATCH /api/support/tickets/{id}/close`, `PATCH /api/support/tickets/{id}`, `GET /api/faqs`
- `GET /api/promotions/coupons`, `POST /api/promotions/coupons/validate`, `GET /api/loyalty/rewards`, `POST /api/loyalty/rewards/{rewardId}/redeem`
- `GET /api/vehicles/{vehicleId}/reviews`, `POST|PUT|DELETE /api/reviews`, `POST /api/reviews/{reviewId}/reply`
- `GET /api/notifications`, `PATCH /api/notifications/{id}/read`, `PATCH|POST /api/notifications/read-all`, `DELETE /api/notifications/{id}`

## Analytics & Administration (`/api/analytics`, `/api/admin`)
- `GET /api/analytics/overview`, `/summary`, `/bookings`, `/revenue`, `/revenue-forecast`, `/fleet`, `/customers`
- `GET|POST /api/admin/staff`, `GET /api/admin/vehicles`, `GET /api/admin/audit-logs`, `GET|PUT /api/admin/settings`, `GET|POST /api/admin/coupons`, `PATCH /api/admin/coupons/{code}/toggle`
- `PATCH /api/admin/customers/{id}/status`, `PATCH /api/admin/owners/{id}/status`
- `PATCH /api/admin/customers/{id}/verify`, `PATCH /api/admin/owners/{id}/verify`, `PATCH /api/admin/vehicles/{id}/approval`
- `GET|PATCH /api/admin/users` (`UserAdminController`)
