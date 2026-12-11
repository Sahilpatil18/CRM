import React from 'react';
import { Link } from 'react-router-dom';
import Badge from '../common/Badge';
import Table from '../common/Table';
import {
  IconChevronLeft,
  IconChevronRight,
  IconEdit,
  IconEye,
  IconTrash,
} from '../common/Icons';
import { formatDisplayDate, formatPhone } from '../../utils/formatters';

export default function LeadsTable({
  leads,
  isAdmin,
  loading = false,
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onViewLead,
  onEditLead,
  onDeleteLead,
}) {
  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  if (loading) {
    return (
      <div className="rounded-2xl border border-line bg-surface-card shadow-card overflow-hidden">
        <div className="p-5 space-y-3 animate-pulse">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="grid grid-cols-6 gap-4 py-2">
              <div className="h-4 rounded bg-surface-muted col-span-1" />
              <div className="h-4 rounded bg-surface-muted col-span-1" />
              <div className="h-4 rounded bg-surface-muted col-span-1" />
              <div className="h-4 rounded bg-surface-muted col-span-1" />
              <div className="h-4 rounded bg-surface-muted col-span-1" />
              <div className="h-4 rounded bg-surface-muted col-span-1" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const paginationFooter = (
    <div className="px-4 sm:px-5 py-3.5 border-t border-line bg-surface-muted/30 flex flex-col sm:flex-row items-center justify-between gap-3">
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
          disabled={currentPage <= 1}
          className="btn-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-line bg-surface-card text-xs font-semibold text-ink-primary hover:bg-surface-hover disabled:opacity-45 disabled:cursor-not-allowed shadow-sm"
        >
          <IconChevronLeft className="w-3.5 h-3.5" />
          <span>Previous</span>
        </button>

        <span className="px-2.5 text-xs font-semibold text-ink-secondary">
          Page {currentPage} of {Math.max(1, totalPages)}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          className="btn-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-line bg-surface-card text-xs font-semibold text-ink-primary hover:bg-surface-hover disabled:opacity-45 disabled:cursor-not-allowed shadow-sm"
        >
          <span>Next</span>
          <IconChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );

  return (
    <Table
      caption="Sales enquiries and leads list"
      captionId="leads-table-caption"
      minWidthClass="min-w-[980px]"
      footer={paginationFooter}
    >
      <thead className="sticky top-0 z-20 bg-surface-muted/95 backdrop-blur-sm border-b border-line">
        <tr className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
          <th scope="col" className="sticky left-0 z-20 bg-surface-muted/95 py-3.5 px-4 whitespace-nowrap">Name</th>
          <th scope="col" className="py-3.5 px-4 whitespace-nowrap">Phone</th>
          <th scope="col" className="py-3.5 px-4 whitespace-nowrap">Company</th>
          <th scope="col" className="py-3.5 px-4 whitespace-nowrap">Source</th>
          <th scope="col" className="py-3.5 px-4 whitespace-nowrap">Stage</th>
          <th scope="col" className="py-3.5 px-4 whitespace-nowrap">Assigned To</th>
          <th scope="col" className="py-3.5 px-4 whitespace-nowrap">Follow-up Date</th>
          <th scope="col" className="py-3.5 px-4 whitespace-nowrap">Date Added</th>
          <th scope="col" className="py-3.5 px-4 text-right whitespace-nowrap">Actions</th>
        </tr>
      </thead>

      <tbody className="divide-y divide-line text-sm">
        {leads.length === 0 ? (
          <tr>
            <td colSpan={9} className="py-14 px-6 text-center">
              <div className="max-w-sm mx-auto">
                <p className="text-base font-semibold text-ink-primary">No matching leads found</p>
                <p className="text-xs text-ink-secondary mt-1.5">
                  Try adjusting your search query or clearing the selected stage, source, or assignee filters.
                </p>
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
                className="sticky left-0 z-10 bg-surface-card group-hover:bg-surface-hover py-3.5 px-4 font-semibold text-ink-primary whitespace-nowrap transition-colors duration-150"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-brand-secondary text-brand-primary text-xs font-bold flex items-center justify-center shrink-0">
                    {(lead.name || 'L')
                      .split(' ')
                      .slice(0, 2)
                      .map((p) => p[0])
                      .join('')
                      .toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <Link
                      to={`/leads/${lead.id}`}
                      className="text-sm font-semibold text-ink-primary hover:text-brand-primary hover:underline truncate block max-w-[175px]"
                    >
                      {lead.name}
                    </Link>
                    {lead.email && (
                      <p className="text-[11px] font-normal text-ink-muted truncate max-w-[175px]">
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
                <span className="truncate block max-w-[170px]" title={lead.company}>
                  {lead.company || '—'}
                </span>
              </td>
              <td className="py-3.5 px-4 whitespace-nowrap">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-medium bg-surface-muted text-ink-secondary">
                  {lead.source}
                </span>
              </td>
              <td className="py-3.5 px-4 whitespace-nowrap">
                <Badge stage={lead.stage} />
              </td>
              <td className="py-3.5 px-4 text-ink-secondary whitespace-nowrap">
                {lead.assignedTo || 'Unassigned'}
              </td>
              <td className="py-3.5 px-4 text-ink-secondary whitespace-nowrap">
                {formatDisplayDate(lead.followUpDate)}
              </td>
              <td className="py-3.5 px-4 text-ink-muted whitespace-nowrap text-xs">
                {formatDisplayDate(lead.dateAdded)}
              </td>
              <td className="py-3.5 px-4 whitespace-nowrap text-right">
                <div className="inline-flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => onViewLead(lead)}
                    aria-label={`Quick view ${lead.name}`}
                    title="Quick view lead"
                    className="btn-press p-2 rounded-lg text-ink-secondary hover:text-brand-primary hover:bg-brand-secondary/70"
                  >
                    <IconEye className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditLead(lead)}
                    aria-label={`Edit ${lead.name}`}
                    title="Edit lead"
                    className="btn-press p-2 rounded-lg text-ink-secondary hover:text-[#218776] dark:hover:text-[#6EE0CC] hover:bg-brand-accentSoft/80"
                  >
                    <IconEdit className="w-4 h-4" />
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
    </Table>
  );
}
