// DESIGN.md (ADR 039): each brand's file passes the design.md linter apart from the two accepted warnings, holds
// that brand's values, and is linked from llms.txt and the manifest.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lint } from '@google/design.md/linter';
import { REPO } from './helpers.ts';
import { acceptedFinding } from '../src/stages/generate-design-md.ts';
import { ROOT_DESIGN_FILE, designFileOf } from '../../generators/design-md/index.ts';

const read = (p: string) => readFileSync(join(REPO, p), 'utf8');

test('each DESIGN.md passes the design.md linter, apart from the warnings Datum accepts', () => {
  for (const path of [ROOT_DESIGN_FILE, designFileOf('a'), designFileOf('b')]) {
    const report = lint(read(path), { filePath: join(REPO, path) });
    assert.equal(report.summary.errors, 0, path);
    assert.deepEqual(report.findings.filter((f) => !acceptedFinding(f)), [], path);
    assert.deepEqual(report.sections.slice(0, 2), ['Overview', 'Colors'], `${path} follows the format's section order`);
  }
});

test('only contrast on disabled recipes and unreferenced colors are accepted', () => {
  assert.ok(acceptedFinding({ severity: 'warning', rule: 'contrast-ratio', path: 'components.button-primary-disabled' }));
  assert.ok(!acceptedFinding({ severity: 'warning', rule: 'contrast-ratio', path: 'components.button-primary' }));
  assert.ok(acceptedFinding({ severity: 'warning', rule: 'orphaned-tokens', path: 'colors.light.text-link' }));
  assert.ok(!acceptedFinding({ severity: 'error', rule: 'broken-ref' }));
  assert.ok(!acceptedFinding({ severity: 'warning', rule: 'missing-primary' }));
});

test('the root DESIGN.md is the default brand, and each brand file holds its own values', () => {
  assert.equal(read(ROOT_DESIGN_FILE).split('\n---\n')[0], read(designFileOf('a')).split('\n---\n')[0], 'same front matter as brand a');
  const accent = (p: string) => /action-primary-background: "(#[0-9a-f]+)"/.exec(read(p))![1];
  assert.notEqual(accent(designFileOf('a')), accent(designFileOf('b')), 'brands differ in their accent');
  assert.match(read(designFileOf('b')), /\[the manifest\]\(\.\.\/\.\.\/\.\.\/packages\/manifest\/manifest\.json\)/, 'links are relative to the file');
});

test('llms.txt and the manifest link DESIGN.md', () => {
  assert.match(read('llms.txt'), /\[DESIGN\.md\]\(DESIGN\.md\)/);
  assert.equal(JSON.parse(read('packages/manifest/manifest.json')).links.design, 'DESIGN.md');
});
