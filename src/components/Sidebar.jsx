import React from 'react';
import { NavLink } from 'react-router-dom';
import BrandLogo from './BrandLogo';
import { useAuth } from '../context/AuthContext';
import {
  IconClose,
  IconDashboard,
  IconSettings,
  IconUserPlus,
  IconUsers,
} from './Icons';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: IconDashboard },
  { to: '/leads', label: 'Leads', icon: IconUsers },
  { to: '/leads/new', label: 'Add Lead', icon: IconUserPlus },
  { to: '/settings', label: 'Settings', icon: IconSettings },
];

export default function Sidebar({ mobileOpen, onCloseMobile }) {
  const { user, isAdmin } = useAuth();

  const renderLinks = () => (
    <nav aria-label="Main navigation" className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
      <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
        Workspace
      </p>
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/leads'}
            onClick={onCloseMobile}
            className={({ isActive }) =>
              `group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-brand-primary text-white shadow-soft'
                  : 'text-ink-secondary hover:bg-brand-secondary/70 hover:text-brand-primary'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                    isActive ? 'text-white' : 'text-ink-muted group-hover:text-brand-primary'
                  }`}
                />
                <span>{item.label}</span>
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  const renderRoleCard = () => (
    <div className="p-4 m-3 rounded-2xl border border-line bg-surface-muted/60">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-ink-primary">Access Level</span>
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
            isAdmin
              ? 'bg-brand-secondary text-brand-primary'
              : 'bg-brand-accentSoft text-[#1E7C6C] dark:text-[#7CE0CF]'
          }`}
        >
          {user?.role || 'Sales'}
        </span>
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-ink-secondary">
        {isAdmin
          ? 'Full visibility across all pipeline leads, rep filters, and delete controls.'
          : 'Viewing your assigned enquiries. Add and update leads at any stage.'}
      </p>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-line bg-surface-card theme-transition">
        <div className="h-16 px-5 flex items-center border-b border-line">
          <BrandLogo />
        </div>
        {renderLinks()}
        {renderRoleCard()}
      </aside>

      {/* Mobile slide-over navigation drawer */}
      <div
        className={`fixed inset-0 z-40 lg:hidden transition-opacity duration-200 ${
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileOpen}
      >
        <div
          className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px]"
          onClick={onCloseMobile}
        />
        <aside
          className={`fixed inset-y-0 left-0 w-72 max-w-[85vw] flex flex-col bg-surface-card border-r border-line shadow-modal transform transition-transform duration-250 ease-out ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="h-16 px-5 flex items-center justify-between border-b border-line">
            <BrandLogo />
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="btn-press p-2 rounded-xl text-ink-muted hover:text-ink-primary hover:bg-surface-muted"
            >
              <IconClose className="w-4 h-4" />
            </button>
          </div>
          {renderLinks()}
          {renderRoleCard()}
        </aside>
      </div>
    </>
  );
}
