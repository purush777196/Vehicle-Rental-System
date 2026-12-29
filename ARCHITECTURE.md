# DriveSphere System Architecture

## 1. End-to-End Request Flow

```text
React Dashboard / Public UI
  → Service Layer (frontend/src/services/*, Axios apiClient + JWT interceptor)
  → Spring Boot REST Controllers (@RestController /api/*)
  → Spring Security Filter Chain (JwtAuthenticationFilter + @PreAuthorize RBAC)
  → Business Services (BookingWorkflowService, PricingService, VehicleCatalogService, AuthService, IdentityService, AuditLogService)
  → Spring Data JPA Repositories (PostgreSQL / Hibernate)
  → PostgreSQL 18 (Flyway migrations V1–V4)
```

## 2. Authentication & Security Architecture

- **Password Storage:** BCrypt (`PasswordEncoder`) in `AuthService` and `DevDataInitializer`. Plaintext passwords are never returned or stored.
- **Session Management:**
  - Short-lived signed JWT access token returned in `/api/auth/login` & `/api/auth/refresh`, stored in memory (`setInMemoryAccessToken`) on the frontend and attached via Axios request interceptor.
  - Refresh token persisted hashed in `refresh_tokens` and issued via `HttpOnly` cookie (`/api/auth/refresh`, `/api/auth/logout`).
- **Role-Based Access Control (RBAC):**
  - Security rules in `SecurityConfig` and `@PreAuthorize` annotations across all controllers enforce roles: `CUSTOMER`, `VEHICLE_OWNER`, `FLEET_MANAGER`, `BOOKING_MANAGER`, `OPERATIONS_STAFF`, `MAINTENANCE_MANAGER`, `FINANCE_MANAGER`, `CUSTOMER_SUPPORT`, `ANALYTICS_MANAGER`, `SUPER_ADMIN`.
  - When `VITE_USE_MOCK_API=false`, the frontend disables `DemoRoleSelector` (`DemoRoleSelector.tsx`), disallows `loginAsDemoRole`, purges any cached `isDemoUser` session on rehydrate, and uses backend JWT sessions only.
- **Resource Ownership:**
  - `IdentityService` resolves authenticated `customerId` and `ownerId` from the security principal rather than trusting arbitrary client IDs.
  - Customers can only view/cancel/pay/reschedule/extend/review their own bookings and manage their own addresses, favourites, support tickets, and notification preferences.
  - Vehicle Owners can only view, edit, archive, and respond to bookings/extensions for vehicles owned by their own account.

## 3. Shared Source of Truth & Concurrency

- **Pessimistic Vehicle Locking:** `VehicleRepository.findByIdForUpdate` acquires a `PESSIMISTIC_WRITE` row lock (`SELECT ... FOR UPDATE`) before overlapping date checks and booking insertions in `BookingWorkflowService` (`@Transactional`).
- **Booking State Machine:** Server-side `VALID_TRANSITIONS` prevents invalid transitions (`PENDING` -> `CONFIRMED`/`REJECTED`/`CANCELLED`, `CONFIRMED` -> `READY_FOR_PICKUP`/`CANCELLED`/`NO_SHOW`, `READY_FOR_PICKUP` -> `ACTIVE`/`CANCELLED`/`NO_SHOW`, `ACTIVE` -> `RETURN_PENDING`, `RETURN_PENDING` -> `COMPLETED`).
- **Monetary Precision:** All pricing, discounts, GST (`18%`), platform commission (`15%` configurable), security deposits, late fees, damage charges, and settlements use Java `BigDecimal` in `PricingService`, `BookingWorkflowService`, and `FinanceController`.
- **Idempotency & Uniqueness:** `payments.idempotency_key` prevents duplicate payment records; `reviews.booking_id` is unique; `loyalty_transactions` prevents duplicate booking point awards.

## 4. Cross-Dashboard Synchronization

- Frontend synchronization helper (`frontend/src/services/backendSync.ts`) refreshes role-authorized slices into `useMockRepository` (`syncPublicCatalogFromBackend`, `syncDashboardFromBackend`) on startup, login, session restore, and after every mutation across services (`bookingService`, `paymentService`, `fleetService`, `inspectionService`, `maintenanceService`, `ownerService`, `supportService`, `adminService`, `addressService`, `loyaltyService`, `notificationService`, `reviewService`, `userService`).
- Backend notifications (`notifications` table) are emitted on booking creation, approval, rejection, cancellation, reschedule, extension, payment, support tickets, KYC/owner/vehicle approvals, and maintenance blocks.
