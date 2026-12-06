import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

export const REPO = resolve(import.meta.dirname, '../..');

// A throwaway copy of the project files the CLI reads, so tests can break them freely.
export function fixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'datum-test-'));
  for (const f of ['progress.yaml', 'pipeline.yaml']) cpSync(join(REPO, f), join(dir, f));
  cpSync(join(REPO, 'schema'), join(dir, 'schema'), { recursive: true });
  cpSync(join(REPO, 'tokens'), join(dir, 'tokens'), { recursive: true });
  mkdirSync(join(dir, 'docs/decisions'), { recursive: true });
  return dir;
}

export function edit(dir: string, file: string, from: string | RegExp, to: string): void {
  const path = join(dir, file);
  const before = readFileSync(path, 'utf8');
  const after = before.replace(from, to);
  if (after === before) throw new Error(`edit(${file}): pattern not found: ${from}`);
  writeFileSync(path, after);
}

export function git(dir: string, ...args: string[]): string {
  return execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

export function gitFixture(): string {
  const dir = fixture();
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 'test@example.invalid');
  git(dir, 'config', 'user.name', 'test');
  git(dir, 'config', 'core.autocrlf', 'false');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'base');
  return dir;
}
