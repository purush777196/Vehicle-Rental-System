# DriveSphere Route Map

## Public Routes

- `/` — Home Page (hero, quick search, categories, featured/recommended fleet, destinations, packages, FAQ, newsletter)
- `/vehicles` — Vehicle Listing Page (grid/list view, multi-facet filters, sorting, pagination, mobile drawer)
- `/vehicles/:id` — Vehicle Details Page (gallery, rates, availability check, terms, reviews, similar vehicles)
- `/compare` — Side-by-side Vehicle Comparison (up to 4 vehicles)
- `/about`, `/contact`, `/how-it-works`, `/become-owner`, `/packages`, `/offers`, `/faq`, `/help`, `/terms`, `/privacy`, `/cancellation-policy`
- `/login`, `/register`, `/forgot-password`, `/reset-password`
- `/unauthorized`, `/403`, `/404`, `*`

## Dashboard Routes (Nested)

- `/customer` (`browse`, `book`, `bookings`, `favorites`, `payments`, `analytics`, `offers`, `loyalty`, `addresses`, `invoices`, `reviews`, `notifications`, `notification-preferences`, `support`, `profile`)
- `/owner` (`vehicles`, `pricing`, `bookings`, `earnings`, `profile`)
- `/fleet` (`inventory`, `branches`, `telemetry`, `compliance`, `reports`)
- `/booking-manager` (`reservations`, `schedule`, `requests`, `create`, `reports`)
- `/operations` (`pickups`, `returns`, `verification`, `history`)
- `/maintenance` (`jobs`, `calendar`, `parts`, `health`)
- `/finance` (`transactions`, `refunds`, `payouts`, `reports`)
- `/support` (`tickets`, `disputes`, `roadside`, `knowledge-base`)
- `/analytics` (`forecasting`, `performance`, `customers`, `reports`)
- `/admin` (`users`, `verifications`, `oversight`, `promotions`, `settings`)
