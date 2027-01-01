import React, { useState } from 'react';
import {
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  Circle,
  Edit2,
  ListChecks,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  daysUntilDue,
  getWeekBadgeLabel,
  getWeekStartYmd,
  WORKPLAN_STATUS_META,
  WorkplanStatus,
  WorkplanSubTask,
} from '../lib/workplanUtils';

interface TaskSubtasksPanelProps {
  subtasks: WorkplanSubTask[];
  canEdit: boolean;
  primaryColor?: string;
  /** When inside a weekly bucket, optionally focus subtasks due in that week unless parent is also in that week */
  filterWeekStart?: string | null;
  parentInFilteredWeek?: boolean;
  showAddTrigger?: boolean;
  onChangeSubtasks: (nextSubtasks: WorkplanSubTask[]) => void;
}

export const TaskSubtasksPanel: React.FC<TaskSubtasksPanelProps> = ({
  subtasks,
  canEdit,
  primaryColor = '#9E1B32',
  filterWeekStart = null,
  parentInFilteredWeek = true,
  showAddTrigger = true,
  onChangeSubtasks,
}) => {
  const [showAllWeeks, setShowAllWeeks] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDueDate, setNewDueDate] = useState('');

  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editingDueId, setEditingDueId] = useState<string | null>(null);
  const [editDueDraft, setEditDueDraft] = useState('');

  const currentWeekStart = getWeekStartYmd();

  const totalCount = subtasks.length;
  const doneCount = subtasks.filter(s => s.status === 'completed').length;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const isWeekMatch = (sub: WorkplanSubTask): boolean => {
    if (!filterWeekStart || showAllWeeks || parentInFilteredWeek) return true;
    return Boolean(sub.due_date && getWeekStartYmd(sub.due_date) === filterWeekStart);
  };

  const visibleSubtasks = subtasks.filter(isWeekMatch);
  const hiddenCount = totalCount - visibleSubtasks.length;

  if (totalCount === 0 && !isAdding) {
    if (!canEdit || !showAddTrigger) return null;
    return (
      <div className="mt-1.5 pl-6">
        <button
          type="button"
          onClick={() => setIsAdding(true)}
          className="text-[10px] font-bold text-slate-500 hover:text-[#9E1B32] inline-flex items-center gap-1 cursor-pointer transition-colors"
        >
          <Plus className="w-3 h-3" />
          <span>Add sub-task</span>
        </button>
      </div>
    );
  }

  const handleAddSubtask = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newTitle.trim()) return;
    const item: WorkplanSubTask = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: newTitle.trim(),
      due_date: newDueDate || null,
      status: 'not_started',
    };
    onChangeSubtasks([...subtasks, item]);
    setNewTitle('');
    setNewDueDate('');
  };

  const handleToggleSubStatus = (sub: WorkplanSubTask) => {
    if (!canEdit) return;
    const nextStatus: WorkplanStatus = sub.status === 'completed' ? 'in_progress' : 'completed';
    onChangeSubtasks(subtasks.map(s => (s.id === sub.id ? { ...s, status: nextStatus } : s)));
  };

  const handleChangeSubStatus = (subId: string, status: WorkplanStatus) => {
    if (!canEdit) return;
    onChangeSubtasks(subtasks.map(s => (s.id === subId ? { ...s, status } : s)));
  };

  const handleSaveSubTitle = (subId: string) => {
    if (!editTitle.trim()) return;
    onChangeSubtasks(subtasks.map(s => (s.id === subId ? { ...s, title: editTitle.trim() } : s)));
    setEditingSubId(null);
    setEditTitle('');
  };

  const handleSaveSubDueDate = (subId: string, nextDate: string | null) => {
    onChangeSubtasks(subtasks.map(s => (s.id === subId ? { ...s, due_date: nextDate || null } : s)));
    setEditingDueId(null);
    setEditDueDraft('');
  };

  const handleDeleteSub = (subId: string) => {
    onChangeSubtasks(subtasks.filter(s => s.id !== subId));
  };

  return (
    <div className="mt-2 ml-4 sm:ml-6 bg-slate-50/90 border border-slate-200/90 rounded-xl p-2.5 space-y-2">
      {/* Sub-tasks Header & Progress */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
            <ListChecks className="w-3.5 h-3.5 text-[#9E1B32]" />
            <span>Sub-tasks ({doneCount}/{totalCount})</span>
          </span>
          {totalCount > 0 && (
            <div className="w-16 h-1.5 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          )}
          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => setShowAllWeeks(true)}
              className="text-[10px] font-bold text-[#9E1B32] hover:underline cursor-pointer"
            >
              +{hiddenCount} in other week{hiddenCount > 1 ? 's' : ''} (show all)
            </button>
          )}
          {showAllWeeks && filterWeekStart && !parentInFilteredWeek && (
            <button
              type="button"
              onClick={() => setShowAllWeeks(false)}
              className="text-[10px] font-bold text-slate-500 hover:underline cursor-pointer"
            >
              Filter to this week
            </button>
          )}
        </div>

        {canEdit && showAddTrigger && !isAdding && (
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-white hover:bg-red-50 border border-slate-200 text-slate-700 hover:text-[#9E1B32] inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Sub-task</span>
          </button>
        )}
      </div>

      {/* Sub-task Rows */}
      {visibleSubtasks.length > 0 && (
        <div className="divide-y divide-slate-200/70 bg-white rounded-lg border border-slate-200/80 overflow-hidden">
          {visibleSubtasks.map(sub => {
            const subDone = sub.status === 'completed';
            const stMeta = WORKPLAN_STATUS_META[sub.status || 'not_started'];
            const dLeft = daysUntilDue(sub.due_date);
            const isOverdue = !subDone && dLeft !== null && dLeft < 0;
            const subWeek = sub.due_date ? getWeekStartYmd(sub.due_date) : null;
            const isOtherWeek = Boolean(
              filterWeekStart && subWeek && subWeek !== filterWeekStart
            );

            return (
              <div
                key={sub.id}
                className={`px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] ${
                  isOverdue ? 'bg-red-50/35' : subDone ? 'bg-slate-50/70' : ''
                }`}
              >
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => handleToggleSubStatus(sub)}
                    className={`mt-0.5 shrink-0 ${canEdit ? 'cursor-pointer' : 'cursor-default'}`}
                    title={subDone ? 'Reopen sub-task' : 'Mark sub-task completed'}
                  >
                    {subDone ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-slate-400 hover:text-[#9E1B32]" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    {editingSubId === sub.id ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={e => setEditTitle(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveSubTitle(sub.id);
                            } else if (e.key === 'Escape') {
                              setEditingSubId(null);
                            }
                          }}
                          autoFocus
                          className="flex-1 min-w-[140px] px-2 py-0.5 bg-white border border-[#9E1B32] rounded text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveSubTitle(sub.id)}
                          className="p-1 rounded bg-emerald-600 text-white cursor-pointer"
                          title="Save title"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSubId(null)}
                          className="p-1 rounded bg-slate-200 text-slate-700 cursor-pointer"
                          title="Cancel"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`font-semibold leading-snug ${
                            subDone ? 'line-through text-slate-400' : 'text-slate-800'
                          }`}
                        >
                          {sub.title}
                        </span>

                        {/* Sub-task Due Date (Always editable after adding or overdue) */}
                        {editingDueId === sub.id ? (
                          <span className="inline-flex items-center gap-1">
                            <input
                              type="date"
                              value={editDueDraft}
                              onChange={e => {
                                const val = e.target.value;
                                setEditDueDraft(val);
                                if (/^(19|20)\d{2}-\d{2}-\d{2}$/.test(val)) {
                                  handleSaveSubDueDate(sub.id, val);
                                }
                              }}
                              onKeyDown={e => {
                                if (e.key === 'Enter' && /^(19|20)\d{2}-\d{2}-\d{2}$/.test(editDueDraft)) {
                                  e.preventDefault();
                                  handleSaveSubDueDate(sub.id, editDueDraft);
                                } else if (e.key === 'Escape') {
                                  setEditingDueId(null);
                                }
                              }}
                              className="px-1.5 py-0.2 bg-white border border-[#9E1B32] rounded text-[10px] text-slate-800"
                              autoFocus
                            />
                            {sub.due_date && (
                              <button
                                type="button"
                                onClick={() => handleSaveSubDueDate(sub.id, null)}
                                className="text-[10px] font-bold text-red-600 hover:underline cursor-pointer"
                                title="Clear due date"
                              >
                                Clear
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setEditingDueId(null)}
                              className="p-0.5 text-slate-500 hover:text-slate-800 cursor-pointer"
                              title="Close date picker"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ) : sub.due_date ? (
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => {
                              if (!canEdit) return;
                              setEditingDueId(sub.id);
                              setEditDueDraft(sub.due_date || '');
                            }}
                            className={`text-[10px] font-bold px-1.5 py-0.2 rounded border inline-flex items-center gap-1 ${
                              canEdit ? 'cursor-pointer hover:opacity-85' : 'cursor-default'
                            } ${
                              isOverdue
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : 'bg-slate-50 text-slate-600 border-gray-200'
                            }`}
                            title={canEdit ? 'Click to change sub-task due date' : undefined}
                          >
                            <CalendarIcon className="w-2.5 h-2.5" />
                            <span>{sub.due_date}</span>
                            {isOverdue && <span>· Overdue {Math.abs(dLeft!)}d</span>}
                            {isOtherWeek && subWeek && (
                              <span className="text-slate-400">
                                ({getWeekBadgeLabel(subWeek, currentWeekStart)})
                              </span>
                            )}
                          </button>
                        ) : (
                          canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDueId(sub.id);
                                setEditDueDraft('');
                              }}
                              className="text-[10px] font-semibold text-slate-400 hover:text-[#9E1B32] inline-flex items-center gap-0.5 cursor-pointer"
                              title="Set sub-task due date"
                            >
                              <CalendarIcon className="w-2.5 h-2.5" />
                              <span>+ Due</span>
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Controls */}
                <div className="flex items-center gap-1 shrink-0">
                  <select
                    disabled={!canEdit}
                    value={sub.status}
                    onChange={e => handleChangeSubStatus(sub.id, e.target.value as WorkplanStatus)}
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${stMeta.cls} ${
                      canEdit ? 'cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    {(Object.keys(WORKPLAN_STATUS_META) as WorkplanStatus[]).map(k => (
                      <option key={k} value={k}>
                        {WORKPLAN_STATUS_META[k].shortLabel}
                      </option>
                    ))}
                  </select>

                  {canEdit && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSubId(sub.id);
                          setEditTitle(sub.title);
                        }}
                        className="p-0.5 text-slate-400 hover:text-blue-600 rounded cursor-pointer"
                        title="Edit sub-task title"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSub(sub.id)}
                        className="p-0.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                        title="Delete sub-task"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Inline Add Sub-task Row */}
      {canEdit && isAdding && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <input
            type="text"
            value={newTitle}
            onChange={e => setNewTitle(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddSubtask();
              } else if (e.key === 'Escape') {
                setIsAdding(false);
                setNewTitle('');
                setNewDueDate('');
              }
            }}
            placeholder="Sub-task title..."
            autoFocus
            className="flex-1 min-w-[160px] px-2 py-1 bg-white border border-gray-300 rounded-md text-[11px] focus:outline-none focus:border-[#9E1B32]"
          />
          <input
            type="date"
            value={newDueDate}
            onChange={e => setNewDueDate(e.target.value)}
            title="Sub-task due date (optional)"
            className="px-2 py-1 bg-white border border-gray-300 rounded-md text-[11px] text-slate-700"
          />
          <button
            type="button"
            disabled={!newTitle.trim()}
            onClick={() => handleAddSubtask()}
            className="px-2.5 py-1 rounded-md text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
            style={{ backgroundColor: primaryColor }}
          >
            <Plus className="w-3 h-3" /> Add
          </button>
          <button
            type="button"
            onClick={() => {
              setIsAdding(false);
              setNewTitle('');
              setNewDueDate('');
            }}
            className="px-2 py-1 rounded-md border border-gray-200 bg-white text-slate-600 text-[11px] font-bold hover:bg-slate-100 cursor-pointer"
          >
            Done
          </button>
        </div>
      )}
    </div>
  );
};
