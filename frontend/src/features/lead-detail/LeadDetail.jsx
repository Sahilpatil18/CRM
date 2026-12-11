import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeftIcon,
  BuildingIcon,
  CalendarIcon,
  MailIcon,
  PhoneIcon,
  StickyNoteIcon,
  UserIcon
} from '../../components/Icons'
import LostReasonModal from '../../components/LostReasonModal'
import StageBadge from '../../components/StageBadge'
import mockLead from '../../data/mockLead'
import {
  STAGES,
  createUniqueId,
  formatDisplayDate,
  formatINR,
  getActiveUser,
  getActivitiesForLead,
  isOverdueLead,
  saveActivitiesForLead,
  saveLead
} from '../../services/leadStorage'
import ActivityTimeline from '../activity-history/ActivityTimeline'
import './LeadDetail.css'

function LeadDetail({ lead = mockLead }) {
  const leadId = lead.id

  const storageKeys = {
    activities: `lead-activities-${leadId}`,
    notes: `lead-notes-${leadId}`,
    details: `lead-details-${leadId}`,
    stage: `lead-stage-${leadId}`,
    lostReason: `lead-lost-reason-${leadId}`
  }

  const getSavedItem = (key, oldKey) => {
    const saved = localStorage.getItem(key)
    if (saved !== null) return saved
    if (leadId === 1 && oldKey) {
      return localStorage.getItem(oldKey)
    }
    return null
  }

  const [isEditing, setIsEditing] = useState(false)
  const [showLostModal, setShowLostModal] = useState(false)

  // Activity History - synchronized with leadStorage so Board drags also appear here
  const [activities, setActivities] = useState(() =>
    getActivitiesForLead(leadId, lead.stage)
  )

  const recordActivity = (action, description) => {
    const actor = getActiveUser()?.name || 'Admin'
    const newActivity = {
      id: createUniqueId(),
      action,
      description,
      user: actor,
      date: new Date().toISOString()
    }

    setActivities((prevActivities) => [newActivity, ...prevActivities])
  }

  // Notes state - Load saved notes
  const [noteText, setNoteText] = useState('')
  const [notes, setNotes] = useState(() => {
    const savedNotes = getSavedItem(storageKeys.notes, 'lead-notes')
    return savedNotes ? JSON.parse(savedNotes) : []
  })
  const [editingNoteId, setEditingNoteId] = useState(null)

  useEffect(() => {
    localStorage.setItem(storageKeys.notes, JSON.stringify(notes))
  }, [notes, storageKeys.notes])

  useEffect(() => {
    saveActivitiesForLead(leadId, activities)
  }, [activities, leadId])

  // Load saved lead details or use selected lead data
  const [leadData, setLeadData] = useState(() => {
    const savedLead = getSavedItem(storageKeys.details, 'lead-details')
    return savedLead ? { ...lead, ...JSON.parse(savedLead) } : lead
  })

  const [stage, setStage] = useState(() => {
    return getSavedItem(storageKeys.stage, 'lead-stage') || leadData.stage
  })

  const [lostReason, setLostReason] = useState(() => {
    const savedReason = getSavedItem(storageKeys.lostReason, 'lead-lost-reason')
    return savedReason !== null ? savedReason : leadData.lost_reason || ''
  })

  const [formData, setFormData] = useState({
    name: leadData.name,
    email: leadData.email,
    phone: leadData.phone,
    company: leadData.company,
    source: leadData.source,
    expected_value: leadData.expected_value,
    follow_up_date: leadData.follow_up_date,
    assigned_to: leadData.assigned_to
  })

  // Listen for stage changes made from Lead Board
  useEffect(() => {
    const syncFromBoard = () => {
      const updatedStage = localStorage.getItem(storageKeys.stage)
      const updatedReason = localStorage.getItem(storageKeys.lostReason)
      if (updatedStage) setStage(updatedStage)
      if (updatedReason !== null) setLostReason(updatedReason)
      setActivities(getActivitiesForLead(leadId, lead.stage))
    }

    window.addEventListener('crm-leads-updated', syncFromBoard)
    return () => window.removeEventListener('crm-leads-updated', syncFromBoard)
  }, [leadId, lead.stage, storageKeys.stage, storageKeys.lostReason])

  const commitStageChange = (newStage, reason = '') => {
    const previousStage = stage
    if (previousStage === newStage && reason === lostReason) return

    setStage(newStage)
    setLostReason(reason)

    saveLead({
      ...leadData,
      stage: newStage,
      lost_reason: newStage === 'Lost' ? reason : ''
    })

    localStorage.setItem(storageKeys.stage, newStage)
    localStorage.setItem(storageKeys.lostReason, reason)

    recordActivity(
      'Stage Changed',
      `Stage changed from ${previousStage} to ${newStage}.`
    )
  }

  const handleStageChange = (newStage) => {
    if (newStage === stage) return
    if (newStage === 'Lost') {
      setShowLostModal(true)
      return
    }
    commitStageChange(newStage, '')
  }

  const handleConfirmLost = (reason) => {
    commitStageChange('Lost', reason)
    setShowLostModal(false)
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target
    setFormData((prevData) => ({
      ...prevData,
      [name]: value
    }))
  }

  const handleSave = (e) => {
    e.preventDefault()

    const updatedLead = {
      ...leadData,
      ...formData,
      expected_value: Number(formData.expected_value)
    }

    const fieldLabels = {
      name: 'Name',
      email: 'Email',
      phone: 'Phone',
      company: 'Company',
      source: 'Lead Source',
      expected_value: 'Expected Value',
      follow_up_date: 'Follow-up Date',
      assigned_to: 'Assigned To'
    }

    Object.keys(fieldLabels).forEach((field) => {
      const oldValue = leadData[field] ?? ''
      const newValue = updatedLead[field] ?? ''

      if (String(oldValue) !== String(newValue)) {
        const displayOldValue =
          field === 'expected_value'
            ? `₹${Number(oldValue).toLocaleString('en-IN')}`
            : oldValue || 'Empty'

        const displayNewValue =
          field === 'expected_value'
            ? `₹${Number(newValue).toLocaleString('en-IN')}`
            : newValue || 'Empty'

        recordActivity(
          'Lead Field Updated',
          `${fieldLabels[field]} changed from ${displayOldValue} to ${displayNewValue}.`
        )
      }
    })

    setLeadData(updatedLead)

    saveLead({
      ...updatedLead,
      stage,
      lost_reason: lostReason
    })

    localStorage.setItem(storageKeys.details, JSON.stringify(updatedLead))
    setIsEditing(false)
  }

  const handleCancel = () => {
    setFormData({
      name: leadData.name,
      email: leadData.email,
      phone: leadData.phone,
      company: leadData.company,
      source: leadData.source,
      expected_value: leadData.expected_value,
      follow_up_date: leadData.follow_up_date,
      assigned_to: leadData.assigned_to
    })
    setIsEditing(false)
  }

  // Notes handlers (preserving existing Add, Edit, Delete features)
  const handleAddNote = () => {
    if (noteText.trim() === '') return

    const actor = getActiveUser()?.name || 'Admin'
    const newNote = {
      id: createUniqueId(),
      author: actor,
      text: noteText.trim(),
      date: new Date().toLocaleString()
    }

    setNotes((prevNotes) => [newNote, ...prevNotes])
    recordActivity('Note Added', 'A new note was added to this lead.')
    setNoteText('')
  }

  const handleEditNote = (note) => {
    setEditingNoteId(note.id)
    setNoteText(note.text)
  }

  const handleSaveNote = (noteId) => {
    if (noteText.trim() === '') return

    setNotes((prevNotes) =>
      prevNotes.map((note) =>
        note.id === noteId ? { ...note, text: noteText.trim() } : note
      )
    )

    recordActivity('Note Updated', 'An existing note was updated.')
    setEditingNoteId(null)
    setNoteText('')
  }

  const handleCancelNote = () => {
    setEditingNoteId(null)
    setNoteText('')
  }

  const handleDeleteNote = (noteId) => {
    setNotes((prevNotes) => prevNotes.filter((note) => note.id !== noteId))
    recordActivity('Note Deleted', 'An existing note was deleted.')
  }

  const overdue = isOverdueLead({ ...leadData, stage })

  return (
    <div className="lead-detail-container">
      {/* Top Action Bar */}
      <div className="lead-detail-topbar">
        <div className="lead-detail-nav-group">
          <Link to="/leads" className="btn-secondary lead-detail-nav-btn">
            <ArrowLeftIcon size={14} />
            <span>Leads</span>
          </Link>
          <Link to="/lead-board" className="btn-secondary lead-detail-nav-btn">
            Board
          </Link>
        </div>

        {!isEditing && (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setIsEditing(true)}
          >
            Edit
          </button>
        )}
      </div>

      {/* Main Lead Card */}
      <section className="crm-card lead-info-section">
        <div className="lead-card-header">
          <div>
            <div className="lead-title-row">
              <h1>{leadData.name}</h1>
              <StageBadge stage={stage} size="md" />
            </div>
            {leadData.company && (
              <p className="lead-company-sub">
                <BuildingIcon size={15} />
                <span>{leadData.company}</span>
              </p>
            )}
          </div>

          <div className="stage-control-wrap">
            <label htmlFor="detail-stage-select">Stage (saves immediately)</label>
            <select
              id="detail-stage-select"
              value={stage}
              onChange={(e) => handleStageChange(e.target.value)}
              aria-label="Change lead stage"
              className="input-field stage-control-select"
            >
              {STAGES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        </div>

        {isEditing ? (
          <form onSubmit={handleSave}>
            <div className="lead-info-grid">
              <div>
                <label className="lead-field-label">Name</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  className="input-field"
                  required
                />
              </div>

              <div>
                <label className="lead-field-label">Email</label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  className="input-field"
                  required
                />
              </div>

              <div>
                <label className="lead-field-label">Phone</label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleInputChange}
                  className="input-field"
                  required
                />
              </div>

              <div>
                <label className="lead-field-label">Company</label>
                <input
                  type="text"
                  name="company"
                  value={formData.company}
                  onChange={handleInputChange}
                  className="input-field"
                />
              </div>

              <div>
                <label className="lead-field-label">Lead Source</label>
                <input
                  type="text"
                  name="source"
                  value={formData.source}
                  onChange={handleInputChange}
                  className="input-field"
                />
              </div>

              <div>
                <label className="lead-field-label">Expected Value (INR)</label>
                <input
                  type="number"
                  name="expected_value"
                  value={formData.expected_value}
                  onChange={handleInputChange}
                  className="input-field"
                  min="0"
                />
              </div>

              <div>
                <label className="lead-field-label">Follow-up Date</label>
                <input
                  type="date"
                  name="follow_up_date"
                  value={formData.follow_up_date || ''}
                  onChange={handleInputChange}
                  className="input-field"
                />
              </div>

              <div>
                <label className="lead-field-label">Assigned To</label>
                <input
                  type="text"
                  name="assigned_to"
                  value={formData.assigned_to}
                  onChange={handleInputChange}
                  className="input-field"
                />
              </div>

              <div>
                <span className="lead-field-label">Created By</span>
                <p className="lead-field-value">{leadData.created_by}</p>
              </div>
            </div>

            <div className="edit-actions">
              <button type="button" className="btn-secondary" onClick={handleCancel}>
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Save changes
              </button>
            </div>
          </form>
        ) : (
          <div className="lead-info-grid">
            <div>
              <span className="lead-field-label">Phone</span>
              <a href={`tel:${leadData.phone}`} className="lead-field-link">
                <PhoneIcon size={14} />
                <span>{leadData.phone}</span>
              </a>
            </div>

            <div>
              <span className="lead-field-label">Email</span>
              <a href={`mailto:${leadData.email}`} className="lead-field-link">
                <MailIcon size={14} />
                <span>{leadData.email}</span>
              </a>
            </div>

            <div>
              <span className="lead-field-label">Lead Source</span>
              <p className="lead-field-value">{leadData.source || '—'}</p>
            </div>

            <div>
              <span className="lead-field-label">Expected Value</span>
              <p className="lead-field-value strong">{formatINR(leadData.expected_value)}</p>
            </div>

            <div>
              <span className="lead-field-label">Follow-up Date</span>
              <p className={`lead-field-value ${overdue ? 'overdue' : ''}`}>
                <CalendarIcon size={14} />
                <span>
                  {formatDisplayDate(leadData.follow_up_date)}
                  {overdue ? ' (Overdue)' : ''}
                </span>
              </p>
            </div>

            <div>
              <span className="lead-field-label">Assigned To</span>
              <p className="lead-field-value">
                <UserIcon size={14} />
                <span>{leadData.assigned_to || 'Unassigned'}</span>
              </p>
            </div>

            <div>
              <span className="lead-field-label">Created By</span>
              <p className="lead-field-value">{leadData.created_by || 'Admin'}</p>
            </div>

            <div>
              <span className="lead-field-label">Created Date</span>
              <p className="lead-field-value">{formatDisplayDate(leadData.created_at)}</p>
            </div>
          </div>
        )}

        {stage === 'Lost' && lostReason && (
          <div className="lost-reason-box">
            <label>Lost Reason</label>
            <p>{lostReason}</p>
          </div>
        )}
      </section>

      {/* Notes + Activity History 2-Column Grid */}
      <div className="detail-bottom-grid">
        <section className="crm-card lead-notes-section">
          <div className="notes-card-header">
            <div className="notes-card-title">
              <StickyNoteIcon size={16} />
              <h2>Notes</h2>
            </div>
            <span className="notes-count-label">
              {notes.length} {notes.length === 1 ? 'note' : 'notes'}
            </span>
          </div>

          <div className="add-note">
            <textarea
              rows={2}
              placeholder="Write a call or meeting note..."
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              disabled={editingNoteId !== null}
              className="input-field"
            />
            <div className="add-note-btn-row">
              <button
                type="button"
                onClick={handleAddNote}
                disabled={editingNoteId !== null || !noteText.trim()}
                className="btn-primary"
              >
                Add note
              </button>
            </div>
          </div>

          <div className="notes-list">
            {notes.length === 0 ? (
              <div className="notes-empty">No notes added yet.</div>
            ) : (
              notes.map((note) => (
                <div key={note.id} className="note-item">
                  {editingNoteId === note.id ? (
                    <div className="note-edit-area">
                      <textarea
                        rows={2}
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        className="input-field"
                      />
                      <div className="note-actions">
                        <button
                          type="button"
                          onClick={() => handleSaveNote(note.id)}
                          className="btn-primary"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={handleCancelNote}
                          className="btn-secondary"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="note-item-meta">
                        <strong>{note.author || 'Admin'}</strong>
                        <span>{note.date}</span>
                      </div>
                      <p className="note-item-text">{note.text}</p>
                      <div className="note-actions">
                        <button
                          type="button"
                          onClick={() => handleEditNote(note)}
                          className="note-action-btn"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteNote(note.id)}
                          className="note-action-btn delete"
                        >
                          Delete
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        <ActivityTimeline activities={activities} />
      </div>

      <LostReasonModal
        isOpen={showLostModal}
        leadName={leadData.name}
        onCancel={() => setShowLostModal(false)}
        onConfirm={handleConfirmLost}
      />
    </div>
  )
}

export default LeadDetail
