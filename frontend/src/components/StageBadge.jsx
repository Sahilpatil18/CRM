export default function StageBadge({ stage, size = 'sm' }) {
  const key = (stage || 'new').toLowerCase()
  return (
    <span className={`stage-badge stage-${key} ${size === 'md' ? 'stage-badge-md' : ''}`}>
      {stage}
    </span>
  )
}
