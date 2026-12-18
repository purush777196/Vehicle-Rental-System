# Mock Data Guide

Seed data lives in `frontend/src/mocks/seedData.ts` and is hydrated into a shared Zustand store (`frontend/src/mocks/mockRepository.ts`) persisted in `localStorage` under `drivesphere-demo-repo-v1`.

## Seeded Entity Counts

- **Branches:** 7 Indian regional hubs (Bengaluru, Mumbai, Delhi NCR, Hyderabad, Pune, Chennai, Goa)
- **Vehicles:** 60 vehicles spanning all 8 categories (`CAR`, `SUV`, `ELECTRIC`, `LUXURY`, `BIKE`, `SCOOTER`, `VAN`, `COMMERCIAL`)
- **Customers:** 30 fictional profiles with Indian addresses and driving licence placeholders
- **Vehicle Owners:** 15 fictional partner businesses
- **Bookings:** 80 interconnected bookings across all 9 lifecycle statuses
- **Payments:** 40 simulated transactions (rental payments, deposits, refunds, owner payouts, late fees)
- **Inspections:** 18 pre-rental and post-rental inspection records
- **Maintenance:** 20 maintenance records + 6 spare part inventory items
- **Support Tickets:** 25 tickets across 7 categories with threaded messages
- **Staff:** 15 operational staff members
- **Notifications:** 20 role-visible alerts
- **Coupons, Reviews, Transfers, FAQs, Audit Logs**

Use the **Reset Demo Data** button in any dashboard sidebar to restore initial seed state.
