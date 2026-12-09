
import { useState, useEffect } from 'react'
import './LeadDetail.css'
import mockLead from '../../data/mockLead'
import { saveLead } from '../../services/leadStorage'


function LeadDetail({ lead = mockLead }) {
  const leadId = lead.id

  // Separate localStorage keys for each lead
  const storageKeys = {
    activities: `lead-activities-${leadId}`,
    notes: `lead-notes-${leadId}`,
    details: `lead-details-${leadId}`,
    stage: `lead-stage-${leadId}`,
    lostReason: `lead-lost-reason-${leadId}`
  }

  // Read new lead-specific storage, with legacy fallback for Rahul
  const getSavedItem = (key, oldKey) => {
    const saved = localStorage.getItem(key)

    if (saved !== null) {
      return saved
    }

    if (leadId === 1 && oldKey) {
      return localStorage.getItem(oldKey)
    }

    return null
  }

  const [isEditing, setIsEditing] = useState(false)

  // Activity History - Load saved activities
  const [activities, setActivities] = useState(() => {
    const savedActivities = getSavedItem(
      storageKeys.activities,
      'lead-activities'
    )

    return savedActivities
      ? JSON.parse(savedActivities)
      : [
          {
            id: 1,
            action: 'Lead Created',
            description: 'Lead was created successfully.',
            user: 'Admin',
            date: new Date().toLocaleString()
          },
          ...(lead.stage !== 'New'
            ? [{
                id: 2,
                action: 'Stage Changed',
                description: `Stage changed from New to ${lead.stage}.`,
                user: 'Admin',
                date: new Date().toLocaleString()
              }]
            : [])
        ]
  })

  // Reusable function to record Activity History
  const recordActivity = (action, description) => {
    const newActivity = {
      id: Date.now() + Math.random(),
      action,
      description,
      user: 'Admin',
      date: new Date().toLocaleString()
    }

    setActivities((prevActivities) => [
      newActivity,
      ...prevActivities
    ])
  }

  // Notes state - Load saved notes
  const [noteText, setNoteText] = useState('')

  const [notes, setNotes] = useState(() => {
    const savedNotes = getSavedItem(
      storageKeys.notes,
      'lead-notes'
    )

    return savedNotes ? JSON.parse(savedNotes) : []
  })

  const [editingNoteId, setEditingNoteId] = useState(null)

  // Save notes whenever notes change
  useEffect(() => {
    localStorage.setItem(
      storageKeys.notes,
      JSON.stringify(notes)
    )
  }, [notes])

  // Save activities whenever Activity History changes
  useEffect(() => {
    localStorage.setItem(
      storageKeys.activities,
      JSON.stringify(activities)
    )
  }, [activities])

  // Load saved lead details or use selected lead data
  const [leadData, setLeadData] = useState(() => {
    const savedLead = getSavedItem(
      storageKeys.details,
      'lead-details'
    )

    return savedLead
      ? { ...lead, ...JSON.parse(savedLead) }
      : lead
  })

  // Available lead stages
  const stages = [
    'New',
    'Contacted',
    'Qualified',
    'Proposal',
    'Won',
    'Lost'
  ]

  // Store selected stage
  const [stage, setStage] = useState(() => {
    return (
      getSavedItem(storageKeys.stage, 'lead-stage') ||
      leadData.stage
    )
  })

  // Store lost reason
  const [lostReason, setLostReason] = useState(() => {
    const savedReason = getSavedItem(
      storageKeys.lostReason,
      'lead-lost-reason'
    )

    return savedReason !== null
      ? savedReason
      : leadData.lost_reason || ''
  })

  // Store editable lead information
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

  // Handle stage changes and record activity
  const handleStageChange = (newStage) => {
    let reason = ''

    if (newStage === 'Lost') {
      reason = window.prompt(
        'Please enter the reason for losing this lead:'
      )

      if (!reason || !reason.trim()) {
        return
      }

      reason = reason.trim()
    }

    const previousStage = stage

    if (previousStage === newStage) {
      return
    }

    setStage(newStage)
    setLostReason(reason)

    localStorage.setItem(
      storageKeys.stage,
      newStage
    )

    localStorage.setItem(
      storageKeys.lostReason,
      reason
    )

    recordActivity(
      'Stage Changed',
      `Stage changed from ${previousStage} to ${newStage}.`
    )
  }

  // Handle edit form changes
  const handleInputChange = (e) => {
    const { name, value } = e.target

    setFormData((prevData) => ({
      ...prevData,
      [name]: value
    }))
  }

  // Save edited lead details and record individual field changes
  const handleSave = (e) => {
    e.preventDefault()

    const updatedLead = {
      ...leadData,
      ...formData,
      expected_value: Number(formData.expected_value)
    }

    // Friendly field names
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

    // Check which fields have actually changed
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

    // Update lead details
    setLeadData(updatedLead)

    // Save updated details in lead-specific localStorage
    localStorage.setItem(
      storageKeys.details,
      JSON.stringify(updatedLead)
    )

    // Close edit form
    setIsEditing(false)
  }

  // Cancel editing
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

  // Format date
  const formatDate = (date) => {
    if (!date) return 'Not available'

    return new Date(date + 'T00:00:00').toLocaleDateString('en-IN')
  }

  // Format currency
  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(Number(value) || 0)
  }

  // Add Note and record Activity History
  const handleAddNote = () => {
    if (noteText.trim() === '') {
      return
    }

    const newNote = {
      id: Date.now(),
      text: noteText.trim(),
      date: new Date().toLocaleString()
    }

    setNotes((prevNotes) => [...prevNotes, newNote])

    recordActivity(
      'Note Added',
      'A new note was added to this lead.'
    )

    setNoteText('')
  }

  // Edit Note
  const handleEditNote = (note) => {
    setEditingNoteId(note.id)
    setNoteText(note.text)
  }

  // Save Edited Note and record Activity History
  const handleSaveNote = (noteId) => {
    if (noteText.trim() === '') {
      return
    }

    setNotes((prevNotes) =>
      prevNotes.map((note) =>
        note.id === noteId
          ? { ...note, text: noteText.trim() }
          : note
      )
    )

    recordActivity(
      'Note Updated',
      'An existing note was updated.'
    )

    setEditingNoteId(null)
    setNoteText('')
  }

  // Cancel Note Editing
  const handleCancelNote = () => {
    setEditingNoteId(null)
    setNoteText('')
  }

  // Delete Note and record Activity History
  const handleDeleteNote = (noteId) => {
    setNotes((prevNotes) =>
      prevNotes.filter((note) => note.id !== noteId)
    )

    recordActivity(
      'Note Deleted',
      'An existing note was deleted.'
    )
  }

  // Format Activity Date and Time
  const formatActivityDate = (date) => {
    return new Date(date).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    })
  }

  return (
    <div className="lead-detail-container">

      {/* Page Header */}
      <div className="lead-detail-header">
        <h1>Lead Details</h1>

        {!isEditing && (
          <button
            type="button"
            className="edit-btn"
            onClick={() => setIsEditing(true)}
          >
            Edit
          </button>
        )}
      </div>

      {/* Lead Information */}
      <div className="lead-info-section">

        <h2>{leadData.name}</h2>

        {/* Stage Badge and Dropdown */}
        <div className="stage-control">

          <span className={`stage-badge stage-${stage.toLowerCase()}`}>
            {stage}
          </span>

          <select
            value={stage}
            onChange={(e) => handleStageChange(e.target.value)}
            aria-label="Change lead stage"
          >
            {stages.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

        </div>

        {/* Edit Form */}
        {isEditing ? (

          <form onSubmit={handleSave}>

            <div className="lead-info-grid">

              <div>
                <label>Name</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  required
                />
              </div>

              <div>
                <label>Email</label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  required
                />
              </div>

              <div>
                <label>Phone</label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleInputChange}
                  required
                />
              </div>

              <div>
                <label>Company</label>
                <input
                  type="text"
                  name="company"
                  value={formData.company}
                  onChange={handleInputChange}
                />
              </div>

              <div>
                <label>Lead Source</label>
                <input
                  type="text"
                  name="source"
                  value={formData.source}
                  onChange={handleInputChange}
                />
              </div>

              <div>
                <label>Expected Value</label>
                <input
                  type="number"
                  name="expected_value"
                  value={formData.expected_value}
                  onChange={handleInputChange}
                  min="0"
                />
              </div>

              <div>
                <label>Follow-up Date</label>
                <input
                  type="date"
                  name="follow_up_date"
                  value={formData.follow_up_date || ''}
                  onChange={handleInputChange}
                />
              </div>

              <div>
                <label>Assigned To</label>
                <input
                  type="text"
                  name="assigned_to"
                  value={formData.assigned_to}
                  onChange={handleInputChange}
                />
              </div>

              <div>
                <label>Created By</label>
                <p>{leadData.created_by}</p>
              </div>

              <div>
                <label>Created Date</label>
                <p>{formatDate(leadData.created_at)}</p>
              </div>

            </div>

            {/* Form Buttons */}
            <div className="edit-actions">

              <button type="submit" className="save-btn">
                Save
              </button>

              <button
                type="button"
                className="cancel-btn"
                onClick={handleCancel}
              >
                Cancel
              </button>

            </div>

          </form>

        ) : (

          /* Display Lead Details */
          <div className="lead-info-grid">

            <div>
              <label>Email</label>
              <p>
                <a href={`mailto:${leadData.email}`}>
                  {leadData.email}
                </a>
              </p>
            </div>

            <div>
              <label>Phone</label>
              <p>
                <a href={`tel:${leadData.phone}`}>
                  {leadData.phone}
                </a>
              </p>
            </div>

            <div>
              <label>Company</label>
              <p>{leadData.company}</p>
            </div>

            <div>
              <label>Lead Source</label>
              <p>{leadData.source}</p>
            </div>

            <div>
              <label>Expected Value</label>
              <p>{formatCurrency(leadData.expected_value)}</p>
            </div>

            <div>
              <label>Follow-up Date</label>
              <p>{formatDate(leadData.follow_up_date)}</p>
            </div>

            <div>
              <label>Assigned To</label>
              <p>{leadData.assigned_to}</p>
            </div>

            <div>
              <label>Created By</label>
              <p>{leadData.created_by}</p>
            </div>

            <div>
              <label>Created Date</label>
              <p>{formatDate(leadData.created_at)}</p>
            </div>

          </div>
        )}

        {/* Lost Reason */}
        {stage === 'Lost' && (
          <div className="lost-reason">
            <label>Lost Reason</label>
            <p>{lostReason}</p>
          </div>
        )}

      </div>

      {/* Notes Section */}
      <div className="lead-notes-section">

        <h2>Notes</h2>

        {/* Add Note */}
        <div className="add-note">

          <textarea
            placeholder="Write a note..."
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            disabled={editingNoteId !== null}
          />

          <button
            type="button"
            onClick={handleAddNote}
            disabled={editingNoteId !== null}
          >
            Add Note
          </button>

        </div>

        {/* Notes List */}
        <div className="notes-list">

          {notes.map((note) => (

            <div key={note.id} className="note-item">

              {editingNoteId === note.id ? (

                <div className="note-edit-area">

                  <textarea
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                  />

                  <div className="note-actions">
                    <button
                      type="button"
                      onClick={() => handleSaveNote(note.id)}
                    >
                      Save
                    </button>

                    <button
                      type="button"
                      onClick={handleCancelNote}
                    >
                      Cancel
                    </button>
                  </div>

                </div>

              ) : (

                <>
                  <p>{note.text}</p>

                  <small>{note.date}</small>

                  <div className="note-actions">

                    <button
                      type="button"
                      onClick={() => handleEditNote(note)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteNote(note.id)}
                    >
                      Delete
                    </button>

                  </div>
                </>

              )}

            </div>

          ))}

        </div>

      </div>

      {/* Activity History Section */}
      <div className="lead-activity-section">

        <h2>Activity</h2>

        {activities.length === 0 ? (

          <p className="no-activity">
            No activities available for this lead.
          </p>

        ) : (

          <div className="activity-timeline">

            {[...activities]
              .sort((a, b) => Number(b.id) - Number(a.id))
              .map((activity) => {

                let message = activity.description

                if (activity.action === 'Lead Field Updated') {
                  message = `${activity.user} ${activity.description.replace(
                    /^(.+?) changed from/,
                    'changed $1 from'
                  )}`
                } else if (activity.action === 'Stage Changed') {
                  message = `${activity.user} ${activity.description
                    .replace('Stage changed', 'changed stage')
                    .replace(/\.$/, '')}`
                } else if (activity.action === 'Note Added') {
                  message = `${activity.user} added a note`
                } else if (activity.action === 'Note Updated') {
                  message = `${activity.user} updated a note`
                } else if (activity.action === 'Note Deleted') {
                  message = `${activity.user} deleted a note`
                } else if (activity.action === 'Lead Created') {
                  message = `${activity.user} created this lead`
                }

                return (
                  <div className="activity-item" key={activity.id}>

                    <div className="activity-marker"></div>

                    <div className="activity-content">

                      <p className="activity-message">
                        {message}
                      </p>

                      <small>
                        {formatActivityDate(activity.date)}
                      </small>

                    </div>

                  </div>
                )
              })}

          </div>

        )}

      </div>

    </div>
  )
}

export default LeadDetail
