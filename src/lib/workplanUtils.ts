import { initialPeople } from '../data/initialData';
import type { Person, ProjectContentBlock, ProjectSubPageData, User } from '../types';
import {
  buildEntityBoxFolderName,
  uploadNamedTextFileToBox,
} from './boxSync';
import { getCloudData, setCloudData } from './cloudStore';
import { Profile, supabase } from './supabase';

export type WorkplanStatus = 'not_started' | 'in_progress' | 'completed' | 'discuss_with_liu';

export interface WorkplanSubTask {
  id: string;
  title: string;
  due_date?: string | null;
  status: WorkplanStatus;
}

export interface WorkplanTask {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  due_date: string | null;
  status: WorkplanStatus;
  week_start?: string | null;
  created_at?: string | null;
  subtasks?: WorkplanSubTask[];
}

export interface WorkplanComment {
  id: string;
  task_id: string;
  author_id?: string;
  author_name: string;
  body: string;
  created_at: string;
}

export function formatYmdLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseYmdLocal(ymd?: string | null): Date | null {
  if (!ymd || typeof ymd !== 'string') return null;
  const match = ymd.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Returns the Monday (YYYY-MM-DD, local calendar) of the week containing the given date.
 */
export function getWeekStartYmd(dateInput?: string | Date | null): string {
  let d: Date | null = null;
  if (dateInput instanceof Date) {
    d = new Date(dateInput.getFullYear(), dateInput.getMonth(), dateInput.getDate());
  } else if (typeof dateInput === 'string' && dateInput.trim()) {
    d = parseYmdLocal(dateInput);
    if (!d) {
      const parsed = new Date(dateInput);
      if (!Number.isNaN(parsed.getTime())) {
        d = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
      }
    }
  }
  if (!d) {
    const now = new Date();
    d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  const dayOfWeek = d.getDay(); // 0=Sun, 1=Mon, ...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  d.setDate(d.getDate() + diffToMonday);
  return formatYmdLocal(d);
}

export function getWeekEndYmd(weekStartYmd: string): string {
  const d = parseYmdLocal(weekStartYmd) || parseYmdLocal(getWeekStartYmd())!;
  d.setDate(d.getDate() + 6);
  return formatYmdLocal(d);
}

export function addWeeksToYmd(weekStartYmd: string, offsetWeeks: number): string {
  const d = parseYmdLocal(weekStartYmd) || parseYmdLocal(getWeekStartYmd())!;
  d.setDate(d.getDate() + offsetWeeks * 7);
  return getWeekStartYmd(d);
}

function extractEpochMsFromId(id?: string): number | null {
  if (!id || typeof id !== 'string') return null;
  const match = id.match(/(?:task|blk)-(\d{13})(?:\D|$)/);
  if (!match) return null;
  const ms = Number(match[1]);
  // Sanity bounds (between year 2020 and 2100)
  return Number.isFinite(ms) && ms > 1577836800000 && ms < 4102444800000 ? ms : null;
}

/**
 * Resolves the canonical Monday YYYY-MM-DD week bucket for a task or student to-do block.
 */
export function resolveTaskWeekStartYmd(item: {
  id?: string;
  week_start?: string | null;
  due_date?: string | null;
  date?: string | null;
  created_at?: string | null;
  subtasks?: Array<{ due_date?: string | null }>;
}): string {
  const due = item.due_date ?? item.date;
  const hasParentDue = Boolean(due && parseYmdLocal(due));
  const subWeeks = Array.isArray(item.subtasks)
    ? item.subtasks
        .map(sub => (sub?.due_date && parseYmdLocal(sub.due_date) ? getWeekStartYmd(sub.due_date) : null))
        .filter((w): w is string => Boolean(w))
    : [];

  if (!hasParentDue && subWeeks.length > 0) {
    return [...subWeeks].sort()[0];
  }
  if (item.week_start && parseYmdLocal(item.week_start)) {
    return getWeekStartYmd(item.week_start);
  }
  if (hasParentDue && due) {
    return getWeekStartYmd(due);
  }
  if (item.created_at) {
    const parsed = new Date(item.created_at);
    if (!Number.isNaN(parsed.getTime())) {
      return getWeekStartYmd(parsed);
    }
  }
  const idMs = extractEpochMsFromId(item.id);
  if (idMs) {
    return getWeekStartYmd(new Date(idMs));
  }
  return getWeekStartYmd(new Date());
}

export function getWeekClassification(
  weekStartYmd: string,
  currentWeekStartYmd = getWeekStartYmd()
): 'current' | 'upcoming' | 'past' {
  if (weekStartYmd === currentWeekStartYmd) return 'current';
  return weekStartYmd > currentWeekStartYmd ? 'upcoming' : 'past';
}

export function getWeekBadgeLabel(
  weekStartYmd: string,
  currentWeekStartYmd = getWeekStartYmd()
): string {
  if (weekStartYmd === currentWeekStartYmd) return 'This Week';
  if (weekStartYmd === addWeeksToYmd(currentWeekStartYmd, 1)) return 'Next Week';
  if (weekStartYmd > currentWeekStartYmd) return 'Upcoming';
  if (weekStartYmd === addWeeksToYmd(currentWeekStartYmd, -1)) return 'Last Week';
  return 'Previous Week';
}

export function formatWeekRangeLabel(weekStartYmd: string): string {
  const start = parseYmdLocal(weekStartYmd);
  const end = parseYmdLocal(getWeekEndYmd(weekStartYmd));
  if (!start || !end) return weekStartYmd;
  const sameYear = start.getFullYear() === end.getFullYear();
  const sameMonth = sameYear && start.getMonth() === end.getMonth();
  const startStr = start.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
  const endStr = sameMonth
    ? `${end.getDate()}, ${end.getFullYear()}`
    : end.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
  return `${startStr} – ${endStr}`;
}

export function getEarliestSubtaskWeekStartYmd(
  subtasks?: Array<{ due_date?: string | null }>
): string | null {
  if (!Array.isArray(subtasks)) return null;
  const weeks = subtasks
    .map(sub => (sub?.due_date && parseYmdLocal(sub.due_date) ? getWeekStartYmd(sub.due_date) : null))
    .filter((w): w is string => Boolean(w))
    .sort();
  return weeks[0] || null;
}

/**
 * Returns every Monday YYYY-MM-DD week bucket a task belongs to (its own resolved week plus any subtask due-date weeks).
 */
export function getTaskWeekStartsYmd(item: {
  id?: string;
  week_start?: string | null;
  due_date?: string | null;
  date?: string | null;
  created_at?: string | null;
  subtasks?: Array<{ due_date?: string | null }>;
}): string[] {
  const subWeeks = Array.isArray(item.subtasks)
    ? item.subtasks
        .map(sub => (sub?.due_date && parseYmdLocal(sub.due_date) ? getWeekStartYmd(sub.due_date) : null))
        .filter((w): w is string => Boolean(w))
    : [];
  const hasParentDue = Boolean((item.due_date ?? item.date) && parseYmdLocal(item.due_date ?? item.date));
  if (!hasParentDue && subWeeks.length > 0) {
    return Array.from(new Set(subWeeks));
  }
  const weeks = new Set<string>([resolveTaskWeekStartYmd(item), ...subWeeks]);
  return Array.from(weeks);
}

/**
 * Sorts week keys in rolling order: Current Week at the top, Upcoming Weeks right below it
 * (nearest upcoming first), and Past Weeks rolled down below in reverse chronological order.
 */
export function sortWeekStartsRolling(
  weekStarts: Iterable<string>,
  currentWeekStartYmd = getWeekStartYmd()
): string[] {
  const unique = Array.from(new Set(weekStarts));
  return unique.sort((a, b) => {
    const clsA = getWeekClassification(a, currentWeekStartYmd);
    const clsB = getWeekClassification(b, currentWeekStartYmd);
    const rank = { current: 0, upcoming: 1, past: 2 };
    if (rank[clsA] !== rank[clsB]) return rank[clsA] - rank[clsB];
    if (clsA === 'upcoming') return a.localeCompare(b);
    return b.localeCompare(a);
  });
}

export function buildWeeklyPlanMarkdown(params: {
  heading: string;
  weekStartYmd: string;
  tasks: Array<{
    title: string;
    description?: string;
    due_date?: string | null;
    status: WorkplanStatus;
    ownerName?: string;
    subtasks?: WorkplanSubTask[];
  }>;
}): string {
  const rangeLabel = formatWeekRangeLabel(params.weekStartYmd);
  const total = params.tasks.length;
  const done = params.tasks.filter(t => t.status === 'completed').length;
  const lines: string[] = [
    `# ${params.heading}`,
    `**Week:** ${rangeLabel} (Monday ${params.weekStartYmd})`,
    `**Progress:** ${done}/${total} Completed (${total > 0 ? Math.round((done / total) * 100) : 0}%)`,
    `**Synced:** ${new Date().toISOString()}`,
    '',
    '## Tasks & Weekly Deliverables',
  ];
  if (params.tasks.length === 0) {
    lines.push('- _No tasks logged for this week yet._');
  } else {
    params.tasks.forEach(t => {
      const check = t.status === 'completed' ? 'x' : ' ';
      const stLabel = WORKPLAN_STATUS_META[t.status]?.label || t.status;
      const ownerPart = t.ownerName ? ` | Assignee: ${t.ownerName}` : '';
      const duePart = t.due_date ? ` | Due: ${t.due_date}` : '';
      lines.push(`- [${check}] **${t.title}** (${stLabel}${ownerPart}${duePart})`);
      if (t.description && t.description.trim()) {
        lines.push(`  - ${t.description.trim().replace(/\r?\n/g, ' ')}`);
      }
      if (Array.isArray(t.subtasks) && t.subtasks.length > 0) {
        t.subtasks.forEach(sub => {
          const subCheck = sub.status === 'completed' ? 'x' : ' ';
          const subSt = WORKPLAN_STATUS_META[sub.status]?.label || sub.status;
          const subDue = sub.due_date ? ` | Due: ${sub.due_date}` : '';
          lines.push(`  - [${subCheck}] ${sub.title} (${subSt}${subDue})`);
        });
      }
    });
  }
  return lines.join('\n');
}

/**
 * Uploads or updates a weekly summary Markdown file in UA Box (in-place per week).
 */
export async function syncWeeklyPlanSnapshotToBox(params: {
  scope: 'lab' | 'member';
  person?: Person | null;
  weekStartYmd: string;
  tasks: Array<{
    title: string;
    description?: string;
    due_date?: string | null;
    status: WorkplanStatus;
    ownerName?: string;
    subtasks?: WorkplanSubTask[];
  }>;
}): Promise<{ ok: boolean; fileName: string; shareUrl?: string; error?: string }> {
  const { scope, person, weekStartYmd, tasks } = params;
  const fileName =
    scope === 'member' && person
      ? `Weekly_ToDo_${weekStartYmd}.md`
      : `Weekly_Workplan_${weekStartYmd}.md`;
  const heading =
    scope === 'member' && person
      ? `ERSL Weekly To-Do & Work Plan — ${person.name}`
      : 'ERSL Lab Weekly Work Plan Summary';
  const content = buildWeeklyPlanMarkdown({ heading, weekStartYmd, tasks });
  const destination =
    scope === 'member' && person
      ? (`people/${buildEntityBoxFolderName(person.name, person.id)}` as `people/${string}`)
      : 'workplan';

  const res = await uploadNamedTextFileToBox({
    fileName,
    content,
    contentType: 'text/markdown;charset=utf-8',
    destination,
    isPrivate: true,
  });

  return {
    ok: res.ok,
    fileName,
    shareUrl: res.shareUrl,
    error: res.error,
  };
}

export const WORKPLAN_STATUS_META: Record<
  WorkplanStatus,
  { label: string; shortLabel: string; cls: string; dot: string }
> = {
  not_started: {
    label: 'Not yet started',
    shortLabel: 'Not started',
    cls: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-400',
  },
  in_progress: {
    label: 'In process',
    shortLabel: 'In process',
    cls: 'bg-blue-100 text-blue-700 border-blue-200',
    dot: 'bg-blue-500',
  },
  completed: {
    label: 'Completed',
    shortLabel: 'Done',
    cls: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  discuss_with_liu: {
    label: 'Need to discuss with Dr. Liu',
    shortLabel: 'Discuss w/ Liu',
    cls: 'bg-amber-100 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
  },
};

export const WORKPLAN_UPDATED_EVENT = 'ersl-workplan-updated';
export const STUDENT_WORKSPACES_UPDATED_EVENT = 'ersl-student-workspaces-updated';

const KNOWN_OWNER_ALIASES: Record<string, string> = {
  'user-liu': 'person-liu',
  'user-mandal': 'person-mandal',
  'user-naveen': 'person-purushothaman',
};

let lastWorkplanMutationAt = 0;

export function markWorkplanLocalWrite() {
  lastWorkplanMutationAt = Date.now();
  try {
    localStorage.setItem('ersl_workplan_dirty_at', String(lastWorkplanMutationAt));
  } catch {}
}

export function isWorkplanLocallyDirty(windowMs = 6000): boolean {
  if (Date.now() - lastWorkplanMutationAt < windowMs) return true;
  try {
    const raw = Number(localStorage.getItem('ersl_workplan_dirty_at') || '0');
    return Number.isFinite(raw) && Date.now() - raw < windowMs;
  } catch {
    return false;
  }
}

export function daysUntilDue(d: string | null | undefined): number | null {
  if (!d) return null;
  const parsed = new Date(`${d}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((parsed.getTime() - today.getTime()) / 86400000);
}

export function normalizeWorkplanEmail(email?: string): string {
  return (email || '').trim().toLowerCase();
}

function normalizePersonName(name?: string): string {
  return (name || '')
    .replace(/\b(dr|prof|professor|mr|ms|mrs)\.?\s+/gi, '')
    .trim()
    .toLowerCase();
}

export function buildWorkplanPersonLookup(peopleList: Person[] = initialPeople) {
  const emailToPersonId = new Map<string, string>();
  const idToEmail = new Map<string, string>();
  const idToName = new Map<string, string>();

  [...initialPeople, ...peopleList].forEach(p => {
    const email = normalizeWorkplanEmail(
      p.email || (p.id === 'person-purushothaman' ? 'npurushothaman@ua.edu' : '')
    );
    if (email) {
      emailToPersonId.set(email, p.id);
      idToEmail.set(p.id, email);
    }
    if (p.name) {
      idToName.set(p.id, normalizePersonName(p.name));
    }
  });

  try {
    const rawProfiles = localStorage.getItem('ersl_workplan_profiles');
    if (rawProfiles) {
      const parsed = JSON.parse(rawProfiles);
      if (Array.isArray(parsed)) {
        parsed.forEach((prof: { id?: string; email?: string; name?: string }) => {
          const email = normalizeWorkplanEmail(prof?.email);
          if (prof?.id && email) {
            idToEmail.set(prof.id, email);
            if (!emailToPersonId.has(email)) {
              emailToPersonId.set(email, prof.id);
            }
          }
          if (prof?.id && prof?.name && !idToName.has(prof.id)) {
            idToName.set(prof.id, normalizePersonName(prof.name));
          }
        });
      }
    }
  } catch {}

  return { emailToPersonId, idToEmail, idToName };
}

export function matchesPersonWorkplanOwner(
  ownerId: string | undefined,
  person: Person,
  peopleList: Person[] = initialPeople
): boolean {
  if (!ownerId || !person) return false;
  if (ownerId === person.id) return true;
  if (KNOWN_OWNER_ALIASES[ownerId] === person.id) return true;
  if (KNOWN_OWNER_ALIASES[person.id] === ownerId) return true;

  const { emailToPersonId, idToEmail, idToName } = buildWorkplanPersonLookup(peopleList);
  const personEmail = normalizeWorkplanEmail(
    person.email || (person.id === 'person-purushothaman' ? 'npurushothaman@ua.edu' : '')
  );
  const ownerEmail = idToEmail.get(ownerId);

  if (personEmail && ownerEmail && personEmail === ownerEmail) return true;
  if (personEmail && emailToPersonId.get(personEmail) === ownerId) return true;

  const personName = normalizePersonName(person.name);
  const ownerName = idToName.get(ownerId);
  if (personName && ownerName && personName === ownerName) return true;
  return false;
}

export function readLocalWorkplanTasks(): WorkplanTask[] {
  try {
    const raw = localStorage.getItem('ersl_tasks');
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function readLocalStudentWorkspaces(): Record<string, ProjectSubPageData> {
  try {
    const raw = localStorage.getItem('ersl_subpage_students');
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function todoBlockToWorkplanTask(personId: string, blk: ProjectContentBlock): WorkplanTask {
  const st: WorkplanStatus =
    blk.completed
      ? 'completed'
      : blk.status === 'in_progress' ||
          blk.status === 'discuss_with_liu' ||
          blk.status === 'not_started' ||
          blk.status === 'completed'
        ? blk.status
        : 'not_started';
  const idMs = extractEpochMsFromId(blk.id);
  const subtasks: WorkplanSubTask[] | undefined = Array.isArray(blk.subtasks)
    ? blk.subtasks.map(s => ({
        id: s.id,
        title: s.title,
        due_date: s.due_date || null,
        status: s.completed
          ? 'completed'
          : s.status === 'in_progress' ||
              s.status === 'discuss_with_liu' ||
              s.status === 'not_started' ||
              s.status === 'completed'
            ? s.status
            : 'not_started',
      }))
    : undefined;
  return {
    id: blk.id,
    owner_id: personId,
    title: blk.title,
    description: blk.body || '',
    due_date: blk.date || null,
    status: st,
    week_start: resolveTaskWeekStartYmd(blk),
    created_at: idMs ? new Date(idMs).toISOString() : null,
    ...(subtasks ? { subtasks } : {}),
  };
}

/**
 * Merges any student `Weekly To-Do List` blocks from `ersl_subpage_students`
 * that do not yet exist in `tasks`, so Work Plan Manager & To-Do list never diverge.
 */
export function mergeStudentTodosIntoTasks(
  tasks: WorkplanTask[],
  workspaces?: Record<string, ProjectSubPageData>
): { tasks: WorkplanTask[]; addedAny: boolean } {
  const map = workspaces || readLocalStudentWorkspaces();
  const byId = new Map<string, WorkplanTask>();
  tasks.forEach(t => {
    if (t && t.id) byId.set(t.id, t);
  });

  let addedAny = false;
  Object.entries(map).forEach(([personId, sub]) => {
    const todoTab = sub?.customSubTabs?.find(t => t.kind === 'todo' || t.id === 'todo');
    if (!todoTab || !Array.isArray(todoTab.blocks)) return;
    todoTab.blocks.forEach(blk => {
      if (!blk || !blk.id || !blk.title) return;
      if (!byId.has(blk.id)) {
        byId.set(blk.id, todoBlockToWorkplanTask(personId, blk));
        addedAny = true;
      }
    });
  });

  return {
    tasks: Array.from(byId.values()),
    addedAny,
  };
}

/**
 * Mirrors a Work Plan task status/edit/delete back into any matching `todo` tab block
 * stored inside `ersl_subpage_students` (local + cloud + live React event).
 */
export function mirrorTaskToStudentWorkspaces(
  mode: 'update' | 'delete',
  taskId: string,
  patch?: Partial<WorkplanTask>
): void {
  const workspaces = readLocalStudentWorkspaces();
  let changed = false;

  const nextWorkspaces: Record<string, ProjectSubPageData> = { ...workspaces };
  Object.entries(workspaces).forEach(([personId, sub]) => {
    if (!sub || !Array.isArray(sub.customSubTabs)) return;
    let personChanged = false;
    const nextTabs = sub.customSubTabs.map(tab => {
      if (tab.kind !== 'todo' && tab.id !== 'todo') return tab;
      if (!Array.isArray(tab.blocks)) return tab;
      const hasMatch = tab.blocks.some(b => b.id === taskId);
      if (!hasMatch) return tab;

      personChanged = true;
      const nextBlocks =
        mode === 'delete'
          ? tab.blocks.filter(b => b.id !== taskId)
          : tab.blocks.map(b => {
              if (b.id !== taskId) return b;
              const nextStatus = patch?.status ?? (b.completed ? 'completed' : 'not_started');
              return {
                ...b,
                title: patch?.title !== undefined ? patch.title : b.title,
                body: patch?.description !== undefined ? patch.description || undefined : b.body,
                date: patch?.due_date !== undefined ? patch.due_date || undefined : b.date,
                status: nextStatus,
                completed: nextStatus === 'completed',
                subtasks:
                  patch?.subtasks !== undefined
                    ? patch.subtasks.map(s => ({
                        id: s.id,
                        title: s.title,
                        due_date: s.due_date || null,
                        status: s.status,
                        completed: s.status === 'completed',
                      }))
                    : b.subtasks,
              };
            });
      return { ...tab, blocks: nextBlocks };
    });

    if (personChanged) {
      changed = true;
      nextWorkspaces[personId] = { ...sub, customSubTabs: nextTabs };
    }
  });

  if (!changed) return;

  try {
    localStorage.setItem('ersl_subpage_students', JSON.stringify(nextWorkspaces));
  } catch {}
  setCloudData('ersl_subpage_students', nextWorkspaces).catch(() => {});
  window.dispatchEvent(
    new CustomEvent(STUDENT_WORKSPACES_UPDATED_EVENT, { detail: nextWorkspaces })
  );
}

export function mergeWorkplanCommentMaps(
  cloudMap?: Record<string, WorkplanComment[]> | null,
  localMap?: Record<string, WorkplanComment[]> | null
): Record<string, WorkplanComment[]> {
  const out: Record<string, WorkplanComment[]> = {};
  const allKeys = new Set([
    ...Object.keys(cloudMap && typeof cloudMap === 'object' ? cloudMap : {}),
    ...Object.keys(localMap && typeof localMap === 'object' ? localMap : {}),
  ]);
  allKeys.forEach(tid => {
    const a = Array.isArray(cloudMap?.[tid]) ? cloudMap![tid] : [];
    const b = Array.isArray(localMap?.[tid]) ? localMap![tid] : [];
    const byId = new Map<string, WorkplanComment>();
    [...a, ...b].forEach(c => {
      if (c && c.id) byId.set(c.id, c);
    });
    out[tid] = Array.from(byId.values()).sort(
      (x, y) => new Date(x.created_at).getTime() - new Date(y.created_at).getTime()
    );
  });
  return out;
}

export async function refreshWorkplanProfilesCache(): Promise<Profile[]> {
  if (!supabase) return [];
  try {
    const res = await supabase.from('profiles').select('id,name,email,role').in('role', ['admin', 'member']);
    if (res.data && res.data.length > 0) {
      try {
        localStorage.setItem('ersl_workplan_profiles', JSON.stringify(res.data));
      } catch {}
      return res.data as Profile[];
    }
  } catch {}
  return [];
}

export async function fetchWorkplanMatrixSnapshot(): Promise<{
  tasks: WorkplanTask[];
  comments: Record<string, WorkplanComment[]>;
}> {
  const localTasks = readLocalWorkplanTasks();
  const dirty = isWorkplanLocallyDirty();

  // Warm Supabase profile alias cache so UUID owners map reliably to People profiles
  refreshWorkplanProfilesCache().catch(() => {});

  try {
    const { data: cloudMatrix } = await getCloudData<{
      tasks?: WorkplanTask[];
      comments?: Record<string, WorkplanComment[]>;
    }>('ersl_workplan_matrix');

    const baseTasks = dirty
      ? localTasks
      : Array.isArray(cloudMatrix?.tasks)
        ? cloudMatrix.tasks
        : localTasks;

    const { tasks: withStudentTodos } = mergeStudentTodosIntoTasks(baseTasks);
    const cloudComments =
      cloudMatrix?.comments && typeof cloudMatrix.comments === 'object' ? cloudMatrix.comments : {};

    try {
      localStorage.setItem('ersl_tasks', JSON.stringify(withStudentTodos));
    } catch {}

    return { tasks: withStudentTodos, comments: cloudComments };
  } catch {
    const { tasks: withStudentTodos } = mergeStudentTodosIntoTasks(localTasks);
    return { tasks: withStudentTodos, comments: {} };
  }
}

export async function saveWorkplanTaskAction(params: {
  action: 'add' | 'update' | 'delete' | 'add-comment' | 'upsert';
  task?: WorkplanTask;
  taskId?: string;
  patch?: Partial<WorkplanTask>;
  comment?: WorkplanComment;
  currentTasks: WorkplanTask[];
  currentComments: Record<string, WorkplanComment[]>;
  updatedBy?: User | null;
}): Promise<{ tasks: WorkplanTask[]; comments: Record<string, WorkplanComment[]> }> {
  const { action, task, taskId, patch, comment, currentTasks, currentComments, updatedBy } = params;

  markWorkplanLocalWrite();

  let optimisticTasks = currentTasks;
  let optimisticComments = currentComments;

  if (action === 'add' && task) {
    optimisticTasks = currentTasks.some(t => t.id === task.id)
      ? currentTasks.map(t => (t.id === task.id ? task : t))
      : [task, ...currentTasks];
  } else if (action === 'upsert' && task) {
    optimisticTasks = currentTasks.some(t => t.id === task.id)
      ? currentTasks.map(t => (t.id === task.id ? task : t))
      : [task, ...currentTasks];
  } else if (action === 'update' && taskId && patch) {
    optimisticTasks = currentTasks.map(t => (t.id === taskId ? { ...t, ...patch } : t));
  } else if (action === 'delete' && taskId) {
    optimisticTasks = currentTasks.filter(t => t.id !== taskId);
  } else if (action === 'add-comment' && taskId && comment) {
    const existing = currentComments[taskId] || [];
    optimisticComments = { ...currentComments, [taskId]: [...existing, comment] };
    try {
      localStorage.setItem(`ersl_comments_${taskId}`, JSON.stringify(optimisticComments[taskId]));
    } catch {}
  }

  try {
    localStorage.setItem('ersl_tasks', JSON.stringify(optimisticTasks));
  } catch {}

  if (action === 'update' && taskId && patch) {
    mirrorTaskToStudentWorkspaces('update', taskId, patch);
  } else if (action === 'delete' && taskId) {
    mirrorTaskToStudentWorkspaces('delete', taskId);
  }

  // Notify mounted sibling/summary views immediately before awaiting network
  window.dispatchEvent(new CustomEvent(WORKPLAN_UPDATED_EVENT));

  try {
    const { data: latestCloud } = await getCloudData<{
      tasks?: WorkplanTask[];
      comments?: Record<string, WorkplanComment[]>;
    }>('ersl_workplan_matrix');
    const baseTasks = Array.isArray(latestCloud?.tasks) ? latestCloud.tasks : optimisticTasks;

    let mergedTasks = baseTasks;
    if ((action === 'add' || action === 'upsert') && task) {
      mergedTasks = baseTasks.some(t => t.id === task.id)
        ? baseTasks.map(t => (t.id === task.id ? task : t))
        : [task, ...baseTasks];
    } else if (action === 'update' && taskId && patch) {
      mergedTasks = baseTasks.some(t => t.id === taskId)
        ? baseTasks.map(t => (t.id === taskId ? { ...t, ...patch } : t))
        : optimisticTasks;
    } else if (action === 'delete' && taskId) {
      mergedTasks = baseTasks.filter(t => t.id !== taskId);
    }

    const mergedComments = mergeWorkplanCommentMaps(latestCloud?.comments, optimisticComments);
    const saved = await setCloudData(
      'ersl_workplan_matrix',
      { tasks: mergedTasks, comments: mergedComments },
      { updatedBy: updatedBy?.name || updatedBy?.email || 'Lab Member' }
    );

    if (saved) {
      try {
        localStorage.setItem('ersl_tasks', JSON.stringify(mergedTasks));
      } catch {}
      window.dispatchEvent(new CustomEvent(WORKPLAN_UPDATED_EVENT));
      return { tasks: mergedTasks, comments: mergedComments };
    }
    return { tasks: optimisticTasks, comments: optimisticComments };
  } catch {
    setCloudData(
      'ersl_workplan_matrix',
      { tasks: optimisticTasks, comments: optimisticComments },
      { updatedBy: updatedBy?.name || updatedBy?.email || 'Lab Member' }
    ).catch(() => {});
    return { tasks: optimisticTasks, comments: optimisticComments };
  }
}

export async function syncStudentTodoBlocksToWorkplan(
  personId: string,
  blocks: ProjectContentBlock[],
  updatedBy?: User | null
): Promise<WorkplanTask[]> {
  if (!personId || !Array.isArray(blocks) || blocks.length === 0) return [];
  const snap = await fetchWorkplanMatrixSnapshot();
  const knownIds = new Set(snap.tasks.map(t => t.id));
  const missing = blocks.filter(b => b && b.id && b.title && !knownIds.has(b.id));
  if (missing.length === 0) return snap.tasks;

  let nextTasks = [...snap.tasks];
  for (const blk of missing) {
    nextTasks = [todoBlockToWorkplanTask(personId, blk), ...nextTasks];
  }
  markWorkplanLocalWrite();
  try {
    localStorage.setItem('ersl_tasks', JSON.stringify(nextTasks));
  } catch {}
  await setCloudData(
    'ersl_workplan_matrix',
    { tasks: nextTasks, comments: snap.comments },
    { updatedBy: updatedBy?.name || updatedBy?.email || 'Lab Member' }
  ).catch(() => {});
  window.dispatchEvent(new CustomEvent(WORKPLAN_UPDATED_EVENT));
  return nextTasks;
}

export function subscribeWorkplanRealtime(onSync: () => void): () => void {
  const onEvent = () => onSync();
  window.addEventListener(WORKPLAN_UPDATED_EVENT, onEvent);

  if (!supabase) {
    return () => {
      window.removeEventListener(WORKPLAN_UPDATED_EVENT, onEvent);
    };
  }

  const channel = supabase
    .channel(`ersl_workplan_shared_${Math.random().toString(36).slice(2, 7)}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'reservoir_matrix', filter: 'id=eq.ersl_workplan_matrix' },
      () => onSync()
    )
    .subscribe();

  return () => {
    window.removeEventListener(WORKPLAN_UPDATED_EVENT, onEvent);
    supabase?.removeChannel(channel);
  };
}
