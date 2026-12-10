import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CloseIcon, DownloadIcon, SearchIcon } from '../../components/Icons'
import StageBadge from '../../components/StageBadge'
import {
  STAGES,
  applyLeadFilters,
  filterLeadsForUser,
  formatDisplayDate,
  formatINR,
  getActiveUser,
  getAllLeads
} from '../../services/leadStorage'
import { exportLeadsToCsv } from './csvExport'
import './LeadsList.css'

const PAGE_SIZE = 20

export default function LeadsList() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [leads, setLeads] = useState(() => getAllLeads())
  const [activeUser, setActiveUser] = useState(() => getActiveUser())

  const stageParam = searchParams.get('stage') || ''
  const sourceParam = searchParams.get('source') || ''
  const assigneeParam = searchParams.get('assigned_to') || ''
  const searchParam = searchParams.get('search') || ''
  const pageParam = Math.max(1, Number(searchParams.get('page')) || 1)

  const [searchInput, setSearchInput] = useState(searchParam)

  useEffect(() => {
    const refresh = () => {
      setLeads(getAllLeads())
      setActiveUser(getActiveUser())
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

  // Debounce search typing before updating URL
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== searchParam) {
        const next = new URLSearchParams(searchParams)
        if (searchInput.trim()) {
          next.set('search', searchInput)
        } else {
          next.delete('search')
        }
        next.delete('page')
        setSearchParams(next, { replace: true })
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput, searchParam, searchParams, setSearchParams])

  const visibleLeads = useMemo(
    () => filterLeadsForUser(leads, activeUser),
    [leads, activeUser]
  )

  const availableSources = useMemo(() => {
    return [...new Set(visibleLeads.map((l) => l.source).filter(Boolean))]
  }, [visibleLeads])

  const availableAssignees = useMemo(() => {
    return [...new Set(leads.map((l) => l.assigned_to).filter(Boolean))]
  }, [leads])

  const matchingLeads = useMemo(() => {
    return applyLeadFilters(leads, activeUser, {
      search: searchParam,
      stage: stageParam,
      source: sourceParam,
      assigned_to: assigneeParam
    })
  }, [leads, activeUser, searchParam, stageParam, sourceParam, assigneeParam])

  const totalPages = Math.max(1, Math.ceil(matchingLeads.length / PAGE_SIZE))
  const safePage = Math.min(pageParam, totalPages)
  const pageItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return matchingLeads.slice(start, start + PAGE_SIZE)
  }, [matchingLeads, safePage])

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams)
    if (value) {
      next.set(key, value)
    } else {
      next.delete(key)
    }
    next.delete('page')
    setSearchParams(next)
  }

  const setPage = (nextPage) => {
    const next = new URLSearchParams(searchParams)
    if (nextPage <= 1) {
      next.delete('page')
    } else {
      next.set('page', String(nextPage))
    }
    setSearchParams(next)
  }

  const clearFilters = () => {
    setSearchInput('')
    setSearchParams({})
  }

  const hasFilters = Boolean(
    searchParam || stageParam || sourceParam || (activeUser?.role === 'admin' && assigneeParam)
  )

  return (
    <div className="leads-list-page">
      <div className="leads-list-header">
        <div>
          <h1>Leads</h1>
          <p>
            {matchingLeads.length} {matchingLeads.length === 1 ? 'lead' : 'leads'} found
            {stageParam ? ` in stage "${stageParam}"` : ''}
          </p>
        </div>

        <button
          type="button"
          className="btn-secondary"
          onClick={() => exportLeadsToCsv(matchingLeads)}
        >
          <DownloadIcon size={16} />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Search & Filters */}
      <div className="crm-card leads-filters-card">
        <div className="leads-filters-grid">
          <div className="search-input-wrap">
            <span className="search-input-icon">
              <SearchIcon size={15} />
            </span>
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, phone, email, company..."
              className="input-field"
              aria-label="Search leads"
            />
          </div>

          <select
            value={stageParam}
            onChange={(e) => updateFilter('stage', e.target.value)}
            className="input-field"
            aria-label="Filter by stage"
          >
            <option value="">All stages</option>
            {STAGES.map((stage) => (
              <option key={stage} value={stage}>
                {stage}
              </option>
            ))}
          </select>

          <select
            value={sourceParam}
            onChange={(e) => updateFilter('source', e.target.value)}
            className="input-field"
            aria-label="Filter by source"
          >
            <option value="">All sources</option>
            {availableSources.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>

          {activeUser?.role === 'admin' && (
            <select
              value={assigneeParam}
              onChange={(e) => updateFilter('assigned_to', e.target.value)}
              className="input-field"
              aria-label="Filter by assigned user"
            >
              <option value="">All salespeople</option>
              {availableAssignees.map((rep) => (
                <option key={rep} value={rep}>
                  {rep}
                </option>
              ))}
            </select>
          )}
        </div>

        {hasFilters && (
          <div className="clear-filters-row">
            <button type="button" onClick={clearFilters} className="clear-filters-btn">
              <CloseIcon size={14} />
              <span>Clear filters</span>
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="crm-card leads-table-card">
        {pageItems.length === 0 ? (
          <div className="leads-empty-box">
            <p>No leads match your filters.</p>
            {hasFilters && (
              <button type="button" onClick={clearFilters} className="btn-secondary">
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="leads-table-scroll">
            <table className="leads-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Company</th>
                  <th>Source</th>
                  <th>Stage</th>
                  <th>Value</th>
                  <th>Assigned To</th>
                  <th>Follow-up</th>
                  <th>Date Added</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((lead) => (
                  <tr key={lead.id}>
                    <td>
                      <Link to={`/leads/${lead.id}`} className="lead-name-link">
                        {lead.name}
                      </Link>
                    </td>
                    <td className="nowrap">{lead.phone}</td>
                    <td>{lead.company || '—'}</td>
                    <td>{lead.source || '—'}</td>
                    <td className="nowrap">
                      <StageBadge stage={lead.stage} />
                    </td>
                    <td className="lead-value-cell">{formatINR(lead.expected_value)}</td>
                    <td className="nowrap">{lead.assigned_to || 'Unassigned'}</td>
                    <td className="nowrap">{formatDisplayDate(lead.follow_up_date)}</td>
                    <td className="nowrap">{formatDisplayDate(lead.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {matchingLeads.length > PAGE_SIZE && (
          <div className="leads-pagination">
            <span>
              Page {safePage} of {totalPages}
            </span>
            <div className="leads-pagination-btns">
              <button
                type="button"
                className="btn-secondary"
                disabled={safePage <= 1}
                onClick={() => setPage(safePage - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={safePage >= totalPages}
                onClick={() => setPage(safePage + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
