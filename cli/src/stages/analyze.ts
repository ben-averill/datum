// Stage analyze: the data behind Storybook's Architecture pages (ADR 035), written to the gitignored
// storybook/.generated/analysis.json. For the pipeline diagram: each stage with the ds sync step that reports its
// state and the sources upstream of it, the layout, and each change scenario in pipeline.yaml run through
// affected.ts, the same code ds sync runs. Also every source file a viewer can pick to see what a change to it
// runs. For Dependencies and Styling (m7-analysis): each component's and token's dependencies, read from the
// specs, the resolved tables and token data ds build wrote, the references in tokens/, and the generated files.

import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse } from 'yaml';
import { STEP_COMMANDS, TOOLING, changeReport, downstream, stageStep, stepOrder } from '../lib/affected.ts';
import { layoutPipeline } from '../lib/layout.ts';
import type { Pipeline, Scenario } from '../lib/pipeline.ts';
import type { Progress } from '../lib/progress.ts';
import type { ReleaseData, AnalysisData, ScenarioResult } from '../lib/analysis.ts';
import { blastOfPaths, buildDependencies } from '../lib/dependencies.ts';
import type { DependencyData, DependencyInputs } from '../lib/dependencies.ts';
import { SPECS_DIR, specFile } from '../lib/specs.ts';
import type { Spec } from '../lib/specs.ts';
import type { ResolvedTable } from '../lib/expand.ts';
import type { ExplorerData } from '../lib/tokens/explorer-types.ts';
import { loadResolver } from '../lib/tokens/resolver.ts';
import { expandSource } from '../lib/tokens/definitions.ts';
import { releaseData } from '../lib/release.ts';

export const ANALYSIS_DATA = 'storybook/.generated/analysis.json';

/** Where the generated files the blast radius names live. */
const GENERATED = ['packages/tokens/', 'packages/specs/', 'packages/react/src/', 'packages/docs/', 'packages/figma/', 'stories/'];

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

const REF = /\{([^{}]+)\}/g;

/** Each token's references as written in the token source (a composite's fields included), across every
 *  set and modifier context, and the files that define it. */
export function tokenReferences(root: string): DependencyInputs['refs'] {
  const { resolver } = loadResolver(root);
  const out: DependencyInputs['refs'] = {};
  if (!resolver) return out;
  const files = resolver.order.flatMap((o) => (o.kind === 'set' ? o.files : Object.values(o.contexts).flat()));
  const refsIn = (v: unknown): string[] =>
    typeof v === 'string' ? [...v.matchAll(REF)].map((m) => m[1]!) : v && typeof v === 'object' ? Object.values(v).flatMap(refsIn) : [];
  for (const abs of [...new Set(files)]) {
    const rel = relative(root, abs).replace(/\\/g, '/');
    const tree = expandSource(abs, JSON.parse(readFileSync(abs, 'utf8')));
    const visit = (node: unknown, path: string[]) => {
      if (!node || typeof node !== 'object') return;
      const o = node as Record<string, unknown>;
      if ('$value' in o) {
        const key = path.join('.');
        const e = (out[key] ??= { refs: [], files: [] });
        e.refs = [...new Set([...e.refs, ...refsIn(o.$value)])].sort();
        if (!e.files.includes(rel)) e.files.push(rel);
        return;
      }
      for (const [k, v] of Object.entries(o)) if (!k.startsWith('$')) visit(v, [...path, k]);
    };
    visit(tree, []);
  }
  return out;
}

/** What the Dependencies and Styling data is built from, read from the repo: run after ds build and ds generate. */
export function dependencyInputs(root: string): DependencyInputs {
  const names = existsSync(join(root, SPECS_DIR))
    ? readdirSync(join(root, SPECS_DIR), { withFileTypes: true }).filter((e) => e.isDirectory() && existsSync(join(root, specFile(e.name)))).map((e) => e.name).sort()
    : [];
  const json = <T>(rel: string): T | undefined => (existsSync(join(root, rel)) ? (JSON.parse(readFileSync(join(root, rel), 'utf8')) as T) : undefined);
  return {
    specs: names.map((n) => parse(readFileSync(join(root, specFile(n)), 'utf8')) as Spec),
    tables: names.map((n) => json<ResolvedTable>(`packages/specs/${n}.json`)).filter((t): t is ResolvedTable => !!t),
    tokens: json<ExplorerData>('packages/tokens/explorer.json')?.tokens ?? [],
    refs: tokenReferences(root),
    outputs: generatedFiles(root),
  };
}

export function generatedFiles(root: string): string[] {
  return GENERATED.flatMap((g) => walk(root, g)).filter((p) => !p.endsWith('/') && !p.endsWith('GENERATED.md'));
}

export function scenarioResult(p: Pipeline, s: Scenario, progress: Progress | undefined, deps?: DependencyData, outputs: string[] = []): ScenarioResult {
  const tasks = new Map((progress?.milestones ?? []).flatMap((m) => m.tasks.map((t) => [t.id, t] as const)));
  return {
    ...s,
    needs: (s.needs ?? []).map((id) => ({ id, title: tasks.get(id)?.title ?? id, status: tasks.get(id)?.status ?? 'missing' })),
    ...changeReport(p, s.paths),
    blast: deps ? blastOfPaths(deps, s.paths, outputs) : null,
  };
}

export function buildAnalysis(p: Pipeline, progress: Progress | undefined, files: AnalysisData['files'], inputs: DependencyInputs, release: ReleaseData = { version: '0.0.0', changes: [], next: '0.1.0' }): AnalysisData {
  const sources = p.stages.filter((s) => s.kind === 'source');
  const upstream = new Map(p.stages.map((s) => [s.id, [] as string[]]));
  for (const src of sources) for (const id of downstream(p, [src.id])) upstream.get(id)!.push(src.id);
  const dependencies = buildDependencies(inputs);
  return {
    pipeline: {
      stages: p.stages.map((s) => ({ ...s, ...(stageStep(p, s) ? { step: stageStep(p, s) } : {}), sources: upstream.get(s.id)! })),
      edges: p.edges,
      milestone: progress?.current.milestone ?? null,
      steps: stepOrder(p).map((step) => ({ step, command: STEP_COMMANDS[step] })),
      layout: layoutPipeline(p),
    },
    scenarios: (p.scenarios ?? []).map((s) => scenarioResult(p, s, progress, dependencies, inputs.outputs)),
    files,
    dependencies,
    outputs: inputs.outputs,
    release,
  };
}

/** The file this stage writes. The snapshot test passes its own inputs, built from the other stages' outputs. */
export function analysisFiles(root: string, p: Pipeline, progress: Progress | undefined, inputs: DependencyInputs = dependencyInputs(root)): Map<string, string> {
  return new Map([[ANALYSIS_DATA, JSON.stringify(buildAnalysis(p, progress, sourceFiles(root, p), inputs, releaseData(root)), null, 2) + '\n']]);
}

export function generateAnalysis(root: string, p: Pipeline, progress: Progress | undefined, opts: { check: boolean }): { written: string[]; data: Map<string, string> } {
  const out = analysisFiles(root, p, progress);
  if (opts.check) return { written: [], data: out };
  mkdirSync(join(root, 'storybook/.generated'), { recursive: true });
  for (const [rel, content] of out) writeFileSync(join(root, rel), content);
  return { written: [...out.keys()], data: out };
}
