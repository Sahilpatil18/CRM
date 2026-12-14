import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import PageHeader from '../components/common/PageHeader';
import SearchBar from '../components/common/SearchBar';
import SummaryCard from '../components/common/SummaryCard';
import LeadDetailModal from '../components/leads/LeadDetailModal';
import LeadsTable from '../components/leads/LeadsTable';
import {
  IconCalendarPlus,
  IconDownload,
  IconPlus,
  IconTrophy,
  IconTrash,
  IconTrendingUp,
  IconUsers,
} from '../components/common/Icons';
import { useAuth } from '../context/AuthContext';
import { useLeads } from '../context/LeadsContext';
import { useToast } from '../context/ToastContext';
import { LEAD_SOURCES, LEAD_STAGES, SALES_REPS } from '../data/mockLeads';
import { getApiErrorMessage, leadsApi } from '../services/api';

const PAGE_SIZE = 20;

export default function Leads() {
  const { user, isAdmin } = useAuth();
  const { leads, deleteLead, refreshLeads } = useLeads();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const outletContext = useOutletContext() || {};
  const globalSearch = outletContext.globalSearch || '';
  const setGlobalSearch = outletContext.setGlobalSearch;

  const urlStage = searchParams.get('stage') || 'All';

  const [localSearch, setLocalSearch] = useState(globalSearch);
  const [stageFilter, setStageFilter] = useState(urlStage);
  const [sourceFilter, setSourceFilter] = useState('All');
  const [assignedFilter, setAssignedFilter] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  const [viewingLead, setViewingLead] = useState(null);
  const [deletingLead, setDeletingLead] = useState(null);

  useEffect(() => {
    setStageFilter(urlStage);
    setCurrentPage(1);
  }, [urlStage]);

  useEffect(() => {
    setIsLoading(true);
    const timer = setTimeout(() => setIsLoading(false), 180);
    return () => clearTimeout(timer);
  }, [user?.role]);

  useEffect(() => {
    setLocalSearch(globalSearch);
  }, [globalSearch]);

  const handleSearchChange = (val) => {
    setLocalSearch(val);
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

  const handleSummaryCardClick = (nextStage) => {
    handleStageFilterChange(nextStage);
    void refreshLeads().catch((error) => {
      showToast({
        title: 'Unable to refresh leads',
        message: getApiErrorMessage(error),
        type: 'error',
      });
    });
  };

  // Scope leads by user role and ensure newest leads appear first
  const roleScopedLeads = useMemo(() => {
    const scoped = isAdmin
      ? leads
      : leads.filter((lead) => lead.assignedTo === user?.name);

    return [...scoped].sort((a, b) => {
      const dateDiff = String(b.dateAdded || '').localeCompare(String(a.dateAdded || ''));
      if (dateDiff !== 0) return dateDiff;
      const tsDiff = (b.createdAtTimestamp || 0) - (a.createdAtTimestamp || 0);
      if (tsDiff !== 0) return tsDiff;
      return String(b.id || '').localeCompare(String(a.id || ''));
    });
  }, [leads, isAdmin, user?.name]);

  const summary = useMemo(() => {
    const total = roleScopedLeads.length;
    const fresh = roleScopedLeads.filter((l) => l.stage === 'New').length;
    const inProgress = roleScopedLeads.filter((l) =>
      ['Contacted', 'Qualified', 'Proposal'].includes(l.stage)
    ).length;
    const won = roleScopedLeads.filter((l) => l.stage === 'Won').length;
    return { total, fresh, inProgress, won };
  }, [roleScopedLeads]);

  const filteredLeads = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    return roleScopedLeads.filter((lead) => {
      if (stageFilter !== 'All') {
        if (stageFilter === '__IN_PROGRESS__') {
          if (!['Contacted', 'Qualified', 'Proposal'].includes(lead.stage)) {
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
    handleStageFilterChange('All');
    setSourceFilter('All');
    setAssignedFilter('All');
    setCurrentPage(1);
  };

  const handleExportCsv = async () => {
    setIsExporting(true);
    try {
      const selectedAssignee = assignedFilter === 'All'
        ? null
        : leads.find((lead) => lead.assignedTo === assignedFilter);
      const params = {
        search: localSearch.trim() || undefined,
        stage: stageFilter === 'All' ? undefined : stageFilter,
        source: sourceFilter === 'All' ? undefined : sourceFilter,
        assigned_to: selectedAssignee?.assignedToId || undefined,
      };
      const response = await leadsApi.exportCsv(params);
      const objectUrl = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      const disposition = response.headers['content-disposition'] || '';
      const filename = disposition.match(/filename="?([^"]+)"?/i)?.[1]
        || `leads-${new Date().toISOString().slice(0, 10)}.csv`;

      link.href = objectUrl;
      link.download = filename;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      showToast({
        title: 'CSV exported',
        message: `Downloaded ${filteredLeads.length} ${filteredLeads.length === 1 ? 'lead' : 'leads'} to ${filename}.`,
        type: 'success',
      });
    } catch (error) {
      showToast({
        title: 'Unable to export CSV',
        message: getApiErrorMessage(error, 'Please try again.'),
        type: 'error',
      });
    } finally {
      setIsExporting(false);
    }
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
      <PageHeader
        title="Leads Management"
        subtitle="Manage, filter, and export your sales enquiries (newest leads shown first)."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={handleExportCsv}
              disabled={filteredLeads.length === 0 || isExporting}
            >
              <IconDownload className="w-4 h-4" />
              <span>{isExporting ? 'Exporting...' : `Export CSV (${filteredLeads.length})`}</span>
            </Button>
            <Button onClick={() => navigate('/leads/new')}>
              <IconPlus className="w-4 h-4" />
              <span>Add New Lead</span>
            </Button>
          </>
        }
      />

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SummaryCard
          title="Total Leads"
          value={summary.total}
          subtitle={isAdmin ? 'All team enquiries' : 'Assigned to you'}
          icon={IconUsers}
          tone="blue"
          colorful
          compact
          showSparkline={false}
          loading={isLoading}
          onClick={() => handleSummaryCardClick('All')}
        />
        <SummaryCard
          title="New Leads"
          value={summary.fresh}
          subtitle="Needs first touchpoint"
          badgeText="New"
          icon={IconCalendarPlus}
          tone="violet"
          colorful
          compact
          showSparkline={false}
          loading={isLoading}
          onClick={() => handleSummaryCardClick('New')}
        />
        <SummaryCard
          title="In Progress"
          value={summary.inProgress}
          subtitle="Contacted, Qualified & Proposal"
          icon={IconTrendingUp}
          tone="amber"
          colorful
          compact
          showSparkline={false}
          loading={isLoading}
          onClick={() => handleSummaryCardClick('__IN_PROGRESS__')}
        />
        <SummaryCard
          title="Won Leads"
          value={summary.won}
          subtitle={
            summary.total
              ? `${Math.round((summary.won / summary.total) * 100)}% win rate`
              : '0% win rate'
          }
          icon={IconTrophy}
          tone="emerald"
          colorful
          compact
          showSparkline={false}
          loading={isLoading}
          onClick={() => handleSummaryCardClick('Won')}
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
              onChange={(e) => handleStageFilterChange(e.target.value)}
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
            <Button variant="secondary" size="sm" onClick={() => setDeletingLead(null)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" onClick={confirmDelete}>
              Delete Lead
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
