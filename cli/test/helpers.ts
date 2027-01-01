import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Spec } from '../src/lib/specs.ts';

export const REPO = resolve(import.meta.dirname, '../..');

// A throwaway copy of the project files the CLI reads, so tests can break them freely.
export function fixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'datum-test-'));
  for (const f of ['progress.yaml', 'pipeline.yaml', 'package.json']) cpSync(join(REPO, f), join(dir, f));
  cpSync(join(REPO, 'logs/sessions'), join(dir, 'logs/sessions'), { recursive: true });
  cpSync(join(REPO, 'schema'), join(dir, 'schema'), { recursive: true });
  cpSync(join(REPO, 'tokens'), join(dir, 'tokens'), { recursive: true });
  // The copy has none of the specs that share the control tier, so there it is provisional.
  for (const f of ['comfortable', 'compact']) {
    const path = join(dir, `tokens/density/${f}.json`);
    const doc = JSON.parse(readFileSync(path, 'utf8'));
    doc.control.$extensions['org.datum.shared'] = { provisional: true };
    writeFileSync(path, JSON.stringify(doc, null, 2));
  }
  cpSync(join(REPO, '.github'), join(dir, '.github'), { recursive: true });
  mkdirSync(join(dir, 'docs/decisions'), { recursive: true });
  return dir;
}

/** A project copy with the sample Button and Icon specs and the real category list in specs/. */
export function withSampleSpecs(): string {
  const dir = fixture();
  cpSync(join(REPO, 'cli/test/fixtures/specs'), join(dir, 'specs'), { recursive: true });
  cpSync(join(REPO, 'specs/categories.yaml'), join(dir, 'specs/categories.yaml'));
  return dir;
}

/** A made-up component with Button's role and none of its loading, for which no generator has code (ADR 046). */
export function plainButton(button: Spec): Spec {
  const chip = structuredClone(button);
  chip.name = 'chip';
  chip.title = 'Chip';
  delete chip.anatomy.spinner;
  delete chip.props!.loading;
  delete chip.props!['loading-label'];
  chip.states = chip.states!.filter((s) => s !== 'loading');
  delete chip.accessibility.states!.loading;
  for (const e of Object.values(chip.behavior.events!)) e['blocked-by'] = e['blocked-by']!.filter((s) => s !== 'loading');
  return chip;
}

export function edit(dir: string, file: string, from: string | RegExp, to: string): void {
  const path = join(dir, file);
  const before = readFileSync(path, 'utf8');
  const after = before.replace(from, to);
  if (after === before) throw new Error(`edit(${file}): pattern not found: ${from}`);
  writeFileSync(path, after);
}

export function git(dir: string, ...args: string[]): string {
  return execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

export function gitFixture(): string {
  const dir = fixture();
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 'test@example.invalid');
  git(dir, 'config', 'user.name', 'test');
  git(dir, 'config', 'core.autocrlf', 'false');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'base');
  return dir;
}
