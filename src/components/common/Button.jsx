import React from 'react';

const VARIANT_CLASSES = {
  primary:
    'bg-brand-primary hover:bg-brand-primaryHover text-white shadow-soft hover:shadow-card border border-transparent',
  secondary:
    'border border-line bg-surface-card hover:bg-surface-hover text-ink-primary shadow-sm',
  accent:
    'bg-brand-accent hover:bg-[#3ca392] text-white shadow-soft border border-transparent',
  danger:
    'bg-[#D95357] hover:bg-[#C14246] text-white shadow-soft border border-transparent',
  ghost:
    'text-ink-secondary hover:text-ink-primary hover:bg-surface-muted border border-transparent',
};

const SIZE_CLASSES = {
  sm: 'px-3 py-1.5 text-xs rounded-xl gap-1.5',
  md: 'px-4 py-2.5 text-sm rounded-xl gap-2',
  lg: 'px-5 py-3 text-sm rounded-xl gap-2',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  disabled = false,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`btn-press inline-flex items-center justify-center font-semibold transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
      } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
