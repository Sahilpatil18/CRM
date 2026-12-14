import React, { useMemo } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';

import BrandLogo from '../common/BrandLogo';
import {
  IconCalendarClock,
  IconClose,
  IconDashboard,
  IconKanban,
  IconLogout,
  IconSettings,
  IconStickyNote,
  IconUserPlus,
  IconUsers,
} from '../common/Icons';
import { useAuth } from '../../context/AuthContext';
import { useLeads } from '../../context/LeadsContext';
import { useToast } from '../../context/ToastContext';
import { categorizeFollowUps } from '../../data/mockFollowUps';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: IconDashboard },
  { to: '/leads', label: 'Leads', icon: IconUsers },
  { to: '/pipeline', label: 'Pipeline Board', icon: IconKanban },
  {
    to: '/follow-ups',
    label: 'Follow-ups',
    icon: IconCalendarClock,
    showBadge: true,
  },
  { to: '/leads/new', label: 'Add Lead', icon: IconUserPlus },
  { to: '/notes', label: 'Notes', icon: IconStickyNote },
];

export default function Sidebar({ mobileOpen, onCloseMobile }) {
  const { user, isAdmin, logout } = useAuth();
  const { leads } = useLeads();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const followUpCounts = useMemo(() => {
    const categorized = categorizeFollowUps(leads);
    const total =
      categorized.overdue.length +
      categorized.today.length +
      categorized.upcoming.length;

    return {
      total,
      hasOverdue: categorized.overdue.length > 0,
    };
  }, [leads]);

  const followUpBadge = useMemo(
    () => ({
      total: followUpCounts.total,
      hasOverdue: followUpCounts.hasOverdue,
    }),
    [followUpCounts]
  );

  const handleLogout = () => {
    logout();
    showToast({
      title: 'Signed out',
      message: 'You have been logged out of PulseCRM.',
      type: 'success',
    });
    onCloseMobile();
    navigate('/login', { replace: true });
  };

  const renderLinks = () => (
    <nav
      aria-label="Main navigation"
      className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto"
    >
      <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/45">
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
              `group flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-[#6250F5] text-white shadow-soft'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                      isActive
                        ? 'text-white'
                        : 'text-white/55 group-hover:text-white'
                    }`}
                  />
                  <span class="truncate">{item.label}</span>
                </span>

                {item.showBadge && followUpBadge.total > 0 && (
                  <span
                    aria-label={`${followUpBadge.total} scheduled follow-ups`}
                    className={`inline-flex items-center justify-center min-w-[1.35rem] h-5 px-1.5 rounded-full text-[11px] font-bold transition-colors ${
                      isActive
                        ? 'bg-white/25 text-white'
                        : followUpBadge.hasOverdue
                          ? 'bg-rose-400/20 text-rose-100 border border-rose-300/25'
                          : 'bg-white/15 text-white/90'
                    }`}
                  >
                    {followUpBadge.total}
                  </span>
                )}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  const renderFooter = () => (
    <div className="px-3 py-3 border-t border-white/10 space-y-1">
      <NavLink
        to="/settings"
        onClick={onCloseMobile}
        className={({ isActive }) =>
          `group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
            isActive
              ? 'bg-[#6250F5] text-white shadow-soft'
              : 'text-white/75 hover:bg-white/10 hover:text-white'
          }`
        }
      >
        {({ isActive }) => (
          <>
            <IconSettings
              className={`w-[18px] h-[18px] ${
                isActive
                  ? 'text-white'
                  : 'text-white/55 group-hover:text-white'
              }`}
            />
            <span>Settings</span>
          </>
        )}
      </NavLink>

      <button
        type="button"
        onClick={handleLogout}
        className="group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white"
      >
        <IconLogout className="w-[18px] h-[18px] text-white/55 group-hover:text-white" />
        <span>Logout</span>
      </button>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-[#292A5A] bg-[#191A43] theme-transition">
        <div className="h-16 px-5 flex items-center border-b border-white/10">
          <BrandLogo light />
        </div>
        {renderLinks()}
        {renderFooter()}
      </aside>

      <div
        className={`fixed inset-0 z-40 lg:hidden transition-opacity duration-200 ${
          mobileOpen
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileOpen}
      >
        <div
          className="fixed inset-0 bg-slate-900/35 backdrop-blur-[2px]"
          onClick={onCloseMobile}
        />

        <aside
          className={`fixed inset-y-0 left-0 w-72 max-w-[85vw] flex flex-col bg-[#191A43] border-r border-[#292A5A] shadow-modal transform transition-transform duration-250 ease-out ${
            mobileOpen
              ? 'translate-x-0'
              : '-translate-x-full'
          }`}
        >
          <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
            <BrandLogo light />
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="btn-press p-2 rounded-xl text-white/55 hover:text-white hover:bg-white/10"
            >
              <IconClose className="w-4 h-4" />
            </button>
          </div>

          {renderLinks()}
          {renderFooter()}
        </aside>
      </div>
    </>
  );
}