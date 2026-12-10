import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ToastContainer from './components/Toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LeadsProvider } from './context/LeadsContext';
import { NotesProvider } from './context/NotesContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import DashboardLayout from './layouts/DashboardLayout';
import AddEditLead from './pages/AddEditLead';
import Dashboard from './pages/Dashboard';
import FollowUps from './pages/FollowUps';
import LeadDetails from './pages/LeadDetails';
import LeadsList from './pages/LeadsList';
import Login from './pages/Login';
import Notes from './pages/Notes';
import Settings from './pages/Settings';

function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function AppRoutes() {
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
        <Route path="/leads" element={<LeadsList />} />
        <Route path="/leads/new" element={<AddEditLead />} />
        <Route path="/leads/edit/:id" element={<AddEditLead />} />
        <Route path="/leads/:id" element={<LeadDetails />} />
        <Route path="/notes" element={<Notes />} />
        <Route path="/follow-ups" element={<FollowUps />} />
        <Route path="/settings" element={<Settings />} />
      </Route>

      <Route
        path="/"
        element={<Navigate to={isAuthenticated ? '/leads' : '/login'} replace />}
      />
      <Route
        path="*"
        element={<Navigate to={isAuthenticated ? '/leads' : '/login'} replace />}
      />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <LeadsProvider>
          <NotesProvider>
            <ToastProvider>
              <BrowserRouter>
                <AppRoutes />
                <ToastContainer />
              </BrowserRouter>
            </ToastProvider>
          </NotesProvider>
        </LeadsProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
