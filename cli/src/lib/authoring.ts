// The authoring log (docs/proposals/m6-analysis-and-authoring-log.md): how each task was built, read
// from Claude Code transcripts. A transcript is JSON Lines; each entry carries its time and the git
// branch it ran on, and Datum's branches name their task (m5/lint is m5-lint).
//
// Recorded: the time of each event, its kind, the category of what it touched, the repository-relative
// path, the check that ran, and whether it passed. Never recorded: prompts, replies, file contents,
// command text, or any path outside the repository, which keeps only its category.

export type Category = 'rules' | 'references' | 'project' | 'schema' | 'tokens' | 'specs' | 'code' | 'web' | 'outside';
export type EventKind = 'read' | 'write' | 'check' | 'review' | 'agent' | 'figma' | 'owner';

export interface AuthoringEvent {
  at: string;
  kind: EventKind;
  category?: Category;
  path?: string;
  check?: string;
  ok?: boolean;
}

export interface TaskLog {
  branch: string;
  task: string | null;
  milestone: string | null;
  events: AuthoringEvent[];
}

/** Category order, as the timeline draws its lanes. */
export const CATEGORIES: readonly Category[] = ['rules', 'references', 'project', 'schema', 'tokens', 'specs', 'code', 'web', 'outside'];

const TASK_BRANCH = /^m(\d+)\/[a-z0-9][a-z0-9-]*$/;

