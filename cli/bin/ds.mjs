#!/usr/bin/env node
// Launcher for the TypeScript CLI. Node 24 and later run TypeScript natively; on Node 22.16+ this
// re-runs itself with type stripping enabled, so no build step or extra dependency is needed.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const main = new URL('../src/main.ts', import.meta.url);

if (process.features.typescript) {
  await import(main.href);
} else {
  const result = spawnSync(
    process.execPath,
    ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', fileURLToPath(main), ...process.argv.slice(2)],
    { stdio: 'inherit' },
  );
  process.exit(result.status ?? 1);
}
