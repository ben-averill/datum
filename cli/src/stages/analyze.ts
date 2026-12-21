// Stage analyze: the data behind Storybook's Architecture pages (ADR 035), written to the gitignored
// storybook/.generated/analysis.json. For the pipeline diagram: each stage with the ds sync step that reports its
// state and the sources upstream of it, the layout, and each change scenario in pipeline.yaml run through
// affected.ts, the same code ds sync runs. Also every source file a viewer can pick to see what a change to it
// runs. m7-analysis adds the Dependencies and Styling data.

import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { STEP_COMMANDS, TOOLING, changeReport, downstream, stageStep, stepOrder } from '../lib/affected.ts';
import { layoutPipeline } from '../lib/layout.ts';
import type { Pipeline, Scenario } from '../lib/pipeline.ts';
import type { Progress } from '../lib/progress.ts';
import type { AnalysisData, ScenarioResult } from '../lib/analysis.ts';

export const ANALYSIS_DATA = 'storybook/.generated/analysis.json';


function walk(root: string, rel: string): string[] {
  const at = join(root, rel);
  if (!existsSync(at)) return [];
  if (!statSync(at).isDirectory()) return [rel];
  return readdirSync(at, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .flatMap((e) => walk(root, `${rel.replace(/\/$/, '')}/${e.name}${e.isDirectory() ? '/' : ''}`));
}

/** The repo files under each source stage's paths and under the tooling folders, for the scenario picker. */
export function sourceFiles(root: string, p: Pipeline): AnalysisData['files'] {
  const groups = p.stages
    .filter((s) => s.kind === 'source' && s.status === 'implemented')
    .map((s) => ({ group: s.title, paths: (s.paths ?? []).flatMap((x) => walk(root, x)) }));
  groups.push({ group: 'Code that writes outputs (cli/src/, generators/, schema/)', paths: TOOLING.flatMap((t) => walk(root, t)) });
  return groups.filter((g) => g.paths.length);
}

export function scenarioResult(p: Pipeline, s: Scenario, progress: Progress | undefined): ScenarioResult {
  const tasks = new Map((progress?.milestones ?? []).flatMap((m) => m.tasks.map((t) => [t.id, t] as const)));
  return {
    ...s,
    needs: (s.needs ?? []).map((id) => ({ id, title: tasks.get(id)?.title ?? id, status: tasks.get(id)?.status ?? 'missing' })),
    ...changeReport(p, s.paths),
  };
}

export function buildAnalysis(p: Pipeline, progress: Progress | undefined, files: AnalysisData['files']): AnalysisData {
  const sources = p.stages.filter((s) => s.kind === 'source');
  const upstream = new Map(p.stages.map((s) => [s.id, [] as string[]]));
  for (const src of sources) for (const id of downstream(p, [src.id])) upstream.get(id)!.push(src.id);
  return {
    pipeline: {
      stages: p.stages.map((s) => ({ ...s, ...(stageStep(p, s) ? { step: stageStep(p, s) } : {}), sources: upstream.get(s.id)! })),
      edges: p.edges,
      milestone: progress?.current.milestone ?? null,
      steps: stepOrder(p).map((step) => ({ step, command: STEP_COMMANDS[step] })),
      layout: layoutPipeline(p),
    },
    scenarios: (p.scenarios ?? []).map((s) => scenarioResult(p, s, progress)),
    files,
  };
}

/** The file this stage writes. */
export function analysisFiles(root: string, p: Pipeline, progress: Progress | undefined): Map<string, string> {
  return new Map([[ANALYSIS_DATA, JSON.stringify(buildAnalysis(p, progress, sourceFiles(root, p)), null, 2) + '\n']]);
}

export function generateAnalysis(root: string, p: Pipeline, progress: Progress | undefined, opts: { check: boolean }): { written: string[]; data: Map<string, string> } {
  const out = analysisFiles(root, p, progress);
  if (opts.check) return { written: [], data: out };
  mkdirSync(join(root, 'storybook/.generated'), { recursive: true });
  for (const [rel, content] of out) writeFileSync(join(root, rel), content);
  return { written: [...out.keys()], data: out };
}
