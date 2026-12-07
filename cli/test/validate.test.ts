import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateProject } from '../src/stages/validate-project.ts';
import { generateProgress } from '../src/stages/generate-progress.ts';
import { REPO, fixture, edit } from './helpers.ts';
import { writeFileSync, appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const errors = (dir: string) => validateProject(dir).issues.filter((i) => i.severity === 'error');

// The first open task in the fixture, so these tests keep working as real tasks get done.
const OPEN_TASK = /(- id: (m[0-9]+-[a-z0-9-]+)\n\s+title: [^\n]+\n\s+status:) todo/;
function firstOpenTask(dir: string): string {
  const id = OPEN_TASK.exec(readFileSync(join(dir, 'progress.yaml'), 'utf8'))?.[2];
  assert.ok(id, 'fixture has a todo task');
  return id;
}

test('the real repo validates with no errors', () => {
  assert.deepEqual(errors(REPO), []);
});

test('a bad enum value reports file, line, field, allowed values, and a fix', () => {
  const dir = fixture();
  edit(dir, 'progress.yaml', OPEN_TASK, '$1 started');
  const [issue] = errors(dir);
  assert.ok(issue);
  assert.equal(issue.file, 'progress.yaml');
  assert.match(issue.field, /milestones\[\d+\]\.tasks\[\d+\]\.status/);
  assert.match(issue.expected, /"todo", "in_progress", "done", "blocked"/);
  assert.ok(issue.line && issue.line > 1, 'points at a line');
  assert.match(issue.fix, /use one of/);
});

test('an unknown field is named, with the allowed fields', () => {
  const dir = fixture();
  edit(dir, 'progress.yaml', 'project: Datum', 'project: Datum\nowner: someone');
  const [issue] = errors(dir);
  assert.equal(issue?.field, 'owner');
  assert.match(issue?.fix ?? '', /remove or rename "owner"/);
});

test('next must point at an open task', () => {
  const dir = fixture();
  edit(dir, 'progress.yaml', /^next: .+$/m, 'next: m0-figma');
  assert.ok(errors(dir).some((i) => i.field === 'next' && /is done/.test(i.expected)));
});

test('a done task needs completed and by', () => {
  const dir = fixture();
  const id = firstOpenTask(dir);
  edit(dir, 'progress.yaml', OPEN_TASK, '$1 done');
  assert.ok(errors(dir).some((i) => i.field === id && /completed and by/.test(i.expected)));
});

test('a stage marked implemented without code fails, and so does code without a stage', () => {
  const dir = fixture();
  edit(dir, 'pipeline.yaml', /(id: generate-stories[\s\S]*?status:) planned/, '$1 implemented');
  assert.ok(errors(dir).some((i) => i.field === 'generate-stories.status' && /registry/.test(i.fix)));

  const dir2 = fixture();
  edit(dir2, 'pipeline.yaml', /(id: generate-progress[\s\S]*?status:) implemented/, '$1 planned');
  assert.ok(errors(dir2).some((i) => i.file === 'cli/src/stages/registry.ts' && i.field === 'generate-progress'));
});

test('edges must reference declared stages and must not form a cycle', () => {
  const dir = fixture();
  appendFileSync(join(dir, 'pipeline.yaml'), '  - { from: out-storybook, to: src-progress }\n  - { from: nowhere, to: src-progress }\n');
  const issues = errors(dir);
  assert.ok(issues.some((i) => /"nowhere" is unknown/.test(i.expected)));
  assert.ok(issues.some((i) => i.field === 'edges' && /cycle/.test(i.fix)));
});

test('YAML syntax errors are reported with a line', () => {
  const dir = fixture();
  writeFileSync(join(dir, 'pipeline.yaml'), 'version: 1\nstages: [\n');
  const [issue] = errors(dir);
  assert.equal(issue?.expected, 'valid YAML');
  assert.ok(issue?.line);
});

test('progress --check reports drift when PROGRESS.md is edited by hand', () => {
  const dir = fixture();
  const files = validateProject(dir);
  generateProgress(dir, files, { check: false });
  assert.deepEqual(generateProgress(dir, files, { check: true }).issues, []);
  appendFileSync(join(dir, 'PROGRESS.md'), '\nhand edit\n');
  const [issue] = generateProgress(dir, files, { check: true }).issues;
  assert.match(issue?.fix ?? '', /run ds progress/);
});
