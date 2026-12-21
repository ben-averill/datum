// The pipeline diagram's data (ADR 035): its layout, the step that reports each stage's state, what a change
// runs (the same code ds sync runs), the checks on change scenarios, and the run record ds sync keeps. The
// whole of analysis.json for the sample project is a snapshot in snapshots.test.ts.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { REPO, edit, fixture } from './helpers.ts';
import { changeReport, stageStep } from '../src/lib/affected.ts';
import { layoutPipeline, wrap } from '../src/lib/layout.ts';
import { readPipeline } from '../src/lib/pipeline-file.ts';
import { readRunState, recordRuns } from '../src/lib/run-state.ts';
import { buildAnalysis } from '../src/stages/analyze.ts';
import { validateProject } from '../src/stages/validate-project.ts';

const pipeline = readPipeline(REPO);
const stage = (id: string) => pipeline.stages.find((s) => s.id === id)!;

test('the layout puts every stage below what it reads, in its own space, inside the drawing', () => {
  const layout = layoutPipeline(pipeline);
  const at = new Map(layout.nodes.map((n) => [n.id, n]));
  assert.equal(layout.nodes.length, pipeline.stages.length);
  for (const e of pipeline.edges) assert.ok(at.get(e.to)!.layer > at.get(e.from)!.layer, `${e.from} above ${e.to}`);
  for (const a of layout.nodes) {
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + layout.node.width <= layout.width && a.y + layout.node.height <= layout.height, `${a.id} inside`);
    for (const b of layout.nodes) {
      if (a === b) continue;
      const apart = a.x + layout.node.width <= b.x || b.x + layout.node.width <= a.x || a.y + layout.node.height <= b.y || b.y + layout.node.height <= a.y;
      assert.ok(apart, `${a.id} and ${b.id} overlap`);
    }
  }
  // Sources sit just above their first reader: the ADRs are read only by the docs generator.
  assert.equal(at.get('src-adrs')!.layer, at.get('generate-docs')!.layer - 1);
  assert.deepEqual(layoutPipeline(pipeline), layout, 'deterministic');
});

test('a title wraps to two lines, and a longer one ends in an ellipsis', () => {
  assert.deepEqual(wrap('Build tokens'), ['Build tokens']);
  assert.deepEqual(wrap('Generate the authoring log data'), ['Generate the', 'authoring log data']);
  assert.deepEqual(wrap('Token package (CSS, TypeScript, Figma variables, Swift)'), ['Token package (CSS,', 'TypeScript, Figma…']);
});

test('a stage takes its state from its own step, the first step it feeds, or the step that writes it', () => {
  assert.equal(stageStep(pipeline, stage('build-tokens')), 'build');
  assert.equal(stageStep(pipeline, stage('validate-tokens')), 'build', 'a validator: the first step among the generators it feeds');
  assert.equal(stageStep(pipeline, stage('validate-project')), 'progress');
  assert.equal(stageStep(pipeline, stage('out-figma-links')), 'figma', 'an output: the step that writes it');
  assert.equal(stageStep(pipeline, stage('analyze')), 'analyze');
  for (const id of ['src-tokens', 'test-a11y', 'build-storybook', 'out-storybook', 'generate-manifest']) assert.equal(stageStep(pipeline, stage(id)), undefined, id);
});

test('a change report splits what runs locally from what runs in CI, and lists only the outputs it reaches', () => {
  const adr = changeReport(pipeline, ['docs/decisions/033-component-docs.md']);
  assert.deepEqual(adr.local.map((l) => l.command), ['ds generate']);
  assert.deepEqual(adr.files, ['packages/docs/'], 'ds generate runs, but only the docs change');
  assert.deepEqual(adr.ci, ['build-storybook', 'out-storybook']);
  const token = changeReport(pipeline, ['tokens/semantic/base.json']);
  assert.deepEqual(token.local.map((l) => l.step), ['build', 'generate', 'figma', 'progress']);
  assert.ok(token.ci.includes('test-a11y') && token.ci.includes('test-visual'));
  assert.deepEqual(token.planned, ['generate-manifest', 'out-manifest']);
  assert.ok(token.files.includes('packages/tokens/') && token.files.includes('figma.config.json') && !token.files.includes('PROGRESS.md'));
  const code = changeReport(pipeline, ['cli/src/lib/outputs.ts']);
  assert.equal(code.local.length, 5, 'the code that writes outputs reruns every step');
  assert.ok(!code.stages.includes('src-tokens'), 'but changes no source');
  assert.deepEqual(changeReport(pipeline, ['AGENTS.md']).stages, []);
});

