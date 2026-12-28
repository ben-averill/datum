// Which ds steps a change needs, and in what order, read from pipeline.yaml (ADR 034). A changed path belongs to
// the source stages whose paths hold it; every implemented stage downstream of them, through any edge, runs.
// Stages map to ds sync's steps by their command, and the steps run in the order the edges between them give,
// so a stage added to pipeline.yaml later finds its place without code here changing.
//
// A change to the code that turns sources into outputs (the CLI, the generators, the schemas) is not a source
// in pipeline.yaml, so it reruns every step. Any other path (docs, Storybook's own code, the brief) needs none.
//
// No file access here: ds sync, ds analyze, and the Storybook pipeline page (in the browser) all run these same
// functions, so a scenario on the diagram is what ds sync does (ADR 035). pipeline-file.ts reads the file.

import type { Pipeline, Stage } from './pipeline.ts';

export type SyncStep = 'build' | 'generate' | 'figma' | 'progress' | 'analyze';

/** The command each step runs, as pipeline.yaml names it. */
export const STEP_COMMANDS: Record<SyncStep, string> = {
  build: 'ds build',
  generate: 'ds generate',
  figma: 'ds figma sync',
  progress: 'ds progress',
  analyze: 'ds analyze',
};

const stepOf = (s: Stage): SyncStep | undefined =>
  s.status === 'implemented' ? (Object.keys(STEP_COMMANDS) as SyncStep[]).find((k) => STEP_COMMANDS[k] === s.command) : undefined;

/** The code that writes outputs: a change here can change any output. */
export const TOOLING = ['cli/src/', 'generators/', 'schema/'];

