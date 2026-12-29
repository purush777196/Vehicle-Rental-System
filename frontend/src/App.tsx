import React, { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ENV } from './config/env';
import { AppRouter } from './routes/AppRouter';
import { authService } from './services/authService';
import { syncDashboardFromBackend, syncPublicCatalogFromBackend } from './services/backendSync';
import { useAppStore } from './store/appStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
    },
  },
});

export const App: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);

  useEffect(() => {
    if (ENV.USE_MOCK_API) return;
    void (async () => {
      await syncPublicCatalogFromBackend();
      if (!useAppStore.getState().currentUser) {
        await authService.tryRestoreSession();
      }
    })();
  }, []);

  useEffect(() => {
    if (ENV.USE_MOCK_API || !currentUser || currentUser.isDemoUser) return;
    void syncDashboardFromBackend(currentUser.role);
  }, [currentUser]);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AppRouter />
        <Toaster position="top-right" richColors closeButton />
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default App;
