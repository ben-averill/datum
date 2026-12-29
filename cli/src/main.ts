// ds: the Datum CLI. Every command is non-interactive, supports --json where it reports data,
// and exits non-zero on failure, so humans, agents, and CI use the same commands.

import { parseArgs } from 'node:util';
import { findRoot } from './lib/root.ts';
import { runValidate } from './commands/validate.ts';
import { runBuild } from './commands/build.ts';
import { runProgress } from './commands/progress.ts';
import { runStatus } from './commands/status.ts';
import { runIconAdd } from './commands/icon.ts';
import { runGenerate } from './commands/generate.ts';
import { sessionStart, stop } from './commands/hook.ts';
import { runLogImport } from './commands/log.ts';
import { runFigmaSync } from './commands/figma.ts';
import { runSync } from './commands/sync.ts';
import { installHooks, postEdit, preCommit } from './commands/auto.ts';
import { runDev } from './commands/dev.ts';
import { runAnalyze } from './commands/analyze.ts';
import { HELP } from './lib/commands.ts';
import { runRelease } from './commands/release.ts';
import { runSite } from './commands/site.ts';


async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  if (!command || command === 'help' || command === '--help' || command === '-h') {
    console.log(HELP);
    return 0;
  }
  const { values, positionals } = parseArgs({
    args: rest,
    allowPositionals: true,
    strict: true,
    options: {
      json: { type: 'boolean', default: false },
      check: { type: 'boolean', default: false },
      base: { type: 'string' },
      bump: { type: 'string' },
      reason: { type: 'string' },
      notes: { type: 'string' },
      next: { type: 'boolean', default: false },
      storybook: { type: 'string' },
      since: { type: 'string' },
      mirror: { type: 'boolean' },
      prune: { type: 'boolean', default: false },
      force: { type: 'boolean', default: false },
      wait: { type: 'string' },
      timeout: { type: 'string' },
      'skip-figma': { type: 'boolean', default: false },
      'watch-only': { type: 'boolean', default: false },
    },
    allowNegative: true,
  });
  const root = findRoot();
  const syncOptions = { json: values.json, check: values.check, prune: values.prune, force: values.force, wait: values.wait ? Number(values.wait) : undefined, timeout: values.timeout ? Number(values.timeout) : undefined };
  switch (command) {
    case 'status':
      return runStatus(root, { json: values.json, since: values.since });
    case 'validate':
      return runValidate(root, { json: values.json, base: values.base });
    case 'build':
      return runBuild(root, { json: values.json, check: values.check });
    case 'generate':
      return runGenerate(root, positionals[0], { json: values.json, check: values.check });
    case 'progress':
      return runProgress(root, { json: values.json, check: values.check });
    case 'analyze':
      return runAnalyze(root, { json: values.json, check: values.check });
    case 'icon':
      if (positionals[0] === 'add') return runIconAdd(root, positionals.slice(1), { json: values.json, mirror: values.mirror });
      console.error('ds icon: expected add <name...>');
      return 2;
    case 'sync':
      return runSync(root, { ...syncOptions, paths: positionals, skipFigma: values['skip-figma'] });
    case 'dev':
      return runDev(root, { watchOnly: values['watch-only'] });
    case 'figma':
      if (positionals[0] === 'sync') {
        return runFigmaSync(root, positionals[1], syncOptions);
      }
      console.error('ds figma: expected sync [component]');
      return 1;
    case 'log':
      if (positionals[0] === 'import') return runLogImport(root, positionals.slice(1), { json: values.json });
      console.error('ds log: expected import [transcript...]');
      return 2;
    case 'release':
      return runRelease(root, { json: values.json, check: values.check, bump: values.bump, reason: values.reason, notes: values.notes });
    case 'site':
      return runSite(root, positionals[0], { json: values.json, check: values.check, next: values.next, storybook: values.storybook });
    case 'hook':
      if (positionals[0] === 'session-start') return sessionStart(root);
      if (positionals[0] === 'stop') return stop(root);
      if (positionals[0] === 'post-edit') return postEdit(root);
      if (positionals[0] === 'pre-commit') return preCommit(root);
      if (positionals[0] === 'install') return installHooks(root);
      console.error('ds hook: expected session-start, stop, post-edit, pre-commit, or install');
      return 2;
    default:
      console.error(`ds: unknown command "${command}". Run ds help.`);
      return 2;
  }
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (e) {
  console.error(`ds: ${e instanceof Error ? e.message : String(e)}`);
  process.exitCode = 2;
}
