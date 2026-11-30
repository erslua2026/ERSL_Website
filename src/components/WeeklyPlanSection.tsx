import React from 'react';
import {
  ArrowUpRight,
  Calendar as CalendarIcon,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  FolderGit2,
  Loader2,
} from 'lucide-react';
import {
  formatWeekRangeLabel,
  getWeekBadgeLabel,
  getWeekClassification,
} from '../lib/workplanUtils';

interface WeeklyPlanSectionProps {
  weekStartYmd: string;
  currentWeekStartYmd: string;
  totalCount: number;
  doneCount: number;
  activeCount: number;
  overdueCount: number;
  isExpanded: boolean;
  onToggleExpand: () => void;
  unfinishedCount?: number;
  onRollForwardUnfinished?: () => void;
  onSyncWeekToBox?: () => void;
  boxSyncState?: 'idle' | 'syncing' | 'synced' | 'error';
  onDownloadWeekMarkdown?: () => void;
  children: React.ReactNode;
}

/**
 * Collapsible weekly card used across Work Plan and Member Weekly To-Do Lists.
 * Current and upcoming weeks expand at the top; previous weeks roll down and collapse to save space.
 */
export const WeeklyPlanSection: React.FC<WeeklyPlanSectionProps> = ({
  weekStartYmd,
  currentWeekStartYmd,
  totalCount,
  doneCount,
  activeCount,
  overdueCount,
  isExpanded,
  onToggleExpand,
  unfinishedCount = 0,
  onRollForwardUnfinished,
  onSyncWeekToBox,
  boxSyncState = 'idle',
  onDownloadWeekMarkdown,
  children,
}) => {
  const cls = getWeekClassification(weekStartYmd, currentWeekStartYmd);
  const badge = getWeekBadgeLabel(weekStartYmd, currentWeekStartYmd);
  const rangeLabel = formatWeekRangeLabel(weekStartYmd);
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
  const isPast = cls === 'past';
  const isCurrent = cls === 'current';

  const containerStyle = isCurrent
    ? 'border-[#9E1B32]/35 bg-white shadow-xs'
    : cls === 'upcoming'
      ? 'border-blue-200 bg-white shadow-2xs'
      : 'border-gray-200 bg-slate-50/70';

  const badgeStyle = isCurrent
    ? 'bg-[#9E1B32] text-white'
    : cls === 'upcoming'
      ? 'bg-blue-600 text-white'
      : 'bg-slate-200 text-slate-700';

  return (
    <div className={`rounded-2xl border overflow-hidden transition-all ${containerStyle}`}>
      {/* Clickable Week Header / Minimized Dropdown Bar */}
      <div
        role="button"
        tabIndex={0}
        onClick={onToggleExpand}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggleExpand();
          }
        }}
        className={`px-3.5 sm:px-4 ${
          isPast && !isExpanded ? 'py-2' : 'py-2.5'
        } flex flex-wrap items-center justify-between gap-2 cursor-pointer select-none transition-colors ${
          isCurrent
            ? 'bg-red-50/35 hover:bg-red-50/55 border-b border-red-100/80'
            : cls === 'upcoming'
              ? 'bg-blue-50/35 hover:bg-blue-50/55 border-b border-blue-100'
              : `hover:bg-slate-100/80 ${isExpanded ? 'border-b border-gray-200 bg-white/70' : ''}`
        }`}
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-slate-500 shrink-0">
            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </span>
          <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${badgeStyle}`}>
            {badge}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-slate-900">
            <CalendarIcon className="w-3.5 h-3.5 text-[#9E1B32] shrink-0" />
            <span>{rangeLabel}</span>
          </span>
          <span className="text-[11px] font-bold text-slate-500">
            · {doneCount}/{totalCount} Done ({pct}%)
          </span>
          {activeCount > 0 && (
            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 border border-blue-200">
              {activeCount} active
            </span>
          )}
          {overdueCount > 0 && (
            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-red-50 text-red-700 border border-red-200">
              {overdueCount} overdue
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0" onClick={e => e.stopPropagation()}>
          {isPast && unfinishedCount > 0 && onRollForwardUnfinished && (
            <button
              type="button"
              onClick={onRollForwardUnfinished}
              className="text-[10px] font-extrabold px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 inline-flex items-center gap-1 cursor-pointer"
              title="Move unfinished tasks from this previous week into This Week"
            >
              <ArrowUpRight className="w-3 h-3" />
              <span>Move {unfinishedCount} Unfinished to This Week</span>
            </button>
          )}

          {onSyncWeekToBox && (
            <button
              type="button"
              disabled={boxSyncState === 'syncing'}
              onClick={onSyncWeekToBox}
              className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border inline-flex items-center gap-1 cursor-pointer transition-colors ${
                boxSyncState === 'synced'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : boxSyncState === 'error'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-200'
              }`}
              title="Update this week's summary file in UA Box"
            >
              {boxSyncState === 'syncing' ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : boxSyncState === 'synced' ? (
                <Check className="w-3 h-3" />
              ) : (
                <FolderGit2 className="w-3 h-3" />
              )}
              <span>
                {boxSyncState === 'syncing'
                  ? 'Syncing Box...'
                  : boxSyncState === 'synced'
                    ? 'Box Updated'
                    : 'Update Box'}
              </span>
            </button>
          )}

          {onDownloadWeekMarkdown && (
            <button
              type="button"
              onClick={onDownloadWeekMarkdown}
              className="p-1 rounded-lg bg-white hover:bg-slate-100 border border-gray-200 text-slate-600 cursor-pointer"
              title="Download this week's Markdown summary"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleExpand}
            className="text-[10px] font-bold text-slate-500 hover:text-slate-800 px-1.5 py-1 cursor-pointer"
          >
            {isExpanded ? 'Minimize' : 'Show'}
          </button>
        </div>
      </div>

      {/* Expandable Body */}
      {isExpanded && <div className="p-3 bg-white">{children}</div>}
    </div>
  );
};
