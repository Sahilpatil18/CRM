import React from 'react';

export default function Table({
  caption,
  captionId = 'data-table-caption',
  minWidthClass = 'min-w-[960px]',
  children,
  footer = null,
}) {
  return (
    <div className="rounded-2xl border border-line bg-surface-card shadow-card overflow-hidden theme-transition">
      <div
        tabIndex={0}
        role="region"
        aria-labelledby={captionId}
        className="leads-table-container overflow-x-auto focus:outline-none"
      >
        <table className={`w-full text-left border-collapse ${minWidthClass}`}>
          {caption && (
            <caption id={captionId} className="sr-only">
              {caption}
            </caption>
          )}
          {children}
        </table>
      </div>
      {footer}
    </div>
  );
}
