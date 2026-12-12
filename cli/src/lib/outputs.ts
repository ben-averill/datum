// Committed, generated packages (packages/tokens/, packages/icons/, packages/specs/, packages/react/). The build owns the whole folder: files
// it does not produce are removed when writing and reported when checking, so a pull request shows exactly
// which outputs changed and CI fails on drift.

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Issue } from './issues.ts';

function existing(root: string, pkg: string): string[] {
  const dir = join(root, pkg);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name).slice(root.length + 1).replaceAll('\\', '/'))
    .sort();
}

/** The files writeOutput and writePackage changed or deleted since the last takeChanged, as given to them. */
const changed = new Set<string>();

/** The paths changed since the last call, relative to root with forward slashes, and starts a fresh list. */
export function takeChanged(root: string): string[] {
  const out = [...changed].map((p) => (p.startsWith(root) ? p.slice(root.length + 1) : p).replaceAll('\\', '/'));
  changed.clear();
  return out;
}

/** Writes every file of a package and deletes the package's files the build no longer produces. */
export function writePackage(root: string, pkg: string, files: Map<string, string>): string[] {
  for (const stale of existing(root, pkg).filter((f) => !files.has(f))) { rmSync(join(root, stale)); changed.add(join(root, stale)); }
  for (const [rel, content] of files) writeOutput(join(root, rel), content);
  return [...files.keys()];
}

/** Errors Windows gives while another program (a file watcher, an indexer, antivirus) briefly holds a file. */
const BUSY = new Set(['EBUSY', 'EPERM', 'EACCES', 'UNKNOWN']);

/**
 * Writes a generated file, leaving it untouched when its content is already current, so a rebuild changes no
 * timestamps but its own. A write that Windows refuses while another program briefly holds the file, as a
 * watcher does just after ds build writes packages/, is retried for up to about two seconds.
 */
export function writeOutput(path: string, content: string): void {
  for (let attempt = 0; ; attempt++) {
    try {
      if (existsSync(path) && readFileSync(path, 'utf8') === content) return;
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, content);
      changed.add(path);
      return;
    } catch (e) {
      if (attempt >= 20 || !BUSY.has((e as NodeJS.ErrnoException).code ?? '')) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
    }
  }
}

/** Reports each file of a package that differs from what the build produces, and each stray file. */
export function checkPackage(root: string, pkg: string, files: Map<string, string>, source: string, command = 'npm run build'): Issue[] {
  const issues: Issue[] = [];
  const fix = `run ${command} and commit the result; never edit ${pkg}/ by hand`;
  for (const [rel, content] of files) {
    const path = join(root, rel);
    const current = existsSync(path) ? readFileSync(path, 'utf8').replace(/\r\n/g, '\n') : null;
    if (current !== content) issues.push({ severity: 'error', file: rel, field: '', expected: current === null ? `${rel} to exist` : `${rel} to match ${source}`, fix });
  }
  for (const stale of existing(root, pkg).filter((f) => !files.has(f))) {
    issues.push({ severity: 'error', file: stale, field: '', expected: `only files ${command} generates`, fix: `delete ${stale}, or ${fix}` });
  }
  return issues;
}
