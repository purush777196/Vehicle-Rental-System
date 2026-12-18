# DriveSphere — Vehicle Rental & Fleet Operations Platform

**Project ID:** `TCMAJA1289`  
**Project Name:** Vehicle Rental System (Java)  
**Application Name:** DriveSphere  
**Target Market:** India (`INR / ₹`)  
**Branch:** `feature/complete-frontend-implementation`  
**Planned Backend:** Java Spring Boot + PostgreSQL (separate phase)

---

## Overview

DriveSphere is a complete, production-oriented React + TypeScript frontend platform for multi-category vehicle rentals and end-to-end fleet operations across India. It includes a full public marketplace, authentication flows with a development-only demo role selector, reusable design system components, and **10 dedicated role-based dashboards** backed by a synchronized local mock repository.

## Quick Start

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. No running backend is required during this frontend phase (`VITE_USE_MOCK_API=true`).

### Verification Commands

```bash
cd frontend
npm run typecheck   # Strict TypeScript check
npm run lint        # ESLint
npm test            # Vitest unit & component tests
npm run build       # Production Vite bundle
```

## Technology Stack

- **Framework:** React 18 + TypeScript + Vite
- **Styling:** Tailwind CSS (Light & Dark themes, Midnight Navy / Royal Blue / Amber palette)
- **Routing:** React Router DOM v7 (lazy-loaded dashboard modules, scroll restoration, demo route guards)
- **State & Data:** Zustand (persisted demo repository & session state) + TanStack Query + Axios
- **Forms & Validation:** React Hook Form + Zod
- **Charts & Motion:** Recharts + Framer Motion + Lucide React + Sonner + date-fns

## Project Structure

```text
Vehicle-Rental-System/
├── frontend/
│   ├── public/images/         # Local automotive SVG assets
│   ├── src/
│   │   ├── components/        # Reusable UI, tables, charts, forms, layouts
│   │   ├── config/            # Environment, roles, navigation config
│   │   ├── dashboards/        # All 10 role-specific dashboards
│   │   ├── mocks/             # Seed data (60 vehicles, 80 bookings, etc.) & Zustand store
│   │   ├── pages/             # Public marketplace & authentication pages
│   │   ├── routes/            # Nested lazy-loaded router & demo guards
│   │   ├── services/          # 15 domain API service modules (mock + Axios ready)
│   │   ├── store/             # Theme & demo auth session store
│   │   ├── test/              # Vitest unit & component test suite
│   │   ├── types/             # Strict TypeScript domain interfaces
│   │   └── utils/             # INR formatters, booking calculator, CSV export
│   ├── .env.example
│   └── package.json
├── backend/README.md          # Placeholder for future Spring Boot + PostgreSQL
├── docs/                      # Architecture, API contracts, role permissions & reports
└── README.md
```

## Demo Dashboards & Routes

Visit `/login` to use the **Development-Only Demo Role Selector** or jump via the header role switcher:

1. **Customer:** `/customer`
2. **Vehicle Owner:** `/owner`
3. **Fleet Manager:** `/fleet`
4. **Booking Manager:** `/booking-manager`
5. **Pickup & Return Operations:** `/operations`
6. **Maintenance Manager:** `/maintenance`
7. **Finance Manager:** `/finance`
8. **Customer Support:** `/support`
9. **Analytics & AI:** `/analytics`
10. **Super Admin:** `/admin`

> **Security & Backend Disclaimer:** Frontend route guards, simulated authentication, simulated payments, and local overlap checks are for demonstration only. Real authentication (Spring Security/JWT), role-based authorization, payment processing, KYC verification, and database concurrency locking (`SELECT FOR UPDATE` / optimistic locking) MUST be enforced by the future Java Spring Boot + PostgreSQL backend.
