import React from 'react';
import { MOCK_USERS, useAuth } from '../context/AuthContext';
import { useLeads } from '../context/LeadsContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { IconMoon, IconSun } from '../components/Icons';

export default function Settings() {
  const { user, switchRole } = useAuth();
  const { theme, setTheme } = useTheme();
  const { resetLeads } = useLeads();
  const { showToast } = useToast();

  const handleRoleSwitch = (nextRole) => {
    switchRole(nextRole);
    showToast({
      title: `Switched to ${nextRole} role`,
      message: `Now viewing workspace as ${MOCK_USERS[nextRole].name}.`,
      type: 'success',
    });
  };

  const handleResetMockData = () => {
    resetLeads();
    showToast({
      title: 'Mock leads restored',
      message: 'All 26 sample leads have been reset to their initial state.',
      type: 'success',
    });
  };

  return (
    <div className="animate-fade-in max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink-primary">Settings</h1>
        <p className="text-sm text-ink-secondary mt-0.5">
          Customize your workspace appearance and test role-based CRM permissions.
        </p>
      </div>

      {/* Theme Preferences */}
      <section className="rounded-2xl border border-line bg-surface-card p-6 shadow-card space-y-4">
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
      </section>

      {/* Role Switcher */}
      <section className="rounded-2xl border border-line bg-surface-card p-6 shadow-card space-y-4">
        <div>
          <h2 className="text-base font-bold text-ink-primary">Mock Role Simulator</h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Preview how Admin and Sales roles experience leads visibility, filters, and delete actions.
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
                    ? 'Views all leads, Assigned To filter, and Delete action.'
                    : 'Views assigned leads only; Delete action hidden.'}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Reset Demo State */}
      <section className="rounded-2xl border border-line bg-surface-card p-6 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-ink-primary">Mock Data State</h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Restore the initial 26 mock sales leads in local React state.
          </p>
        </div>
        <button
          type="button"
          onClick={handleResetMockData}
          className="btn-press px-4 py-2.5 rounded-xl border border-line bg-surface-card hover:bg-surface-hover text-xs font-semibold text-ink-primary shadow-sm self-start sm:self-auto"
        >
          Reset Sample Leads
        </button>
      </section>
    </div>
  );
}
