import React, { useState } from 'react';

export default function SourceDonutChart({ data, totalLeads }) {
  const [hovered, setHovered] = useState(null);
  const radius = 64;
  const strokeWidth = 26;
  const circumference = 2 * Math.PI * radius;
  const nonZero = data.filter((item) => item.count > 0);

  const segments = nonZero.reduce((acc, item) => {
    const prevOffset = acc.length > 0 ? acc[acc.length - 1].nextFraction : 0;
    const fraction = totalLeads > 0 ? item.count / totalLeads : 0;
    acc.push({
      ...item,
      dashLength: fraction * circumference,
      dashOffset: -prevOffset * circumference,
      nextFraction: prevOffset + fraction,
    });
    return acc;
  }, []);

  return (
    <div className="relative flex flex-col sm:flex-row items-center gap-4">
      {hovered && (
        <div className="absolute right-0 top-0 z-10 pointer-events-none rounded-xl border border-line bg-surface-card/95 backdrop-blur-sm px-3 py-2 shadow-soft text-xs space-y-0.5">
          <p className="font-bold text-ink-primary">{hovered.source}</p>
          <p className="text-ink-secondary">
            Leads:{' '}
            <strong className="text-ink-primary">
              {hovered.count} ({totalLeads > 0 ? Math.round((hovered.count / totalLeads) * 100) : 0}%)
            </strong>
          </p>
        </div>
      )}

      <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
        <svg
          viewBox="0 0 180 180"
          className="w-full h-full -rotate-90"
          role="img"
          aria-label="Donut chart of leads by source"
        >
          <circle
            cx="90"
            cy="90"
            r={radius}
            fill="transparent"
            stroke="var(--color-muted-surface)"
            strokeWidth={strokeWidth}
          />
          {segments.map((item) => {
            const isHovered = hovered?.source === item.source;
            return (
              <circle
                key={item.source}
                cx="90"
                cy="90"
                r={radius}
                fill="transparent"
                stroke={item.color}
                strokeWidth={isHovered ? strokeWidth + 3 : strokeWidth}
                strokeDasharray={`${item.dashLength} ${circumference}`}
                strokeDashoffset={item.dashOffset}
                opacity={hovered && !isHovered ? 0.55 : 1}
                className="cursor-pointer transition-all duration-200"
                onMouseEnter={() => setHovered(item)}
                onMouseLeave={() => setHovered(null)}
              />
            );
          })}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <strong className="text-2xl font-bold text-ink-primary leading-none">{totalLeads}</strong>
          <span className="text-xs font-medium text-ink-muted mt-1">
            {totalLeads === 1 ? 'Lead' : 'Leads'}
          </span>
        </div>
      </div>

      <ul className="w-full flex-1 space-y-1">
        {data.map((item) => {
          const pct = totalLeads > 0 ? Math.round((item.count / totalLeads) * 100) : 0;
          const isHovered = hovered?.source === item.source;
          return (
            <li
              key={item.source}
              onMouseEnter={() => setHovered(item)}
              onMouseLeave={() => setHovered(null)}
              className={`flex items-center justify-between gap-2 px-2 py-1 rounded-xl text-xs transition-colors cursor-default ${
                isHovered ? 'bg-surface-hover' : ''
              }`}
            >
              <span className="flex items-center gap-2 min-w-0 flex-1">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="font-medium text-ink-primary truncate">{item.source}</span>
              </span>
              <span
                className="w-16 h-1.5 rounded-full bg-[#e2e8f0] dark:bg-[#3B4556] overflow-hidden shrink-0"
                role="progressbar"
                aria-label={`${item.source} share of leads`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
              >
                <span
                  className="block h-full rounded-full"
                  style={{ width: `${pct}%`, backgroundColor: item.color }}
                />
              </span>
              <span className="font-semibold text-ink-secondary shrink-0">
                {item.count}{' '}
                <span className="text-ink-muted font-normal">({pct}%)</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
