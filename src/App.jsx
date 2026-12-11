import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import ToastContainer from './components/common/Toast';
import { ActivityProvider } from './context/ActivityContext';
import { AuthProvider } from './context/AuthContext';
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
            <NotesProvider>
              <ToastProvider>
                <BrowserRouter>
                  <AppRoutes />
                  <ToastContainer />
                </BrowserRouter>
              </ToastProvider>
            </NotesProvider>
          </LeadsProvider>
        </ActivityProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
