import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { SecurityProvider, useSecurity } from './context/SecurityContext';
import DashboardLayout from './components/DashboardLayout';
import Login from './pages/Login';
import Onboarding from './pages/Onboarding';
import Dashboard from './pages/Dashboard';
import Websites from './pages/Websites';
import WebsiteVerify from './pages/WebsiteVerify';
import AttackSurfaceMap from './pages/AttackSurfaceMap';
import SecurityScan from './pages/SecurityScan';
import ScanDetail from './pages/ScanDetail';
import ScanHistory from './pages/ScanHistory';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import Support from './pages/Support';

function ProtectedRoute({ children, wrapLayout = true }) {
  const { user } = useSecurity();
  const token = localStorage.getItem('securestart_token');

  // Allow demo access if user or token exists
  if (!user && !token) {
    return <Navigate to="/login" replace />;
  }

  if (!wrapLayout) {
    return children;
  }

  return <DashboardLayout>{children}</DashboardLayout>;
}

export default function App() {
  return (
    <SecurityProvider>
      <Routes>
        {/* Public Auth Screen */}
        <Route path="/login" element={<Login />} />

        {/* Dedicated Onboarding Route */}
        <Route
          path="/onboarding"
          element={
            <ProtectedRoute wrapLayout={false}>
              <Onboarding />
            </ProtectedRoute>
          }
        />

        {/* Authenticated Dashboard Pages */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/websites"
          element={
            <ProtectedRoute>
              <Websites />
            </ProtectedRoute>
          }
        />
        <Route
          path="/websites/:id/verify"
          element={
            <ProtectedRoute>
              <WebsiteVerify />
            </ProtectedRoute>
          }
        />
        <Route
          path="/attack-surface"
          element={
            <ProtectedRoute>
              <AttackSurfaceMap />
            </ProtectedRoute>
          }
        />
        <Route
          path="/websites/:id/attack-surface"
          element={
            <ProtectedRoute>
              <AttackSurfaceMap />
            </ProtectedRoute>
          }
        />
        <Route
          path="/scans"
          element={
            <ProtectedRoute>
              <SecurityScan />
            </ProtectedRoute>
          }
        />
        <Route
          path="/scans/:scan_id"
          element={
            <ProtectedRoute>
              <ScanDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/history"
          element={
            <ProtectedRoute>
              <ScanHistory />
            </ProtectedRoute>
          }
        />
        <Route
          path="/websites/:id/history"
          element={
            <ProtectedRoute>
              <ScanHistory />
            </ProtectedRoute>
          }
        />
        <Route
          path="/reports"
          element={
            <ProtectedRoute>
              <Reports />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <Settings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/support"
          element={
            <ProtectedRoute>
              <Support />
            </ProtectedRoute>
          }
        />

        {/* Default Fallback */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </SecurityProvider>
  );
}
