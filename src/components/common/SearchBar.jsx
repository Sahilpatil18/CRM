import React from 'react';
import { IconClose, IconSearch } from './Icons';

export default function SearchBar({
  value,
  onChange,
  placeholder = 'Search by name, phone, email, or company...',
  id = 'crm-search-input',
  label = 'Search leads',
  className = '',
  onSubmit,
}) {
  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (onSubmit) onSubmit(value);
  };

  return (
    <search className={`block ${className}`}>
      <form onSubmit={handleFormSubmit} role="search" className="relative flex items-center">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <IconSearch className="w-4 h-4 text-ink-muted absolute left-3.5 pointer-events-none" />
        <input
          id={id}
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          enterKeyHint="search"
          spellCheck={false}
          autoComplete="off"
          className="w-full pl-10 pr-9 py-2.5 text-sm rounded-xl border border-[#D9E2F0] dark:border-line bg-surface-card text-ink-primary placeholder:text-ink-muted focus:border-brand-primary focus:ring-2 focus:ring-[#4F83CC]/20 focus:outline-none shadow-sm"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Clear search"
            className="absolute right-2.5 p-1 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-surface-muted"
          >
            <IconClose className="w-3.5 h-3.5" />
          </button>
        )}
      </form>
    </search>
  );
}
