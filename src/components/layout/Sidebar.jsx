import React, { useMemo } from 'react';
import { NavLink } from 'react-router-dom';
import BrandLogo from '../common/BrandLogo';
import { useAuth } from '../../context/AuthContext';
import { useLeads } from '../../context/LeadsContext';
import { categorizeFollowUps } from '../../data/mockFollowUps';
import {
  IconCalendarClock,
  IconClose,
  IconDashboard,
  IconKanban,
  IconSettings,
  IconStickyNote,
  IconUserPlus,
  IconUsers,
} from '../common/Icons';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: IconDashboard },
  { to: '/leads', label: 'Leads', icon: IconUsers },
  { to: '/pipeline', label: 'Pipeline Board', icon: IconKanban },
  { to: '/follow-ups', label: 'Follow-ups', icon: IconCalendarClock, showBadge: true },
  { to: '/leads/new', label: 'Add Lead', icon: IconUserPlus },
  { to: '/notes', label: 'Notes', icon: IconStickyNote },
  { to: '/settings', label: 'Settings', icon: IconSettings },
];

export default function Sidebar({ mobileOpen, onCloseMobile }) {
  const { user, isAdmin } = useAuth();
  const { leads } = useLeads();

  const followUpBadge = useMemo(() => {
    const scopedLeads = isAdmin
      ? leads
      : leads.filter((lead) => lead.assignedTo === user?.name);
    const buckets = categorizeFollowUps(scopedLeads);
    const total = buckets.overdue.length + buckets.today.length + buckets.upcoming.length;
    return {
      total,
      hasOverdue: buckets.overdue.length > 0,
    };
  }, [leads, isAdmin, user?.name]);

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
              `group flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-brand-primary text-white shadow-soft'
                  : 'text-ink-secondary hover:bg-brand-secondary/70 hover:text-brand-primary'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                      isActive ? 'text-white' : 'text-ink-muted group-hover:text-brand-primary'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>

                {item.showBadge && followUpBadge.total > 0 && (
                  <span
                    aria-label={`${followUpBadge.total} scheduled follow-ups`}
                    className={`inline-flex items-center justify-center min-w-[1.35rem] h-5 px-1.5 rounded-full text-[11px] font-bold transition-colors ${
                      isActive
                        ? 'bg-white/25 text-white'
                        : followUpBadge.hasOverdue
                        ? 'bg-[#FDF0F0] text-[#B83B3E] border border-[#F5D0D1] dark:bg-[#D96B6E]/25 dark:text-[#F6C2C3] dark:border-[#D96B6E]/40'
                        : 'bg-brand-secondary text-brand-primary'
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
