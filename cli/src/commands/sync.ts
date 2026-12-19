// ds sync: one command from the sources to every output (ADRs 031 and 034). The steps and their order come from
// pipeline.yaml (cli/src/lib/affected.ts): ds build, ds generate, ds figma sync, ds progress, and ds analyze today.
// Each run records its steps' results for the pipeline diagram's state overlay (ADR 035). Given
// changed paths, it runs only the steps they affect, so an ADR edit regenerates the docs and a token edit
// rebuilds everything downstream. It stops at the first step that fails. With --check it runs each step's check
// instead and never reaches Figma. --skip-figma leaves the Figma file alone (the agent hook passes it); a
// figmaIfOpen run (ds dev) syncs Figma only while the plugin is open in the file. With --json each step prints its
// own report, one JSON object per line.

import { runBuild } from './build.ts';
import { runGenerate } from './generate.ts';
import { runFigmaSync } from './figma.ts';
import { runProgress } from './progress.ts';
import { runAnalyze } from './analyze.ts';
import type { SyncOptions } from './figma.ts';
import { STEP_COMMANDS, affectedSteps } from '../lib/affected.ts';
import type { SyncStep } from '../lib/affected.ts';
import { readPipeline } from '../lib/pipeline-file.ts';
import { recordRuns } from '../lib/run-state.ts';
import type { StepRun } from '../lib/run-state.ts';

export interface SyncRunOptions extends SyncOptions {
  /** Changed paths: run only the steps they affect. Omitted, every step runs. */
  paths?: string[];
  skipFigma?: boolean;
}

export async function runSync(root: string, opts: SyncRunOptions): Promise<number> {
  const pipeline = readPipeline(root);
  const { steps, because } = affectedSteps(pipeline, opts.paths?.length ? opts.paths : undefined);
  const say = (s: string) => { if (!opts.json) console.log(s); };
  if (!steps.length) {
    say(`ds sync: nothing to do; no step reads ${opts.paths!.join(', ')}`);
    return 0;
  }
  let figmaSkipped = false;
  const run: Record<SyncStep, () => Promise<number> | number> = {
    build: () => runBuild(root, { json: opts.json, check: opts.check }),
    generate: () => runGenerate(root, undefined, { json: opts.json, check: opts.check }),
    figma: () => runFigmaSync(root, undefined, { ...opts, onSkipped: () => { figmaSkipped = true; } }),
    progress: () => runProgress(root, { json: opts.json, check: !!opts.check }),
    analyze: () => runAnalyze(root, { json: opts.json, check: !!opts.check }),
  };
  const runs: Partial<Record<SyncStep, StepRun>> = {};
  // A Figma step that found the plugin closed (ds dev) ran nothing, so it is not recorded.
  const record = () => { if (!opts.check) recordRuns(root, pipeline, runs); };
  const skipped: string[] = [];
  for (const step of steps) {
    if (step === 'figma' && opts.skipFigma && !opts.check) { skipped.push(STEP_COMMANDS.figma); continue; }
    if (opts.paths?.length) say(`ds sync: ${STEP_COMMANDS[step]} (for ${because[step]})`);
    const code = await run[step]();
    if (!(step === 'figma' && figmaSkipped)) runs[step] = { ok: code === 0, at: new Date().toISOString() };
    if (code !== 0) {
      record();
      say(`ds sync: stopped at ${STEP_COMMANDS[step]}; fix what it names, then run ds sync again`);
      return code;
    }
  }
  record();
  const ran = steps.map((s) => STEP_COMMANDS[s]).filter((c) => !skipped.includes(c));
  say(`ds sync: ${opts.check ? `checked ${ran.join(', ')}: the outputs match their sources` : `ran ${ran.join(', ')}`}${skipped.length ? `; skipped ${skipped.join(', ')}, so run ds sync when the Figma file should catch up` : ''}`);
  return 0;
}
