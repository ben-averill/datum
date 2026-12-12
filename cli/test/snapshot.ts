// Snapshots of whole outputs: a stage's files, compared with a folder of committed copies in
// cli/test/fixtures/snapshots/<stage>/, at the same paths the stage writes them in the repo. A failure names
// exactly which files changed, appeared, or disappeared. After an intended change, run
// UPDATE_SNAPSHOTS=1 npm test, which rewrites the folder (removing files the stage no longer writes), and
// review the diff before committing it. Snapshots are never updated any other way (ADR 024).

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { REPO } from './helpers.ts';

export const SNAPSHOTS = join(REPO, 'cli/test/fixtures/snapshots');

function readTree(dir: string): Map<string, string> {
  const files = new Map<string, string>();
  if (!existsSync(dir)) return files;
  const walk = (at: string) => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      const path = join(at, entry.name);
      if (entry.isDirectory()) walk(path);
      else files.set(relative(dir, path).replace(/\\/g, '/'), readFileSync(path, 'utf8').replace(/\r\n/g, '\n'));
    }
  };
  walk(dir);
  return files;
}

/** The stages that have a snapshot folder. */
export const snapshotStages = (): string[] => (existsSync(SNAPSHOTS) ? readdirSync(SNAPSHOTS).sort() : []);

export function matchSnapshot(stage: string, files: Map<string, string>): void {
  const dir = join(SNAPSHOTS, stage);
  if (process.env.UPDATE_SNAPSHOTS) {
    rmSync(dir, { recursive: true, force: true });
    for (const [rel, content] of files) {
      mkdirSync(dirname(join(dir, rel)), { recursive: true });
      writeFileSync(join(dir, rel), content);
    }
    return;
  }
  const expected = readTree(dir);
  const changed = [...files].filter(([rel, content]) => expected.has(rel) && expected.get(rel) !== content).map(([rel]) => rel);
  const added = [...files.keys()].filter((rel) => !expected.has(rel));
  const removed = [...expected.keys()].filter((rel) => !files.has(rel));
  const lines = [
    ...changed.map((rel) => `  changed: ${rel}`),
    ...added.map((rel) => `  new:     ${rel}`),
    ...removed.map((rel) => `  gone:    ${rel}`),
  ];
  assert.ok(
    lines.length === 0,
    `${stage} output differs from cli/test/fixtures/snapshots/${stage}/:\n${lines.join('\n')}\n` +
      'If the change is intended, run UPDATE_SNAPSHOTS=1 npm test and review the diff before committing it.',
  );
}
