import React from 'react';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import PageHeader from '../components/common/PageHeader';
import { IconClock, IconMoon, IconSun } from '../components/common/Icons';
import { useActivity } from '../context/ActivityContext';
import { MOCK_USERS, useAuth } from '../context/AuthContext';
import { useLeads } from '../context/LeadsContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { formatDateTimeParts, formatRemainingSession } from '../utils/formatters';

export default function Settings() {
  const { user, switchRole } = useAuth();
  const { theme, setTheme } = useTheme();
  const { resetLeads } = useLeads();
  const { resetActivities } = useActivity();
  const { showToast } = useToast();

  const loginParts = formatDateTimeParts(user?.loggedInAt);
  const expiresParts = formatDateTimeParts(user?.expiresAt);
  const remaining = formatRemainingSession(user?.expiresAt);

  const handleRoleSwitch = (nextRole) => {
    const result = switchRole(nextRole);
    if (result && result.ok === false) {
      showToast({
        title: 'Role controlled by account',
        message: result.message || 'Sign in with an Admin or Sales account to switch roles.',
        type: 'error',
      });
      return;
    }
    showToast({
      title: `Switched to ${nextRole} role`,
      message: `Now viewing workspace as ${MOCK_USERS[nextRole].name}.`,
      type: 'success',
    });
  };

  const handleResetMockData = async () => {
    await resetLeads();
    resetActivities();
    showToast({
      title: 'Workspace refreshed',
      message: 'Leads and activity timelines have been reloaded from the server.',
      type: 'success',
    });
  };

  return (
    <div className="animate-fade-in max-w-3xl mx-auto space-y-6">
      <PageHeader
        title="Settings"
        subtitle="Customize your workspace appearance, inspect session status, and test role-based CRM permissions."
      />

      {/* 12-Hour Session Overview */}
      <Card className="p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-accentSoft text-[#1E7C6C] dark:text-[#7CE0CF] flex items-center justify-center">
              <IconClock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-ink-primary">Active Session (12-Hour Policy)</h2>
              <p className="text-xs text-ink-secondary">
                Signed in as {user?.name} ({user?.role})
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-brand-secondary text-brand-primary">
            {remaining} left
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
          <div className="p-3 rounded-xl border border-line bg-surface-muted/40">
            <span className="text-ink-muted block">Signed In</span>
            <strong className="text-ink-primary mt-0.5 block">
              {loginParts.date} • {loginParts.time}
            </strong>
          </div>
          <div className="p-3 rounded-xl border border-line bg-surface-muted/40">
            <span className="text-ink-muted block">Session Expires (12h)</span>
            <strong className="text-ink-primary mt-0.5 block">
              {expiresParts.date} • {expiresParts.time}
            </strong>
          </div>
        </div>
      </Card>

      {/* Theme Preferences */}
      <Card className="p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-ink-primary">Appearance</h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Light theme is enabled by default. Choose the soft grey-blue dark theme anytime.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTheme('light')}
            aria-pressed={theme === 'light'}
            className={`btn-press flex items-center gap-3 p-4 rounded-xl border text-left transition-all ${
              theme === 'light'
                ? 'border-brand-primary bg-brand-secondary/50 ring-2 ring-[#4F83CC]/20'
                : 'border-line bg-surface-bg/50 hover:bg-surface-hover'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-white border border-line flex items-center justify-center text-brand-primary shadow-sm">
              <IconSun className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-ink-primary">Light Theme</p>
              <p className="text-xs text-ink-secondary">Clean sky-tinted workspace</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('dark')}
            aria-pressed={theme === 'dark'}
            className={`btn-press flex items-center gap-3 p-4 rounded-xl border text-left transition-all ${
              theme === 'dark'
                ? 'border-brand-primary bg-brand-secondary/50 ring-2 ring-[#4F83CC]/20'
                : 'border-line bg-surface-bg/50 hover:bg-surface-hover'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-[#243040] border border-[#35455b] flex items-center justify-center text-[#F4C47D] shadow-sm">
              <IconMoon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-ink-primary">Soft Dark Theme</p>
              <p className="text-xs text-ink-secondary">Low-glare slate blue-grey</p>
            </div>
          </button>
        </div>
      </Card>

      {/* Role Switcher */}
      <Card className="p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-ink-primary">Mock Role Simulator</h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Preview how Admin and Sales roles experience Dashboard, Leads, Pipeline, CSV export, and delete controls.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {['Admin', 'Sales'].map((roleKey) => {
            const profile = MOCK_USERS[roleKey];
            const active = user?.role === roleKey;
            return (
              <button
                key={roleKey}
                type="button"
                onClick={() => handleRoleSwitch(roleKey)}
                aria-pressed={active}
                className={`btn-press p-4 rounded-xl border text-left transition-all ${
                  active
                    ? 'border-brand-primary bg-brand-secondary/50 ring-2 ring-[#4F83CC]/20'
                    : 'border-line bg-surface-bg/50 hover:bg-surface-hover'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-ink-primary">{roleKey} Role</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      active
                        ? 'bg-brand-primary text-white'
                        : 'bg-surface-muted text-ink-secondary'
                    }`}
                  >
                    {active ? 'Active' : 'Switch'}
                  </span>
                </div>
                <p className="text-xs font-medium text-ink-secondary mt-1">
                  {profile.name} • {profile.title}
                </p>
                <p className="text-[11px] text-ink-muted mt-1.5">
                  {roleKey === 'Admin'
                    ? 'Views all leads, Assigned To filter, Delete action, and overall stats.'
                    : 'Views assigned leads only; auto-assigned on new leads; Delete hidden.'}
                </p>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Reset Demo State */}
      <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-ink-primary">Mock Data State</h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Restore the initial 26 mock sales leads and activity logs in local React state.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={handleResetMockData}>
          Reset Sample Data
        </Button>
      </Card>
    </div>
  );
}
