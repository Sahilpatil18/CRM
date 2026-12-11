import React, { forwardRef } from 'react';
import { IconAlertCircle } from './Icons';

export const Input = forwardRef(function Input(
  {
    id,
    label,
    required = false,
    error = '',
    helperText = '',
    leftIcon: LeftIcon = null,
    prefix = null,
    rightElement = null,
    className = '',
    wrapperClassName = '',
    ...props
  },
  ref
) {
  const hasError = Boolean(error);
  const paddingLeft = LeftIcon || prefix ? 'pl-10' : 'pl-3.5';
  const paddingRight = rightElement ? 'pr-11' : 'pr-3.5';

  return (
    <div className={wrapperClassName}>
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold text-ink-primary mb-1.5">
          {label}{' '}
          {required && (
            <span className="text-[#C94A4A]" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div className="relative">
        {LeftIcon && (
          <LeftIcon className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        )}
        {prefix && (
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-ink-muted pointer-events-none">
            {prefix}
          </span>
        )}
        <input
          ref={ref}
          id={id}
          aria-invalid={hasError}
          aria-describedby={hasError ? `${id}-error` : helperText ? `${id}-help` : undefined}
          className={`w-full ${paddingLeft} ${paddingRight} py-2.5 rounded-xl border text-sm bg-surface-card text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 ${
            hasError
              ? 'border-[#D95357] focus:border-[#D95357] focus:ring-[#D95357]/20'
              : 'border-line-strong focus:border-brand-primary focus:ring-[#4F83CC]/20'
          } ${className}`}
          {...props}
        />
        {rightElement}
      </div>
      {hasError ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#C03A3E] dark:text-[#F2A4A6]"
        >
          <IconAlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : helperText ? (
        <p id={`${id}-help`} className="mt-1 text-[11px] text-ink-muted">
          {helperText}
        </p>
      ) : null}
    </div>
  );
});

export default Input;
