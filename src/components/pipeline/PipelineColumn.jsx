import React, { useState } from 'react';
import PipelineCard from './PipelineCard';
import { formatINR } from '../../utils/formatters';

const COLUMN_ACCENT = {
  New: 'border-t-[#4F83CC]',
  Contacted: 'border-t-[#6366F1]',
  Qualified: 'border-t-[#48B8A5]',
  Proposal: 'border-t-[#E59A38]',
  Won: 'border-t-[#2AA86B]',
  Lost: 'border-t-[#D95357]',
};

const COUNT_PILL_STYLES = {
  New: 'bg-[#EAF3FC] text-[#2B5FA8] dark:bg-[#4F83CC]/20 dark:text-[#9CC2F5]',
  Contacted: 'bg-[#EEF2FF] text-[#4349B0] dark:bg-[#6366F1]/20 dark:text-[#B4B9FA]',
  Qualified: 'bg-[#E6F7F4] text-[#1D7A6B] dark:bg-[#48B8A5]/20 dark:text-[#82DFCF]',
  Proposal: 'bg-[#FFF5E6] text-[#9A5B13] dark:bg-[#E09B3D]/20 dark:text-[#F4C47D]',
  Won: 'bg-[#E7F8EF] text-[#1B7448] dark:bg-[#38B27B]/20 dark:text-[#7FE0B3]',
  Lost: 'bg-[#FDF0F0] text-[#A8383B] dark:bg-[#D96B6E]/20 dark:text-[#F2A4A6]',
};

export default function PipelineColumn({
  stage,
  leads,
  draggingLeadId,
  onDragStart,
  onDragEnd,
  onDropLead,
  onOpenLead,
}) {
  const [isDragOver, setIsDragOver] = useState(false);

  const totalValue = leads.reduce(
    (sum, lead) => sum + (Number(lead.expectedValue) || 0),
    0
  );

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsDragOver(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const leadId = e.dataTransfer.getData('text/plain');
    onDropLead(leadId, stage);
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex flex-col rounded-2xl border border-t-4 bg-surface-muted/45 min-w-[270px] w-[270px] sm:w-[285px] shrink-0 transition-all duration-150 ${
        COLUMN_ACCENT[stage] || 'border-t-brand-primary'
      } ${
        isDragOver
          ? 'border-brand-primary bg-brand-secondary/35 ring-2 ring-brand-primary/25'
          : 'border-line'
      }`}
    >
      {/* Column Header */}
      <div className="p-3.5 border-b border-line bg-surface-card/75 rounded-t-xl">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-ink-primary">{stage}</h2>
          <span
            className={`inline-flex items-center justify-center min-w-[1.5rem] h-6 px-2 rounded-full text-xs font-bold ${
              COUNT_PILL_STYLES[stage] || COUNT_PILL_STYLES.New
            }`}
          >
            {leads.length}
          </span>
        </div>
        <p className="text-xs font-semibold text-ink-secondary mt-1">
          {formatINR(totalValue)}
        </p>
      </div>

      {/* Cards Container */}
      <div className="flex-1 p-2.5 space-y-2.5 min-h-[220px] max-h-[calc(100vh-290px)] overflow-y-auto">
        {leads.length === 0 ? (
          <div className="h-28 rounded-xl border border-dashed border-line-strong/60 flex items-center justify-center text-xs font-medium text-ink-muted">
            Drop lead here
          </div>
        ) : (
          leads.map((lead) => (
            <PipelineCard
              key={lead.id}
              lead={lead}
              isDragging={draggingLeadId === lead.id}
              onDragStart={onDragStart}
              onDragEnd={onDragEnd}
              onOpenLead={onOpenLead}
            />
          ))
        )}
      </div>
    </div>
  );
}
