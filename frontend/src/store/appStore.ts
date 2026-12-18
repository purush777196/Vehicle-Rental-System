import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ROLE_DEFINITIONS, type UserRole } from '../config/roles';

export type ThemeMode = 'light' | 'dark';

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
  sidebarCollapsed: boolean;
  globalSearchQuery: string;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setGlobalSearchQuery: (q: string) => void;
  loginAsDemoRole: (role: UserRole) => AuthSessionUser;
  loginUser: (user: AuthSessionUser) => void;
  logout: () => void;
}

function applyThemeClass(theme: ThemeMode) {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
}

export const useAppStore = create<AppStoreState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      currentUser: {
        id: ROLE_DEFINITIONS.CUSTOMER.demoUserId,
        name: ROLE_DEFINITIONS.CUSTOMER.demoName,
        email: ROLE_DEFINITIONS.CUSTOMER.demoEmail,
        role: 'CUSTOMER',
        isDemoUser: true,
      },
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
        const def = ROLE_DEFINITIONS[role];
        const sessionUser: AuthSessionUser = {
          id: def.demoUserId,
          name: def.demoName,
          email: def.demoEmail,
          role,
          isDemoUser: true,
        };
        set({ currentUser: sessionUser });
        return sessionUser;
      },

      loginUser: (user) => set({ currentUser: user }),
      logout: () => set({ currentUser: null }),
    }),
    {
      name: 'drivesphere-ui-session-v1',
      partialize: (state) => ({
        theme: state.theme,
        currentUser: state.currentUser,
        sidebarCollapsed: state.sidebarCollapsed,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.theme) {
          applyThemeClass(state.theme);
        }
      },
    }
  )
);
