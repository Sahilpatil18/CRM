import React, { forwardRef } from 'react';
import { IconAlertCircle } from './Icons';

const Dropdown = forwardRef(function Dropdown(
  {
    id,
    label,
    required = false,
    error = '',
    options = [],
    placeholder = '',
    className = '',
    wrapperClassName = '',
    labelClassName = 'block text-xs font-semibold text-ink-primary mb-1.5',
    children,
    ...props
  },
  ref
) {
  const hasError = Boolean(error);

  return (
    <div className={wrapperClassName}>
      {label && (
        <label htmlFor={id} className={labelClassName}>
          {label}{' '}
          {required && (
            <span className="text-[#C94A4A]" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <select
        ref={ref}
        id={id}
        aria-invalid={hasError}
        aria-describedby={hasError ? `${id}-error` : undefined}
        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm bg-surface-card text-ink-primary focus:outline-none focus:ring-2 ${
          hasError
            ? 'border-[#D95357] focus:border-[#D95357] focus:ring-[#D95357]/20'
            : 'border-line-strong focus:border-brand-primary focus:ring-[#4F83CC]/20'
        } ${className}`}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {children ||
          options.map((opt) => {
            const value = typeof opt === 'object' ? opt.value : opt;
            const text = typeof opt === 'object' ? opt.label : opt;
            return (
              <option key={value} value={value}>
                {text}
              </option>
            );
          })}
      </select>
      {hasError && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#C03A3E] dark:text-[#F2A4A6]"
        >
          <IconAlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
});

export default Dropdown;
