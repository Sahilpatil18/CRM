import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BarChartIcon,
  CalendarPlusIcon,
  PieChartIcon,
  RupeeIcon,
  TrendingUpIcon,
  TrophyIcon,
  UsersIcon
} from '../../components/Icons'
import {
  STAGE_COLORS,
  formatINR,
  getActiveUser,
  getDashboardSummary
} from '../../services/leadStorage'
import './Dashboard.css'

function StageBarChart({ data, onStageClick }) {
  const [hovered, setHovered] = useState(null)

  const maxCount = Math.max(1, ...data.map((d) => d.count))
  const yMax = Math.max(4, Math.ceil(maxCount / 2) * 2)
  const svgWidth = 560
  const svgHeight = 250
  const pad = { top: 18, right: 16, bottom: 34, left: 34 }
  const plotW = svgWidth - pad.left - pad.right
  const plotH = svgHeight - pad.top - pad.bottom
  const step = plotW / data.length
  const barWidth = Math.min(44, step * 0.56)

  const ticks = [0, Math.round(yMax / 2), yMax]

  return (
    <div className="stage-chart-wrap">
      {hovered && (
        <div className="chart-tooltip-box">
          <strong>{hovered.stage}</strong>
          <span>Leads: {hovered.count}</span>
          <span>Value: {formatINR(hovered.totalValue)}</span>
        </div>
      )}

      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="stage-chart-svg"
        role="img"
        aria-label="Bar chart of leads by stage"
      >
        {ticks.map((tick) => {
          const y = pad.top + plotH - (tick / yMax) * plotH
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={svgWidth - pad.right}
                y1={y}
                y2={y}
                stroke="var(--border)"
                strokeDasharray="4 4"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--text-secondary)"
              >
                {tick}
              </text>
            </g>
          )
        })}

        {data.map((item, index) => {
          const x = pad.left + index * step + (step - barWidth) / 2
          const barHeight = item.count === 0 ? 0 : Math.max(4, (item.count / yMax) * plotH)
          const y = pad.top + plotH - barHeight
          const fill = STAGE_COLORS[item.stage] || '#94a3b8'

          return (
            <g
              key={item.stage}
              onClick={() => onStageClick(item.stage)}
              onMouseEnter={() => setHovered(item)}
              onMouseLeave={() => setHovered(null)}
              style={{ cursor: 'pointer' }}
            >
              {/* Invisible full-column hit target so even 0-count stages are easy to click */}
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
                fill={fill}
                className="stage-bar-rect"
              />
              {item.count > 0 && (
                <text
                  x={x + barWidth / 2}
                  y={y - 6}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill="var(--text)"
                >
                  {item.count}
                </text>
              )}
              <text
                x={x + barWidth / 2}
                y={pad.top + plotH + 20}
                textAnchor="middle"
                fontSize="12"
                fill="var(--text-secondary)"
              >
                {item.stage}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function SourceDonutChart({ data, totalLeads }) {
  const [hovered, setHovered] = useState(null)
  const radius = 66
  const strokeWidth = 28
  const circumference = 2 * Math.PI * radius
  const nonZero = data.filter((item) => item.count > 0)

  const segments = nonZero.reduce((acc, item) => {
    const prevOffset = acc.length > 0 ? acc[acc.length - 1].nextFraction : 0
    const fraction = totalLeads > 0 ? item.count / totalLeads : 0
    acc.push({
      ...item,
      dashLength: fraction * circumference,
      dashOffset: -prevOffset * circumference,
      nextFraction: prevOffset + fraction
    })
    return acc
  }, [])

  return (
    <div className="source-chart-body">
      {hovered && (
        <div className="chart-tooltip-box">
          <strong>{hovered.source}</strong>
          <span>
            Leads: {hovered.count} (
            {totalLeads > 0 ? Math.round((hovered.count / totalLeads) * 100) : 0}%)
          </span>
        </div>
      )}

      <div className="donut-wrap">
        <svg viewBox="0 0 180 180" className="donut-svg" role="img" aria-label="Donut chart of leads by source">
          <circle
            cx="90"
            cy="90"
            r={radius}
            fill="transparent"
            stroke="var(--surface-muted)"
            strokeWidth={strokeWidth}
          />
          {segments.map((item) => (
            <circle
              key={item.source}
              cx="90"
              cy="90"
              r={radius}
              fill="transparent"
              stroke={item.color}
              strokeWidth={strokeWidth}
              strokeDasharray={`${item.dashLength} ${circumference}`}
              strokeDashoffset={item.dashOffset}
              className="donut-segment"
              onMouseEnter={() => setHovered(item)}
              onMouseLeave={() => setHovered(null)}
            />
          ))}
        </svg>

        <div className="donut-center-label">
          <strong>{totalLeads}</strong>
          <span>{totalLeads === 1 ? 'Lead' : 'Leads'}</span>
        </div>
      </div>

      <ul className="source-legend">
        {data.map((item) => (
          <li
            key={item.source}
            className="source-legend-item"
            onMouseEnter={() => setHovered(item)}
            onMouseLeave={() => setHovered(null)}
          >
            <span className="source-legend-left">
              <span className="source-dot" style={{ backgroundColor: item.color }} />
              <span>{item.source}</span>
            </span>
            <span className="source-legend-count">{item.count}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [activeUser, setActiveUserState] = useState(() => getActiveUser())
  const [summary, setSummary] = useState(() => getDashboardSummary(getActiveUser()))

  useEffect(() => {
    const refresh = () => {
      const current = getActiveUser()
      setActiveUserState(current)
      setSummary(getDashboardSummary(current))
    }

    window.addEventListener('crm-leads-updated', refresh)
    window.addEventListener('crm-user-updated', refresh)
    window.addEventListener('storage', refresh)

    return () => {
      window.removeEventListener('crm-leads-updated', refresh)
      window.removeEventListener('crm-user-updated', refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])

  const monthLabel = new Date().toLocaleString('en-US', {
    month: 'long',
    year: 'numeric'
  })

  const kpiCards = [
    {
      title: 'Total Leads',
      value: summary.totalLeads,
      icon: UsersIcon,
      tone: 'sky'
    },
    {
      title: 'New This Month',
      value: summary.newThisMonth,
      icon: CalendarPlusIcon,
      tone: 'violet'
    },
    {
      title: 'Won Leads',
      value: summary.wonLeads,
      icon: TrophyIcon,
      tone: 'emerald'
    },
    {
      title: 'Conversion Rate',
      value: `${summary.conversionRate}%`,
      subtitle: `${summary.wonLeads} won / ${summary.wonLeads + summary.lostLeads} closed`,
      icon: TrendingUpIcon,
      tone: 'amber'
    },
    {
      title: 'Open Pipeline Value',
      value: formatINR(summary.openPipelineValue),
      subtitle: 'Excludes Won & Lost',
      icon: RupeeIcon,
      tone: 'indigo'
    }
  ]

  const handleStageBarClick = (stage) => {
    navigate(`/leads?stage=${encodeURIComponent(stage)}`)
  }

  return (
    <div className="dashboard-page">
      <div className="dashboard-header">
        <h1>Dashboard</h1>
        <p>
          {activeUser?.role === 'admin'
            ? `Overall CRM performance • ${monthLabel}`
            : `Your sales performance (${activeUser?.name}) • ${monthLabel}`}
        </p>
      </div>

      {/* 5 KPI Statistic Cards */}
      <section className="kpi-grid">
        {kpiCards.map((card) => {
          const Icon = card.icon
          return (
            <div key={card.title} className="crm-card kpi-card">
              <div className="kpi-card-top">
                <p className="kpi-title">{card.title}</p>
                <span className={`kpi-icon-badge ${card.tone}`}>
                  <Icon size={17} />
                </span>
              </div>
              <p className="kpi-value">{card.value}</p>
              {card.subtitle && <p className="kpi-subtitle">{card.subtitle}</p>}
            </div>
          )
        })}
      </section>

      {/* Charts */}
      <section className="charts-grid">
        <div className="crm-card chart-card chart-card-stage">
          <div className="chart-card-header">
            <div className="chart-card-title">
              <BarChartIcon size={17} />
              <h2>Leads by Stage</h2>
            </div>
            <span className="chart-hint">Click a bar to view matching leads</span>
          </div>

          {summary.totalLeads === 0 ? (
            <div className="chart-empty-state">
              <BarChartIcon size={28} />
              <p>No leads yet</p>
              <small>Stage counts will appear here once leads are added.</small>
            </div>
          ) : (
            <StageBarChart
              data={summary.leadsByStage}
              onStageClick={handleStageBarClick}
            />
          )}
        </div>

        <div className="crm-card chart-card chart-card-source">
          <div className="chart-card-header">
            <div className="chart-card-title">
              <PieChartIcon size={17} />
              <h2>Leads by Source</h2>
            </div>
          </div>

          {summary.totalLeads === 0 ? (
            <div className="chart-empty-state">
              <PieChartIcon size={28} />
              <p>No source data yet</p>
              <small>Lead sources will display here when leads exist.</small>
            </div>
          ) : (
            <SourceDonutChart
              data={summary.leadsBySource}
              totalLeads={summary.totalLeads}
            />
          )}
        </div>
      </section>
    </div>
  )
}
