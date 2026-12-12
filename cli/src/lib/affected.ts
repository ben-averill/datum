// Which ds steps a change needs, and in what order, read from pipeline.yaml (ADR 034). A changed path belongs to
// the source stages whose paths hold it; every implemented stage downstream of them, through any edge, runs.
// Stages map to ds sync's steps by their command, and the steps run in the order the edges between them give,
// so a stage added to pipeline.yaml later finds its place without code here changing.
//
// A change to the code that turns sources into outputs (the CLI, the generators, the schemas) is not a source
// in pipeline.yaml, so it reruns every step. Any other path (docs, Storybook's own code, the brief) needs none.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import type { Pipeline, Stage } from './pipeline.ts';

export type SyncStep = 'build' | 'generate' | 'figma' | 'progress';

/** The command each step runs, as pipeline.yaml names it. */
export const STEP_COMMANDS: Record<SyncStep, string> = {
  build: 'ds build',
  generate: 'ds generate',
  figma: 'ds figma sync',
  progress: 'ds progress',
};

const stepOf = (s: Stage): SyncStep | undefined =>
  s.status === 'implemented' ? (Object.keys(STEP_COMMANDS) as SyncStep[]).find((k) => STEP_COMMANDS[k] === s.command) : undefined;

/** The code that writes outputs: a change here can change any output. */
export const TOOLING = ['cli/src/', 'generators/', 'schema/'];

export const readPipeline = (root: string) => parse(readFileSync(join(root, 'pipeline.yaml'), 'utf8')) as Pipeline;

const norm = (p: string) => p.replace(/\\/g, '/').replace(/^\.\//, '');
const holds = (dirOrFile: string, path: string) => (dirOrFile.endsWith('/') ? path.startsWith(dirOrFile) : path === dirOrFile);

function downstream(p: Pipeline, from: string[]): Set<string> {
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
