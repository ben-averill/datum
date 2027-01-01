// Types and derived views for progress.yaml and the sessions in logs/sessions/. Derived numbers are computed, never stored.

export type Status = 'todo' | 'in_progress' | 'done' | 'blocked';

export interface Task {
  id: string;
  title: string;
  status: Status;
  assignee?: string;
  completed?: string;
  by?: string;
  notes?: string;
}

export interface Milestone {
  id: string;
  title: string;
  phase: string;
  status: Status;
  summary?: string;
  tasks: Task[];
}

export interface Phase {
  id: string;
  title: string;
  status: Status;
  description?: string;
}

export interface Blocker {
  id: string;
  title: string;
  since: string;
  task?: string;
  owner?: string;
}

export interface Session {
  date: string;
  by: string;
  milestone: string;
  summary: string;
  tasks?: string[];
  files?: string[];
  prs?: string[];
}

export interface Progress {
  version: 1;
  project: string;
  current: { phase: string; milestone: string };
  next: string;
  phases: Phase[];
  milestones: Milestone[];
  blockers: Blocker[];
  /** From logs/sessions/<milestone>.yaml, in milestone order, then file order (ADR 045). */
  sessions: Session[];
}

/** What progress.yaml itself holds. */
export type ProgressFile = Omit<Progress, 'sessions'>;

/** What logs/sessions/<milestone>.yaml holds: the file's name is each session's milestone. */
export interface SessionsFile {
  sessions: Array<Omit<Session, 'milestone'>>;
}

export interface MilestoneView extends Milestone {
  done: number;
  total: number;
  percent: number;
}

export interface PhaseView extends Phase {
  milestones: string[];
  percent: number;
}

export const percent = (done: number, total: number) => (total === 0 ? 0 : Math.round((done / total) * 100));

export function milestoneView(m: Milestone): MilestoneView {
  const done = m.tasks.filter((t) => t.status === 'done').length;
  return { ...m, done, total: m.tasks.length, percent: percent(done, m.tasks.length) };
}

// A phase with milestones is measured by their tasks. A phase without milestones is 0 or 100.
export function phaseView(p: Phase, all: Milestone[]): PhaseView {
  const ms = all.filter((m) => m.phase === p.id);
  if (ms.length === 0) return { ...p, milestones: [], percent: p.status === 'done' ? 100 : 0 };
  const tasks = ms.flatMap((m) => m.tasks);
  return { ...p, milestones: ms.map((m) => m.id), percent: percent(tasks.filter((t) => t.status === 'done').length, tasks.length) };
}

export function findTask(p: Progress, id: string): { task: Task; milestone: Milestone } | undefined {
  for (const milestone of p.milestones) {
    const task = milestone.tasks.find((t) => t.id === id);
    if (task) return { task, milestone };
  }
  return undefined;
}

// Newest first. On the same date, the later milestone comes first, then the one written last.
export function sessionsNewestFirst(p: Progress): Session[] {
  return p.sessions.map((s, i) => ({ s, i })).sort((a, b) => b.s.date.localeCompare(a.s.date) || b.i - a.i).map((x) => x.s);
}

export function completedTimeline(p: Progress): Array<Task & { milestone: string }> {
  return p.milestones
    .flatMap((m) => m.tasks.filter((t) => t.status === 'done' && t.completed).map((t) => ({ ...t, milestone: m.id })))
    .sort((a, b) => (b.completed ?? '').localeCompare(a.completed ?? ''));
}
