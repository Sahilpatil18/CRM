
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import mockLeads from '../../data/mockLeads'
import './LeadBoard.css'

const stages = [
  'New',
  'Contacted',
  'Qualified',
  'Proposal',
  'Won',
  'Lost'
]

function LeadBoard() {
  const navigate = useNavigate()

  const [leads] = useState(mockLeads)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedAssignee, setSelectedAssignee] = useState('All')

  // Get unique assigned users
  const assignees = [
    'All',
    ...new Set(leads.map((lead) => lead.assigned_to).filter(Boolean))
  ]

  // Get today's date in local YYYY-MM-DD format
  const today = new Date()
  const todayDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0')
  ].join('-')

  // Check whether a follow-up is overdue
  const isOverdue = (lead) => {
    return (
      lead.follow_up_date &&
      lead.follow_up_date < todayDate &&
      !['Won', 'Lost'].includes(lead.stage)
    )
  }

  // Format expected value as Indian currency
  const formatCurrency = (value) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(Number(value) || 0)

  // Format date for display
  const formatDate = (date) => {
    if (!date) return 'Not scheduled'

    return new Date(date + 'T00:00:00').toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    })
  }

  // Get unique leads based on search and assignee
  const filteredLeads = leads.filter((lead) => {
    const search = searchTerm.toLowerCase()

    const matchesSearch =
      (lead.name || '').toLowerCase().includes(search) ||
      (lead.company || '').toLowerCase().includes(search)

    const matchesAssignee =
      selectedAssignee === 'All' ||
      lead.assigned_to === selectedAssignee

    return matchesSearch && matchesAssignee
  })

  return (
    <div className="lead-board-page">

      {/* Page Header */}
      <div className="lead-board-header">
        <div>
          <h1>Lead Board</h1>
          <p>Manage and track your leads across different stages.</p>
        </div>

        <div className="board-total">
          <span>Total Leads</span>
          <strong>{filteredLeads.length}</strong>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="board-toolbar">

        <div className="board-search">
          <span>⌕</span>

          <input
            type="search"
            placeholder="Search leads or companies..."
            aria-label="Search leads or companies"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <select
          value={selectedAssignee}
          onChange={(e) => setSelectedAssignee(e.target.value)}
          aria-label="Filter by assignee"
        >
          {assignees.map((assignee) => (
            <option key={assignee} value={assignee}>
              {assignee === 'All' ? 'All Assignees' : assignee}
            </option>
          ))}
        </select>

      </div>

      {/* Kanban Board */}
      <div className="kanban-board">

        {stages.map((stage) => {

          // Get leads belonging to the current stage
          const stageLeads = filteredLeads.filter(
            (lead) => lead.stage === stage
          )

          // Calculate total expected value
          const totalValue = stageLeads.reduce(
            (total, lead) =>
              total + Number(lead.expected_value || 0),
            0
          )

          return (
            <div className="kanban-column" key={stage}>

              {/* Column Header */}
              <div className={`kanban-column-header stage-${stage.toLowerCase()}`}>
                <div>
                  <h3>{stage}</h3>
                  <span>
                    {stageLeads.length}{' '}
                    {stageLeads.length === 1 ? 'Lead' : 'Leads'}
                  </span>
                </div>

                <strong>{formatCurrency(totalValue)}</strong>
              </div>

              {/* Lead Cards */}
              <div className="kanban-cards">

                {stageLeads.length === 0 ? (

                  <p className="empty-column">
                    No leads in this stage
                  </p>

                ) : (

                  stageLeads.map((lead) => (

                    <div
                      className="kanban-card"
                      key={lead.id}
                      onClick={() => navigate(`/leads/${lead.id}`)}
                      role="button"
                      tabIndex={0}
                      aria-label={`Open lead details for ${lead.name}`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          navigate(`/leads/${lead.id}`)
                        }
                      }}
                    >

                      {/* Lead Name */}
                      <div className="kanban-card-top">
                        <strong>{lead.name}</strong>
                        <span>#{lead.id}</span>
                      </div>

                      {/* Company */}
                      <p className="kanban-company">
                        {lead.company || 'No company'}
                      </p>

                      {/* Expected Value */}
                      <div className="kanban-card-value">
                        {formatCurrency(lead.expected_value)}
                      </div>

                      {/* Assigned Employee */}
                      <div className="kanban-card-footer">
                        <span>Assigned to</span>
                        <strong>{lead.assigned_to || 'Unassigned'}</strong>
                      </div>

                      {/* Follow-up Date */}
                      <div className={`kanban-followup ${isOverdue(lead) ? 'overdue' : ''}`}>
                        <span>
                          ◷ {isOverdue(lead) ? 'Overdue:' : 'Follow-up:'}
                        </span>

                        <strong>
                          {formatDate(lead.follow_up_date)}
                        </strong>
                      </div>

                    </div>

                  ))

                )}

              </div>

            </div>
          )
        })}

      </div>

    </div>
  )
}

export default LeadBoard
