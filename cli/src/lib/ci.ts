// The CI workflow gates every pull request through one required check, the checks job (ADR 026). ds validate
// holds the workflow to that shape, so a new job or a new pipeline stage cannot land outside the gate:
// - the checks job needs every other job and runs with always(), because GitHub counts a skipped required
//   check as passing, and a gate skipped after a failure or a cancel would let the pull request merge;
// - its step fails unless every job it needs succeeded;
// - every implemented ds stage runs in CI, a generator with --check so drift fails;
// - no other workflow has a job named checks, which would make the required check ambiguous.

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Issue } from './issues.ts';
import type { Pipeline } from './pipeline.ts';
import { isDsStage } from './pipeline.ts';
import { loadYaml } from './yaml.ts';

export const CI_FILE = '.github/workflows/ci.yml';
export const GATE = 'checks';

interface Step {
  run?: string;
  env?: Record<string, string>;
}
interface Job {
  name?: string;
  if?: string;
  needs?: string | string[];
  steps?: Step[];
}
interface Workflow {
  on?: unknown;
  jobs?: Record<string, Job>;
}

const list = (x: string | string[] | undefined): string[] => (x === undefined ? [] : Array.isArray(x) ? x : [x]);

const triggers = (on: unknown): string[] =>
  typeof on === 'string' ? [on] : Array.isArray(on) ? on.map(String) : on && typeof on === 'object' ? Object.keys(on) : [];

// Each run line as a ds command: "npm run ds -- build --check" reads as "ds build --check", and the npm
// scripts that wrap ds ("npm run validate") as "ds validate".
function dsCommands(jobs: Record<string, Job>): string[] {
  return Object.entries(jobs)
    .filter(([id]) => id !== GATE)
    .flatMap(([, job]) => job.steps ?? [])
    .flatMap((s) => (s.run ?? '').split('\n'))
    .map((line) =>
      line
        .trim()
        .replace(/^npm run ds --\s+/, 'ds ')
        .replace(/^npm run (validate|progress|build|generate)\b/, 'ds $1'),
    );
}

export function checkCi(root: string, pipeline: Pipeline): Issue[] {
  const path = join(root, CI_FILE);
  if (!existsSync(path)) {
    return [{ severity: 'error', file: CI_FILE, field: '', expected: 'the CI workflow that gates every pull request', fix: `restore ${CI_FILE} from git` }];
  }
  const y = loadYaml<Workflow>(path, CI_FILE);
  if (y.issues.length) return y.issues;
  const issues: Issue[] = [];
  const err = (at: Array<string | number>, field: string, expected: string, fix: string) =>
    issues.push({ severity: 'error', file: CI_FILE, line: y.lineOf(at), field, expected, fix });

  const wf = y.data ?? {};
  if (!triggers(wf.on).includes('pull_request')) err(['on'], 'on', 'pull_request among the triggers', 'add pull_request under on:, so every pull request runs CI');
  const jobs = wf.jobs ?? {};
  const gate = jobs[GATE];
  if (!gate) {
    err(['jobs'], 'jobs', `a ${GATE} job, the one check branch protection requires`, `add a ${GATE} job that needs every other job (ADR 026)`);
  } else {
    if (!/\balways\(\)/.test(gate.if ?? '')) {
      err(['jobs', GATE], `jobs.${GATE}.if`, 'always(), since a skipped required check counts as passing', `set if: always() on the ${GATE} job, so it runs and fails when a job it needs fails or is cancelled`);
    }
    const needs = list(gate.needs);
    for (const id of Object.keys(jobs)) {
      if (id !== GATE && !needs.includes(id)) {
        err(['jobs', GATE, 'needs'], `jobs.${GATE}.needs`, `every other job, but ${id} is missing`, `add ${id} to the ${GATE} job's needs, so a failure in it blocks merging`);
      }
    }
    const readsResults = (gate.steps ?? []).some((s) => /toJSON\(needs\)|needs\.\*\.result/.test(`${s.run ?? ''} ${Object.values(s.env ?? {}).join(' ')}`));
    if (!readsResults) {
      err(['jobs', GATE, 'steps'], `jobs.${GATE}.steps`, 'a step that fails unless every job it needs succeeded', 'read toJSON(needs) and fail on any result other than success');
    }
  }

  const commands = dsCommands(jobs);
  for (const s of pipeline.stages) {
    if (!isDsStage(s) || s.status !== 'implemented') continue;
    const wanted = s.kind === 'generator' ? `${s.command} --check` : s.command!;
    if (!commands.some((c) => c === wanted || c.startsWith(`${wanted} `))) {
      err(['jobs'], 'jobs', `a step running ${wanted}, since the ${s.id} stage is implemented`, `add a step running npm run ds -- ${wanted.slice(3)} to a job the ${GATE} job needs`);
    }
  }

  const dir = join(root, '.github/workflows');
  for (const file of readdirSync(dir).filter((f) => /\.ya?ml$/.test(f) && f !== 'ci.yml')) {
    const other = loadYaml<Workflow>(join(dir, file), `.github/workflows/${file}`);
    for (const [id, job] of Object.entries(other.data?.jobs ?? {})) {
      if (id === GATE || job.name === GATE) {
        issues.push({ severity: 'error', file: other.file, line: other.lineOf(['jobs', id]), field: `jobs.${id}`, expected: `no job named ${GATE} outside ${CI_FILE}`, fix: 'rename the job: the required check is matched by name, so two would be ambiguous' });
      }
    }
  }
  return issues;
}
