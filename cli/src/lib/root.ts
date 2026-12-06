import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

// The repo root is the nearest folder holding both progress.yaml and pipeline.yaml.
export function findRoot(start: string = process.cwd()): string {
  let dir = resolve(start);
  for (;;) {
    if (existsSync(join(dir, 'progress.yaml')) && existsSync(join(dir, 'pipeline.yaml'))) return dir;
    const parent = dirname(dir);
    if (parent === dir) {
      throw new Error(`No Datum repo found from ${start}: expected progress.yaml and pipeline.yaml in a parent folder.`);
    }
    dir = parent;
  }
}
