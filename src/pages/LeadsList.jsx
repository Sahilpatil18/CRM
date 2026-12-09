import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import LeadDetailModal from '../components/LeadDetailModal';
import LeadsTable from '../components/LeadsTable';
import ModalDialog from '../components/ModalDialog';
import SearchBar from '../components/SearchBar';
import SummaryCard from '../components/SummaryCard';
import {
  IconCheckCircle,
  IconClock,
  IconPlus,
  IconSparkles,
  IconTrash,
  IconUsers,
} from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import { useLeads } from '../context/LeadsContext';
import { useToast } from '../context/ToastContext';
import { LEAD_SOURCES, LEAD_STAGES, SALES_REPS } from '../data/mockLeads';

const PAGE_SIZE = 20;

export default function LeadsList() {
  const { user, isAdmin } = useAuth();
  const { leads, deleteLead } = useLeads();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const outletContext = useOutletContext() || {};
  const globalSearch = outletContext.globalSearch || '';
  const setGlobalSearch = outletContext.setGlobalSearch;

  const [localSearch, setLocalSearch] = useState(globalSearch);
  const [stageFilter, setStageFilter] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [assignedFilter, setAssignedFilter] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);

  const [viewingLead, setViewingLead] = useState(null);
  const [deletingLead, setDeletingLead] = useState(null);

  // Brief subtle skeleton on mount / role change for polished transition
  useEffect(() => {
    setIsLoading(true);
    const timer = setTimeout(() => setIsLoading(false), 220);
    return () => clearTimeout(timer);
  }, [user?.role]);

  // Keep local search synced with header search
  useEffect(() => {
    setLocalSearch(globalSearch);
  }, [globalSearch]);

  const handleSearchChange = (val) => {
    setLocalSearch(val);
    if (setGlobalSearch) setGlobalSearch(val);
    setCurrentPage(1);
  };

  // Scope leads by user role: Admin sees all, Sales sees assigned only
  const roleScopedLeads = useMemo(() => {
    if (isAdmin) return leads;
    return leads.filter((lead) => lead.assignedTo === user?.name);
  }, [leads, isAdmin, user?.name]);

  // Summary card counts based on role-scoped leads
  const summary = useMemo(() => {
    const total = roleScopedLeads.length;
    const fresh = roleScopedLeads.filter((l) => l.stage === 'New').length;
    const inProgress = roleScopedLeads.filter((l) =>
      ['Contacted', 'Qualified', 'Proposal Sent', 'Negotiation'].includes(l.stage)
    ).length;
    const converted = roleScopedLeads.filter((l) => l.stage === 'Converted').length;
    return { total, fresh, inProgress, converted };
  }, [roleScopedLeads]);

  // Filtered leads
  const filteredLeads = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    return roleScopedLeads.filter((lead) => {
      if (stageFilter !== 'All') {
        if (stageFilter === '__IN_PROGRESS__') {
          if (!['Contacted', 'Qualified', 'Proposal Sent', 'Negotiation'].includes(lead.stage)) {
            return false;
          }
        } else if (lead.stage !== stageFilter) {
          return false;
        }
      }
      if (sourceFilter !== 'All' && lead.source !== sourceFilter) return false;
      if (isAdmin && assignedFilter !== 'All' && lead.assignedTo !== assignedFilter) return false;

      if (q) {
        const hay = [lead.name, lead.phone, lead.email, lead.company]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [roleScopedLeads, stageFilter, sourceFilter, assignedFilter, isAdmin, localSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedLeads = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredLeads.slice(start, start + PAGE_SIZE);
  }, [filteredLeads, safePage]);

  const hasActiveFilters =
    Boolean(localSearch.trim()) ||
    stageFilter !== 'All' ||
    sourceFilter !== 'All' ||
    (isAdmin && assignedFilter !== 'All');

  const clearFilters = () => {
    handleSearchChange('');
    setStageFilter('All');
    setSourceFilter('All');
    setAssignedFilter('All');
    setCurrentPage(1);
  };

  const confirmDelete = () => {
    if (!deletingLead) return;
    deleteLead(deletingLead.id);
    showToast({
      title: 'Lead removed',
      message: `${deletingLead.name} has been deleted from the pipeline.`,
      type: 'success',
    });
    setDeletingLead(null);
  };

  return (
    <div className="animate-fade-in space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink-primary">
            Leads Management
          </h1>
          <p className="text-sm text-ink-secondary mt-0.5">
            Manage and track your sales enquiries.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/leads/new')}
          className="btn-press inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primaryHover text-white text-sm font-semibold shadow-soft hover:shadow-card self-start sm:self-auto"
        >
          <IconPlus className="w-4 h-4" />
          <span>Add New Lead</span>
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SummaryCard
          title="Total Leads"
          value={summary.total}
          subtitle={isAdmin ? 'All team enquiries' : 'Assigned to you'}
          icon={IconUsers}
          tone="blue"
          loading={isLoading}
          onClick={() => {
            setStageFilter('All');
            setCurrentPage(1);
          }}
        />
        <SummaryCard
          title="New Leads"
          value={summary.fresh}
          subtitle="Needs first touchpoint"
          badgeText="New"
          icon={IconSparkles}
          tone="indigo"
          loading={isLoading}
          onClick={() => {
            setStageFilter('New');
            setCurrentPage(1);
          }}
        />
        <SummaryCard
          title="In Progress"
          value={summary.inProgress}
          subtitle="Active qualification & quotes"
          icon={IconClock}
          tone="amber"
          loading={isLoading}
          onClick={() => {
            setStageFilter('__IN_PROGRESS__');
            setCurrentPage(1);
          }}
        />
        <SummaryCard
          title="Converted Leads"
          value={summary.converted}
          subtitle={
            summary.total
              ? `${Math.round((summary.converted / summary.total) * 100)}% conversion rate`
              : '0% conversion rate'
          }
          icon={IconCheckCircle}
          tone="teal"
          loading={isLoading}
          onClick={() => {
            setStageFilter('Converted');
            setCurrentPage(1);
          }}
        />
      </div>

      {/* Filter toolbar */}
      <div className="rounded-2xl border border-line bg-surface-card p-4 shadow-card theme-transition">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className={isAdmin ? 'md:col-span-5' : 'md:col-span-6'}>
            <label
              htmlFor="leads-filter-search"
              className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1.5"
            >
              Search Enquiries
            </label>
            <SearchBar
              id="leads-filter-search"
              value={localSearch}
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
              onChange={(e) => {
                setStageFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-line bg-surface-card text-sm text-ink-primary focus:border-brand-primary focus:ring-2 focus:ring-[#4F83CC]/20 focus:outline-none"
            >
              <option value="All">All Stages</option>
              <option value="__IN_PROGRESS__">In Progress (Active)</option>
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
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setCurrentPage(1);
              }}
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
                onChange={(e) => {
                  setAssignedFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-line bg-surface-card text-sm text-ink-primary focus:border-brand-primary focus:ring-2 focus:ring-[#4F83CC]/20 focus:outline-none"
              >
                <option value="All">All Sales Reps</option>
                {SALES_REPS.map((rep) => (
                  <option key={rep} value={rep}>
                    {rep}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {hasActiveFilters && (
          <div className="mt-3 pt-3 border-t border-line flex items-center justify-between gap-2 text-xs">
            <span className="text-ink-secondary">
              Found <strong className="text-ink-primary">{filteredLeads.length}</strong> matching{' '}
              {filteredLeads.length === 1 ? 'lead' : 'leads'}
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="font-semibold text-brand-primary hover:underline"
            >
              Reset all filters
            </button>
          </div>
        )}
      </div>

      {/* Leads Data Table */}
      <LeadsTable
        leads={paginatedLeads}
        isAdmin={isAdmin}
        loading={isLoading}
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={filteredLeads.length}
        pageSize={PAGE_SIZE}
        onPageChange={(page) => setCurrentPage(page)}
        onViewLead={(lead) => setViewingLead(lead)}
        onEditLead={(lead) => navigate(`/leads/edit/${lead.id}`)}
        onDeleteLead={(lead) => setDeletingLead(lead)}
      />

      {/* Lead Quick View Modal */}
      <LeadDetailModal
        lead={viewingLead}
        open={Boolean(viewingLead)}
        onClose={() => setViewingLead(null)}
        onEdit={(lead) => navigate(`/leads/edit/${lead.id}`)}
      />

      {/* Delete Confirmation Modal (Admin only) */}
      <ModalDialog
        open={Boolean(deletingLead)}
        onClose={() => setDeletingLead(null)}
        title="Delete Lead"
        subtitle="This action removes the lead from the current session."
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
            <button
              type="button"
              autoFocus
              onClick={() => setDeletingLead(null)}
              className="btn-press px-4 py-2 rounded-xl border border-line bg-surface-card hover:bg-surface-hover text-xs font-semibold text-ink-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              className="btn-press px-4 py-2 rounded-xl bg-[#D95357] hover:bg-[#C14246] text-white text-xs font-semibold shadow-soft"
            >
              Delete Lead
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
