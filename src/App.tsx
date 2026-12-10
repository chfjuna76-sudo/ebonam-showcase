import { lazy, Suspense, useEffect } from 'react';
import { Outlet, Route, Routes, useLocation } from 'react-router-dom';
import SiteHeader from './components/SiteHeader';
import SiteFooter from './components/SiteFooter';
import MobileTabBar from './components/MobileTabBar';
import DashboardHeader from './components/DashboardHeader';
import ProtectedRoute from './components/ProtectedRoute';
import CatalogPage from './pages/CatalogPage';
import LoginPage from './pages/LoginPage';
import AboutPage from './pages/AboutPage';
import CreditsPage from './pages/CreditsPage';
const StudentDashboard = lazy(() => import('./pages/StudentDashboard'));
const MaterialsPage = lazy(() => import('./pages/MaterialsPage'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
import NotFoundPage from './pages/NotFoundPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

const PAGE_TITLES: Record<string, string> = {
  '/': 'Portofolio — 36 Game Edukasi Bahasa Arab',
  '/tentang': 'Tentang Katalog — Portofolio Game Edukasi Bahasa Arab',
  '/kredit': 'Kredit — Portofolio Game Edukasi Bahasa Arab',
  '/login': 'Masuk — Portofolio Game Edukasi Bahasa Arab',
  '/dashboard': 'Dashboard Siswa — Portofolio Game Edukasi Bahasa Arab',
  '/materi': 'Materi Pembelajaran — Portofolio Game Edukasi Bahasa Arab',
  '/admin': 'E-Portofolio Game Bahasa Arab XI RPL — Dashboard Guru',
};

function RouteMeta() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title =
      PAGE_TITLES[pathname] ?? 'Halaman tidak ditemukan — Portofolio Game Edukasi Bahasa Arab';
  }, [pathname]);
  return null;
}

function PublicLayout() {
  return (
    <>
      <SiteHeader />
      <div className="pb-[calc(4rem+1px+env(safe-area-inset-bottom))] md:pb-0">
        <Outlet />
      </div>
      <SiteFooter />
      <MobileTabBar />
    </>
  );
}

function DashboardLayout() {
  return (
    <>
      <DashboardHeader />
      <div className="pb-[calc(4rem+1px+env(safe-area-inset-bottom))] md:pb-0">
        <Outlet />
      </div>
      <MobileTabBar />
    </>
  );
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <RouteMeta />
      <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<CatalogPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/tentang" element={<AboutPage />} />
          <Route path="/kredit" element={<CreditsPage />} />
        </Route>
        <Route element={<DashboardLayout />}>
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute requireStudent>
                <StudentDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute requireStaff>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/materi"
            element={
              <ProtectedRoute>
                <MaterialsPage />
              </ProtectedRoute>
            }
          />
        </Route>
        <Route element={<PublicLayout />}>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
      </Suspense>
    </>
  );
}
