// The authoring log (docs/proposals/m6-analysis-and-authoring-log.md): reading a transcript into task
// logs, the measures, and what is never recorded.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { categorize, groupByTask, measure, mergeLog, readTranscript, renderLog, repoPath, shellEvents } from '../src/lib/authoring.ts';
import { importTranscripts, transcriptDir } from '../src/commands/log.ts';
import { countsAsWork } from '../src/lib/changes.ts';
import { REPO } from './helpers.ts';

const ROOT = 'C:\\repo';
const TOP = new Set(['AGENTS.md', 'docs', 'specs', 'tokens', 'cli', 'pipeline.yaml', 'progress.yaml', '.claude']);
const SAMPLE = readFileSync(join(REPO, 'cli/test/fixtures/transcripts/sample.jsonl'), 'utf8');

function sampleLog() {
  const raws = readTranscript(SAMPLE, { root: ROOT, topLevel: TOP, projectSkills: new Set() });
  const logs = groupByTask(raws, new Set(['m1-demo']));
  assert.deepEqual([...logs.keys()], ['m1/demo']);
  return logs.get('m1/demo')!;
}

test('authoring: paths are made repository-relative in either spelling, and outside paths are dropped', () => {
  assert.equal(repoPath('C:\\repo\\docs\\a.md', ROOT, TOP), 'docs/a.md');
  assert.equal(repoPath('/c/repo/specs/button', ROOT, TOP), 'specs/button');
  assert.equal(repoPath('tokens/*.json', ROOT, TOP), 'tokens');
  assert.equal(repoPath('/c/Users/someone/notes.txt', ROOT, TOP), null);
  assert.equal(repoPath('C:/other/docs/a.md', ROOT, TOP), null);
  assert.equal(repoPath('nonsense', ROOT, TOP), null);
});

test('authoring: categories follow the folders', () => {
  assert.equal(categorize('AGENTS.md'), 'rules');
  assert.equal(categorize('specs/AGENTS.md'), 'rules');
  assert.equal(categorize('.claude/agents/spec-reviewer.md'), 'rules');
  assert.equal(categorize('docs/decisions/001-spike-findings.md'), 'references');
  assert.equal(categorize('progress.yaml'), 'project');
  assert.equal(categorize('schema/spec.schema.json'), 'schema');
  assert.equal(categorize('tokens'), 'tokens');
  assert.equal(categorize('packages/specs/button.json'), 'specs');
  assert.equal(categorize('generators/react/button.tsx'), 'code');
});

test('authoring: a shell line yields its reads, writes, and checks', () => {
  const s = shellEvents("cat docs/a.md specs/b.yaml | head && sed -i 's/x/y/' pipeline.yaml && npm run -s generate && npm run ds -- validate", ROOT, TOP);
  assert.deepEqual([...s.reads].sort(), ['docs/a.md', 'specs/b.yaml']);
  assert.deepEqual([...s.writes], ['pipeline.yaml']);
  assert.deepEqual(s.checks, ['generate', 'validate']);
  const r = shellEvents("cat > cli/x.ts <<'EOF'\nconst a = 'docs/a.md';\nEOF", ROOT, TOP);
  assert.deepEqual([...r.writes], ['cli/x.ts']);
  assert.deepEqual([...r.reads], [], 'a heredoc body is not a read');
});

test('authoring: a transcript becomes one task log, with the reading before checkout counted in it', () => {
  const log = sampleLog();
  assert.equal(log.task, 'm1-demo');
  assert.equal(log.milestone, 'm1');
  const kinds = log.events.map((e) => e.kind);
  assert.deepEqual(kinds.slice(0, 6), ['owner', 'read', 'read', 'read', 'read', 'read']);
  assert.ok(!log.events.some((e) => e.at === '2026-01-05T10:30:30.000Z'), 'a subagent sidechain is left out');
  const checks = log.events.filter((e) => e.kind === 'check').map((e) => `${e.check}:${e.ok}`);
  assert.deepEqual(checks, ['validate:false', 'progress:true', 'validate:true'], 'a failure in piped output counts');
  assert.ok(log.events.some((e) => e.kind === 'review' && e.check === 'spec-reviewer'));
  assert.ok(log.events.some((e) => e.kind === 'write' && e.path === 'progress.yaml'), 'an inline script writing a file is a write');
});

test('authoring: measures', () => {
  const m = measure(sampleLog());
  assert.equal(m.activeMs, 210_000, 'the 27 minute wait on the owner is cut out');
  assert.equal(m.firstWriteMs, 60_000);
  assert.equal(m.readsBeforeFirstWrite, 5);
  assert.equal(m.reads, 6);
  assert.equal(m.writes, 4);
  assert.equal(m.corrections, 1, 'the edit after the failed check is a correction');
  assert.equal(m.checks, 3);
  assert.equal(m.failedChecks, 1);
  assert.equal(m.reviews, 1);
  assert.equal(m.ownerMessages, 2);
});

test('authoring: no prompt, reply, file content, command text, or outside path is recorded', () => {
  const text = renderLog(sampleLog());
  for (const secret of ['Start m1-demo', 'Looks good', 'Review button', 'secret', 'someone', 'Users', 'apg', 'npm run', 'sed ']) {
    assert.ok(!text.includes(secret), `the log must not contain "${secret}"`);
  }
});

test('authoring: merging is idempotent and keeps time order', () => {
  const log = sampleLog();
  const once = mergeLog(undefined, log);
  assert.equal(renderLog(mergeLog(once, log)), renderLog(once));
  const times = once.events.map((e) => e.at);
  assert.deepEqual(times, [...times].sort());
});

test('authoring: ds log import writes a file per task, and writes nothing when nothing is new', () => {
  const root = mkdtempSync(join(tmpdir(), 'datum-authoring-'));
  for (const d of ['docs', 'specs', 'tokens', 'cli']) mkdirSync(join(root, d));
  writeFileSync(join(root, 'progress.yaml'), 'milestones:\n  - id: m1\n    tasks:\n      - id: m1-demo\n');
  writeFileSync(join(root, 'AGENTS.md'), '');
  const transcript = join(root, 't.jsonl');
  writeFileSync(transcript, SAMPLE.replaceAll('C:\\\\repo', root.replaceAll('\\', '\\\\')).replaceAll('C:/repo', root.replaceAll('\\', '/')).replaceAll('/c/repo', '/nowhere'));
  const first = importTranscripts(root, [transcript]);
  assert.deepEqual(first.written, ['logs/authoring/m1-demo.json']);
  const saved = JSON.parse(readFileSync(join(root, first.written[0]!), 'utf8'));
  assert.equal(saved.task, 'm1-demo');
  assert.ok(saved.events.some((e: { path?: string }) => e.path === 'AGENTS.md'));
  assert.deepEqual(importTranscripts(root, [transcript]).written, []);
});

test('authoring: the log is not work for the handoff check, and transcripts are found by the repository path', () => {
  assert.equal(countsAsWork('logs/authoring/m5-lint.json'), false);
  assert.ok(transcriptDir('C:\\Users\\x\\datum').endsWith(join('.claude', 'projects', 'C--Users-x-datum')));
});
