// ds sync's steps come from pipeline.yaml (ADR 034): which steps a changed path needs, their order, the files
// they write, and the parts of the hooks that run it. The hooks themselves are exercised by hand (see the ADR).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { REPO } from './helpers.ts';
import { affectedSteps, outputsOf, stepOrder } from '../src/lib/affected.ts';
import { readPipeline } from '../src/lib/pipeline-file.ts';
import type { Pipeline } from '../src/lib/pipeline.ts';
import { repoPath, unstaged } from '../src/commands/auto.ts';

const pipeline = readPipeline(REPO);
const steps = (...paths: string[]) => affectedSteps(pipeline, paths).steps;

test('the steps run in the order the edges give: build, generate, figma sync, progress, then analyze', () => {
  assert.deepEqual(stepOrder(pipeline), ['build', 'generate', 'figma', 'progress', 'analyze']);
  assert.deepEqual(affectedSteps(pipeline).steps, ['build', 'generate', 'figma', 'progress', 'analyze'], 'no paths: every step');
});

test('a source runs the steps downstream of it, and nothing else', () => {
  assert.deepEqual(steps('tokens/primitives/color.json'), ['build', 'generate', 'figma', 'progress', 'analyze']);
  assert.deepEqual(steps('specs\\button\\button.spec.yaml'), ['build', 'generate', 'figma', 'progress', 'analyze'], 'Windows separators');
  assert.deepEqual(steps('progress.yaml'), ['progress', 'analyze']);
  assert.deepEqual(steps('pipeline.yaml'), ['generate', 'progress', 'analyze']);
  assert.deepEqual(steps('logs/authoring/m7-docs.json'), ['progress']);
  assert.ok(steps('logs/sessions/m8.yaml').includes('progress'));
  assert.deepEqual(steps('progress.yaml', 'icons/icons.yaml'), ['build', 'generate', 'figma', 'progress', 'analyze']);
  assert.deepEqual(affectedSteps(pipeline, ['progress.yaml', 'specs/icon/icon.spec.yaml']).because, {
    progress: 'progress.yaml', analyze: 'progress.yaml', build: 'specs/icon/icon.spec.yaml', generate: 'specs/icon/icon.spec.yaml', figma: 'specs/icon/icon.spec.yaml',
  });
});

test('the code that writes outputs reruns every step; docs and Storybook code run none', () => {
  for (const p of ['generators/react/button.tsx', 'cli/src/lib/outputs.ts', 'schema/spec.schema.json']) assert.equal(steps(p).length, 5, p);
  // AGENTS.md's repo map and the Rules sections show on the Governance pages (ADR 044).
  for (const p of ['AGENTS.md', 'CONTRIBUTING.md', '.github/ISSUE_TEMPLATE/bug.yml']) assert.deepEqual(steps(p), ['progress'], p);
  for (const p of ['docs/product-brief.md', 'storybook/blocks/docs.tsx', 'tokens.json', 'specsheet.md']) assert.deepEqual(steps(p), [], p);
});

const tiny = (generateDocs: 'implemented' | 'planned'): Pipeline => ({
  version: 1,
  stages: [
    { id: 'src-adrs', kind: 'source', title: '', milestone: 'm7', status: 'implemented', paths: ['docs/decisions/'] },
    { id: 'src-progress', kind: 'source', title: '', milestone: 'm1', status: 'implemented', paths: ['progress.yaml'] },
    { id: 'generate-docs', kind: 'generator', title: '', milestone: 'm7', status: generateDocs, command: 'ds generate' },
    { id: 'generate-progress', kind: 'generator', title: '', milestone: 'm1', status: 'implemented', command: 'ds progress' },
    { id: 'out-docs', kind: 'output', title: '', milestone: 'm7', status: 'implemented', paths: ['packages/docs/'] },
  ],
  edges: [{ from: 'src-adrs', to: 'generate-docs' }, { from: 'generate-docs', to: 'out-docs' }, { from: 'src-progress', to: 'generate-progress' }],
});

test('a stage only joins once it is implemented, and its step finds its place from the edges', () => {
  assert.deepEqual(affectedSteps(tiny('implemented'), ['docs/decisions/033-x.md']).steps, ['generate']);
  assert.deepEqual(affectedSteps(tiny('planned'), ['docs/decisions/033-x.md']).steps, []);
  assert.deepEqual(outputsOf(tiny('implemented'), ['generate']), ['packages/docs/']);
  const loop = tiny('implemented');
  loop.edges.push({ from: 'generate-docs', to: 'generate-progress' }, { from: 'generate-progress', to: 'generate-docs' });
  assert.throws(() => stepOrder(loop), /cycle/);
});

test('the files a step writes are its own outputs, never Figma or what a later npm step builds', () => {
  assert.deepEqual(outputsOf(pipeline, ['progress']), ['PROGRESS.md', 'storybook/.generated/']);
  const all = outputsOf(pipeline, ['build', 'generate', 'figma', 'progress']);
  assert.ok(all.includes('packages/tokens/') && all.includes('figma.config.json'));
  assert.ok(!all.some((p) => p.includes('://') || p === 'storybook-static/'));
});

test('pre-commit reads unstaged and untracked outputs from git status, skipping staged ones and rename sources', () => {
  const status = ['M  packages/react/src/index.ts', ' M packages/react/src/button/Button.tsx', 'MM stories/button.stories.tsx', '?? packages/docs/new.md', 'R  packages/a.ts', 'packages/old.ts', ''].join('\0');
  assert.deepEqual(unstaged(status), ['packages/react/src/button/Button.tsx', 'stories/button.stories.tsx', 'packages/docs/new.md']);
});

test('a hook path is made relative to the repo, and one outside it is dropped', () => {
  assert.equal(repoPath(REPO, join(REPO, 'specs', 'button', 'button.spec.yaml')), 'specs/button/button.spec.yaml');
  assert.equal(repoPath(REPO, 'progress.yaml'), 'progress.yaml');
  assert.equal(repoPath(REPO, join(REPO, '..', 'elsewhere.yaml')), undefined);
});
