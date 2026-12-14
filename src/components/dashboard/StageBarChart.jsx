import React, { useState } from 'react';
import { STAGE_CHART_COLORS } from '../../data/mockLeads';
import { formatINR } from '../../utils/formatters';

export default function StageBarChart({ data, onStageClick }) {
  const [hovered, setHovered] = useState(null);

  const maxCount = Math.max(1, ...data.map((d) => d.count));
  const yMax = Math.max(4, Math.ceil(maxCount / 2) * 2);
  const svgWidth = 560;
  const svgHeight = 150;
  const pad = { top: 14, right: 16, bottom: 26, left: 36 };
  const plotW = svgWidth - pad.left - pad.right;
  const plotH = svgHeight - pad.top - pad.bottom;
  const step = plotW / Math.max(1, data.length);
  const barWidth = Math.min(44, step * 0.56);

  const ticks = [0, Math.round(yMax / 2), yMax];

  return (
    <div className="relative">
      {hovered && (
        <div className="absolute right-2 top-0 z-10 pointer-events-none rounded-xl border border-line bg-surface-card/95 backdrop-blur-sm px-3 py-2 shadow-soft text-xs space-y-0.5">
          <p className="font-bold text-ink-primary">{hovered.stage}</p>
          <p className="text-ink-secondary">
            Leads: <strong className="text-ink-primary">{hovered.count}</strong>
          </p>
          <p className="text-ink-secondary">
            Value: <strong className="text-ink-primary">{formatINR(hovered.totalValue)}</strong>
          </p>
        </div>
      )}

      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Bar chart of leads by stage"
      >
        <defs>
          <filter id="stage-bar-shadow" x="-25%" y="-25%" width="150%" height="175%">
            <feDropShadow
              dx="0"
              dy="2"
              stdDeviation="1.5"
              floodColor="#334155"
              floodOpacity="0.18"
            />
          </filter>
          {data.map((item, index) => (
            <linearGradient
              key={item.stage}
              id={`stage-gradient-${index}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop
                offset="0%"
                stopColor={STAGE_CHART_COLORS[item.stage] || '#4F83CC'}
                stopOpacity="0.82"
              />
              <stop
                offset="100%"
                stopColor={STAGE_CHART_COLORS[item.stage] || '#4F83CC'}
              />
            </linearGradient>
          ))}
        </defs>
        {ticks.map((tick) => {
          const y = pad.top + plotH - (tick / yMax) * plotH;
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={svgWidth - pad.right}
                y1={y}
                y2={y}
                stroke="var(--color-border)"
                strokeDasharray="4 4"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--color-text-muted)"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {data.map((item, index) => {
          const x = pad.left + index * step + (step - barWidth) / 2;
          const barHeight = item.count === 0 ? 0 : Math.max(6, (item.count / yMax) * plotH);
          const y = pad.top + plotH - barHeight;
          const isActive = hovered?.stage === item.stage;

          return (
            <g
              key={item.stage}
              onClick={() => onStageClick && onStageClick(item.stage)}
              onMouseEnter={() => setHovered(item)}
              onMouseLeave={() => setHovered(null)}
              className="cursor-pointer group"
            >
              <rect
                x={pad.left + index * step}
                y={pad.top}
                width={step}
                height={plotH + pad.bottom}
                fill="transparent"
              />
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx="6"
                ry="6"
                fill={`url(#stage-gradient-${index})`}
                filter="url(#stage-bar-shadow)"
                opacity={hovered && !isActive ? 0.65 : 1}
                className="transition-all duration-200"
              />
              {item.count > 0 && (
                <text
                  x={x + barWidth / 2}
                  y={y - 6}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="var(--color-text)"
                >
                  {item.count}
                </text>
              )}
              <text
                x={x + barWidth / 2}
                y={pad.top + plotH + 22}
                textAnchor="middle"
                fontSize="11.5"
                fontWeight={isActive ? '700' : '500'}
                fill={isActive ? 'var(--color-primary)' : 'var(--color-text-secondary)'}
              >
                {item.stage}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
