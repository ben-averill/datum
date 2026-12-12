// Claude Code hooks. Configured in .claude/settings.json.
//
// session-start: records a snapshot of the working tree and prints the project status, which
//   Claude Code adds to the session context.
// stop: runs whenever an agent tries to end its turn. It first imports the session's transcript into
//   the authoring log (logs/authoring/, which is not work), never failing on it. Then, if work files changed during the session
//   and progress.yaml was not updated after them, it blocks (exit 2) and asks for the handoff.
//   It blocks once per stop attempt chain: if the agent is already continuing because of this
//   hook (stop_hook_active), it lets the stop through with a warning, so it can never loop. CI
//   (ds validate --base) is the backstop.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { changedInWorkingTree, headCommit, isGitRepo } from '../lib/git.ts';
import { countsAsWork, normalize } from '../lib/changes.ts';
import { runStatus } from './status.ts';
import { importTranscripts } from './log.ts';

interface HookInput {
  session_id?: string;
  transcript_path?: string;
  stop_hook_active?: boolean;
}

interface Snapshot {
  head: string | null;
  progressHash: string;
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

const safeId = (id: string | undefined) => (id ?? 'unknown').replace(/[^a-zA-Z0-9-]/g, '_');

function snapshotPath(root: string, sessionId: string | undefined) {
  return join(root, STATE_DIR, `${safeId(sessionId)}.json`);
}

function takeSnapshot(root: string): Snapshot {
  const head = headCommit(root);
  const files: Record<string, string> = {};
  for (const f of changedInWorkingTree(root, head)) files[normalize(f)] = hashFile(root, f);
  return { head, progressHash: hashFile(root, 'progress.yaml'), files, startedAt: new Date().toISOString() };
}

export function sessionStart(root: string): number {
  const input = readStdin();
  if (isGitRepo(root)) {
    mkdirSync(join(root, STATE_DIR), { recursive: true });
    writeFileSync(snapshotPath(root, input.session_id), JSON.stringify(takeSnapshot(root), null, 2));
  }
  console.log('Datum session start. Read AGENTS.md first. Current status from progress.yaml:\n');
  runStatus(root, { json: false });
  console.log('\nBefore ending any turn that changed files: update progress.yaml (task statuses, next, and a sessions entry), then run ds progress.');
  return 0;
}

export interface HandoffCheck {
  ok: boolean;
  work: string[];
  stale: string[];
  progressChanged: boolean;
}

// Pure decision, exported for tests.
export function checkHandoff(root: string, snap: Snapshot): HandoffCheck {
  const changed = changedInWorkingTree(root, snap.head).map(normalize);
  const changedThisSession = changed.filter((f) => hashFile(root, f) !== snap.files[f]);
  const work = changedThisSession.filter(countsAsWork);
  const progressChanged = hashFile(root, 'progress.yaml') !== snap.progressHash;
  if (work.length === 0) return { ok: true, work, stale: [], progressChanged };
  if (!progressChanged) return { ok: false, work, stale: work, progressChanged };
  const progressTime = statSync(join(root, 'progress.yaml')).mtimeMs;
  const stale = work.filter((f) => existsSync(join(root, f)) && statSync(join(root, f)).mtimeMs > progressTime);
  return { ok: stale.length === 0, work, stale, progressChanged };
}

export function stop(root: string): number {
  const input = readStdin();
  if (!isGitRepo(root)) return 0;
  if (input.transcript_path && existsSync(input.transcript_path)) {
    try { importTranscripts(root, [input.transcript_path]); } catch (e) { console.error(`Authoring log not updated: ${e instanceof Error ? e.message : String(e)}`); }
  }
  const path = snapshotPath(root, input.session_id);
  const snap: Snapshot = existsSync(path)
    ? (JSON.parse(readFileSync(path, 'utf8')) as Snapshot)
    : { head: headCommit(root), progressHash: hashFile(root, 'progress.yaml'), files: {}, startedAt: 'unknown' };
  const result = checkHandoff(root, snap);
  if (result.ok) return 0;

  const list = result.stale.slice(0, 10).map((f) => `  - ${f}`).join('\n') + (result.stale.length > 10 ? `\n  - and ${result.stale.length - 10} more` : '');
  const why = result.progressChanged
    ? 'You updated progress.yaml earlier, but these files changed after it:'
    : 'These files changed this session, but progress.yaml was not updated:';
  const message = `Handoff required before stopping. ${why}\n${list}\n` +
    'Update progress.yaml: task statuses, next, and a sessions entry with a one-paragraph handoff note (what changed, why, what is next). ' +
    'Then run `ds progress`. See AGENTS.md, "Ending a session".';
  if (input.stop_hook_active) {
    console.error(`Warning, letting this stop through to avoid a loop. ${message}`);
    return 0;
  }
  console.error(message);
  return 2;
}
