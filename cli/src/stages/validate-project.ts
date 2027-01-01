// Stage validate-project: schema and cross-reference checks for progress.yaml, logs/sessions/, and
// pipeline.yaml, and the CI workflow's gate against the pipeline (ADR 026).

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Issue } from '../lib/issues.ts';
import { loadYaml } from '../lib/yaml.ts';
import type { LoadedYaml } from '../lib/yaml.ts';
import { validateAgainstSchema } from '../lib/schema.ts';
import type { Progress, ProgressFile, Session, SessionsFile } from '../lib/progress.ts';
import { SESSIONS_DIR } from '../lib/changes.ts';
import type { Pipeline } from '../lib/pipeline.ts';
import { topoOrder, isDsStage } from '../lib/pipeline.ts';
import { affectedStages } from '../lib/affected.ts';
import { IMPLEMENTED_STAGES } from './registry.ts';
import { checkCi } from '../lib/ci.ts';
import { commandProblem } from '../lib/commands.ts';
import { checkContributionLinks } from '../lib/governance.ts';
import { repoUrlOf } from '../lib/skills.ts';

export interface ProjectFiles {
  progress?: Progress;
  pipeline?: Pipeline;
  issues: Issue[];
}

const isRealDate = (d: string) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && new Date(`${d}T00:00:00Z`).toISOString().startsWith(d);

function dupes(ids: string[]): string[] {
  return ids.filter((id, i) => ids.indexOf(id) !== i);
}

function checkProgress(y: LoadedYaml<ProgressFile>): Issue[] {
  const p = y.data;
  const issues: Issue[] = [];
  const err = (path: Array<string | number>, field: string, expected: string, fix: string, severity: Issue['severity'] = 'error') =>
    issues.push({ severity, file: y.file, line: y.lineOf(path), field, expected, fix });

  const phaseIds = p.phases.map((x) => x.id);
  const milestoneIds = p.milestones.map((x) => x.id);
  const taskIds = p.milestones.flatMap((m) => m.tasks.map((t) => t.id));
  for (const d of dupes(phaseIds)) err(['phases'], 'phases', `unique phase ids, but "${d}" repeats`, `rename one "${d}"`);
  for (const d of dupes(milestoneIds)) err(['milestones'], 'milestones', `unique milestone ids, but "${d}" repeats`, `rename one "${d}"`);
  for (const d of dupes(taskIds)) err(['milestones'], 'milestones', `unique task ids, but "${d}" repeats`, `rename one "${d}"`);

  if (!phaseIds.includes(p.current.phase)) err(['current', 'phase'], 'current.phase', `one of ${phaseIds.join(', ')}`, 'point current.phase at a declared phase');
  const currentMilestone = p.milestones.find((m) => m.id === p.current.milestone);
  if (!currentMilestone) err(['current', 'milestone'], 'current.milestone', `one of ${milestoneIds.join(', ')}`, 'point current.milestone at a declared milestone');
  else if (currentMilestone.phase !== p.current.phase) {
    err(['current'], 'current', `milestone ${currentMilestone.id} to belong to phase ${p.current.phase}`, `set current.phase to ${currentMilestone.phase}, or pick a milestone in ${p.current.phase}`);
  }

  const next = p.milestones.flatMap((m) => m.tasks).find((t) => t.id === p.next);
  if (!next) err(['next'], 'next', `an existing task id`, 'set next to the id of the single recommended next task');
  else if (next.status === 'done') err(['next'], 'next', `a task that is not done, but ${p.next} is done`, 'point next at the next open task');
  else if (currentMilestone && !currentMilestone.tasks.includes(next)) {
    const home = p.milestones.find((m) => m.tasks.includes(next))!;
    err(['current', 'milestone'], 'current.milestone', `the milestone that holds next (${p.next} is in ${home.id})`, `set current.milestone to ${home.id}${home.phase !== p.current.phase ? ` and current.phase to ${home.phase}` : ''}, or point next at a task in ${currentMilestone.id}`);
  }

  p.milestones.forEach((m, mi) => {
    const at = ['milestones', mi];
    if (!phaseIds.includes(m.phase)) err([...at, 'phase'], `milestones[${mi}].phase`, `one of ${phaseIds.join(', ')}`, 'use a declared phase id');
    const open = m.tasks.filter((t) => t.status !== 'done');
    if (m.status === 'done' && open.length) {
      err([...at, 'status'], `milestones[${mi}].status`, `every task done for a done milestone, but ${open.map((t) => t.id).join(', ')} are open`, 'finish those tasks or set the milestone back to in_progress');
    }
    if (m.status === 'done' && !m.summary) err([...at, 'status'], `milestones[${mi}].summary`, 'a summary for a done milestone', 'add a short end-of-milestone summary');
    if (m.status !== 'done' && m.tasks.length && open.length === 0) {
      err([...at, 'status'], `milestones[${mi}].status`, 'status done, since every task is done', 'set the milestone status to done and add its summary', 'warning');
    }
    if (m.status === 'todo' && m.tasks.some((t) => t.status !== 'todo')) {
      err([...at, 'status'], `milestones[${mi}].status`, 'in_progress, since some tasks have started', 'set the milestone status to in_progress', 'warning');
    }
    m.tasks.forEach((t, ti) => {
      const tAt = [...at, 'tasks', ti];
      if (t.status === 'done' && (!t.completed || !t.by)) {
        err(tAt, `${t.id}`, 'completed and by on a done task', 'add completed (YYYY-MM-DD) and by (person or agent name)');
      }
      if (t.completed && !isRealDate(t.completed)) err([...tAt, 'completed'], `${t.id}.completed`, 'a real calendar date', 'fix the date');
    });
  });

  p.blockers.forEach((b, bi) => {
    if (b.task && !taskIds.includes(b.task)) err(['blockers', bi, 'task'], `blockers[${bi}].task`, 'an existing task id', `fix or remove "${b.task}"`);
  });
  return issues;
}

