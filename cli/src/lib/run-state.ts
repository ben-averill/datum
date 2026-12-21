// The state overlay's record (ADR 035): after each run, ds sync writes when each of its steps last ran and
// whether it passed, with the newest modification time under each source stage's paths, to the gitignored
// storybook/.generated/state.json. The pipeline page joins it with analysis.json: a stage is working or failing
// by its step's last run, and stale when a source upstream changed after that run. --check runs, which write
// nothing, are not recorded.

import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SyncStep } from './affected.ts';
import type { Pipeline } from './pipeline.ts';
import type { RunState, StepRun } from './analysis.ts';

export type { RunState, StepRun };

export const STATE_DATA = 'storybook/.generated/state.json';


function newest(root: string, rel: string): number {
  const at = join(root, rel);
  if (!existsSync(at)) return 0;
  const s = statSync(at);
  if (!s.isDirectory()) return s.mtimeMs;
  return readdirSync(at).reduce((m, name) => Math.max(m, newest(root, `${rel.replace(/\/$/, '')}/${name}`)), s.mtimeMs);
}

export function readRunState(root: string): RunState {
  const file = join(root, STATE_DATA);
  if (!existsSync(file)) return { steps: {}, sources: {} };
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as RunState;
  } catch {
    return { steps: {}, sources: {} };
  }
}

/** Adds these step results to the record, keeping earlier results for the steps that did not run. */
export function recordRuns(root: string, p: Pipeline, runs: Partial<Record<SyncStep, StepRun>>): void {
  const state = readRunState(root);
  const sources = Object.fromEntries(
    p.stages
      .filter((s) => s.kind === 'source' && s.status === 'implemented')
      .map((s) => [s.id, new Date(Math.max(0, ...(s.paths ?? []).map((x) => newest(root, x)))).toISOString()]),
  );
  mkdirSync(join(root, 'storybook/.generated'), { recursive: true });
  writeFileSync(join(root, STATE_DATA), JSON.stringify({ steps: { ...state.steps, ...runs }, sources }, null, 2) + '\n');
}
