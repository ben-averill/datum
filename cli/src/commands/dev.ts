// ds dev (npm run dev): Storybook, plus a watch on every source and on the code that turns sources into outputs
// (ADR 034). A save runs ds sync for the changed paths, so only the affected steps run, and Storybook reloads what
// they wrote. It keeps a Figma bridge open the whole time: while the Desktop Bridge plugin is open in the Datum
// file, the Figma step runs too, and when the plugin connects, the file catches up. Changes that land while a run
// is going wait for it, then run together. --watch-only leaves Storybook out.

import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { existsSync, statSync, watch } from 'node:fs';
import { join } from 'node:path';
import { FigmaBridge } from '../lib/figma-bridge.ts';
import { TOOLING } from '../lib/affected.ts';
import { readPipeline } from '../lib/pipeline-file.ts';
import { runSync } from './sync.ts';

const DEBOUNCE_MS = 300;

export async function runDev(root: string, opts: { watchOnly?: boolean }): Promise<number> {
  const pipeline = readPipeline(root);
  const watched = [...new Set([...pipeline.stages.filter((s) => s.kind === 'source').flatMap((s) => s.paths ?? []), ...TOOLING])]
    .filter((p) => existsSync(join(root, p)));

  let bridge: FigmaBridge | undefined;
  try {
    bridge = await FigmaBridge.start();
  } catch (e) {
    console.log(`ds dev: no Figma bridge (${(e as Error).message}); Figma is left out until ds sync`);
  }

  let pending = new Set<string>();
  let running = false;
  let timer: NodeJS.Timeout | undefined;
  const flush = async () => {
    if (running || !pending.size) return;
    running = true;
    const paths = [...pending];
    pending = new Set();
    try {
      await runSync(root, { json: false, paths, bridge, figmaIfOpen: true });
    } catch (e) {
      console.log(`ds dev: ds sync failed: ${(e as Error).message}`);
    }
    running = false;
    if (pending.size) void flush();
  };
  const queue = (path: string) => {
    pending.add(path);
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), DEBOUNCE_MS);
  };

  console.log('ds dev: bringing every output up to date');
  await runSync(root, { json: false, bridge, figmaIfOpen: true });
  bridge?.on('file', (c: { file: { fileName: string } }) => {
    console.log(`ds dev: the Figma plugin connected from ${c.file.fileName}`);
    queue('specs/'); // the Figma step's sources, so only it and its upstream steps run (they skip current files)
  });

  const watchers = watched.map((p) => {
    const abs = join(root, p);
    const dir = statSync(abs).isDirectory();
    return watch(abs, { recursive: dir }, (_event, name) => {
      if (dir && !name) return;
      queue(dir ? `${p}${String(name).replace(/\\/g, '/')}` : p);
    });
  });
  console.log(`ds dev: watching ${watched.join(', ')}`);

  let storybook: ChildProcess | undefined;
  if (!opts.watchOnly) {
    storybook = spawn('npm run storybook', { cwd: root, stdio: 'inherit', shell: true });
  }

  return new Promise((resolve) => {
    const stop = async () => {
      for (const w of watchers) w.close();
      storybook?.kill();
      await bridge?.close();
      resolve(0);
    };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
    storybook?.once('exit', (code) => {
      console.log(`ds dev: Storybook exited${code ? ` with ${code}` : ''}`);
      void stop();
    });
  });
}