/** Every session in logs/sessions/, in milestone order, and what is wrong with those files. */
function loadSessions(root: string, p: ProgressFile): { sessions: Session[]; issues: Issue[] } {
  const sessions: Session[] = [];
  const issues: Issue[] = [];
  const dir = join(root, SESSIONS_DIR);
  const order = p.milestones.map((m) => m.id);
  const taskIds = new Set(p.milestones.flatMap((m) => m.tasks.map((t) => t.id)));
  const names = existsSync(dir) ? readdirSync(dir).sort() : [];
  for (const name of names) {
    if (!order.some((id) => name === `${id}.yaml`)) {
      issues.push({ severity: 'error', file: `${SESSIONS_DIR}/${name}`, field: '', expected: `a file named for a milestone in progress.yaml (${order.join(', ')})`, fix: 'rename it to <milestone>.yaml, or remove it' });
    }
  }
  for (const milestone of order) {
    if (!names.includes(`${milestone}.yaml`)) continue;
    const file = `${SESSIONS_DIR}/${milestone}.yaml`;
    const y = loadYaml<SessionsFile>(join(root, file), file);
    const problems = y.issues.length ? y.issues : validateAgainstSchema(root, 'sessions.schema.json', y);
    issues.push(...problems);
    if (problems.length) continue;
    y.data.sessions.forEach((s, i) => {
      const err = (key: 'date' | 'tasks', expected: string, fix: string) =>
        issues.push({ severity: 'error', file, line: y.lineOf(['sessions', i, key]), field: `sessions[${i}].${key}`, expected, fix });
      if (!isRealDate(s.date)) err('date', 'a real calendar date', 'fix the date');
      for (const t of s.tasks ?? []) if (!taskIds.has(t)) err('tasks', `existing task ids, but "${t}" is unknown`, `fix or remove "${t}"`);
      sessions.push({ ...s, milestone });
    });
  }
  return { sessions, issues };
}

