import React from 'react';
import { normalizeStage } from '../../data/mockLeads';

const STAGE_STYLES = {
  New: {
    pill: 'bg-[#EAF3FC] text-[#2B5FA8] border-[#CFE2F7] dark:bg-[#4F83CC]/20 dark:text-[#9CC2F5] dark:border-[#4F83CC]/35',
    dot: 'bg-[#4F83CC]',
  },
  Contacted: {
    pill: 'bg-[#EEF2FF] text-[#4349B0] border-[#D9E0FA] dark:bg-[#6366F1]/20 dark:text-[#B4B9FA] dark:border-[#6366F1]/35',
    dot: 'bg-[#6366F1]',
  },
  Qualified: {
    pill: 'bg-[#E6F7F4] text-[#1D7A6B] border-[#C1EAE2] dark:bg-[#48B8A5]/20 dark:text-[#82DFCF] dark:border-[#48B8A5]/35',
    dot: 'bg-[#48B8A5]',
  },
  Proposal: {
    pill: 'bg-[#FFF5E6] text-[#9A5B13] border-[#F9DFBA] dark:bg-[#E09B3D]/20 dark:text-[#F4C47D] dark:border-[#E09B3D]/35',
    dot: 'bg-[#D9822B]',
  },
  Won: {
    pill: 'bg-[#E7F8EF] text-[#1B7448] border-[#BEEBD3] dark:bg-[#38B27B]/20 dark:text-[#7FE0B3] dark:border-[#38B27B]/35',
    dot: 'bg-[#2AA86B]',
  },
  Lost: {
    pill: 'bg-[#FDF0F0] text-[#A8383B] border-[#F5D0D1] dark:bg-[#D96B6E]/20 dark:text-[#F2A4A6] dark:border-[#D96B6E]/35',
    dot: 'bg-[#D95357]',
  },
};

export default function Badge({ stage, size = 'sm', className = '' }) {
  const normalized = normalizeStage(stage);
  const style = STAGE_STYLES[normalized] || STAGE_STYLES.New;
  const sizeClass = size === 'md' ? 'px-3 py-1 text-xs' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold border whitespace-nowrap ${sizeClass} ${style.pill} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} aria-hidden="true" />
      <span>{normalized}</span>
    </span>
  );
}
