// The automatic runs of ds sync (ADR 034). Each runs only the steps a change affects (cli/src/lib/affected.ts).
//
// post-edit: the Claude Code PostToolUse hook. After an agent writes a file, it runs ds sync for that path, without
//   Figma, and tells the agent what ran or what failed. It never blocks: a spec mid-edit may not validate yet.
// pre-commit: the git hook (.githooks/pre-commit). For the staged paths it runs each affected step's check, then
//   requires every file those steps wrote to be staged too, so a commit never carries a source without its
//   outputs. It writes nothing: the fix it names is the command to run. git commit --no-verify skips it.
// install: npm install runs it (the prepare script): it points git at .githooks/, once, in a git checkout. It never
//   fails, so an install never does; a hooks path set to something else is left alone, with a note.

import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { isAbsolute, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isGitRepo } from '../lib/git.ts';
import { STEP_COMMANDS, affectedSteps, outputsOf } from '../lib/affected.ts';
import { readPipeline } from '../lib/pipeline-file.ts';
import { runSync } from './sync.ts';

const DS = fileURLToPath(new URL('../../bin/ds.mjs', import.meta.url));
export const HOOKS_PATH = '.githooks';

function hookInput(): { tool_input?: { file_path?: string; notebook_path?: string } } {
  if (process.stdin.isTTY) return {};
  try {
    const raw = readFileSync(0, 'utf8').replace(/^﻿/, '').trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/** A path from a hook, relative to the repo with forward slashes; undefined when it is outside the repo. */
export function repoPath(root: string, file: string): string | undefined {
  const rel = (isAbsolute(file) ? relative(root, file) : file).replace(/\\/g, '/');
  return rel && !rel.startsWith('../') && !isAbsolute(rel) ? rel : undefined;
}

export function postEdit(root: string): number {
  const input = hookInput().tool_input;
  const file = input?.file_path ?? input?.notebook_path;
  const path = file ? repoPath(root, file) : undefined;
  if (!path || !affectedSteps(readPipeline(root), [path]).steps.length) return 0;
  const run = spawnSync(process.execPath, [DS, 'sync', path, '--skip-figma'], { cwd: root, encoding: 'utf8' });
  const out = `${run.stdout ?? ''}${run.stderr ?? ''}`.trim().split('\n');
  const context = run.status === 0
    ? `ds sync ran after the edit to ${path}: ${out.at(-1)}`
    : `ds sync failed after the edit to ${path}. If the edit is unfinished, finish it; otherwise fix what this names:\n${out.slice(-40).join('\n')}`;
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: context } }));
  return 0;
}

const git = (root: string, args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

/** From git status --porcelain=v1 -z: the paths with changes in the working tree that are not staged. */
export function unstaged(porcelain: string): string[] {
  const out: string[] = [];
  const entries = porcelain.split('\0');
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i]!;
    if (e.length < 4) continue;
    const [x, y, path] = [e[0], e[1], e.slice(3)];
    if (x === 'R' || x === 'C') i++; // the next entry is the rename's source
    if (y !== ' ' || x === '?') out.push(path);
  }
  return out;
}

export async function preCommit(root: string): Promise<number> {
  const staged = git(root, ['diff', '--cached', '--name-only', '-z']).split('\0').filter(Boolean);
  const pipeline = readPipeline(root);
  const { steps } = affectedSteps(pipeline, staged);
  if (!steps.length) return 0;
  console.log(`ds pre-commit: checking ${steps.map((s) => STEP_COMMANDS[s]).join(', ')} for the staged changes`);
  const code = await runSync(root, { json: false, check: true, paths: staged });
  if (code !== 0) {
    console.log(`ds pre-commit: an output is out of date. Run npm run sync -- ${staged.length > 6 ? '' : staged.join(' ')}`.trimEnd() + ', stage what it writes, then commit again (git commit --no-verify skips this check)');
    return 1;
  }
  const outputs = outputsOf(pipeline, steps);
  const left = unstaged(git(root, ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--', ...outputs]));
  if (left.length) {
    console.log(`ds pre-commit: these outputs of the staged changes are not staged:\n${left.map((p) => `  ${p}`).join('\n')}\nStage them (git add ${left.join(' ')}), then commit again`);
    return 1;
  }
  return 0;
}

export function installHooks(root: string): number {
  if (!isGitRepo(root)) return 0;
  let current = '';
  try { current = git(root, ['config', '--local', 'core.hooksPath']).trim(); } catch { /* unset */ }
  if (current === HOOKS_PATH) return 0;
  if (current) {
    console.log(`ds hook install: core.hooksPath is ${current}, so the Datum pre-commit check is off; set it to ${HOOKS_PATH} to turn it on`);
    return 0;
  }
  try {
    git(root, ['config', '--local', 'core.hooksPath', HOOKS_PATH]);
  } catch (e) {
    // An install never fails over the hook: CI containers and read-only checkouts can refuse git config.
    console.log(`ds hook install: could not set core.hooksPath (${(e as Error).message.split('\n')[0]}); the pre-commit check is off`);
    return 0;
  }
  console.log(`ds hook install: git now runs ${HOOKS_PATH}/pre-commit, which checks each commit's outputs against its sources`);
  return 0;
}
