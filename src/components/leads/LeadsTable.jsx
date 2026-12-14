import React from 'react';
import Badge from '../common/Badge';
import {
  IconChevronLeft,
  IconChevronRight,
  IconEye,
  IconTrash,
} from '../common/Icons';
import { formatDisplayDate, formatPhone } from '../../utils/formatters';

function getInitials(name) {
  const parts = String(name || 'L')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'L';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function LeadsTable({
  leads,
  isAdmin,
  loading = false,
  currentPage,
  totalPages,
  totalItems,
  pageSize = 20,
  hasActiveFilters = false,
  onResetFilters,
  onPageChange,
  onViewLead,
  onDeleteLead,
}) {
  const safeTotalPages = Math.max(1, totalPages || 1);
  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = totalItems === 0 ? 0 : Math.min(currentPage * pageSize, totalItems);

  if (loading) {
    return (
      <div className="p-5 space-y-3 animate-pulse" aria-busy="true" aria-label="Loading leads">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div
            key={idx}
            className="grid grid-cols-6 gap-4 py-3 border-b border-line/60 last:border-b-0"
          >
            <div className="flex items-center gap-2.5 col-span-2">
              <div className="w-8 h-8 rounded-full bg-surface-muted shrink-0" />
              <div className="space-y-1.5 flex-1">
                <div className="h-3.5 w-32 rounded bg-surface-muted" />
                <div className="h-2.5 w-40 rounded bg-surface-muted/80" />
              </div>
            </div>
            <div className="h-4 w-24 rounded bg-surface-muted self-center" />
            <div className="h-4 w-28 rounded bg-surface-muted self-center" />
            <div className="h-5 w-20 rounded-full bg-surface-muted self-center" />
            <div className="h-4 w-20 rounded bg-surface-muted self-center ml-auto" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div>
      <div
        tabIndex={0}
        role="region"
        aria-labelledby="leads-table-caption"
        className="leads-table-container overflow-x-auto focus:outline-none"
      >
        <table className="w-full text-left border-collapse min-w-[1020px]">
          <caption id="leads-table-caption" className="sr-only">
            Sales enquiries and leads list
          </caption>

          <thead className="bg-surface-muted/55 border-b border-line">
            <tr className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              <th
                scope="col"
                className="sticky left-0 z-20 bg-surface-muted/95 backdrop-blur-sm py-3.5 px-5 whitespace-nowrap"
              >
                Lead Name
              </th>
              <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                Phone
              </th>
              <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                Company
              </th>
              <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                Source
              </th>
              <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                Stage
              </th>
              <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                Assigned To
              </th>
              <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                Follow-up Date
              </th>
              <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                Date Added
              </th>
              <th scope="col" className="py-3.5 px-5 text-right whitespace-nowrap">
                Actions
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-line text-sm">
            {leads.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-16 px-6 text-center">
                  <div className="max-w-sm mx-auto space-y-2">
                    <p className="text-base font-semibold text-ink-primary">
                      No matching leads found
                    </p>
                    <p className="text-xs text-ink-secondary leading-relaxed">
                      {hasActiveFilters
                        ? 'Try adjusting your search text or clearing the selected filters.'
                        : 'There are currently no leads available for your account.'}
                    </p>
                    {hasActiveFilters && onResetFilters && (
                      <button
                        type="button"
                        onClick={onResetFilters}
                        className="mt-2 inline-flex items-center px-3.5 py-1.5 rounded-xl border border-line bg-surface-muted hover:bg-surface-hover text-xs font-semibold text-brand-primary"
                      >
                        Reset filters
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              leads.map((lead) => (
                <tr
                  key={lead.id}
                  className="group hover:bg-surface-hover transition-colors duration-150"
                >
                  <th
                    scope="row"
                    className="sticky left-0 z-10 bg-surface-card group-hover:bg-surface-hover py-3.5 px-5 font-semibold text-ink-primary whitespace-nowrap transition-colors duration-150"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-full bg-brand-secondary text-brand-primary text-xs font-bold flex items-center justify-center shrink-0 border border-[#CFE2F7] dark:border-[#4F83CC]/30">
                        {getInitials(lead.name)}
                      </span>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onViewLead(lead)}
                          className="text-left text-sm font-semibold text-ink-primary hover:text-brand-primary hover:underline truncate block max-w-[185px]"
                        >
                          {lead.name}
                        </button>
                        {lead.email && (
                          <p className="text-[11px] font-normal text-ink-muted truncate max-w-[185px]">
                            {lead.email}
                          </p>
                        )}
                      </div>
                    </div>
                  </th>

                  <td className="py-3.5 px-4 text-ink-secondary whitespace-nowrap font-medium">
                    {formatPhone(lead.phone)}
                  </td>

                  <td className="py-3.5 px-4 text-ink-primary whitespace-nowrap">
                    <span className="truncate block max-w-[175px]" title={lead.company || ''}>
                      {lead.company || '—'}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-medium bg-surface-muted text-ink-secondary border border-line/60">
                      {lead.source}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <Badge stage={lead.stage} />
                  </td>

                  <td className="py-3.5 px-4 text-ink-secondary whitespace-nowrap">
                    {lead.assigned_to_name || 'Unassigned'}
                  </td>

                  <td className="py-3.5 px-4 text-ink-secondary whitespace-nowrap">
                    {formatDisplayDate(lead.follow_up_at)}
                  </td>

                  <td className="py-3.5 px-4 text-ink-muted whitespace-nowrap text-xs">
                    {formatDisplayDate(lead.created_at)}
                  </td>

                  <td className="py-3.5 px-5 whitespace-nowrap text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onViewLead(lead)}
                        aria-label={`View ${lead.name}`}
                        title="View lead details"
                        className="btn-press p-2 rounded-lg text-ink-secondary hover:text-brand-primary hover:bg-brand-secondary/70"
                      >
                        <IconEye className="w-4 h-4" />
                      </button>

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => onDeleteLead(lead)}
                          aria-label={`Delete ${lead.name}`}
                          title="Delete lead"
                          className="btn-press p-2 rounded-lg text-ink-secondary hover:text-[#B83B3E] hover:bg-[#FDF0F0] dark:hover:text-[#F2A4A6] dark:hover:bg-[#D96B6E]/20"
                        >
                          <IconTrash className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-5 py-3.5 border-t border-line bg-surface-muted/30 flex flex-col sm:flex-row items-center justify-between gap-3">
        <p className="text-xs text-ink-secondary">
          Showing <span className="font-semibold text-ink-primary">{startItem}</span>–
          <span className="font-semibold text-ink-primary">{endItem}</span> of{' '}
          <span className="font-semibold text-ink-primary">{totalItems}</span> leads
          <span className="text-ink-muted"> ({pageSize} per page)</span>
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={loading || currentPage <= 1}
            className="btn-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-line bg-surface-card text-xs font-semibold text-ink-primary hover:bg-surface-hover disabled:opacity-45 disabled:cursor-not-allowed shadow-sm"
          >
            <IconChevronLeft className="w-3.5 h-3.5" />
            <span>Previous</span>
          </button>

          <span className="px-2.5 text-xs font-semibold text-ink-secondary">
            Page {currentPage} of {safeTotalPages}
          </span>

          <button
            type="button"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={loading || totalPages === 0 || currentPage >= safeTotalPages}
            className="btn-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-line bg-surface-card text-xs font-semibold text-ink-primary hover:bg-surface-hover disabled:opacity-45 disabled:cursor-not-allowed shadow-sm"
          >
            <span>Next</span>
            <IconChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
