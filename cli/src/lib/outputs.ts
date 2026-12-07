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

/** Writes every file of a package and deletes the package's files the build no longer produces. */
export function writePackage(root: string, pkg: string, files: Map<string, string>): string[] {
  for (const stale of existing(root, pkg).filter((f) => !files.has(f))) rmSync(join(root, stale));
  for (const [rel, content] of files) {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), content);
  }
  return [...files.keys()];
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
