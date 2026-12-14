import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import SearchBar from '../components/common/SearchBar';
import LeadDetailModal from '../components/leads/LeadDetailModal';
import LeadsTable from '../components/leads/LeadsTable';
import {
  IconAlertCircle,
  IconChevronRight,
  IconPlus,
  IconTrash,
} from '../components/common/Icons';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LEAD_SOURCES, LEAD_STAGES } from '../data/mockLeads';
import { getApiErrorMessage, leadsApi } from '../services/api';

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 350;

const STAGE_DOT_COLORS = {
  All: 'bg-brand-primary',
  New: 'bg-[#4F83CC]',
  Contacted: 'bg-[#6366F1]',
  Qualified: 'bg-[#48B8A5]',
  Proposal: 'bg-[#D9822B]',
  Won: 'bg-[#2AA86B]',
  Lost: 'bg-[#D95357]',
};

function mapLeadForModal(apiLead) {
  if (!apiLead) return null;
  return {
    ...apiLead,
    assignedTo: apiLead.assigned_to_name || 'Unassigned',
    followUpDate: apiLead.follow_up_at || '',
    dateAdded: apiLead.created_at || '',
  };
}

export default function Leads() {
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const outletContext = useOutletContext() || {};
  const globalSearch = outletContext.globalSearch || '';
  const setGlobalSearch = outletContext.setGlobalSearch;

  const urlStage = searchParams.get('stage') || 'All';

  const [searchInput, setSearchInput] = useState(globalSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(globalSearch.trim());
  const [stageFilter, setStageFilter] = useState(urlStage);
  const [sourceFilter, setSourceFilter] = useState('All');
  const [assignedFilter, setAssignedFilter] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);

  const [leads, setLeads] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [viewingLead, setViewingLead] = useState(null);
  const [deletingLead, setDeletingLead] = useState(null);
  const [deletingSubmitting, setDeletingSubmitting] = useState(false);

  const requestSeqRef = useRef(0);

  useEffect(() => {
    setStageFilter(urlStage);
    setCurrentPage(1);
  }, [urlStage]);

  useEffect(() => {
    setSearchInput(globalSearch);
  }, [globalSearch]);

  // Debounce search input before sending GET /api/leads
  useEffect(() => {
    const timer = setTimeout(() => {
      const normalized = searchInput.trim();
      setDebouncedSearch(normalized);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Reset admin-only filter when logged-in user is not Admin
  useEffect(() => {
    if (!isAdmin && assignedFilter !== 'All') {
      setAssignedFilter('All');
    }
  }, [isAdmin, assignedFilter]);

  const fetchLeads = useCallback(async () => {
    const reqId = ++requestSeqRef.current;
    setLoading(true);
    setErrorMsg('');

    try {
      const params = {
        page: currentPage,
        limit: PAGE_SIZE,
      };
      if (debouncedSearch) params.search = debouncedSearch;
      if (stageFilter && stageFilter !== 'All') params.stage = stageFilter;
      if (sourceFilter && sourceFilter !== 'All') params.source = sourceFilter;
      if (isAdmin && assignedFilter && assignedFilter !== 'All') {
        params.assigned_to = Number(assignedFilter);
      }

      const response = await leadsApi.list(params);
      if (reqId !== requestSeqRef.current) return;

      const data = response.data || {};
      setLeads(Array.isArray(data.items) ? data.items : []);
      setTotalItems(Number(data.total) || 0);
      setTotalPages(Number(data.total_pages) || 0);
      if (Array.isArray(data.assignees)) {
        setAssignees(data.assignees);
      }
    } catch (err) {
      if (reqId !== requestSeqRef.current) return;
      const status = err?.response?.status;
      if (status !== 401) {
        setErrorMsg(getApiErrorMessage(err, 'Unable to load leads from the server.'));
      }
    } finally {
      if (reqId === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [currentPage, debouncedSearch, stageFilter, sourceFilter, assignedFilter, isAdmin]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads, user?.id]);

  const handleSearchChange = (val) => {
    setSearchInput(val);
    if (setGlobalSearch) setGlobalSearch(val);
    setCurrentPage(1);
  };

  const handleStageFilterChange = (nextStage) => {
    setStageFilter(nextStage);
    setCurrentPage(1);
    const nextParams = new URLSearchParams(searchParams);
    if (nextStage === 'All') {
      nextParams.delete('stage');
    } else {
      nextParams.set('stage', nextStage);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleSourceFilterChange = (nextSource) => {
    setSourceFilter(nextSource);
    setCurrentPage(1);
  };

  const handleAssignedFilterChange = (nextAssigned) => {
    setAssignedFilter(nextAssigned);
    setCurrentPage(1);
  };

  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    stageFilter !== 'All' ||
    sourceFilter !== 'All' ||
    (isAdmin && assignedFilter !== 'All');

  const clearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    if (setGlobalSearch) setGlobalSearch('');
    handleStageFilterChange('All');
    setSourceFilter('All');
    setAssignedFilter('All');
    setCurrentPage(1);
  };

  const confirmDelete = async () => {
    if (!deletingLead || deletingSubmitting) return;
    setDeletingSubmitting(true);
    try {
      await leadsApi.remove(deletingLead.id);
      const deletedName = deletingLead.name;
      setDeletingLead(null);
      showToast({
        title: 'Lead deleted',
        message: `${deletedName} has been removed from the database.`,
        type: 'success',
      });
      if (leads.length === 1 && currentPage > 1) {
        setCurrentPage((p) => Math.max(1, p - 1));
      } else {
        fetchLeads();
      }
    } catch (err) {
      showToast({
        title: 'Delete failed',
        message: getApiErrorMessage(err, 'Could not delete the selected lead.'),
        type: 'error',
      });
    } finally {
      setDeletingSubmitting(false);
    }
  };

  const safeTotalPages = Math.max(1, totalPages || 1);

  return (
    <div className="animate-fade-in space-y-6">
      {/* Top Page Header (Reference Layout: Breadcrumb + Title + Right KPI Readouts) */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-ink-muted mb-1.5">
            <Link to="/dashboard" className="hover:text-brand-primary transition-colors">
              Dashboard
            </Link>
            <IconChevronRight className="w-3.5 h-3.5" />
            <span className="font-medium text-ink-secondary">Leads</span>
          </nav>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink-primary">
            Leads
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            {isAdmin
              ? 'Search, filter, and manage all team sales enquiries.'
              : 'Search and track the sales enquiries assigned to you.'}
          </p>
        </div>

        {/* Real Database Readout Counters */}
        <div className="flex items-center gap-6 sm:gap-8">
          <div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-ink-primary">
              {loading ? '—' : totalItems}
            </p>
            <p className="text-xs text-ink-muted">
              {hasActiveFilters ? 'matching leads' : 'total leads'}
            </p>
          </div>
          <div className="h-8 w-px bg-line" aria-hidden="true" />
          <div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-ink-primary">
              {loading ? '—' : leads.length}
            </p>
            <p className="text-xs text-ink-muted">on this page</p>
          </div>
          <div className="h-8 w-px bg-line" aria-hidden="true" />
          <div>
            <p className="text-xl sm:text-2xl font-bold tracking-tight text-ink-primary">
              {currentPage}/{safeTotalPages}
            </p>
            <p className="text-xs text-ink-muted">page</p>
          </div>
        </div>
      </div>

      {/* Main Unified Workspace Card */}
      <section className="rounded-2xl border border-line bg-surface-card shadow-card overflow-hidden theme-transition">
        {/* Card Header Bar */}
        <div className="px-5 py-4 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-base sm:text-lg font-bold text-ink-primary">
              {isAdmin ? 'All Enquiries' : 'My Assigned Leads'}
            </h2>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-secondary text-brand-primary">
              {loading ? 'Loading...' : `${totalItems} ${totalItems === 1 ? 'lead' : 'leads'}`}
            </span>
            <span className="text-xs text-ink-muted hidden md:inline">
              • Ordered newest first
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {hasActiveFilters && (
              <Button variant="secondary" size="sm" onClick={clearFilters}>
                Reset Filters
              </Button>
            )}
            <Button size="sm" onClick={() => navigate('/leads/new')}>
              <IconPlus className="w-4 h-4" />
              <span>Add Lead</span>
            </Button>
          </div>
        </div>

        {/* Quick Stage Filter Strip (Reference Horizontal Pill Cards) */}
        <div className="px-5 py-3 border-b border-line bg-surface-muted/25 flex items-center gap-2 overflow-x-auto">
          {['All', ...LEAD_STAGES].map((stageOption) => {
            const active = stageFilter === stageOption;
            return (
              <button
                key={stageOption}
                type="button"
                onClick={() => handleStageFilterChange(stageOption)}
                aria-pressed={active}
                className={`btn-press inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap transition-all ${
                  active
                    ? 'border-brand-primary bg-surface-card text-brand-primary shadow-sm ring-1 ring-[#4F83CC]/20'
                    : 'border-line bg-surface-card/70 text-ink-secondary hover:bg-surface-hover hover:text-ink-primary'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    STAGE_DOT_COLORS[stageOption] || 'bg-brand-primary'
                  }`}
                  aria-hidden="true"
                />
                <span>{stageOption === 'All' ? 'All Stages' : stageOption}</span>
              </button>
            );
          })}
        </div>

        {/* Search & Dropdown Filters */}
        <div className="px-5 py-4 border-b border-line bg-surface-card">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className={isAdmin ? 'md:col-span-5' : 'md:col-span-6'}>
              <label
                htmlFor="leads-filter-search"
                className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1.5"
              >
                Search Leads
              </label>
              <SearchBar
                id="leads-filter-search"
                value={searchInput}
                onChange={handleSearchChange}
                placeholder="Search name, phone, email, or company..."
              />
            </div>

            <div className={isAdmin ? 'md:col-span-2' : 'md:col-span-3'}>
              <label
                htmlFor="filter-stage"
                className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1.5"
              >
                Stage
              </label>
              <select
                id="filter-stage"
                value={stageFilter}
                onChange={(e) => handleStageFilterChange(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-line bg-surface-card text-sm text-ink-primary focus:border-brand-primary focus:ring-2 focus:ring-[#4F83CC]/20 focus:outline-none"
              >
                <option value="All">All Stages</option>
                <option value="__IN_PROGRESS__">In Progress</option>
                {LEAD_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className={isAdmin ? 'md:col-span-2' : 'md:col-span-3'}>
              <label
                htmlFor="filter-source"
                className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1.5"
              >
                Source
              </label>
              <select
                id="filter-source"
                value={sourceFilter}
                onChange={(e) => handleSourceFilterChange(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-line bg-surface-card text-sm text-ink-primary focus:border-brand-primary focus:ring-2 focus:ring-[#4F83CC]/20 focus:outline-none"
              >
                <option value="All">All Sources</option>
                {LEAD_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>

            {isAdmin && (
              <div className="md:col-span-3">
                <label
                  htmlFor="filter-assigned"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1.5"
                >
                  Assigned To
                </label>
                <select
                  id="filter-assigned"
                  value={assignedFilter}
                  onChange={(e) => handleAssignedFilterChange(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-line bg-surface-card text-sm text-ink-primary focus:border-brand-primary focus:ring-2 focus:ring-[#4F83CC]/20 focus:outline-none"
                >
                  <option value="All">All Sales Reps</option>
                  {assignees.map((rep) => (
                    <option key={rep.id} value={String(rep.id)}>
                      {rep.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* API Error Banner */}
        {errorMsg && (
          <div
            role="alert"
            className="mx-5 mt-4 p-3.5 rounded-xl border border-[#F5D0D1] bg-[#FDF0F0] dark:bg-[#D96B6E]/15 dark:border-[#D96B6E]/35 flex items-center justify-between gap-3 text-xs font-medium text-[#C03A3E] dark:text-[#F2A4A6]"
          >
            <div className="flex items-center gap-2">
              <IconAlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <Button variant="secondary" size="sm" onClick={fetchLeads}>
              Retry
            </Button>
          </div>
        )}

        {/* Leads Data Table + Pagination */}
        <LeadsTable
          leads={leads}
          isAdmin={isAdmin}
          loading={loading}
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={PAGE_SIZE}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={clearFilters}
          onPageChange={(nextPage) => setCurrentPage(nextPage)}
          onViewLead={(lead) => setViewingLead(mapLeadForModal(lead))}
          onDeleteLead={(lead) => setDeletingLead(lead)}
        />
      </section>

      {/* Quick View Modal */}
      <LeadDetailModal
        lead={viewingLead}
        open={Boolean(viewingLead)}
        onClose={() => setViewingLead(null)}
        onEdit={(lead) => navigate(`/leads/edit/${lead.id}`)}
      />

      {/* Delete Confirmation Modal (Admin only) */}
      <Modal
        open={Boolean(deletingLead)}
        onClose={() => {
          if (!deletingSubmitting) setDeletingLead(null);
        }}
        title="Delete Lead"
        subtitle="This action permanently deletes the lead from the database."
        titleId="delete-lead-modal-title"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FDF0F0] border border-[#F5D0D1] dark:bg-[#D96B6E]/15 dark:border-[#D96B6E]/35">
            <IconTrash className="w-5 h-5 text-[#B83B3E] dark:text-[#F2A4A6] shrink-0 mt-0.5" />
            <p className="text-sm text-[#7A2729] dark:text-[#F6C2C3]">
              Are you sure you want to delete{' '}
              <strong className="font-semibold">{deletingLead?.name}</strong>
              {deletingLead?.company ? ` (${deletingLead.company})` : ''}?
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={deletingSubmitting}
              onClick={() => setDeletingLead(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={deletingSubmitting}
              onClick={confirmDelete}
            >
              {deletingSubmitting ? 'Deleting...' : 'Delete Lead'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