test('each scenario in pipeline.yaml is analyzed with the tasks it waits for', () => {
  const progress = validateProject(REPO).progress;
  const data = buildAnalysis(pipeline, progress, []);
  assert.equal(data.scenarios.length, pipeline.scenarios!.length);
  const deprecate = data.scenarios.find((s) => s.id === 'deprecate')!;
  assert.ok(deprecate.needs.every((n) => n.status !== 'done' && n.status !== 'missing'));
  assert.equal(data.pipeline.milestone, progress!.current.milestone);
  assert.deepEqual(data.pipeline.stages.find((s) => s.id === 'build-tokens')!.sources, ['src-tokens']);
});

test('a scenario must reach a stage, and wait only for tasks that exist and are not done', () => {
  const dir = fixture();
  const done = validateProject(REPO).progress!.milestones.flatMap((m) => m.tasks).find((t) => t.status === 'done')!.id;
  edit(dir, 'pipeline.yaml', /^scenarios:\n/m, `scenarios:\n  - { id: nothing, title: Nothing, description: Reaches nothing., paths: [AGENTS.md], bump: None }\n  - { id: waits, title: Waits, description: Waits., paths: [progress.yaml], bump: None, needs: [m9-nope, ${done}] }\n  - { id: waits, title: Twice, description: Twice., paths: [progress.yaml], bump: None }\n`);
  const issues = validateProject(dir).issues.filter((i) => i.severity === 'error');
  assert.ok(issues.some((i) => i.field === 'nothing.paths'));
  assert.ok(issues.some((i) => i.field === 'waits.needs' && /"m9-nope" is unknown/.test(i.expected)));
  assert.ok(issues.some((i) => i.field === 'waits.needs' && new RegExp(`${done} is done`).test(i.expected)));
  assert.ok(issues.some((i) => i.field === 'scenarios' && /"waits" repeats/.test(i.expected)));
});

test('next must be a task in the current milestone', () => {
  const dir = fixture();
  edit(dir, 'progress.yaml', /^ {2}milestone: m\d+$/m, '  milestone: m1');
  const issue = validateProject(dir).issues.find((i) => i.field === 'current.milestone');
  assert.match(issue?.fix ?? '', /set current.milestone to m\d+/);
});

test('ds sync keeps each step\'s last run and the newest change under each source', () => {
  const dir = mkdtempSync(join(tmpdir(), 'datum-state-'));
  mkdirSync(join(dir, 'tokens'));
  writeFileSync(join(dir, 'tokens/a.json'), '{}');
  const old = new Date('2026-01-01T00:00:00Z');
  utimesSync(join(dir, 'tokens/a.json'), old, old);
  utimesSync(join(dir, 'tokens'), old, old);
  const p = { version: 1 as const, stages: [{ id: 'src-tokens', kind: 'source' as const, title: '', milestone: 'm2', status: 'implemented' as const, paths: ['tokens/'] }], edges: [] };
  assert.deepEqual(readRunState(dir), { steps: {}, sources: {} }, 'nothing recorded yet');
  recordRuns(dir, p, { build: { ok: true, at: '2026-02-01T00:00:00.000Z' } });
  recordRuns(dir, p, { progress: { ok: false, at: '2026-02-02T00:00:00.000Z' } });
  const state = JSON.parse(readFileSync(join(dir, 'storybook/.generated/state.json'), 'utf8'));
  assert.deepEqual(state.steps, { build: { ok: true, at: '2026-02-01T00:00:00.000Z' }, progress: { ok: false, at: '2026-02-02T00:00:00.000Z' } }, 'a later run keeps the steps it did not run');
  assert.equal(state.sources['src-tokens'], old.toISOString());
});
