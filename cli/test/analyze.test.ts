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
import { commandProblem, dsCommands } from '../src/lib/commands.ts';
import { playbooksMarkdown } from '../../generators/docs/playbooks.ts';
import { readRunState, recordRuns } from '../src/lib/run-state.ts';
import { buildAnalysis, dependencyInputs, tokenReferences } from '../src/stages/analyze.ts';
import { blastOfPaths, blastRadius, buildDependencies, componentOutputs } from '../src/lib/dependencies.ts';
import type { DependencyInputs } from '../src/lib/dependencies.ts';
import type { Spec } from '../src/lib/specs.ts';
import type { ResolvedTable } from '../src/lib/expand.ts';
import type { ExplorerToken } from '../src/lib/tokens/explorer-types.ts';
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
  // Sources sit just above their first reader: the ADRs are read by the governance data and the docs generator.
  assert.equal(at.get('src-adrs')!.layer, Math.min(at.get('generate-governance')!.layer, at.get('generate-docs')!.layer) - 1);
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
  assert.equal(stageStep(pipeline, stage('generate-manifest')), 'generate', 'the manifest runs under ds generate');
  assert.equal(stageStep(pipeline, stage('generate-design-md')), 'generate', 'and so does DESIGN.md');
  for (const id of ['src-tokens', 'test-a11y', 'build-storybook', 'out-storybook']) assert.equal(stageStep(pipeline, stage(id)), undefined, id);
});

test('a change report splits what runs locally from what runs in CI, and lists only the outputs it reaches', () => {
  const adr = changeReport(pipeline, ['docs/decisions/033-component-docs.md']);
  assert.deepEqual(adr.local.map((l) => l.command), ['ds generate', 'ds progress', 'ds analyze'], 'ds progress for the Decisions page (ADR 044), and ds analyze, whose Releases data reads the manifest');
  assert.deepEqual(adr.files, ['storybook/.generated/', 'packages/docs/', 'packages/manifest/', 'llms.txt', 'packages/design/', 'DESIGN.md', 'skills/datum-setup/references/', 'skills/datum-buttons/references/', 'skills/datum-review/references/'], 'ds generate runs, and only the docs and what reads them change');
  assert.deepEqual(adr.ci, ['build-storybook', 'out-storybook']);
  assert.deepEqual(adr.owner, ['release', 'out-releases'], 'the next release reaches it, cut by the owner');
  const token = changeReport(pipeline, ['tokens/semantic/base.json']);
  assert.deepEqual(token.local.map((l) => l.step), ['build', 'generate', 'figma', 'progress', 'analyze'], 'analyze reads the tokens and resolved tables');
  assert.ok(token.ci.includes('test-a11y') && token.ci.includes('test-visual'));
  assert.deepEqual(token.planned, [], 'every stage is built');
  assert.ok(token.files.includes('DESIGN.md') && token.files.includes('packages/design/'), 'DESIGN.md holds the token values');
  assert.ok(token.files.includes('packages/manifest/') && token.files.includes('llms.txt'), 'the manifest lists the tokens');
  assert.ok(token.files.includes('packages/tokens/') && token.files.includes('figma.config.json') && !token.files.includes('PROGRESS.md'));
  const code = changeReport(pipeline, ['cli/src/lib/outputs.ts']);
  assert.equal(code.local.length, 5, 'the code that writes outputs reruns every step');
  assert.ok(!code.stages.includes('src-tokens'), 'but changes no source');
  assert.deepEqual(changeReport(pipeline, ['docs/product-brief.md']).stages, []);
  assert.deepEqual(changeReport(pipeline, ['AGENTS.md']).stages, ['src-governance', 'generate-governance', 'build-storybook', 'out-storybook-data', 'out-storybook'], 'its repo map shows on Governance / Repo map');
});

test('each scenario in pipeline.yaml is analyzed with the tasks it waits for', () => {
  const progress = validateProject(REPO).progress;
  const data = buildAnalysis(pipeline, progress, [], dependencyInputs(REPO));
  assert.equal(data.scenarios.length, pipeline.scenarios!.length);
  const deprecate = data.scenarios.find((s) => s.id === 'deprecate')!;
  assert.ok(deprecate.needs.every((n) => n.status !== 'done' && n.status !== 'missing'));
  assert.equal(data.pipeline.milestone, progress!.current.milestone);
  assert.deepEqual(data.pipeline.stages.find((s) => s.id === 'build-tokens')!.sources, ['src-tokens']);
  assert.deepEqual(data.scenarios.find((s) => s.id === 'add-variant')!.blast!.components.map((c) => c.name), ['button'], 'a spec edit reaches its component');
  assert.equal(data.scenarios.find((s) => s.id === 'change-pipeline')!.blast, null, 'pipeline.yaml names no token or spec');
});

