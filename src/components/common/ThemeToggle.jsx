import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import { IconMoon, IconSun } from './Icons';

export default function ThemeToggle({ className = '' }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      aria-pressed={isDark}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className={`btn-press relative inline-flex items-center gap-2 px-2.5 py-2 rounded-xl border border-line bg-surface-card hover:bg-surface-hover text-ink-secondary hover:text-ink-primary shadow-sm ${className}`}
    >
      <span className="relative w-5 h-5 flex items-center justify-center">
        {isDark ? (
          <IconSun className="w-[18px] h-[18px] text-[#F4C47D]" />
        ) : (
          <IconMoon className="w-[18px] h-[18px] text-brand-primary" />
        )}
      </span>
      <span className="hidden sm:inline text-xs font-semibold">
        {isDark ? 'Light' : 'Dark'}
      </span>
    </button>
  );
}
