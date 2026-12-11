import { useState } from 'react'
import { AlertIcon, CloseIcon } from './Icons'
import './LostReasonModal.css'

function LostReasonDialog({ leadName, onCancel, onConfirm, isSaving }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = (e) => {
    e.preventDefault()
    const cleaned = reason.trim()
    if (!cleaned) {
      setError('Please enter why this lead was lost.')
      return
    }
    onConfirm(cleaned)
  }

  return (
    <div
      className="lost-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lost-reason-title"
    >
      <div className="crm-card lost-modal-card">
        <div className="lost-modal-header">
          <div>
            <h2 id="lost-reason-title">Mark Lead as Lost</h2>
            {leadName && (
              <p className="lost-modal-lead-name">
                Lead: <strong>{leadName}</strong>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="lost-modal-close"
            aria-label="Close modal"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="lost-modal-form">
          <div>
            <label htmlFor="lost-reason-input" className="lost-modal-label">
              Lost reason <span className="lost-modal-required">*</span>
            </label>
            <textarea
              id="lost-reason-input"
              rows={3}
              autoFocus
              value={reason}
              onChange={(e) => {
                setReason(e.target.value)
                if (error) setError('')
              }}
              placeholder="e.g. Price too high, chose competitor, no response..."
              className="input-field"
            />
            {error && (
              <p className="lost-modal-error">
                <AlertIcon size={14} />
                <span>{error}</span>
              </p>
            )}
          </div>

          <div className="lost-modal-actions">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSaving}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={isSaving} className="btn-danger">
              {isSaving ? 'Saving...' : 'Confirm Lost'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/**
 * Reusable modal shared by Lead Detail and Lead Board
 * whenever a lead is moved to the "Lost" stage.
 */
export default function LostReasonModal({
  isOpen,
  leadName,
  onCancel,
  onConfirm,
  isSaving = false
}) {
  if (!isOpen) return null
  return (
    <LostReasonDialog
      leadName={leadName}
      onCancel={onCancel}
      onConfirm={onConfirm}
      isSaving={isSaving}
    />
  )
}
