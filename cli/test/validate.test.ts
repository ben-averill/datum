import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateProject } from '../src/stages/validate-project.ts';
import { generateProgress } from '../src/stages/generate-progress.ts';
import { REPO, fixture, edit } from './helpers.ts';
import { renderProgressMarkdown } from '../../generators/progress/index.ts';
import { writeFileSync, appendFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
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
  edit(dir, 'pipeline.yaml', /^stages:\n/m, 'stages:\n  - { id: generate-example, kind: generator, title: Example, milestone: m7, status: implemented, command: ds generate }\n');
  assert.ok(errors(dir).some((i) => i.field === 'generate-example.status' && /registry/.test(i.fix)));

  const dir2 = fixture();
  edit(dir2, 'pipeline.yaml', /(id: generate-progress[\s\S]*?status:) implemented/, '$1 planned');
  assert.ok(errors(dir2).some((i) => i.file === 'cli/src/stages/registry.ts' && i.field === 'generate-progress'));
});

test('edges must reference declared stages and must not form a cycle', () => {
  const dir = fixture();
  edit(dir, 'pipeline.yaml', /^edges:\n/m, 'edges:\n  - { from: out-storybook, to: src-progress }\n  - { from: nowhere, to: src-progress }\n');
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

// ADR 026: the checks job is the one required check, so ds validate keeps every job and stage behind it.
const ciErrors = (dir: string) => errors(dir).filter((i) => i.file.startsWith('.github/'));

test('the CI gate must need every other job', () => {
  const dir = fixture();
  edit(dir, '.github/workflows/ci.yml', 'needs: [verify, storybook-tests]', 'needs: [verify]');
  assert.ok(ciErrors(dir).some((i) => i.field === 'jobs.checks.needs' && /storybook-tests is missing/.test(i.expected) && i.line));
});

test('the CI gate must run with always(), since a skipped required check counts as passing', () => {
  const dir = fixture();
  edit(dir, '.github/workflows/ci.yml', 'if: always()', 'if: success()');
  assert.ok(ciErrors(dir).some((i) => i.field === 'jobs.checks.if'));
});

test('the CI gate must fail on any job result other than success', () => {
  const dir = fixture();
  edit(dir, '.github/workflows/ci.yml', 'RESULTS: ${{ toJSON(needs) }}', 'RESULTS: none');
  assert.ok(ciErrors(dir).some((i) => i.field === 'jobs.checks.steps'));
});

test('every implemented ds stage needs a CI step, a generator with --check', () => {
  const dir = fixture();
  edit(dir, '.github/workflows/ci.yml', 'run: npm run ds -- generate --check', 'run: npm run ds -- generate');
  const found = ciErrors(dir).filter((i) => /ds generate --check/.test(i.expected)).map((i) => i.expected);
  assert.ok(found.some((e) => /generate-react/.test(e)) && found.some((e) => /generate-stories/.test(e)), found.join('\n'));
});

test('a missing CI workflow, or a second job named checks, fails', () => {
  const dir = fixture();
  rmSync(join(dir, '.github/workflows/ci.yml'));
  assert.ok(ciErrors(dir).some((i) => /gates every pull request/.test(i.expected)));

  const dir2 = fixture();
  edit(dir2, '.github/workflows/update-screenshots.yml', /^  update:$/m, '  checks:');
  assert.ok(ciErrors(dir2).some((i) => i.file.endsWith('update-screenshots.yml') && i.field === 'jobs.checks'));
});

// ADR 045: sessions live in logs/sessions/<milestone>.yaml, and progress.yaml holds only the plan.
test('sessions are read from every milestone file, in milestone order, with the milestone from the file name', () => {
  const dir = fixture();
  rmSync(join(dir, 'logs/sessions'), { recursive: true });
  mkdirSync(join(dir, 'logs/sessions'));
  const entry = (summary: string) => `sessions:\n  - { date: 2026-01-01, by: agent, summary: ${summary} }\n`;
  writeFileSync(join(dir, 'logs/sessions/m2.yaml'), entry('Second'));
  writeFileSync(join(dir, 'logs/sessions/m1.yaml'), entry('First'));
  const { progress } = validateProject(dir);
  assert.deepEqual(errors(dir).filter((i) => i.file.startsWith('logs/sessions/')), []);
  assert.deepEqual(progress?.sessions.map((s) => [s.milestone, s.summary]), [['m1', 'First'], ['m2', 'Second']]);
  const markdown = renderProgressMarkdown({ ...progress!, sessions: Array.from({ length: 7 }, (_, i) => ({ date: `2026-01-0${i + 1}`, by: 'agent', milestone: 'm1', summary: `Session ${i + 1}` })) });
  assert.match(markdown, /Session 7[\s\S]*Session 3/);
  assert.doesNotMatch(markdown, /Session 2/);
});

test('a bad session, a file for no milestone, and sessions left in progress.yaml are reported where they are', () => {
  const dir = fixture();
  writeFileSync(join(dir, 'logs/sessions/m1.yaml'), 'sessions:\n  - { date: 2026-02-30, by: agent, summary: Work, tasks: [m1-nope] }\n');
  writeFileSync(join(dir, 'logs/sessions/notes.yaml'), 'sessions: []\n');
  const found = errors(dir);
  assert.ok(found.some((i) => i.file === 'logs/sessions/m1.yaml' && i.field === 'sessions[0].date' && i.line === 2));
  assert.ok(found.some((i) => i.field === 'sessions[0].tasks' && /m1-nope/.test(i.expected)));
  assert.ok(found.some((i) => i.file === 'logs/sessions/notes.yaml' && /named for a milestone/.test(i.expected)));

  appendFileSync(join(dir, 'progress.yaml'), 'sessions: []\n');
  assert.ok(errors(dir).some((i) => i.file === 'progress.yaml' && i.field === 'sessions'));
});