test('a scenario must reach a stage, and wait only for tasks that exist and are not done', () => {
  const dir = fixture();
  const done = validateProject(REPO).progress!.milestones.flatMap((m) => m.tasks).find((t) => t.status === 'done')!.id;
  edit(dir, 'pipeline.yaml', /^scenarios:\n/m, `scenarios:\n  - { id: nothing, title: Nothing, description: Reaches nothing., paths: [docs/product-brief.md], bump: None }\n  - { id: waits, title: Waits, description: Waits., paths: [progress.yaml], bump: None, needs: [m9-nope, ${done}] }\n  - { id: waits, title: Twice, description: Twice., paths: [progress.yaml], bump: None }\n`);
  const issues = validateProject(dir).issues.filter((i) => i.severity === 'error');
  assert.ok(issues.some((i) => i.field === 'nothing.paths'));
  assert.ok(issues.some((i) => i.field === 'waits.needs' && /"m9-nope" is unknown/.test(i.expected)));
  assert.ok(issues.some((i) => i.field === 'waits.needs' && new RegExp(`${done} is done`).test(i.expected)));
  assert.ok(issues.some((i) => i.field === 'scenarios' && /"waits" repeats/.test(i.expected)));
});

test('a playbook step must name a command that runs today, and wait only for open tasks (ADR 037)', () => {
  const dir = fixture();
  const done = validateProject(REPO).progress!.milestones.flatMap((m) => m.tasks).find((t) => t.status === 'done')!.id;
  edit(dir, 'pipeline.yaml', /^scenarios:\n/m, `scenarios:
  - id: steps
    title: Steps
    description: Steps.
    paths: [progress.yaml]
    bump: None
    steps:
      - { do: Fine., run: npm run sync -- --skip-figma }
      - { do: Fine too., run: npm run ds -- icon add star }
      - { do: No such script., run: npm run nope }
      - { do: No such ds command., run: npm run ds -- new component card }
      - { do: Not npm., run: git push }
      - { do: Done already., needs: ${done} }
`);
  const issues = validateProject(dir).issues.filter((i) => i.severity === 'error' && i.field.startsWith('steps.'));
  assert.deepEqual(issues.map((i) => i.field), ['steps.steps[2].run', 'steps.steps[3].run', 'steps.steps[4].run', 'steps.steps[5].needs']);
  assert.match(issues[0]!.expected, /"nope" is not one/);
  assert.match(issues[1]!.expected, /"new component" is not one/);
});

test('every ds command ds help lists is known to the playbook check', () => {
  assert.deepEqual(dsCommands().filter((c) => ['sync', 'figma sync', 'icon add', 'log import', 'analyze'].includes(c)).length, 5);
  assert.equal(commandProblem('npm test', {}), null);
  assert.equal(commandProblem('npm run status', { status: 'ds status' }), null);
});

