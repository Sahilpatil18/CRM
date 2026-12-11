import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors
} from '@dnd-kit/core'
import {
  AlertIcon,
  BuildingIcon,
  CalendarIcon,
  SearchIcon,
  UserIcon
} from '../../components/Icons'
import LostReasonModal from '../../components/LostReasonModal'
import {
  STAGES,
  applyLeadFilters,
  formatDisplayDate,
  formatINR,
  getActiveUser,
  getAllLeads,
  isOverdueLead,
  recordLeadActivity,
  saveLead
} from '../../services/leadStorage'
import './LeadBoard.css'

function LeadCardContent({ lead, isOverlay = false }) {
  const overdue = isOverdueLead(lead)

  return (
    <div className={`kanban-card ${isOverlay ? 'overlay-active' : ''}`}>
      <p className="kanban-card-name">{lead.name}</p>

      {lead.company && (
        <p className="kanban-card-company">
          <BuildingIcon size={13} />
          <span>{lead.company}</span>
        </p>
      )}

      <div className="kanban-card-mid">
        <span className="kanban-card-value">{formatINR(lead.expected_value)}</span>

        <span
          className={`kanban-followup ${overdue ? 'overdue' : ''}`}
          title={overdue ? 'Overdue follow-up' : 'Next follow-up'}
        >
          <CalendarIcon size={12} />
          <span>
            {lead.follow_up_date ? formatDisplayDate(lead.follow_up_date) : 'No follow-up'}
          </span>
        </span>
      </div>

      <div className="kanban-card-assignee">
        <UserIcon size={12} />
        <span>{lead.assigned_to || 'Unassigned'}</span>
      </div>
    </div>
  )
}

function DraggableLead({ lead, onOpenLead }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `lead-${lead.id}`,
    data: { lead }
  })

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={() => onOpenLead(lead.id)}
      className={`draggable-card-wrap ${isDragging ? 'is-dragging' : ''}`}
    >
      <LeadCardContent lead={lead} />
    </div>
  )
}

function DroppableColumn({ stage, leads, onOpenLead }) {
  const { isOver, setNodeRef } = useDroppable({
    id: `stage-${stage}`,
    data: { stage }
  })

  const totalValue = leads.reduce(
    (sum, lead) => sum + (Number(lead.expected_value) || 0),
    0
  )

  return (
    <div
      ref={setNodeRef}
      className={`kanban-column col-${stage.toLowerCase()} ${isOver ? 'drag-over' : ''}`}
    >
      <div className="kanban-column-header">
        <div className="kanban-column-title-row">
          <h2>{stage}</h2>
          <span className="kanban-count-pill">{leads.length}</span>
        </div>
        <p className="kanban-column-total">{formatINR(totalValue)}</p>
      </div>

      <div className="kanban-cards">
        {leads.length === 0 ? (
          <div className="empty-column">Drop lead here</div>
        ) : (
          leads.map((lead) => (
            <DraggableLead key={lead.id} lead={lead} onOpenLead={onOpenLead} />
          ))
        )}
      </div>
    </div>
  )
}

