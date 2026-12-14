import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import ToastContainer from './components/common/Toast';
import { ActivityProvider } from './context/ActivityContext';
import { AuthProvider } from './context/AuthContext';
import { FollowUpsProvider } from './context/FollowUpsContext';
import { LeadsProvider } from './context/LeadsContext';
import { NotesProvider } from './context/NotesContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import AppRoutes from './routes/AppRoutes';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ActivityProvider>
          <LeadsProvider>
            <FollowUpsProvider>
              <NotesProvider>
                <ToastProvider>
                  <BrowserRouter>
                    <AppRoutes />
                    <ToastContainer />
                  </BrowserRouter>
                </ToastProvider>
              </NotesProvider>
            </FollowUpsProvider>
          </LeadsProvider>
        </ActivityProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
