import React from 'react';

export default function BrandLogo({ compact = false, size = 'md', light = false }) {
  const iconSize = size === 'lg' ? 'w-10 h-10 rounded-xl' : 'w-9 h-9 rounded-xl';
  const textSize = size === 'lg' ? 'text-xl' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconSize} flex items-center justify-center bg-gradient-to-br from-[#4F83CC] to-[#48B8A5] text-white shadow-soft shrink-0`}
      >
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 13.5h3.5l2.3-5.5 4.2 9 2.5-5.5H20"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="19.5" cy="11.5" r="1.5" fill="currentColor" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <span className={`${textSize} font-bold tracking-tight ${light ? 'text-white' : 'text-ink-primary'}`}>
            Pulse<span className="text-brand-primary">CRM</span>
          </span>
          <span className={`block text-[10px] font-medium tracking-wider uppercase ${light ? 'text-white/55' : 'text-ink-muted'}`}>
            Sales Workspace
          </span>
        </div>
      )}
    </div>
  );
}
