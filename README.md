# DriveSphere — Vehicle Rental & Fleet Operations Platform

**Project ID:** `TCMAJA1289`  
**Project Name:** Vehicle Rental System (Java)  
**Application Name:** DriveSphere  
**Target Market:** India (`INR / ₹`, display timezone `Asia/Kolkata`)  
**Repository:** https://github.com/purush777196/Vehicle-Rental-System.git  
**Branch:** `feature/complete-project-integration`

---

## Overview

DriveSphere is a full-stack, multi-role vehicle rental and fleet operations platform built with **React + TypeScript + Vite + Tailwind CSS** on the frontend and **Java 21+ / Spring Boot 3.4 + Spring Security (JWT + BCrypt) + Spring Data JPA + Flyway + PostgreSQL 18** on the backend.

All **10 role-based dashboards** and **30 Member 1 customer features** share a single PostgreSQL source of truth in live backend mode (`VITE_USE_MOCK_API=false`), while retaining standalone demo/mock compatibility (`VITE_USE_MOCK_API=true`) for frontend component/workflow tests.

## Technology Stack

- **Frontend:** React 18, TypeScript, Vite 5, Tailwind CSS, React Router v7, Zustand, TanStack Query, Axios, React Hook Form, Zod, Recharts, Framer Motion, Lucide React, Sonner, date-fns
- **Backend:** Java, Spring Boot 3.4.3, Spring Web, Spring Security (JWT access tokens + HttpOnly refresh cookie + BCrypt), Spring Data JPA / Hibernate, Bean Validation, Maven Wrapper (`mvnw` / `mvnw.cmd`)
- **Database:** PostgreSQL 18 (`drivesphere`), schema managed by Flyway (`V1`–`V4`), H2 in PostgreSQL compatibility mode for JUnit/MockMvc integration tests

## Dashboard Routes (10 Role Dashboards)

| # | Role | Enum Key | Route |
|---|------|----------|-------|
| 1 | Customer | `CUSTOMER` | `/customer` |
| 2 | Vehicle Owner | `VEHICLE_OWNER` | `/owner` |
| 3 | Fleet Manager | `FLEET_MANAGER` | `/fleet` |
| 4 | Booking Manager | `BOOKING_MANAGER` | `/booking-manager` |
| 5 | Pickup & Return Operations | `OPERATIONS_STAFF` | `/operations` |
| 6 | Maintenance Manager | `MAINTENANCE_MANAGER` | `/maintenance` |
| 7 | Finance Manager | `FINANCE_MANAGER` | `/finance` |
| 8 | Customer Support | `CUSTOMER_SUPPORT` | `/support` |
| 9 | Analytics & Business Intelligence | `ANALYTICS_MANAGER` | `/analytics` |
| 10 | Super Admin | `SUPER_ADMIN` | `/admin` |

Public routes: `/`, `/vehicles`, `/vehicles/:id`, `/compare`, `/about`, `/contact`, `/how-it-works`, `/become-owner`, `/packages`, `/offers`, `/faq`, `/help`, `/terms`, `/privacy`, `/cancellation-policy`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/403`, `/404`.

## Quick Start (Full-Stack PostgreSQL Mode)

### 1. Database Setup (PostgreSQL on localhost:5432)

```sql
CREATE USER drivesphere WITH PASSWORD '<local_db_password>';
CREATE DATABASE drivesphere OWNER drivesphere;
GRANT ALL PRIVILEGES ON DATABASE drivesphere TO drivesphere;
```

Copy `backend/.env.example` to `backend/.env` and configure local values (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `APP_SEED_ENABLED=true`, `APP_SEED_DEMO_PASSWORD`).

### 2. Start Backend (http://localhost:8080)

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

Flyway (`V1`–`V4`) runs automatically on startup, and `DevDataInitializer` seeds idempotent development data when `app.seed.enabled=true`.

### 3. Start Frontend (http://localhost:5173)

Copy `frontend/.env.example` to `frontend/.env` (defaulting to `VITE_USE_MOCK_API=false`, `VITE_ENABLE_DEMO_MODE=false`) and run:

```bash
cd frontend
npm install
npx vite --port 5173 --strictPort
# or: npm run dev
```

## Development Seed Accounts

When `APP_SEED_ENABLED=true`, `DevDataInitializer` seeds accounts across all 10 roles using `APP_SEED_DEMO_PASSWORD` (default local dev property: `DriveSphere@123`):

- `aarav.sharma@example.in` (`CUSTOMER`)
- `priya.nair@example.in` (`CUSTOMER`)
- `rajesh.kapoor@example.in` (`VEHICLE_OWNER`)
- `karan.singhania@example.in` (`VEHICLE_OWNER`)
- `vikram.nair@drivesphere.in` (`FLEET_MANAGER`)
- `priya.deshmukh@drivesphere.in` (`BOOKING_MANAGER`)
- `rohan.verma@drivesphere.in` (`OPERATIONS_STAFF`)
- `suresh.iyer@drivesphere.in` (`MAINTENANCE_MANAGER`)
- `ananya.bose@drivesphere.in` (`FINANCE_MANAGER`)
- `meera.joshi@drivesphere.in` (`CUSTOMER_SUPPORT`)
- `kabir.malhotra@drivesphere.in` (`ANALYTICS_MANAGER`)
- `aditya.menon@drivesphere.in` (`SUPER_ADMIN`)

> Change or disable `APP_SEED_ENABLED=false` outside local development. All payments in this version use a clearly labeled sandbox simulation (`SANDBOX-TXN-*`) and do not process real payment cards.

## Verification Commands

```bash
# Backend JUnit & Spring Boot MockMvc integration tests
cd backend
.\mvnw.cmd test

# Frontend TypeScript, ESLint, build & Vitest (mock-mode unit/UI suite)
cd frontend
npm run typecheck
npm run lint
npm run build
# PowerShell:
$env:VITE_USE_MOCK_API='true'; $env:VITE_ENABLE_DEMO_MODE='true'; npx vitest run --testTimeout=15000
```

## Additional Documentation

- [ARCHITECTURE.md](file:///c:/Users/ASUS/OneDrive/Desktop/vehicle%20rental%20system/Vehicle-Rental-System/ARCHITECTURE.md)
- [DATABASE_SCHEMA.md](file:///c:/Users/ASUS/OneDrive/Desktop/vehicle%20rental%20system/Vehicle-Rental-System/DATABASE_SCHEMA.md)
- [API_DOCUMENTATION.md](file:///c:/Users/ASUS/OneDrive/Desktop/vehicle%20rental%20system/Vehicle-Rental-System/API_DOCUMENTATION.md)
- [PROJECT_WORKFLOW.md](file:///c:/Users/ASUS/OneDrive/Desktop/vehicle%20rental%20system/Vehicle-Rental-System/PROJECT_WORKFLOW.md)
- [TESTING_REPORT.md](file:///c:/Users/ASUS/OneDrive/Desktop/vehicle%20rental%20system/Vehicle-Rental-System/TESTING_REPORT.md)
- [DEPLOYMENT_GUIDE.md](file:///c:/Users/ASUS/OneDrive/Desktop/vehicle%20rental%20system/Vehicle-Rental-System/DEPLOYMENT_GUIDE.md)
