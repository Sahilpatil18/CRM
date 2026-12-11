import React from 'react';

export default function Card({ children, className = '', as: Component = 'section', ...props }) {
  return (
    <Component
      className={`rounded-2xl border border-line bg-surface-card shadow-card theme-transition ${className}`}
      {...props}
    >
      {children}
    </Component>
  );
}
