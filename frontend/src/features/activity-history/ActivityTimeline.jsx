import { HistoryIcon, StickyNoteIcon, TrendingUpIcon } from '../../components/Icons'
import './ActivityTimeline.css'

function formatActivityMessage(activity) {
  const actor = activity.user || 'Admin'
  const desc = activity.description || ''

  if (activity.action === 'Lead Field Updated') {
    return `${actor} ${desc.replace(/^(.+?) changed from/, 'changed $1 from').replace(/\.$/, '')}`
  }
  if (activity.action === 'Stage Changed') {
    return `${actor} ${desc.replace('Stage changed', 'changed stage').replace(/\.$/, '')}`
  }
  if (activity.action === 'Note Added') {
    return `${actor} added a note`
  }
  if (activity.action === 'Note Updated') {
    return `${actor} updated a note`
  }
  if (activity.action === 'Note Deleted') {
    return `${actor} deleted a note`
  }
  if (activity.action === 'Lead Created') {
    return `${actor} created this lead`
  }
  return desc ? `${actor}: ${desc}` : actor
}

function getToneClass(action) {
  if (action === 'Lead Created') return 'created'
  if (action === 'Note Added' || action === 'Note Updated' || action === 'Note Deleted') {
    return 'note'
  }
  return 'change'
}

function formatActivityDate(dateValue) {
  if (!dateValue) return '—'
  const parsed = new Date(dateValue)
  if (Number.isNaN(parsed.getTime())) return String(dateValue)
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  })
}

export default function ActivityTimeline({ activities }) {
  const sorted = [...activities].sort((a, b) => Number(b.id) - Number(a.id))

  return (
    <section className="crm-card activity-card">
      <div className="activity-card-header">
        <div className="activity-card-title">
          <HistoryIcon size={16} />
          <h2>Activity</h2>
        </div>
        <span className="activity-count-label">
          {sorted.length} {sorted.length === 1 ? 'event' : 'events'}
        </span>
      </div>

      {sorted.length === 0 ? (
        <div className="activity-empty">No activities available for this lead.</div>
      ) : (
        <ol className="activity-timeline">
          {sorted.map((activity) => {
            const tone = getToneClass(activity.action)
            return (
              <li className="activity-item" key={activity.id}>
                <span className={`activity-icon-dot ${tone}`}>
                  {tone === 'created' ? (
                    '+'
                  ) : tone === 'note' ? (
                    <StickyNoteIcon size={13} />
                  ) : (
                    <TrendingUpIcon size={13} />
                  )}
                </span>
                <p className="activity-message">
                  {formatActivityMessage(activity)}
                  <span className="activity-time">
                    {' '}
                    — {formatActivityDate(activity.date)}
                  </span>
                </p>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
