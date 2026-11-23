import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { getAuthToken } from './services/api';
import Login from './pages/Login';
import Dashboard from './pages/module1/Dashboard';
import WebsiteVerify from './pages/module1/WebsiteVerify';
import AdminPanel from './pages/module1/AdminPanel';
import ScanDetail from './pages/module3/ScanDetail';
import ScanHistory from './pages/module3/ScanHistory';

function ProtectedRoute({ children }) {
  const token = getAuthToken();
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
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
        path="/admin"
        element={
          <ProtectedRoute>
            <AdminPanel />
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
        path="/websites/:id/history"
        element={
          <ProtectedRoute>
            <ScanHistory />
          </ProtectedRoute>
        }
      />
      {/* Default fallback */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
