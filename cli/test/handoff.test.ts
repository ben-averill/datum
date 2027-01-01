// The brief's handoff test, automated: skip a handoff and confirm both the Stop hook check and the
// CI check catch it, then do the handoff and confirm both pass.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkHandoff, hashSessions } from '../src/commands/hook.ts';
import { sessionLoggedIssues } from '../src/commands/validate.ts';
import { gitFixture, git } from './helpers.ts';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const LOG = 'logs/sessions/m1.yaml';
const sha = (dir: string, f: string) => createHash('sha1').update(readFileSync(join(dir, f))).digest('hex');
const snapshot = (dir: string) => ({ head: git(dir, 'rev-parse', 'HEAD'), sessionsHash: hashSessions(dir), files: {}, startedAt: 'test' });
const later = (dir: string, f: string, secondsAhead: number) => {
  const t = new Date(Date.now() + secondsAhead * 1000);
  utimesSync(join(dir, f), t, t);
};

test('stop hook: no changes, no handoff needed', () => {
  const dir = gitFixture();
  assert.equal(checkHandoff(dir, snapshot(dir)).ok, true);
});

test('stop hook: work without a logged session is blocked, even when progress.yaml changed', () => {
  const dir = gitFixture();
  const snap = snapshot(dir);
  writeFileSync(join(dir, 'notes.md'), 'work\n');
  appendFileSync(join(dir, 'progress.yaml'), '# status only\n');
  const r = checkHandoff(dir, snap);
  assert.equal(r.ok, false);
  assert.deepEqual(r.stale, ['notes.md']);
});

test('stop hook: generated files alone do not count as work', () => {
  const dir = gitFixture();
  const snap = snapshot(dir);
  writeFileSync(join(dir, 'PROGRESS.md'), 'regenerated\n');
  assert.equal(checkHandoff(dir, snap).ok, true);
});

test('stop hook: a session logged after the work passes; more work after it is blocked again', () => {
  const dir = gitFixture();
  const snap = snapshot(dir);
  writeFileSync(join(dir, 'notes.md'), 'work\n');
  appendFileSync(join(dir, LOG), '# handoff\n');
  later(dir, LOG, 5);
  assert.equal(checkHandoff(dir, snap).ok, true);

  writeFileSync(join(dir, 'more.md'), 'more work\n');
  later(dir, 'more.md', 10);
  const r = checkHandoff(dir, snap);
  assert.equal(r.ok, false);
  assert.equal(r.logged, true);
  assert.deepEqual(r.stale, ['more.md']);
});

test('stop hook: files already dirty when the session started are not blamed on it', () => {
  const dir = gitFixture();
  writeFileSync(join(dir, 'before.md'), 'left over\n');
  const snap = { ...snapshot(dir), files: { 'before.md': sha(dir, 'before.md') } };
  assert.equal(checkHandoff(dir, snap).ok, true);
});

test('CI: a branch that changes work files without logging a session fails; with one, passes', () => {
  const dir = gitFixture();
  git(dir, 'switch', '-q', '-c', 'feature');
  writeFileSync(join(dir, 'notes.md'), 'work\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'work, no handoff');
  const [issue] = sessionLoggedIssues(dir, 'main');
  assert.ok(issue);
  assert.match(issue.expected, /notes\.md/);

  appendFileSync(join(dir, LOG), '# handoff\n');
  git(dir, 'commit', '-q', '-am', 'handoff');
  assert.deepEqual(sessionLoggedIssues(dir, 'main'), []);
});

test('CI: a missing base ref gives an actionable error', () => {
  const dir = gitFixture();
  const [issue] = sessionLoggedIssues(dir, 'origin/nope');
  assert.match(issue?.fix ?? '', /git fetch/);
});