function checkPipeline(root: string, y: LoadedYaml<Pipeline>, progress: Progress | undefined): Issue[] {
  const p = y.data;
  const issues: Issue[] = [];
  const err = (path: Array<string | number>, field: string, expected: string, fix: string, severity: Issue['severity'] = 'error') =>
    issues.push({ severity, file: y.file, line: y.lineOf(path), field, expected, fix });

  const ids = p.stages.map((s) => s.id);
  for (const d of dupes(ids)) err(['stages'], 'stages', `unique stage ids, but "${d}" repeats`, `rename one "${d}"`);
  p.edges.forEach((e, i) => {
    for (const end of ['from', 'to'] as const) {
      if (!ids.includes(e[end])) err(['edges', i, end], `edges[${i}].${end}`, `an existing stage id, but "${e[end]}" is unknown`, 'declare the stage or fix the edge');
    }
  });
  const { cycle } = topoOrder(p);
  if (cycle.length) err(['edges'], 'edges', 'no cycles', `break the cycle through ${cycle.join(', ')}`);

  const milestones = new Map((progress?.milestones ?? []).map((m) => [m.id, m]));
  p.stages.forEach((s, i) => {
    const at = ['stages', i];
    if (progress && !milestones.has(s.milestone)) err([...at, 'milestone'], `stages[${i}].milestone`, 'a milestone declared in progress.yaml', 'use an existing milestone id');
    if (s.status === 'planned' && milestones.get(s.milestone)?.status === 'done') {
      err([...at, 'status'], `${s.id}.status`, `implemented, since ${s.milestone} is done`, 'implement the stage or move it to a later milestone');
    }
    if (s.kind === 'source' && s.status === 'implemented') {
      for (const path of s.paths ?? []) if (!existsSync(join(root, path))) err([...at, 'paths'], `${s.id}.paths`, `${path} to exist`, `create ${path} or fix the path`);
    }
    if (isDsStage(s) && s.status === 'implemented' && !IMPLEMENTED_STAGES.includes(s.id)) {
      err([...at, 'status'], `${s.id}.status`, 'code for an implemented ds stage', `add ${s.id} to cli/src/stages/registry.ts, or mark it planned`);
    }
  });
  const tasks = new Map((progress?.milestones ?? []).flatMap((m) => m.tasks.map((t) => [t.id, t] as const)));
  const pkg = join(root, 'package.json');
  const scripts: Record<string, string> = existsSync(pkg) ? (JSON.parse(readFileSync(pkg, 'utf8')).scripts ?? {}) : {};
  for (const d of dupes((p.scenarios ?? []).map((s) => s.id))) err(['scenarios'], 'scenarios', `unique scenario ids, but "${d}" repeats`, `rename one "${d}"`);
  (p.scenarios ?? []).forEach((s, i) => {
    const at = ['scenarios', i];
    if (!cycle.length && !affectedStages(p, s.paths).stages.length) {
      err([...at, 'paths'], `${s.id}.paths`, 'paths that a source stage holds, or the code under cli/src/, generators/, or schema/', 'name a file or folder a source stage lists in its paths');
    }
    const needTask = (id: string, path: Array<string | number>, field: string) => {
      const task = tasks.get(id);
      if (progress && !task) err(path, field, `a task in progress.yaml, but "${id}" is unknown`, 'name an existing task id');
      else if (task?.status === 'done') err(path, field, `only tasks that are not done, but ${id} is done`, `remove ${id} from needs, since the tools it builds exist now`);
    };
    (s.needs ?? []).forEach((id, j) => needTask(id, [...at, 'needs', j], `${s.id}.needs`));
    (s.steps ?? []).forEach((step, j) => {
      const problem = step.run ? commandProblem(step.run, scripts) : null;
      if (problem) err([...at, 'steps', j, 'run'], `${s.id}.steps[${j}].run`, problem, 'name a command that runs today, or drop run and say what to do in do');
      if (step.needs) needTask(step.needs, [...at, 'steps', j, 'needs'], `${s.id}.steps[${j}].needs`);
    });
  });
  for (const id of IMPLEMENTED_STAGES) {
    const s = p.stages.find((x) => x.id === id);
    if (!s || s.status !== 'implemented') {
      issues.push({ severity: 'error', file: 'cli/src/stages/registry.ts', field: id, expected: `${id} declared in pipeline.yaml with status implemented`, fix: `declare ${id} in pipeline.yaml, or remove it from the registry` });
    }
  }
  return issues;
}

export function validateProject(root: string): ProjectFiles {
  const issues: Issue[] = [];
  const progressY = loadYaml<ProgressFile>(join(root, 'progress.yaml'), 'progress.yaml');
  const pipelineY = loadYaml<Pipeline>(join(root, 'pipeline.yaml'), 'pipeline.yaml');
  issues.push(...progressY.issues, ...pipelineY.issues);
  if (progressY.issues.length || pipelineY.issues.length) return { issues };

  const progressSchema = validateAgainstSchema(root, 'progress.schema.json', progressY);
  const pipelineSchema = validateAgainstSchema(root, 'pipeline.schema.json', pipelineY);
  issues.push(...progressSchema, ...pipelineSchema);
  let progress: Progress | undefined;
  if (!progressSchema.length) {
    const logged = loadSessions(root, progressY.data);
    progress = { ...progressY.data, sessions: logged.sessions };
    issues.push(...logged.issues);
  }
  const pipeline = pipelineSchema.length ? undefined : pipelineY.data;
  if (progress) issues.push(...checkProgress(progressY));
  if (pipeline) issues.push(...checkPipeline(root, pipelineY, progress), ...checkCi(root, pipeline));
  // The contribution files link only files that exist (ADR 044).
  issues.push(...checkContributionLinks(root, repoUrlOf(root)));
  return { progress, pipeline, issues };
}
