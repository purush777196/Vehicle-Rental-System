# DriveSphere Operational & Rental Lifecycle Workflows

## 1. Complete 15-Step Customer-to-Finance Lifecycle

1. **Customer Registration:** `POST /api/auth/register` creates user (`CUSTOMER` + BCrypt hash) and `CustomerProfileEntity`.
2. **Customer KYC Submission & Verification:** Customer uploads front/back licence (`POST /api/customers/me/driving-licence`); Super Admin or Operations Staff verifies (`PATCH /api/admin/customers/{id}/verify`).
3. **Vehicle Owner Onboarding:** Owner registers (`POST /api/auth/register-owner`), uploads onboarding details & docs (`/api/owners/{id}/onboarding/submit`, `/documents`), Super Admin verifies (`PATCH /api/admin/owners/{id}/verify`).
4. **Vehicle Registration & Approval:** Owner submits vehicle (`POST /api/vehicles` -> `PENDING_APPROVAL`); Admin/Fleet Manager approves (`PATCH /api/admin/vehicles/{id}/approval` -> `AVAILABLE`).
5. **Vehicle Discovery:** Customers search, filter, compare, favourite, track recently viewed, and check availability calendar (`/api/vehicles`, `/api/availability/calendar`).
6. **Booking Creation:** Server calculates `BigDecimal` pricing (`/api/pricing/calculate`), locks vehicle row via `SELECT FOR UPDATE`, prevents overlapping dates, reserves coupon usage if provided, generates unique `DS-YYYY-XXXX` reference and OTP (`PENDING`).
7. **Booking Approval:** Owner or Booking Manager approves (`POST /api/bookings/{id}/approve` -> `CONFIRMED`) or rejects (`REJECTED`).
8. **Sandbox Payment:** Customer submits payment (`POST /api/payments` with `idempotencyKey`) -> creates `PaymentEntity` (`SUCCESS`), sets booking `paymentStatus = PAID`, generates/updates `InvoiceEntity`.
9. **Pickup Preparation & Verification:** Operations checks customer KYC, licence status, OTP, and vehicle condition (`GET /api/operations/pickups`).
10. **Vehicle Handover (Pickup):** `POST /api/bookings/{id}/pickup` saves `PRE_RENTAL` `InspectionEntity`, sets vehicle `RENTED`, updates booking `READY_FOR_PICKUP -> ACTIVE`.
11. **Active Rental & Extensions:** Customer monitors trip deadline and may submit `POST /api/bookings/{id}/extend`. Approval validates vehicle availability beyond `returnDate` (`PATCH /api/bookings/{id}/extend`).
12. **Vehicle Return & Post-Rental Inspection:** Operations submits `POST /api/bookings/{id}/return` recording odometer, fuel, damage assessment, extra km / late fees; booking moves to `RETURN_PENDING` (damaged vehicles block into `MAINTENANCE`).
13. **Final Settlement:** Finance invokes `POST /api/settlements/{bookingId}/settle`, computes net owner payout (`BigDecimal` commission deduction), creates `OwnerPayoutEntity`, updates `owner.totalEarnings`.
14. **Booking Completion:** Booking status moves `RETURN_PENDING -> COMPLETED`, loyalty points are awarded once (`POST /api/loyalty/bookings/{id}/award` or automated at settlement), and cleared vehicles return to `AVAILABLE`.
15. **Customer Review:** Customer submits a single verified review (`POST /api/reviews`), updating vehicle rating aggregates; Owner may reply (`POST /api/reviews/{id}/reply`).

## 2. Cancellation, Rescheduling, Maintenance & Support Workflows

- **Cancellation (`POST /api/bookings/{id}/cancel`):** Allowed for eligible pre-pickup statuses (`PENDING`, `CONFIRMED`, `READY_FOR_PICKUP`). Computes fee/refund, marks booking `CANCELLED`, creates `RefundEntity` if paid, notifies customer and owner.
- **Rescheduling (`POST /PATCH /api/bookings/{id}/reschedule`):** Validates new window before approval and preserves original dates if rejected.
- **Maintenance Blocking (`/api/maintenance`):** Scheduling/starting active maintenance (`SCHEDULED`, `IN_PROGRESS`, `OVERDUE`, `EMERGENCY`) transitions the vehicle status to `MAINTENANCE`, blocking new bookings (`409 Conflict`). Completing maintenance restores availability (`AVAILABLE`) when approved and not archived.
- **Support Internal Note Isolation (`SupportController`):** Support agents can attach `isInternal: true` notes; `DomainMapper.toTicketDto` strips internal notes when `includeInternal = false` for customer endpoints (`/api/support/tickets/my` and customer `GET /api/support/tickets/{id}`).
