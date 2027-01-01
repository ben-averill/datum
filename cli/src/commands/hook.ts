// Claude Code hooks. Configured in .claude/settings.json.
//
// session-start: records a snapshot of the working tree and prints the project status, which
//   Claude Code adds to the session context.
// stop: runs whenever an agent tries to end its turn. If work files changed during the session and no
//   session was logged in logs/sessions/ after them, it blocks (exit 2) and asks for the handoff. It
//   writes nothing: the authoring log is imported by the handoff itself (ADR 045).
//   It blocks once per stop attempt chain: if the agent is already continuing because of this
//   hook (stop_hook_active), it lets the stop through with a warning, so it can never loop. CI
//   (ds validate --base) is the backstop.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { changedInWorkingTree, headCommit, isGitRepo } from '../lib/git.ts';
import { SESSIONS_DIR, countsAsWork, normalize } from '../lib/changes.ts';
import { runStatus } from './status.ts';

interface HookInput {
  session_id?: string;
  stop_hook_active?: boolean;
}

interface Snapshot {
  head: string | null;
  sessionsHash: string;
  files: Record<string, string>;
  startedAt: string;
}

const STATE_DIR = '.claude/.session-state';

function readStdin(): HookInput {
  if (process.stdin.isTTY) return {};
  try {
    // Windows PowerShell 5.1 prefixes piped text with a byte order mark, which JSON.parse rejects.
    const raw = readFileSync(0, 'utf8').replace(/^﻿/, '').trim();
    return raw ? (JSON.parse(raw) as HookInput) : {};
  } catch {
    return {};
  }
}

function hashFile(root: string, rel: string): string {
  const abs = join(root, rel);
  return existsSync(abs) ? createHash('sha1').update(readFileSync(abs)).digest('hex') : 'missing';
}

const sessionLogs = (root: string) =>
  existsSync(join(root, SESSIONS_DIR)) ? readdirSync(join(root, SESSIONS_DIR)).sort().map((f) => `${SESSIONS_DIR}/${f}`) : [];

/** One hash over every session log, so an entry in any milestone's file counts as the handoff. */
export const hashSessions = (root: string) => sessionLogs(root).map((f) => `${f}:${hashFile(root, f)}`).join('\n');

const safeId = (id: string | undefined) => (id ?? 'unknown').replace(/[^a-zA-Z0-9-]/g, '_');

function snapshotPath(root: string, sessionId: string | undefined) {
  return join(root, STATE_DIR, `${safeId(sessionId)}.json`);
}

function takeSnapshot(root: string): Snapshot {
  const head = headCommit(root);
  const files: Record<string, string> = {};
  for (const f of changedInWorkingTree(root, head)) files[normalize(f)] = hashFile(root, f);
  return { head, sessionsHash: hashSessions(root), files, startedAt: new Date().toISOString() };
}

export function sessionStart(root: string): number {
  const input = readStdin();
  if (isGitRepo(root)) {
    mkdirSync(join(root, STATE_DIR), { recursive: true });
    writeFileSync(snapshotPath(root, input.session_id), JSON.stringify(takeSnapshot(root), null, 2));
  }
  console.log('Datum session start. Read AGENTS.md first. Current status from progress.yaml:\n');
  runStatus(root, { json: false });
  console.log('\nBefore ending any turn that changed files: write the handoff (task statuses and next in progress.yaml, and an entry in logs/sessions/<milestone>.yaml), then run ds progress.');
  return 0;
}

export interface HandoffCheck {
  ok: boolean;
  work: string[];
  stale: string[];
  logged: boolean;
}

// Pure decision, exported for tests.
export function checkHandoff(root: string, snap: Snapshot): HandoffCheck {
  const changed = changedInWorkingTree(root, snap.head).map(normalize);
  const changedThisSession = changed.filter((f) => hashFile(root, f) !== snap.files[f]);
  const work = changedThisSession.filter(countsAsWork);
  const logged = hashSessions(root) !== snap.sessionsHash;
  if (work.length === 0) return { ok: true, work, stale: [], logged };
  if (!logged) return { ok: false, work, stale: work, logged };
  const loggedAt = Math.max(0, ...sessionLogs(root).map((f) => statSync(join(root, f)).mtimeMs));
  const stale = work.filter((f) => existsSync(join(root, f)) && statSync(join(root, f)).mtimeMs > loggedAt);
  return { ok: stale.length === 0, work, stale, logged };
}

export function stop(root: string): number {
  const input = readStdin();
  if (!isGitRepo(root)) return 0;
  const path = snapshotPath(root, input.session_id);
  const snap: Snapshot = existsSync(path)
    ? (JSON.parse(readFileSync(path, 'utf8')) as Snapshot)
    : { head: headCommit(root), sessionsHash: hashSessions(root), files: {}, startedAt: 'unknown' };
  const result = checkHandoff(root, snap);
  if (result.ok) return 0;

  const list = result.stale.slice(0, 10).map((f) => `  - ${f}`).join('\n') + (result.stale.length > 10 ? `\n  - and ${result.stale.length - 10} more` : '');
  const why = result.logged
    ? 'You logged this session earlier, but these files changed after that:'
    : 'These files changed this session, but no session was logged:';
  const message = `Handoff required before stopping. ${why}\n${list}\n` +
    'Update task statuses and next in progress.yaml, and add an entry to logs/sessions/<milestone>.yaml with a one-paragraph handoff note (what changed, why, what is next). ' +
    'Then run `ds progress`. See AGENTS.md, "Ending a session".';
  if (input.stop_hook_active) {
    console.error(`Warning, letting this stop through to avoid a loop. ${message}`);
    return 0;
  }
  console.error(message);
  return 2;
}
