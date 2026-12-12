// ds sync: one command from the sources to every output, Figma included (ADR 031). It runs ds build, ds generate,
// and ds figma sync in that order and stops at the first that fails, so a token or spec change reaches CSS,
// TypeScript, Swift, React, the stories, and the Figma file at once. With --check it runs each step's check
// instead and never reaches Figma. With --json each step prints its own report, one JSON object per line.

import { runBuild } from './build.ts';
import { runGenerate } from './generate.ts';
import { runFigmaSync } from './figma.ts';
import type { SyncOptions } from './figma.ts';

export async function runSync(root: string, opts: SyncOptions): Promise<number> {
  const steps: Array<[string, () => Promise<number>]> = [
    ['ds build', () => runBuild(root, { json: opts.json, check: opts.check })],
    ['ds generate', () => runGenerate(root, undefined, { json: opts.json, check: opts.check })],
    ['ds figma sync', () => runFigmaSync(root, undefined, opts)],
  ];
  for (const [name, step] of steps) {
    const code = await step();
    if (code !== 0) {
      if (!opts.json) console.log(`ds sync: stopped at ${name}; fix what it names, then run ds sync again`);
      return code;
    }
  }
  if (!opts.json) console.log(`ds sync: ${opts.check ? 'every output matches its sources' : 'every output, the Figma file included, is current'}`);
  return 0;
}
