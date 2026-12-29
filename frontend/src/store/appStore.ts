import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ENV } from '../config/env';
import { ROLE_DEFINITIONS, type UserRole } from '../config/roles';
import { registerUnauthorizedHandler, setInMemoryAccessToken } from '../services/apiClient';

export type ThemeMode = 'light' | 'dark';

export const SESSION_DURATION_MS = 60 * 60 * 1000;

export interface AuthSessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isDemoUser: boolean;
}

interface AppStoreState {
  theme: ThemeMode;
  currentUser: AuthSessionUser | null;
  sessionExpiresAt: number | null;
  sessionExpiredReason: 'EXPIRED' | null;
  sidebarCollapsed: boolean;
  globalSearchQuery: string;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setGlobalSearchQuery: (q: string) => void;
  loginAsDemoRole: (role: UserRole) => AuthSessionUser;
  loginUser: (user: AuthSessionUser, expiresInMs?: number) => void;
  expireSession: () => void;
  clearSessionNotice: () => void;
  logout: () => void;
}

function applyThemeClass(theme: ThemeMode) {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
}

export function isSessionActive(
  currentUser: AuthSessionUser | null,
  sessionExpiresAt: number | null
): boolean {
  if (!currentUser) return false;
  if (sessionExpiresAt !== null && Date.now() > sessionExpiresAt) {
    return false;
  }
  return true;
}

export const useAppStore = create<AppStoreState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      currentUser: ENV.USE_MOCK_API
        ? {
            id: ROLE_DEFINITIONS.CUSTOMER.demoUserId,
            name: ROLE_DEFINITIONS.CUSTOMER.demoName,
            email: ROLE_DEFINITIONS.CUSTOMER.demoEmail,
            role: 'CUSTOMER',
            isDemoUser: true,
          }
        : null,
      sessionExpiresAt: ENV.USE_MOCK_API ? Date.now() + SESSION_DURATION_MS : null,
      sessionExpiredReason: null,
      sidebarCollapsed: false,
      globalSearchQuery: '',

      setTheme: (theme) => {
        applyThemeClass(theme);
        set({ theme });
      },

      toggleTheme: () => {
        const next: ThemeMode = get().theme === 'dark' ? 'light' : 'dark';
        applyThemeClass(next);
        set({ theme: next });
      },

      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      setGlobalSearchQuery: (globalSearchQuery) => set({ globalSearchQuery }),

      loginAsDemoRole: (role) => {
        if (!ENV.USE_MOCK_API || !ENV.ENABLE_DEMO_MODE) {
          throw new Error('Demo role switching is disabled when live Spring Security mode is active.');
        }
        const def = ROLE_DEFINITIONS[role];
        const sessionUser: AuthSessionUser = {
          id: def.demoUserId,
          name: def.demoName,
          email: def.demoEmail,
          role,
          isDemoUser: true,
        };
        setInMemoryAccessToken(null);
        set({
          currentUser: sessionUser,
          sessionExpiresAt: Date.now() + SESSION_DURATION_MS,
          sessionExpiredReason: null,
        });
        return sessionUser;
      },

      loginUser: (user, expiresInMs = SESSION_DURATION_MS) =>
        set({
          currentUser: user,
          sessionExpiresAt: Date.now() + expiresInMs,
          sessionExpiredReason: null,
        }),

      expireSession: () => {
        setInMemoryAccessToken(null);
        set({
          currentUser: null,
          sessionExpiresAt: null,
          sessionExpiredReason: 'EXPIRED',
        });
      },

      clearSessionNotice: () => set({ sessionExpiredReason: null }),

      logout: () => {
        setInMemoryAccessToken(null);
        set({
          currentUser: null,
          sessionExpiresAt: null,
          sessionExpiredReason: null,
        });
      },
    }),
    {
      name: 'drivesphere-ui-session-v1',
      // Only persist non-sensitive UI/session metadata; never persist passwords or auth tokens.
      partialize: (state) => ({
        theme: state.theme,
        currentUser: state.currentUser,
        sessionExpiresAt: state.sessionExpiresAt,
        sidebarCollapsed: state.sidebarCollapsed,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.theme) {
          applyThemeClass(state.theme);
        }
        if (!ENV.USE_MOCK_API && state?.currentUser?.isDemoUser) {
          state.logout();
          return;
        }
        if (state?.currentUser && state.sessionExpiresAt && Date.now() > state.sessionExpiresAt) {
          state.expireSession();
        }
      },
    }
  )
);

registerUnauthorizedHandler(() => {
  useAppStore.getState().expireSession();
});