/** The category of a repository-relative path. */
export function categorize(rel: string): Category {
  const p = rel.replace(/\\/g, '/').replace(/^\.\//, '');
  if (/(^|\/)(AGENTS|CLAUDE)\.md$/.test(p) || /^(\.claude|templates)(\/|$)/.test(p)) return 'rules';
  if (/^docs(\/|$)/.test(p) || /^README\.md$/i.test(p) || p === 'LICENSE') return 'references';
  if (/^(progress\.yaml|PROGRESS\.md|pipeline\.yaml)$/.test(p) || /^logs(\/|$)/.test(p)) return 'project';
  if (/^schema(\/|$)/.test(p)) return 'schema';
  if (/^(tokens|icons|packages\/(tokens|icons))(\/|$)/.test(p)) return 'tokens';
  if (/^(specs|packages\/specs)(\/|$)/.test(p)) return 'specs';
  return 'code';
}

/** Turns an absolute or relative path into a repository-relative one, or null when it is outside. */
export function repoPath(raw: string, root: string, topLevel: ReadonlySet<string>): string | null {
  let p = raw.trim().replace(/^["'`(]+|["'`),:;.]+$/g, '').replace(/\\/g, '/').replace(/\/{2,}/g, '/');
  if (!p) return null;
  const r = root.replace(/\\/g, '/').replace(/\/$/, '');
  // Git Bash spells C:/x as /c/x.
  const bashRoot = r.replace(/^([A-Za-z]):/, (_, d: string) => `/${d.toLowerCase()}`);
  for (const prefix of [r, bashRoot]) {
    if (p.toLowerCase() === prefix.toLowerCase()) return null;
    if (p.toLowerCase().startsWith(prefix.toLowerCase() + '/')) {
      p = p.slice(prefix.length + 1);
      break;
    }
  }
  if (/^([A-Za-z]:|\/|~)/.test(p)) return null;
  p = p.replace(/^\.\//, '');
  // A glob reads the folder it starts in.
  const glob = p.search(/[*?[{]/);
  if (glob >= 0) p = p.slice(0, glob).replace(/\/[^/]*$/, '');
  p = p.replace(/\/$/, '');
  if (!p) return null;
  const first = p.split('/')[0] ?? '';
  return topLevel.has(first) ? p : null;
}

// ---- shell commands

const READERS = /^(cat|head|tail|sed|grep|rg|ls|find|wc|diff|jq|less|Get-Content|Select-String|Get-ChildItem|type|gc)$/;
const CHECKS: Array<[RegExp, string]> = [
  [/\b(?:npm run(?: -s)?|npm run-script) (validate|build|generate|progress|typecheck|test-storybook|build-storybook)\b/, '$1'],
  [/\bnpm run(?: -s)? ds -- (validate|build|generate|progress)\b/, '$1'],
  [/\bds\.mjs"? (validate|build|generate|progress)\b/, '$1'],
  [/\bnpm (?:run )?test\b|\bnode --test\b/, 'test'],
  [/\bnpx vitest\b/, 'test-storybook'],
  [/\bnpx tsc\b/, 'typecheck'],
  [/\bgh run (?:watch|view|list)\b|\bgh pr checks\b/, 'ci'],
];

/** The commands of a shell line, split on its operators, with heredoc bodies set aside. */
function segments(command: string): { segs: string[]; heredocs: string[] } {
  const heredocs: string[] = [];
  const lines = command.split('\n');
  const kept: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    kept.push(line);
    const m = line.match(/<<-?\s*'?"?(\w+)'?"?/);
    if (m) {
      const body: string[] = [];
      for (i++; i < lines.length && (lines[i] ?? '').trim() !== m[1]; i++) body.push(lines[i] ?? '');
      heredocs.push(body.join('\n'));
    }
  }
  const segs = kept.join('\n').split(/&&|\|\||;|\||\n/).map((s) => s.trim()).filter(Boolean);
  return { segs, heredocs };
}

function words(seg: string): string[] {
  return (seg.match(/"[^"]*"|'[^']*'|\S+/g) ?? []).map((w) => w.replace(/^["']|["']$/g, ''));
}

/** Reads, writes, and checks in one shell command. */
export function shellEvents(command: string, root: string, topLevel: ReadonlySet<string>): { reads: Set<string>; writes: Set<string>; outside: number; checks: string[] } {
  const reads = new Set<string>();
  const writes = new Set<string>();
  let outside = 0;
  const checks: string[] = [];
  const { segs, heredocs } = segments(command);
  for (const seg of segs) {
    const w = words(seg.replace(/^\w+=\S+\s+/, ''));
    if (w.length === 0) continue;
    // Redirects write; the scratchpad and other outside paths are left out.
    for (const m of seg.matchAll(/(?:^|[^0-9&])>>?\s*("[^"]+"|'[^']+'|[^\s;&|]+)/g)) {
      const p = repoPath(m[1] ?? '', root, topLevel);
      if (p) writes.add(p);
    }
    const cmd = w[0] ?? '';
    if (cmd === 'sed' && w.includes('-i')) {
      for (const a of w.slice(1)) { const p = repoPath(a, root, topLevel); if (p && !a.startsWith('-')) writes.add(p); }
      continue;
    }
    if (cmd === 'tee') {
      for (const a of w.slice(1)) { const p = repoPath(a, root, topLevel); if (p) writes.add(p); }
      continue;
    }
    if (READERS.test(cmd)) {
      let any = false;
      for (const a of w.slice(1)) {
        if (a.startsWith('-') || a.startsWith('>')) continue;
        const p = repoPath(a, root, topLevel);
        if (p) { reads.add(p); any = true; }
        else if (/^([A-Za-z]:|\/|~)/.test(a.replace(/\\/g, '/'))) outside++;
      }
      if (!any && cmd === 'ls') continue;
    }
  }
  // An inline script writes the repository paths it names when it opens a file for writing.
  for (const body of heredocs) {
    if (!/open\([^)]*['"]w['"]|writeFile|\.write\(|write_text/.test(body)) continue;
    for (const m of body.matchAll(/['"]([\w./@-]+\.[\w]+)['"]/g)) {
      const p = repoPath(m[1] ?? '', root, topLevel);
      if (p) writes.add(p);
    }
  }
  for (const [re, name] of CHECKS) {
    for (const m of command.matchAll(new RegExp(re.source, 'g'))) checks.push(name.startsWith('$') ? m[1] ?? name : name);
  }
  for (const p of writes) reads.delete(p);
  return { reads, writes, outside, checks };
}

// ---- transcripts

interface Entry {
  type?: string;
  timestamp?: string;
  gitBranch?: string;
  isMeta?: boolean;
  isCompactSummary?: boolean;
  isSidechain?: boolean;
  origin?: { kind?: string };
  message?: { content?: unknown };
  toolUseResult?: unknown;
}

interface ToolUse { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
interface ToolResult { type: 'tool_result'; tool_use_id: string; is_error?: boolean; content?: unknown }

interface Raw { at: string; branch: string; owner?: true; events: AuthoringEvent[] }

/** How the checks Datum runs report a failure in their output. */
export const FAILED_OUTPUT = /# fail [1-9]|\bds \w+(?: --check)?: (?:failed|drift found)|error TS\d+|npm (?:ERR!|error)|\bTests? +\d+ failed|\b[1-9]\d* failed\b|✗ /;

const REVIEWERS = new Set(['spec-reviewer', 'accessibility-checker']);
const WEB_AGENTS = new Set(['web-fetch']);

function text(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((c) => (c && typeof c === 'object' && 'text' in c ? String((c as { text: unknown }).text) : '')).join('\n');
  return '';
}

/** The events of one tool call. Checks get their result later. */
function toolEvents(use: ToolUse, at: string, root: string, topLevel: ReadonlySet<string>, projectSkills: ReadonlySet<string>): AuthoringEvent[] {
  const input = use.input ?? {};
  const name = use.name;
  const path = (key: string) => (typeof input[key] === 'string' ? repoPath(input[key] as string, root, topLevel) : null);
  if (name === 'Read' || name === 'Grep' || name === 'Glob') {
    const p = path('file_path') ?? path('path');
    if (p) return [{ at, kind: 'read', category: categorize(p), path: p }];
    const raw = (input.file_path ?? input.path) as string | undefined;
    // Grep and Glob with no path search the repository.
    if (!raw) return [{ at, kind: 'read', category: 'code' }];
    return [{ at, kind: 'read', category: 'outside' }];
  }
  if (name === 'Write' || name === 'Edit' || name === 'NotebookEdit' || name === 'MultiEdit') {
    const p = path('file_path') ?? path('notebook_path');
    return p ? [{ at, kind: 'write', category: categorize(p), path: p }] : [];
  }
  if (name === 'Bash' || name === 'PowerShell') {
    const s = shellEvents(String(input.command ?? ''), root, topLevel);
    const out: AuthoringEvent[] = [];
    for (const p of s.reads) out.push({ at, kind: 'read', category: categorize(p), path: p });
    for (let i = 0; i < s.outside; i++) out.push({ at, kind: 'read', category: 'outside' });
    for (const p of s.writes) out.push({ at, kind: 'write', category: categorize(p), path: p });
    for (const c of s.checks) out.push({ at, kind: 'check', check: c });
    return out;
  }
  if (name === 'Skill') {
    const skill = String(input.skill ?? '');
    return [projectSkills.has(skill) ? { at, kind: 'read', category: 'rules', path: `.claude/skills/${skill}` } : { at, kind: 'read', category: 'outside' }];
  }
  if (name === 'WebSearch' || name === 'WebFetch' || name.startsWith('mcp__Claude_Browser__') || name.startsWith('mcp__claude-in-chrome__')) {
    return [{ at, kind: 'read', category: 'web' }];
  }
  if (name === 'Agent' || name === 'Task') {
    const type = String(input.subagent_type ?? '');
    if (REVIEWERS.has(type)) return [{ at, kind: 'review', check: type }];
    if (WEB_AGENTS.has(type)) return [{ at, kind: 'read', category: 'web' }];
    return [{ at, kind: 'agent' }];
  }
  if (/figma/i.test(name)) return [{ at, kind: 'figma' }];
  return [];
}

export interface ParseOptions {
  root: string;
  topLevel: ReadonlySet<string>;
  projectSkills: ReadonlySet<string>;
}

/** Every owner message and tool event of a transcript, in order, each with the branch it ran on. */
export function readTranscript(jsonl: string, opts: ParseOptions): Raw[] {
  const raws: Raw[] = [];
  const pendingChecks = new Map<string, AuthoringEvent[]>();
  for (const line of jsonl.split('\n')) {
    // Most lines are bookkeeping; skip them before parsing.
    if (!line.startsWith('{"') || !(line.includes('"type":"assistant"') || line.includes('"type":"user"'))) continue;
    let e: Entry;
    try { e = JSON.parse(line) as Entry; } catch { continue; }
    if (!e.timestamp || e.isSidechain) continue;
    const at = e.timestamp;
    const branch = e.gitBranch ?? '';
    const content = e.message?.content;
    if (e.type === 'user') {
      if (e.isMeta || e.isCompactSummary) continue;
      if (Array.isArray(content)) {
        for (const c of content as Array<ToolResult | { type: string }>) {
          if (c.type !== 'tool_result') continue;
          const r = c as ToolResult;
          const checks = pendingChecks.get(r.tool_use_id);
          if (!checks) continue;
          pendingChecks.delete(r.tool_use_id);
          // A pipe to tail or head hides the exit code, so the output's own report of a failure counts too.
          const failed = r.is_error === true || FAILED_OUTPUT.test(text(r.content));
          const only = checks.length === 1 ? checks[0] : undefined;
          if (only?.check === 'ci') {
            const out = text(r.content).toLowerCase();
            if (/\bfailure\b|\bfailed\b|\bx\s/.test(out)) only.ok = false;
            else if (/\bsuccess\b|\bpass\b|✓/.test(out)) only.ok = true;
            continue;
          }
          // One result covers a chain of checks: a failure is the last one's; the others are unknown.
          checks.forEach((ev, i) => { if (!failed) ev.ok = true; else if (i === checks.length - 1) ev.ok = false; });
        }
      }
      if (e.origin?.kind === 'human' && text(content).trim()) raws.push({ at, branch, owner: true, events: [{ at, kind: 'owner' }] });
      continue;
    }
    if (e.type !== 'assistant' || !Array.isArray(content)) continue;
    for (const c of content as Array<ToolUse | { type: string }>) {
      if (c.type !== 'tool_use') continue;
      const use = c as ToolUse;
      const events = toolEvents(use, at, opts.root, opts.topLevel, opts.projectSkills);
      const checks = events.filter((x) => x.kind === 'check');
      if (checks.length) pendingChecks.set(use.id, checks);
      if (events.length) raws.push({ at, branch, events });
    }
  }
  return raws;
}

const isTaskBranch = (b: string) => TASK_BRANCH.test(b);

/**
 * Groups events into tasks by branch. A task starts at the owner's message that starts it, not at
 * git checkout: within one owner turn, reading before the first move to a new task branch belongs to
 * that branch when nothing was written or checked first. Events on main or a detached head go to the
 * turn's task branch; with none, they are left out.
 */
export function groupByTask(raws: Raw[], taskIds: ReadonlySet<string>): Map<string, TaskLog> {
  const turns: Raw[][] = [];
  for (const r of raws) {
    if (r.owner || turns.length === 0) turns.push([]);
    turns[turns.length - 1]!.push(r);
  }
  const seen = new Set<string>();
  const out = new Map<string, TaskLog>();
  const add = (branch: string, ev: AuthoringEvent) => {
    let log = out.get(branch);
    if (!log) {
      const id = branch.replace('/', '-');
      const milestone = `m${branch.match(TASK_BRANCH)![1]}`;
      log = { branch, task: taskIds.has(id) ? id : null, milestone, events: [] };
      out.set(branch, log);
    }
    log.events.push(ev);
  };
  for (const turn of turns) {
    const firstNew = turn.findIndex((r) => isTaskBranch(r.branch) && !seen.has(r.branch));
    const newBranch = firstNew >= 0 ? turn[firstNew]!.branch : null;
    const primed = newBranch !== null && turn.slice(0, firstNew).every((r) => r.events.every((e) => e.kind === 'read' || e.kind === 'owner' || e.kind === 'agent'));
    const lastTask = [...turn].reverse().find((r) => isTaskBranch(r.branch))?.branch ?? null;
    turn.forEach((r, i) => {
      let branch: string | null = r.branch;
      if (primed && i < firstNew) branch = newBranch;
      else if (!isTaskBranch(r.branch)) branch = lastTask;
      if (!branch) return;
      for (const ev of r.events) add(branch, ev);
    });
    for (const r of turn) if (isTaskBranch(r.branch)) seen.add(r.branch);
  }
  return out;
}

const key = (e: AuthoringEvent) => [e.at, e.kind, e.category ?? '', e.path ?? '', e.check ?? '', e.ok ?? ''].join('|');

/** Adds new events to a stored log, keeping each event once and every event in time order. */
export function mergeLog(stored: TaskLog | undefined, fresh: TaskLog): TaskLog {
  const byKey = new Map<string, AuthoringEvent>();
  // A check's result can arrive in a later import, so the fresh copy of an event wins.
  const id = (e: AuthoringEvent) => [e.at, e.kind, e.category ?? '', e.path ?? '', e.check ?? ''].join('|');
  for (const e of stored?.events ?? []) byKey.set(id(e), e);
  for (const e of fresh.events) byKey.set(id(e), e);
  const events = [...byKey.values()].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : key(a) < key(b) ? -1 : 1));
  return { branch: fresh.branch, task: fresh.task ?? stored?.task ?? null, milestone: fresh.milestone, events };
}

/** The file a task's log is committed in. */
export const logFile = (branch: string) => `logs/authoring/${branch.replace('/', '-')}.json`;

/** A stable rendering, so an import that finds nothing new changes no file. */
export function renderLog(log: TaskLog): string {
  const lines = log.events.map((e) => '    ' + JSON.stringify(e));
  return `{\n  "branch": ${JSON.stringify(log.branch)},\n  "task": ${JSON.stringify(log.task)},\n  "milestone": ${JSON.stringify(log.milestone)},\n  "events": [\n${lines.join(',\n')}\n  ]\n}\n`;
}

// ---- measures

/** Gaps longer than this are waiting, usually on the owner, and are left out of active time. */
export const IDLE_MS = 10 * 60 * 1000;

export interface Measures {
  activeMs: number;
  firstWriteMs: number | null;
  readsBeforeFirstWrite: number;
  reads: number;
  repeatedReads: number;
  writes: number;
  corrections: number;
  checks: number;
  failedChecks: number;
  reviews: number;
  ownerMessages: number;
}

/** Each event's offset in active time: the time since the first event, with idle gaps cut to zero. */
export function activeOffsets(events: AuthoringEvent[]): number[] {
  const out: number[] = [];
  let t = 0;
  let prev: number | null = null;
  for (const e of events) {
    const now = Date.parse(e.at);
    if (prev !== null) {
      const gap = now - prev;
      if (gap > 0 && gap <= IDLE_MS) t += gap;
    }
    prev = now;
    out.push(t);
  }
  return out;
}

/**
 * The measures of one task. A correction is a write to a file already written in the task, after a
 * check failed. A repeated read is a read of a path already read in the task.
 */
export function measure(log: TaskLog): Measures & { corrected: boolean[] } {
  const ev = log.events;
  const offsets = activeOffsets(ev);
  const readPaths = new Set<string>();
  const written = new Set<string>();
  let failSince = false;
  const m: Measures = { activeMs: offsets.at(-1) ?? 0, firstWriteMs: null, readsBeforeFirstWrite: 0, reads: 0, repeatedReads: 0, writes: 0, corrections: 0, checks: 0, failedChecks: 0, reviews: 0, ownerMessages: 0 };
  const corrected = ev.map(() => false);
  ev.forEach((e, i) => {
    if (e.kind === 'read') {
      m.reads++;
      if (m.firstWriteMs === null) m.readsBeforeFirstWrite++;
      if (e.path) { if (readPaths.has(e.path)) m.repeatedReads++; readPaths.add(e.path); }
    } else if (e.kind === 'write') {
      m.writes++;
      if (m.firstWriteMs === null) m.firstWriteMs = offsets[i] ?? 0;
      if (e.path && written.has(e.path) && failSince) { m.corrections++; corrected[i] = true; }
      if (e.path) written.add(e.path);
    } else if (e.kind === 'check') {
      m.checks++;
      if (e.ok === false) { m.failedChecks++; failSince = true; }
      else if (e.ok === true) failSince = false;
    } else if (e.kind === 'review') m.reviews++;
    else if (e.kind === 'owner') m.ownerMessages++;
  });
  return { ...m, corrected };
}

// ---- the Storybook data (storybook/.generated/authoring.json), read by storybook/blocks/authoring.tsx

export interface TimelineEvent extends Omit<AuthoringEvent, 'at'> {
  /** Milliseconds of active time since the task's first event. */
  t: number;
  correction?: true;
}

export interface TaskTimeline extends Measures {
  branch: string;
  task: string | null;
  title: string | null;
  milestone: string | null;
  start: string;
  events: TimelineEvent[];
}

export interface AuthoringData {
  idleMs: number;
  categories: Array<{ id: Category; label: string }>;
  tasks: TaskTimeline[];
}
