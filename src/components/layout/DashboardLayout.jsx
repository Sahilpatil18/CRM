import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import Sidebar from './Sidebar';

export default function DashboardLayout() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const { pathname } = useLocation();
  const isDashboard = pathname === '/' || pathname === '/dashboard';

  return (
    <div className="min-h-screen flex bg-surface-bg text-ink-primary theme-transition">
      <Sidebar
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          onOpenMobileNav={() => setMobileNavOpen(true)}
          searchQuery={globalSearch}
          onSearchChange={setGlobalSearch}
        />

        <div className={`flex-1 ${isDashboard ? 'dashboard-main' : ''}`}>
          <main className={`p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto ${isDashboard ? 'lg:py-4' : ''}`}>
            <Outlet context={{ globalSearch, setGlobalSearch }} />
          </main>
        </div>
      </div>
    </div>
  );
}