function LeadBoard() {
  const navigate = useNavigate()

  const [allLeads, setAllLeads] = useState(() => getAllLeads())
  const [activeUser, setActiveUser] = useState(() => getActiveUser())
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [selectedAssignee, setSelectedAssignee] = useState('')
  const [activeLead, setActiveLead] = useState(null)
  const [errorBanner, setErrorBanner] = useState('')
  const [pendingLostMove, setPendingLostMove] = useState(null)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 }
    })
  )

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput), 250)
    return () => clearTimeout(timer)
  }, [searchInput])

  const syncState = useCallback(() => {
    setAllLeads(getAllLeads())
    const current = getActiveUser()
    setActiveUser(current)
    if (current?.role !== 'admin') {
      setSelectedAssignee('')
    }
  }, [])

  useEffect(() => {
    window.addEventListener('crm-leads-updated', syncState)
    window.addEventListener('crm-user-updated', syncState)
    window.addEventListener('storage', syncState)
    return () => {
      window.removeEventListener('crm-leads-updated', syncState)
      window.removeEventListener('crm-user-updated', syncState)
      window.removeEventListener('storage', syncState)
    }
  }, [syncState])

  const assignees = useMemo(
    () => [...new Set(allLeads.map((l) => l.assigned_to).filter(Boolean))],
    [allLeads]
  )

  const filteredLeads = useMemo(() => {
    return applyLeadFilters(allLeads, activeUser, {
      search: debouncedSearch,
      assigned_to: selectedAssignee
    })
  }, [allLeads, activeUser, debouncedSearch, selectedAssignee])

  const leadsByStage = useMemo(() => {
    const grouped = Object.fromEntries(STAGES.map((s) => [s, []]))
    for (const lead of filteredLeads) {
      if (grouped[lead.stage]) {
        grouped[lead.stage].push(lead)
      }
    }
    return grouped
  }, [filteredLeads])

  const commitStageMove = (lead, targetStage, lostReason = '') => {
    const previousLeads = allLeads
    const previousStage = lead.stage
    setErrorBanner('')

    const updatedLead = {
      ...lead,
      stage: targetStage,
      lost_reason: targetStage === 'Lost' ? lostReason : ''
    }

    // Optimistic UI update
    setAllLeads((current) =>
      current.map((item) => (item.id === updatedLead.id ? updatedLead : item))
    )

    try {
      saveLead(updatedLead)
      recordLeadActivity(
        lead.id,
        'Stage Changed',
        `Stage changed from ${previousStage} to ${targetStage}.`,
        activeUser?.name || 'Admin',
        previousStage
      )
    } catch {
      setAllLeads(previousLeads)
      setErrorBanner('Unable to update lead stage. Card moved back.')
    }
  }

  const handleDragStart = (event) => {
    setActiveLead(event.active.data.current?.lead || null)
    setErrorBanner('')
  }

  const handleDragEnd = ({ active, over }) => {
    setActiveLead(null)
    if (!over) return

    const draggedLead = active.data.current?.lead
    if (!draggedLead) return

    let targetStage = over.data.current?.stage
    if (!targetStage && over.data.current?.lead) {
      targetStage = over.data.current.lead.stage
    }
    if (!targetStage || draggedLead.stage === targetStage) return

    if (targetStage === 'Lost') {
      setPendingLostMove({ lead: draggedLead, targetStage })
      return
    }

    commitStageMove(draggedLead, targetStage, '')
  }

  const handleConfirmLost = (reason) => {
    if (!pendingLostMove) return
    commitStageMove(pendingLostMove.lead, 'Lost', reason)
    setPendingLostMove(null)
  }

  return (
    <div className="lead-board-page">
      <div className="lead-board-topbar">
        <div className="lead-board-heading">
          <h1>Lead Board</h1>
          <p>Drag cards between stages to update pipeline progress. Click a card for details.</p>
        </div>

        <div className="board-toolbar-actions">
          <div className="board-search">
            <span className="board-search-icon">
              <SearchIcon size={15} />
            </span>
            <input
              type="search"
              placeholder="Search name, phone, company..."
              aria-label="Search leads or companies"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="input-field"
            />
          </div>

          {activeUser?.role === 'admin' && (
            <select
              value={selectedAssignee}
              onChange={(e) => setSelectedAssignee(e.target.value)}
              aria-label="Filter by assignee"
              className="input-field board-assignee-select"
            >
              <option value="">All salespeople</option>
              {assignees.map((assignee) => (
                <option key={assignee} value={assignee}>
                  {assignee}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {errorBanner && (
        <div className="board-error-banner">
          <AlertIcon size={16} />
          <span>{errorBanner}</span>
        </div>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="kanban-board">
          {STAGES.map((stage) => (
            <DroppableColumn
              key={stage}
              stage={stage}
              leads={leadsByStage[stage] || []}
              onOpenLead={(id) => navigate(`/leads/${id}`)}
            />
          ))}
        </div>

        <DragOverlay>
          {activeLead ? <LeadCardContent lead={activeLead} isOverlay /> : null}
        </DragOverlay>
      </DndContext>

      <LostReasonModal
        isOpen={Boolean(pendingLostMove)}
        leadName={pendingLostMove?.lead?.name}
        onCancel={() => setPendingLostMove(null)}
        onConfirm={handleConfirmLost}
      />
    </div>
  )
}

export default LeadBoard
