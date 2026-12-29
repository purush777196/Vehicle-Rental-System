# DriveSphere Deployment & Environment Guide

## 1. Prerequisites

- **Java JDK 21+** (verified with Java 24.0.2 & Maven Wrapper 3.9.16)
- **PostgreSQL 16+** (verified with PostgreSQL 18.4 on `localhost:5432`)
- **Node.js 20+** and **npm**

## 2. Database Provisioning

```sql
CREATE USER drivesphere WITH PASSWORD '<strong_local_password>';
CREATE DATABASE drivesphere OWNER drivesphere;
GRANT ALL PRIVILEGES ON DATABASE drivesphere TO drivesphere;
```

## 3. Backend Configuration (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` (never commit `.env` files to Git):

```env
DB_URL=jdbc:postgresql://localhost:5432/drivesphere
DB_USERNAME=drivesphere
DB_PASSWORD=<strong_local_password>
SERVER_PORT=8080
APP_CORS_ALLOWED_ORIGINS=http://localhost:5173
JWT_SECRET=<32plus_char_random_secret>
JWT_ACCESS_TTL_SECONDS=900
JWT_REFRESH_TTL_SECONDS=604800
JWT_COOKIE_SECURE=false
APP_SEED_ENABLED=true
APP_SEED_DEMO_PASSWORD=<dev_seed_password>
```

> Set `JWT_COOKIE_SECURE=true` and `APP_SEED_ENABLED=false` when deploying over HTTPS in production, and configure strong secrets via environment variables or secret manager.

Run backend:

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

## 4. Frontend Configuration (`frontend/.env`)

Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:8080/api
VITE_USE_MOCK_API=false
VITE_ENABLE_DEMO_MODE=false
```

Development server & production build:

```bash
cd frontend
npm install
npm run dev        # Development server at http://localhost:5173
npm run build      # Production bundle output in frontend/dist/
```

## 5. Security Checklist Before Production

- Disable development seed runner (`APP_SEED_ENABLED=false`) and change all seeded account credentials.
- Use HTTPS everywhere with `JWT_COOKIE_SECURE=true` and restricted `APP_CORS_ALLOWED_ORIGINS`.
- Never enable `VITE_USE_MOCK_API=true` or `VITE_ENABLE_DEMO_MODE=true` in production builds.
- Connect a PCI-DSS compliant payment provider (e.g., Razorpay/Stripe) and cloud object storage (e.g., S3) before handling live transactions or KYC files.
