import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../components/layout/DashboardLayout';
import AddLead from '../pages/AddLead';
import Dashboard from '../pages/Dashboard';
import FollowUps from '../pages/FollowUps';
import LeadDetails from '../pages/LeadDetails';
import Leads from '../pages/Leads';
import Login from '../pages/Login';
import Notes from '../pages/Notes';
import Pipeline from '../pages/Pipeline';
import Settings from '../pages/Settings';

function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default function AppRoutes() {
  const { isAuthenticated } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/leads" element={<Leads />} />
        <Route path="/leads/new" element={<AddLead />} />
        <Route path="/leads/edit/:id" element={<AddLead />} />
        <Route path="/leads/:id" element={<LeadDetails />} />
        <Route path="/pipeline" element={<Pipeline />} />
        <Route path="/lead-board" element={<Navigate to="/pipeline" replace />} />
        <Route path="/follow-ups" element={<FollowUps />} />
        <Route path="/notes" element={<Notes />} />
        <Route path="/settings" element={<Settings />} />
      </Route>

      <Route
        path="/"
        element={<Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />}
      />
      <Route
        path="*"
        element={<Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />}
      />
    </Routes>
  );
}
