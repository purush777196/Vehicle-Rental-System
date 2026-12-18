# Backend Integration Guide (Java Spring Boot + PostgreSQL)

## Switching from Mock Mode to Live API

1. Start the future Spring Boot server on `http://localhost:8080`.
2. Update `frontend/.env`:
   ```env
   VITE_API_BASE_URL=http://localhost:8080/api
   VITE_USE_MOCK_API=false
   VITE_ENABLE_DEMO_MODE=false
   ```
3. Configure CORS on Spring Boot to allow your frontend origin (`http://localhost:5173` in dev).

## Critical Server-Side Requirements

The frontend deliberately defers security-sensitive and concurrency-critical guarantees to the future Java backend:

1. **Authentication & RBAC:** Issue short-lived JWTs or HttpOnly session cookies via Spring Security; enforce `@PreAuthorize` on every controller endpoint.
2. **Booking Concurrency Control:** Prevent double-booking race conditions in PostgreSQL using `SELECT ... FOR UPDATE`, exclusion constraints (`EXCLUDE USING gist`), or optimistic `@Version` locking.
3. **Payment Gateway Integration:** Integrate Razorpay/Cashfree/Stripe webhooks server-side; never trust client-submitted price totals—recompute INR totals, GST, and coupons on the server.
4. **KYC & Document Storage:** Store Driving Licence, RC, and Insurance documents in private object storage (S3/MinIO) with pre-signed URLs.
5. **Immutable Audit Trail:** Persist every booking status transition, refund, and admin approval in PostgreSQL.
