import { validateProject } from '../stages/validate-project.ts';
import { milestoneView, phaseView, findTask, sessionsNewestFirst, completedTimeline } from '../lib/progress.ts';
import { formatIssue, hasErrors, summarize } from '../lib/issues.ts';
import { commitsSince, isGitRepo } from '../lib/git.ts';

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 3).trimEnd()}...` : s);

export function buildStatus(root: string, since?: string) {
  const { progress: p, issues } = validateProject(root);
  if (!p) return { ok: false as const, issues };
  const milestone = p.milestones.find((m) => m.id === p.current.milestone);
  const phase = p.phases.find((x) => x.id === p.current.phase);
  const next = findTask(p, p.next);
  const sessions = sessionsNewestFirst(p);
  const lastLogged = sessions[0]?.date;
  // Git fallback: commits on or after the last logged session date may be unlogged work.
  const gitSince = since ?? lastLogged;
  return {
    ok: true as const,
    project: p.project,
    phase: phase ? phaseView(phase, p.milestones) : undefined,
    milestone: milestone ? milestoneView(milestone) : undefined,
    next: next ? { id: next.task.id, title: next.task.title, assignee: next.task.assignee } : null,
    blockers: p.blockers,
    checks: { ok: !hasErrors(issues), summary: summarize(issues), issues },
    since: since ?? null,
    sessions: since ? sessions.filter((s) => s.date >= since) : sessions.slice(0, 3),
    completed: since ? completedTimeline(p).filter((t) => (t.completed ?? '') >= since) : [],
    commits: gitSince && isGitRepo(root) ? commitsSince(root, gitSince) : [],
    commitsSince: gitSince ?? null,
  };
}

export function runStatus(root: string, opts: { json: boolean; since?: string }): number {
  if (opts.since && !/^\d{4}-\d{2}-\d{2}$/.test(opts.since)) {
    console.error(`ds status --since: expected a date like 2026-12-06, got "${opts.since}"`);
    return 2;
  }
  const s = buildStatus(root, opts.since);
  if (opts.json) {
    console.log(JSON.stringify(s, null, 2));
    return s.ok ? 0 : 1;
  }
  if (!s.ok) {
    console.log('ds status: progress.yaml is not valid, so status cannot be read.');
    for (const i of s.issues) console.log(formatIssue(i));
    return 1;
  }
  const out: string[] = [];
  out.push(`${s.project}`);
  if (s.phase) out.push(`  Phase      ${s.phase.title} (${s.phase.status.replace('_', ' ')}, ${s.phase.percent}%)`);
  if (s.milestone) out.push(`  Milestone  ${s.milestone.id.toUpperCase()} ${s.milestone.title}: ${s.milestone.done} of ${s.milestone.total} tasks (${s.milestone.percent}%)`);
  out.push(`  Next       ${s.next ? `${s.next.id}  ${s.next.title}${s.next.assignee ? ` (assigned to ${s.next.assignee})` : ''}` : 'none set'}`);
  out.push(`  Blockers   ${s.blockers.length ? s.blockers.map((b) => b.title).join('; ') : 'none'}`);
  out.push(`  Checks     ${s.checks.ok ? 'passing' : 'FAILING'} (${s.checks.summary})`);
  for (const i of s.checks.issues.slice(0, 5)) out.push(`             ${formatIssue(i)}`);
  out.push('');
  out.push(s.since ? `Since ${s.since}` : 'Recent sessions');
  if (s.sessions.length === 0) out.push('  no logged sessions');
  for (const x of s.sessions) out.push(`  ${x.date}  ${x.by}  ${x.milestone.toUpperCase()}  ${clip(x.summary.replace(/\s+/g, ' '), 110)}`);
  if (s.completed.length) {
    out.push('', 'Completed tasks');
    for (const t of s.completed) out.push(`  ${t.completed}  ${t.id}  ${t.title} (${t.by})`);
  }
  if (s.commits.length) {
    out.push('', `Commits on or after ${s.commitsSince} (git)`);
    for (const c of s.commits.slice(0, 10)) out.push(`  ${c.date}  ${c.hash}  ${c.author}  ${clip(c.subject, 80)}`);
  }
  console.log(out.join('\n'));
  return 0;
}
