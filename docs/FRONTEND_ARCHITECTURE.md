# DriveSphere Frontend Architecture

## Design System

DriveSphere uses an automotive-inspired visual system built on Tailwind CSS with class-based Light & Dark mode support:

- **Midnight Navy:** `#0F172A`
- **Royal Blue:** `#2563EB`
- **Electric Blue:** `#3B82F6`
- **Amber Accent:** `#F59E0B`
- **Cloud White:** `#F8FAFC`
- **Success Green:** `#16A34A`
- **Error Red:** `#DC2626`
- **Slate Gray:** `#64748B`

## Layered Architecture

1. **Presentation Layer (`src/pages/`, `src/dashboards/`, `src/components/`):** Modular, strictly typed React components separated by domain.
2. **State Layer (`src/store/appStore.ts` & `src/mocks/mockRepository.ts`):**
   - `useAppStore` persists UI theme, sidebar collapse preference, and non-sensitive demo session identity.
   - `useMockRepository` provides a shared, reactive in-browser repository persisted to `localStorage` so actions across dashboards (Customer -> Owner -> Operations -> Finance -> Admin) synchronize immediately.
3. **Service Layer (`src/services/`):** 15 domain-specific service modules switching between mock handlers (`VITE_USE_MOCK_API=true`) and `apiClient` (Axios configured for `VITE_API_BASE_URL`).
4. **Routing Layer (`src/routes/`):** Nested lazy-loaded routes with `Suspense` skeleton loaders, `ScrollToTop`, and `ErrorBoundary`.
