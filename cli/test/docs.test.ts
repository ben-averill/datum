// The component docs (ADR 033): the decision log's Components line and its check, and the docs generator's
// data and Markdown for the real specs. The whole output of the stage is snapshotted from the sample project in
// snapshots.test.ts; these tests pin what a reader relies on.

import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { REPO } from './helpers.ts';
import { checkAdrs, decisionsOf, readAdrs } from '../src/lib/adrs.ts';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { glyphsOf, validateIcons } from '../src/stages/validate-icons.ts';
import { tokensFor, validateSpecs } from '../src/stages/validate-specs.ts';
import { buildDocs } from '../src/stages/generate-docs.ts';
import type { DocsData } from '../../generators/docs/types.ts';

const adr = (number: string, slug: string, lines: string[]) => [`${number}-${slug}.md`, [`# ADR ${number}: The ${slug.replace(/-/g, ' ')}`, '', ...lines, '', '## Context', ''].join('\n')] as const;

function decisionsIn(files: Array<readonly [string, string]>): string {
  const root = mkdtempSync(join(tmpdir(), 'datum-adrs-'));
  mkdirSync(join(root, 'docs/decisions'), { recursive: true });
  for (const [name, text] of files) writeFileSync(join(root, 'docs/decisions', name), text);
  writeFileSync(join(root, 'docs/decisions/README.md'), 'not an ADR');
  return root;
}

test('an ADR is read with its number, title, status, and the components it names', () => {
  const root = decisionsIn([
    adr('001', 'first-decision', ['- Date: 2026-01-01', '- Status: Accepted (2026-01-02, by the owner)', '- Components: button, icon']),
    adr('002', 'second-decision', ['- Status: Proposed']),
    adr('003', 'third-decision', ['- Status: Superseded by ADR 004', '- Components: button']),
  ]);
  const adrs = readAdrs(root);
  assert.deepEqual(adrs.map((a) => [a.number, a.title, a.status, a.components]), [
    ['001', 'The first decision', 'Accepted', ['button', 'icon']],
    ['002', 'The second decision', 'Proposed', []],
    ['003', 'The third decision', 'Superseded', ['button']],
  ]);
  assert.equal(adrs[0]!.componentsLine, 5);
  assert.deepEqual(decisionsOf(adrs, 'button').map((a) => a.number), ['003', '001'], 'newest first');
});

test('a Components name that is not a spec, or that repeats, fails with the line and the fix', () => {
  const root = decisionsIn([adr('007', 'a-decision', ['- Status: Proposed', '- Components: button, buton, button'])]);
  const issues = checkAdrs(readAdrs(root), ['button', 'icon']);
  assert.deepEqual(issues.map((i) => [i.file, i.line, i.expected]), [
    ['docs/decisions/007-a-decision.md', 4, 'a spec name, but there is no specs/buton/'],
    ['docs/decisions/007-a-decision.md', 4, 'each component once, but button repeats'],
  ]);
  assert.match(issues[0]!.fix, /use one of: button, icon/);
});

let button: DocsData;
let markdown: string;

before(async () => {
  const tokens = await validateTokens(REPO);
  const specs = validateSpecs(REPO, tokensFor(REPO, tokens), glyphsOf(validateIcons(REPO)));
  const files = buildDocs(REPO, tokens, specs.tables, specs.specs.map((s) => s.data), specs.categories ?? []);
  button = JSON.parse(files.get('packages/docs/button.json')!) as DocsData;
  markdown = files.get('packages/docs/button.md')!;
});

test("Button's page has its import, a use with its required props, and its props in React's names", () => {
  assert.equal(button.import, "import { Button } from '@datum/react';");
  assert.equal(button.example, '<Button label="Save" />');
  const loadingLabel = button.props.find((p) => p.name === 'loadingLabel')!;
  assert.deepEqual([loadingLabel.required, loadingLabel.requiredWith], [false, 'loading']);
  assert.deepEqual(button.events, [{ name: 'onPress', description: button.events[0]!.description, blockedBy: ['disabled', 'loading'] }]);
  assert.deepEqual(button.anatomy.find((p) => p.part === 'spinner'), { part: 'spinner', description: button.anatomy.find((p) => p.part === 'spinner')!.description, component: 'Icon', when: 'loading' });
});

test("every token a row binds has a value in each permutation, and the rows match the resolved table's", () => {
  assert.equal(button.rows.length, 36);
  for (const row of button.rows) {
    for (const b of row.bindings) {
      const t = button.tokens[b.token];
      assert.ok(t, `${b.token} has values`);
      assert.ok(t.values.length === 1 || t.values.length === button.permutations.length, `${b.token} has one value or one per permutation`);
    }
  }
  const hover = button.rows.find((r) => r.state === 'hover' && r.props.emphasis === 'secondary' && r.props.size === 'md')!;
  assert.deepEqual(hover.bindings.find((b) => b.part === 'container' && b.property === 'background'), { part: 'container', property: 'background', token: 'color.action.secondary.background-hover', from: 'states.hover' });
  assert.deepEqual(button.layers.map((l) => l.title), ['Base', 'emphasis: secondary', 'hover state', 'pressed state', 'focus-visible state', 'disabled state']);
});

test('the decisions are the ADRs that name the component, newest first, and the Markdown has every section', () => {
  assert.deepEqual(button.decisions.map((d) => d.number), readAdrs(REPO).filter((a) => a.components.includes('button')).map((a) => a.number).reverse());
  assert.ok(button.decisions.every((d) => d.href.endsWith('.md')));
  for (const heading of ['# Button', '## Usage', '## Anatomy', '## Props', '### Events', '## States', '## Tokens', '## Accessibility', '## Decisions', '## Source']) {
    assert.ok(markdown.split('\n').includes(heading), `the Markdown has ${heading}`);
  }
  assert.match(markdown, /\| `color\.action\.primary\.background` \| semantic \| oklch\([^)]+\) \(#[0-9a-f]{6}\) \| brand, theme \|/);
});