export const norm = (p: string) => p.replace(/\\/g, '/').replace(/^\.\//, '');
const holds = (dirOrFile: string, path: string) => (dirOrFile.endsWith('/') ? path.startsWith(dirOrFile) : path === dirOrFile);

export function downstream(p: Pipeline, from: string[]): Set<string> {
  const seen = new Set<string>();
  const queue = [...from];
  while (queue.length) {
    const id = queue.shift()!;
    for (const e of p.edges) if (e.from === id && !seen.has(e.to)) { seen.add(e.to); queue.push(e.to); }
  }
  return seen;
}

/** Every step, in run order: a step runs after each step with a stage upstream of one of its own. */
export function stepOrder(p: Pipeline): SyncStep[] {
  const steps = [...new Set(p.stages.map(stepOf).filter((s): s is SyncStep => !!s))];
  const after = new Map(steps.map((s) => [s, new Set<SyncStep>()]));
  for (const stage of p.stages) {
    const from = stepOf(stage);
    if (!from) continue;
    for (const id of downstream(p, [stage.id])) {
      const to = stepOf(p.stages.find((s) => s.id === id)!);
      if (to && to !== from) after.get(to)!.add(from);
    }
  }
  const order: SyncStep[] = [];
  const fixed = Object.keys(STEP_COMMANDS) as SyncStep[];
  while (order.length < steps.length) {
    const ready = steps.filter((s) => !order.includes(s) && [...after.get(s)!].every((d) => order.includes(d)));
    if (!ready.length) throw new Error(`pipeline.yaml: the steps ${steps.filter((s) => !order.includes(s)).join(', ')} depend on each other in a cycle`);
    order.push(ready.sort((a, b) => fixed.indexOf(a) - fixed.indexOf(b))[0]!);
  }
  return order;
}

export interface Affected {
  steps: SyncStep[];
  /** For each step, the first changed path that needs it. */
  because: Partial<Record<SyncStep, string>>;
}

/** The steps the changed paths need, in run order. With no paths, every step. */
export function affectedSteps(p: Pipeline, paths?: string[]): Affected {
  const order = stepOrder(p);
  if (!paths) return { steps: order, because: {} };
  const because: Partial<Record<SyncStep, string>> = {};
  for (const raw of paths) {
    const path = norm(raw);
    let found: SyncStep[];
    if (TOOLING.some((t) => holds(t, path))) found = order;
    else {
      const sources = p.stages.filter((s) => s.kind === 'source' && (s.paths ?? []).some((d) => holds(d, path))).map((s) => s.id);
      found = [...downstream(p, sources)].map((id) => stepOf(p.stages.find((s) => s.id === id)!)).filter((s): s is SyncStep => !!s);
    }
    for (const s of found) because[s] ??= path;
  }
  return { steps: order.filter((s) => because[s]), because };
}

/** The files the steps write, as the output stages downstream of their stages list them (never a figma:// one). */
export function outputsOf(p: Pipeline, steps: SyncStep[]): string[] {
  const ids = p.stages.filter((s) => { const k = stepOf(s); return k && steps.includes(k); }).map((s) => s.id);
  const outs = p.stages.filter((s) => s.kind === 'output' && downstream(p, ids).has(s.id) && s.status === 'implemented');
  // Only an output a step writes itself: one reached through a later npm step (storybook-static/) is not.
  const direct = outs.filter((o) => p.edges.some((e) => e.to === o.id && ids.includes(e.from)));
  return [...new Set(direct.flatMap((o) => o.paths ?? []).filter((x) => !x.includes('://')))];
}

/** The stages a change to these paths reaches: the source stages that hold them and everything downstream, planned
 *  stages included, in pipeline.yaml's order. A tooling path reaches every stage but the sources. */
export function affectedStages(p: Pipeline, paths: string[]): { sources: string[]; stages: string[]; tooling: boolean } {
  const norms = paths.map(norm);
  const tooling = norms.some((path) => TOOLING.some((t) => holds(t, path)));
  const sources = p.stages.filter((s) => s.kind === 'source' && norms.some((path) => (s.paths ?? []).some((d) => holds(d, path)))).map((s) => s.id);
  const reached = tooling ? new Set(p.stages.filter((s) => s.kind !== 'source').map((s) => s.id)) : downstream(p, sources);
  for (const id of sources) reached.add(id);
  return { sources, stages: p.stages.filter((s) => reached.has(s.id)).map((s) => s.id), tooling };
}

/** The ds sync step whose last run tells a stage's state: its own step; for a validator, the first step to run
 *  among the generators it feeds (they validate before they write); for an output, the step that writes it.
 *  None for a source, a planned stage, or a stage run outside ds sync (the tests and Storybook's build). */
export function stageStep(p: Pipeline, stage: Stage): SyncStep | undefined {
  if (stage.status !== 'implemented' || stage.kind === 'source') return undefined;
  const own = stepOf(stage);
  if (own) return own;
  const byId = (id: string) => p.stages.find((s) => s.id === id)!;
  const order = stepOrder(p);
  const near = stage.kind === 'validator'
    ? p.edges.filter((e) => e.from === stage.id).map((e) => stepOf(byId(e.to)))
    : p.edges.filter((e) => e.to === stage.id).map((e) => stepOf(byId(e.from)));
  return near.filter((s): s is SyncStep => !!s).sort((a, b) => order.indexOf(a) - order.indexOf(b))[0];
}

/** A stage the owner runs by hand: a ds command outside ds sync (ds release), or an output only such a stage writes. */
export function ownerRun(p: Pipeline, stage: Stage): boolean {
  if (stage.kind === 'output') {
    const from = p.edges.filter((e) => e.to === stage.id).map((e) => p.stages.find((s) => s.id === e.from)!);
    return from.length > 0 && from.every((s) => ownerRun(p, s));
  }
  return stage.status === 'implemented' && !!stage.command?.startsWith('ds ') && !stepOf(stage);
}

export interface ChangeReport {
  /** Every stage the change reaches, sources included, in pipeline.yaml's order. */
  stages: string[];
  /** The ds sync steps that run on your machine, in order, each with the path that needs it. */
  local: Array<{ step: SyncStep; command: string; because: string }>;
  /** Implemented stages the change reaches that run outside ds sync: the tests and Storybook's build, in CI. */
  ci: string[];
  /** Implemented stages the change reaches that the owner runs by hand, such as ds release (ADR 041). */
  owner: string[];
  /** Planned stages the change will reach once they are built. */
  planned: string[];
  /** The files and folders the change rewrites: the outputs it reaches that a local step writes. */
  files: string[];
}

/** What a change to these paths runs: the stages it reaches, split by where they run, and what they write. */
export function changeReport(p: Pipeline, paths: string[]): ChangeReport {
  const { stages } = affectedStages(p, paths);
  const { steps, because } = affectedSteps(p, paths);
  const reached = stages.map((id) => p.stages.find((s) => s.id === id)!);
  return {
    stages,
    local: steps.map((step) => ({ step, command: STEP_COMMANDS[step], because: because[step]! })),
    ci: reached.filter((s) => s.kind !== 'source' && s.status === 'implemented' && !stageStep(p, s) && !ownerRun(p, s)).map((s) => s.id),
    owner: reached.filter((s) => s.kind !== 'source' && ownerRun(p, s)).map((s) => s.id),
    planned: reached.filter((s) => s.status === 'planned').map((s) => s.id),
    // Only the outputs this change reaches: an ADR edit runs ds generate, but only packages/docs/ changes.
    files: outputsOf(p, steps).filter((path) => reached.some((s) => s.kind === 'output' && (s.paths ?? []).includes(path))),
  };
}
