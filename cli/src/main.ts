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

const HELP = `ds: the Datum pipeline CLI

Usage
  ds status [--since YYYY-MM-DD] [--json]   Phase, milestone, next task, blockers, checks, recent work
  ds validate [--base <git-ref>] [--json]   Validate progress.yaml, pipeline.yaml, tokens, specs, and icons; with --base,
                                            also require progress.yaml to change when work files changed
  ds build [--check] [--json]               Validate tokens and icons, write packages/tokens/ and packages/icons/;
                                            --check fails on drift instead
  ds generate [component] [--check] [--json]
                                            Validate, then write packages/react/ (one component's folder when named),
                                            stories/, and packages/figma/; --check fails on drift instead
  ds figma sync [component] [--check] [--prune] [--force] [--wait <s>] [--timeout <s>] [--json]
                                            Run packages/figma/ in the Figma file through the Desktop Bridge plugin,
                                            all chunks or the preflight and one component's; --check stops before
                                            Figma; --prune removes what the data no longer lists; --force rewrites
                                            what is already current, to repair an edit made in Figma
  ds sync [path...] [--check] [--skip-figma] [--prune] [--force] [--json]
                                            Every output from the sources, the Figma file included: ds build, ds
                                            generate, ds figma sync, ds progress, and ds analyze, in pipeline.yaml's
                                            order; given changed paths, only the steps they affect; --check runs each
                                            step's check. Records each step's result for the pipeline diagram
  ds dev [--watch-only]                     Storybook, and ds sync for each saved source; Figma too while the plugin
                                            is open in the file
  ds icon add <name...> [--mirror|--no-mirror] [--json]
                                            Add Lucide glyphs to icons/icons.yaml and rebuild packages/icons/;
                                            mirror is judged from the name unless a flag says otherwise
  ds progress [--check] [--json]            Regenerate PROGRESS.md and Storybook data; --check reports drift
  ds analyze [--check] [--json]             The Architecture pages' data: the pipeline diagram's layout, stage states,
                                            and change scenarios; --check builds it without writing
  ds log import [transcript...] [--json]    Read Claude Code transcripts into logs/authoring/, one file per task;
                                            with none named, every transcript kept for this repository
  ds hook session-start|stop|post-edit      Claude Code hooks (reads hook JSON on stdin)
  ds hook pre-commit|install                The git pre-commit check, and pointing git at .githooks/ (npm install)

Later milestones add: new, manifest.`;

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
