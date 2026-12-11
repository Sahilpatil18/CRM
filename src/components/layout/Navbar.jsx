import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import BrandLogo from '../common/BrandLogo';
import SearchBar from '../common/SearchBar';
import ThemeToggle from '../common/ThemeToggle';
import { IconBell, IconClock, IconLogout, IconMenu } from '../common/Icons';
import { formatRemainingSession } from '../../utils/formatters';

const MOCK_NOTIFICATIONS = [
  {
    id: 'n1',
    title: 'Follow-up due today',
    detail: 'Meera Krishnan (CloudSpire Systems) requested a pricing call.',
    time: '15m ago',
    unread: true,
  },
  {
    id: 'n2',
    title: 'New inbound lead assigned',
    detail: 'Karanveer Gill submitted an enquiry via Google Ads.',
    time: '1h ago',
    unread: true,
  },
  {
    id: 'n3',
    title: 'Proposal viewed',
    detail: 'Vikramaditya Rao opened the Enterprise CRM proposal.',
    time: '3h ago',
    unread: false,
  },
];

export default function Navbar({ onOpenMobileNav, searchQuery, onSearchChange }) {
  const { user, isAdmin, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState(MOCK_NOTIFICATIONS);
  const [sessionRemaining, setSessionRemaining] = useState(() =>
    formatRemainingSession(user?.expiresAt)
  );
  const notifRef = useRef(null);

  const unreadCount = notifications.filter((n) => n.unread).length;

  useEffect(() => {
    setSessionRemaining(formatRemainingSession(user?.expiresAt));
    const interval = setInterval(() => {
      setSessionRemaining(formatRemainingSession(user?.expiresAt));
    }, 60000);
    return () => clearInterval(interval);
  }, [user?.expiresAt]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleGlobalSearch = (val) => {
    onSearchChange(val);
    if (location.pathname !== '/leads' && val.trim().length > 0) {
      navigate('/leads');
    }
  };

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const handleLogout = () => {
    logout();
    showToast({
      title: 'Signed out',
      message: 'You have been logged out of PulseCRM.',
      type: 'success',
    });
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-line bg-surface-card/95 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3 theme-transition">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="btn-press lg:hidden p-2 rounded-xl border border-line bg-surface-card text-ink-secondary hover:text-ink-primary hover:bg-surface-hover"
        >
          <IconMenu className="w-5 h-5" />
        </button>

        <div className="lg:hidden shrink-0">
          <BrandLogo compact />
        </div>

        <SearchBar
          id="header-global-search"
          value={searchQuery}
          onChange={handleGlobalSearch}
          placeholder="Search leads by name, phone, email, or company..."
          className="hidden md:block w-full max-w-md"
        />
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* 12-hour session indicator */}
        <div
          title={`12-hour active session (${sessionRemaining} remaining)`}
          className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-line bg-surface-muted/60 text-[11px] font-semibold text-ink-secondary"
        >
          <IconClock className="w-3.5 h-3.5 text-brand-accent" />
          <span>12h Session • {sessionRemaining}</span>
        </div>

        <ThemeToggle />

        {/* Notifications dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((o) => !o)}
            aria-label="Notifications"
            aria-expanded={notifOpen}
            className="btn-press relative p-2.5 rounded-xl border border-line bg-surface-card hover:bg-surface-hover text-ink-secondary hover:text-ink-primary shadow-sm"
          >
            <IconBell className="w-[18px] h-[18px]" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-brand-accent ring-2 ring-surface-card" />
            )}
          </button>

          {notifOpen && (
            <div className="animate-scale-pop absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-line bg-surface-card shadow-modal overflow-hidden z-50">
              <div className="flex items-center justify-between px-4 py-3 border-b border-line bg-surface-muted/40">
                <span className="text-sm font-bold text-ink-primary">
                  Notifications {unreadCount > 0 && `(${unreadCount})`}
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="text-xs font-semibold text-brand-primary hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <ul className="divide-y divide-line max-h-72 overflow-y-auto">
                {notifications.map((n) => (
                  <li
                    key={n.id}
                    className={`px-4 py-3 hover:bg-surface-hover transition-colors ${
                      n.unread ? 'bg-brand-secondary/35' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-ink-primary">{n.title}</p>
                      <span className="text-[11px] text-ink-muted shrink-0">{n.time}</span>
                    </div>
                    <p className="text-xs text-ink-secondary mt-1 leading-relaxed">{n.detail}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* User profile (name & role clearly displayed) */}
        <div className="flex items-center gap-2.5 pl-2 border-l border-line">
          <div className="w-9 h-9 rounded-xl bg-brand-secondary text-brand-primary font-bold text-xs flex items-center justify-center border border-[#CFE2F7] dark:border-[#4F83CC]/30">
            {user?.avatarInitials || 'PM'}
          </div>
          <div className="leading-tight hidden sm:block">
            <p className="text-xs font-semibold text-ink-primary truncate max-w-[120px]">
              {user?.name || 'User'}
            </p>
            <span
              className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide ${
                isAdmin
                  ? 'bg-brand-secondary text-brand-primary'
                  : 'bg-brand-accentSoft text-[#1E7C6C] dark:text-[#7CE0CF]'
              }`}
            >
              {user?.role || 'Sales'}
            </span>
          </div>
        </div>

        {/* Logout button */}
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Log out"
          title="Log out"
          className="btn-press inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-line bg-surface-card hover:bg-[#FDF0F0] hover:border-[#F5D0D1] hover:text-[#B83B3E] dark:hover:bg-[#D96B6E]/15 dark:hover:border-[#D96B6E]/35 dark:hover:text-[#F2A4A6] text-xs font-semibold text-ink-secondary shadow-sm"
        >
          <IconLogout className="w-4 h-4" />
          <span className="hidden md:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
