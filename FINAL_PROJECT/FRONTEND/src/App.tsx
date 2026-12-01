import { useEffect } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { MotionConfig } from 'motion/react';
import { bootstrapBackend } from '@/lib/api';
import { useAppStore } from '@/store/useAppStore';
import { HelloIntro } from '@/features/intro/HelloIntro';
import { LandingPage } from '@/features/landing/LandingPage';
import {
  LoginPage,
  PendingApprovalPage,
  RegisterPage,
  SuspendedAccountPage,
} from '@/features/auth/AuthPages';
import { FarmerLayout } from '@/features/layouts/FarmerLayout';
import { FarmerHomePage } from '@/features/farmer/FarmerHomePage';
import { NewScanPage } from '@/features/farmer/NewScanPage';
import { ScanResultPage } from '@/features/farmer/ScanResultPage';
import { FertilizerCalculatorPage } from '@/features/calculator/FertilizerCalculatorPage';
import { FertilizersPage } from '@/features/farmer/FertilizersPage';
import { HistoryPage } from '@/features/farmer/HistoryPage';
import { ProfilePage } from '@/features/farmer/ProfilePage';
import { AdminLayout } from '@/features/layouts/AdminLayout';
import { AdminOverviewPage } from '@/features/admin/AdminOverviewPage';
import { AdminApprovalsPage } from '@/features/admin/AdminApprovalsPage';
import { AdminProfilePage } from '@/features/admin/AdminProfilePage';
import { AdminUsersPage } from '@/features/admin/AdminUsersPage';
import { AdminWorkbenchPage } from '@/features/admin/AdminWorkbenchPage';
import { AdminCataloguePage } from '@/features/admin/AdminCataloguePage';
import { AdminAuditPage } from '@/features/admin/AdminAuditPage';
import { AdminSettingsPage } from '@/features/admin/AdminSettingsPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function RequireFarmer() {
  const currentUserId = useAppStore((s) => s.currentUserId);
  const impersonateUserId = useAppStore((s) => s.impersonateUserId);
  const users = useAppStore((s) => s.users);

  const user = users.find((u) => u.id === currentUserId);
  if (!user) return <Navigate to="/login" replace />;
  if (user.status === 'pending') return <Navigate to="/pending" replace />;
  if (user.status === 'suspended') return <Navigate to="/suspended" replace />;
  if (user.role === 'admin' && !impersonateUserId) {
    return <Navigate to="/admin" replace />;
  }
  return <Outlet />;
}

function RequireAdmin() {
  const currentUserId = useAppStore((s) => s.currentUserId);
  const users = useAppStore((s) => s.users);

  const user = users.find((u) => u.id === currentUserId);
  if (!user) return <Navigate to="/login?role=admin" replace />;
  if (user.status === 'suspended') return <Navigate to="/suspended" replace />;
  if (user.role !== 'admin') return <Navigate to="/app" replace />;
  return <Outlet />;
}

export function App() {
  const introSeen = useAppStore((s) => s.introSeen);
  const setIntroSeen = useAppStore((s) => s.setIntroSeen);
  const reduceMotion = useAppStore((s) => s.reduceMotion);
  const setBackendHealth = useAppStore((s) => s.setBackendHealth);
  const hydrateFromBackend = useAppStore((s) => s.hydrateFromBackend);

  // Sync global reduce-motion CSS class
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion);
  }, [reduceMotion]);

  // Synchronize full app state & models with Python app.py --serve backend
  useEffect(() => {
    let cancelled = false;

    const syncBackend = async () => {
      const payload = await bootstrapBackend();
      if (cancelled) return;
      if (payload) {
        const wasHydrated = useAppStore.getState().hydratedFromBackend;
        hydrateFromBackend(payload, !wasHydrated);
      } else {
        setBackendHealth({ connected: false, device: 'DEMO', cropsReady: 8 });
      }
    };

    syncBackend();
    const onFocus = () => {
      syncBackend();
    };
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
    };
  }, [setBackendHealth, hydrateFromBackend]);

  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
      <BrowserRouter>
        <ScrollToTop />
        {!introSeen && <HelloIntro onDone={() => setIntroSeen(true)} />}

        <Routes>
          {/* Public & Auth */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/pending" element={<PendingApprovalPage />} />
          <Route path="/suspended" element={<SuspendedAccountPage />} />

          {/* Farmer Console */}
          <Route element={<RequireFarmer />}>
            <Route path="/app" element={<FarmerLayout />}>
              <Route index element={<NewScanPage />} />
              <Route path="overview" element={<FarmerHomePage />} />
              <Route path="scan/new" element={<NewScanPage />} />
              <Route path="result/:scanId" element={<ScanResultPage />} />
              <Route path="calculator" element={<FertilizerCalculatorPage />} />
              <Route path="fertilizers" element={<FertilizersPage />} />
              <Route path="history" element={<HistoryPage />} />
              <Route path="profile" element={<ProfilePage />} />
            </Route>
          </Route>

          {/* Admin Operations Console */}
          <Route element={<RequireAdmin />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminOverviewPage />} />
              <Route path="approvals" element={<AdminApprovalsPage />} />
              <Route path="users" element={<AdminUsersPage />} />
              <Route path="profile" element={<AdminProfilePage />} />
              <Route path="workbench" element={<AdminWorkbenchPage />} />
              <Route path="catalogue" element={<AdminCataloguePage />} />
              <Route path="audit" element={<AdminAuditPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>

        <Toaster
          position="bottom-right"
          richColors
          toastOptions={{
            className: 'font-sans border border-line',
          }}
        />
      </BrowserRouter>
    </MotionConfig>
  );
}

export default App;