test('the playbooks are written as Markdown with each step, its command, and what it waits for', () => {
  const md = playbooksMarkdown(readPipeline(REPO).scenarios!);
  for (const s of readPipeline(REPO).scenarios!) {
    assert.ok(md.includes(`## ${s.title}`), s.id);
    assert.ok(s.steps && s.steps.length > 0, `${s.id} has steps`);
  }
  assert.match(md, /`npm run sync -- --skip-figma`/);
  assert.match(md, /\[Remove\]\(#remove\) \| Major \| Nothing \|/);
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

// m7-analysis: the Dependencies and Styling data and the blast radius (ADR 036), on a small hand-made project:
// a primitive, a brand slot, two semantic tokens (one a composite), and Button placing Icon.
const tok = (path: string, tier: ExplorerToken['tier'], type = 'color'): ExplorerToken => ({ path, cssVar: '', type, tier, layer: '', dependsOn: [], values: [] });
const row = (parts: ResolvedTable['rows'][number]['parts']) => ({ props: {}, state: 'rest' as const, parts });
const sample: DependencyInputs = {
  specs: [
    { name: 'button', title: 'Button', category: 'actions', status: 'draft', props: { 'icon-leading': { type: 'icon', description: '' } }, anatomy: { container: { description: '' }, icon: { description: '', component: 'icon', props: { name: '{icon-leading}' } }, spinner: { description: '', component: 'icon', props: { name: 'loader-circle' } } } } as unknown as Spec,
    { name: 'icon', title: 'Icon', category: 'media', status: 'draft', anatomy: { glyph: { description: '' } } } as unknown as Spec,
  ],
  tables: [
    { component: 'button', rows: [
      row({ container: { bindings: { background: { token: 'color.action.background', from: 'base' } } }, label: { bindings: { typography: { token: 'typography.label', from: 'base' } } } }),
      row({ container: { bindings: { background: { token: 'color.action.hover', from: 'states.hover' } } }, label: { bindings: { typography: { token: 'typography.label', from: 'base' } } } }),
    ] } as unknown as ResolvedTable,
    { component: 'icon', rows: [row({ glyph: { bindings: { foreground: { token: 'color.icon', from: 'base' } } } })] } as unknown as ResolvedTable,
  ],
  tokens: [tok('palette.blue.600', 'primitive'), tok('brand.accent', 'brand'), tok('color.action.background', 'semantic'), tok('color.action.hover', 'semantic'), tok('color.icon', 'semantic'), tok('font.size.md', 'primitive', 'dimension'), tok('typography.label', 'semantic', 'typography'), tok('color.unused', 'semantic')],
  refs: {
    'brand.accent': { refs: ['palette.blue.600'], files: ['tokens/brand/a.json'] },
    'color.action.background': { refs: ['brand.accent'], files: ['tokens/theme/light.json'] },
    'typography.label': { refs: ['font.size.md'], files: ['tokens/semantic/base.json'] },
    'font.size.md': { refs: [], files: ['tokens/primitives/font.json'] },
  },
  outputs: ['packages/tokens/css/datum.css', 'packages/figma/02-variables.js', 'packages/figma/manifest.json', 'packages/docs/button.md', 'packages/figma/05-icon.js', 'packages/figma/06-button.js', 'packages/react/src/button/Button.tsx', 'packages/react/src/icon/Icon.tsx', 'stories/button.stories.tsx', 'packages/specs/button.json', 'packages/docs/icon.md'],
};
const deps = buildDependencies(sample);

test('a component lists what it places, the glyphs it passes, what it binds, and its generated files', () => {
  const button = deps.components.find((c) => c.name === 'button')!;
  assert.deepEqual(button.places, [{ component: 'icon', parts: ['icon', 'spinner'] }]);
  assert.deepEqual(button.glyphs, ['loader-circle'], 'a literal glyph, not the {icon-leading} placeholder');
  assert.deepEqual(button.iconProps, ['icon-leading']);
  assert.deepEqual(deps.components.find((c) => c.name === 'icon')!.placedBy, [{ component: 'button', parts: ['icon', 'spinner'] }]);
  const background = button.bindings.find((b) => b.part === 'container' && b.property === 'background')!;
  assert.deepEqual(background.tokens.map((t) => [t.token, t.rows, t.layers]), [['color.action.background', 1, ['base']], ['color.action.hover', 1, ['states.hover']]]);
  assert.deepEqual(button.outputs, ['packages/docs/button.md', 'packages/figma/06-button.js', 'packages/react/src/button/Button.tsx', 'packages/specs/button.json', 'stories/button.stories.tsx']);
  assert.deepEqual(componentOutputs('icon', sample.outputs), ['packages/docs/icon.md', 'packages/figma/05-icon.js', 'packages/react/src/icon/Icon.tsx']);
});

test('a token lists what it references, what references it, and the parts that bind it', () => {
  const t = (p: string) => deps.tokens.find((x) => x.path === p)!;
  assert.deepEqual(t('brand.accent').referencedBy, ['color.action.background']);
  assert.deepEqual(t('typography.label').usedBy, [{ component: 'button', part: 'label', property: 'typography', rows: 2 }]);
  assert.deepEqual(t('color.unused').usedBy, []);
});

test('a token value change reaches the tokens that reference it, the rows that bind them, the token outputs, and those components\' docs', () => {
  const b = blastRadius(deps, { token: 'palette.blue.600' }, sample.outputs);
  assert.deepEqual(b.tokens, ['brand.accent', 'color.action.background', 'palette.blue.600']);
  assert.deepEqual(b.components.map((c) => [c.name, c.rows, c.total, c.via]), [['button', 1, 2, 'binds']], 'one of two rows: the hover row binds another token');
  assert.deepEqual(b.outputs, ['packages/docs/button.md', 'packages/figma/02-variables.js', 'packages/figma/manifest.json', 'packages/tokens/css/datum.css'], 'CSS, React, stories, and the resolved table name tokens, not values');
  const icon = blastRadius(deps, { token: 'color.icon' }, sample.outputs);
  assert.deepEqual(icon.components.map((c) => [c.name, c.via, c.through]), [['button', 'places', 'icon'], ['icon', 'binds', undefined]]);
  assert.ok(!icon.outputs.includes('packages/docs/button.md'), 'a placer shows the change through its instances; its files stay');
  assert.deepEqual(blastRadius(deps, { token: 'color.unused' }).components, []);
});

test('a component change can rewrite its own files, and reaches every component that places it', () => {
  const b = blastRadius(deps, { component: 'icon' }, sample.outputs);
  assert.deepEqual(b.components.map((c) => [c.name, c.via]), [['button', 'places'], ['icon', 'picked']]);
  assert.deepEqual(b.outputs, ['packages/docs/icon.md', 'packages/figma/05-icon.js', 'packages/figma/manifest.json', 'packages/react/src/icon/Icon.tsx']);
});

test('a source path reaches the tokens its file defines or the component its spec describes, counted as one change', () => {
  assert.deepEqual(blastOfPaths(deps, ['specs/icon/icon.spec.yaml'])!.components.map((c) => c.name), ['button', 'icon']);
  const both = blastRadius(deps, [{ token: 'color.action.background' }, { token: 'color.action.hover' }]);
  assert.equal(both.components[0]!.rows, 2, 'rows binding either token, counted once');
  assert.equal(blastOfPaths(deps, ['AGENTS.md']), null);
});

test('token references are read from the source, a composite\'s fields included', () => {
  const refs = tokenReferences(REPO);
  assert.ok(refs['typography.label.sm']!.refs.includes('type.sm.font-size'), 'the explorer data drops a composite\'s references');
  assert.ok(refs['color.action.primary.background']!.files.length > 1, 'defined once per theme');
});
