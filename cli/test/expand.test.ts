import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateSpecs, tokensFor } from '../src/stages/validate-specs.ts';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { buildSpecTables, checkSpecTables, writeSpecTables, SPECS_PACKAGE } from '../src/stages/expand-specs.ts';
import type { ResolvedTable } from '../src/lib/expand.ts';
import { REPO, withSampleSpecs, edit } from './helpers.ts';

const BUTTON = 'specs/button/button.spec.yaml';
const tokens = tokensFor(REPO, await validateTokens(REPO));

const tables = (dir: string) => validateSpecs(dir).tables;
const button = (dir = withSampleSpecs()) => tables(dir).get('button')!;
const row = (t: ResolvedTable, props: Record<string, string>, state: string) => {
  const hit = t.rows.find((r) => r.state === state && Object.entries(props).every(([k, v]) => r.props[k] === v));
  assert.ok(hit, `no row ${JSON.stringify(props)} ${state}`);
  return hit;
};
const errors = (dir: string) => validateSpecs(dir, tokens).issues.filter((i) => i.severity === 'error');

test('the sample Button expands to every emphasis and size in rest and each state', () => {
  const t = button();
  assert.deepEqual(t.dimensions, [{ prop: 'emphasis', values: ['primary', 'secondary'] }, { prop: 'size', values: ['sm', 'md', 'lg'] }]);
  assert.deepEqual(t.states, ['rest', 'hover', 'pressed', 'focus-visible', 'loading', 'disabled']);
  assert.deepEqual(t.precedence, ['hover', 'pressed', 'focus-visible', 'invalid', 'loading', 'disabled']);
  assert.equal(t.rows.length, 2 * 3 * 6);
});

test('each property resolves through base, variant, size, and state, with the layer that set it', () => {
  const r = row(button(), { emphasis: 'secondary', size: 'lg' }, 'hover');
  const c = r.parts.container!.bindings;
  assert.deepEqual(c.background, { token: 'color.action.secondary.background-hover', from: 'states.hover' });
  assert.deepEqual(c['border-color'], { token: 'color.action.secondary.border', from: 'variants.emphasis.secondary' });
  assert.deepEqual(c.height, { token: 'control.lg.height', from: 'base' });
  assert.equal(row(button(), { emphasis: 'primary', size: 'sm' }, 'rest').parts.container!.bindings['border-color'], undefined);
});

test('parts inside the root take its foreground, state included, unless they bind their own', () => {
  const r = row(button(), { emphasis: 'primary', size: 'md' }, 'disabled');
  assert.deepEqual(r.parts.label!.bindings.foreground, { token: 'color.action.disabled.foreground', from: 'states.disabled', inherited: 'container' });
  assert.deepEqual(r.parts['icon-leading']!.bindings.foreground?.inherited, 'container');
  const dir = withSampleSpecs();
  edit(dir, BUTTON, '    label:\n      typography: typography.label.{size}', '    label:\n      typography: typography.label.{size}\n      foreground: color.text.default');
  assert.deepEqual(row(button(dir), { emphasis: 'primary', size: 'md' }, 'disabled').parts.label!.bindings.foreground, { token: 'color.text.default', from: 'base' });
});

test('a component part gets its props with this row\'s values, and a runtime prop stays a placeholder', () => {
  const part = row(button(), { emphasis: 'primary', size: 'lg' }, 'rest').parts['icon-trailing']!;
  assert.equal(part.component, 'icon');
  assert.equal(part.when, 'icon-trailing');
  assert.deepEqual(part.props, { name: '{icon-trailing}', size: 'lg' });
});

test('string and icon props never become dimensions, and a spec with no states has only rest', () => {
  const t = tables(withSampleSpecs()).get('icon')!;
  assert.deepEqual(t.dimensions.map((d) => d.prop), ['size']);
  assert.deepEqual(t.states, ['rest']);
  assert.deepEqual(t.rows.map((r) => r.parts.glyph!.bindings.size?.token), ['icon.size.sm', 'icon.size.md', 'icon.size.lg']);
});

test('a boolean styling prop that keys a variant is a dimension', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, '  label:\n    type: string', '  quiet:\n    type: boolean\n    description: Drops the border.\n    default: false\n  label:\n    type: string');
  edit(dir, BUTTON, '  variants:\n', '  variants:\n    quiet:\n      true:\n        container:\n          radius: control.sm.radius\n');
  const t = button(dir);
  assert.deepEqual(t.dimensions.find((d) => d.prop === 'quiet'), { prop: 'quiet', values: ['false', 'true'] });
  assert.equal(t.rows.length, 2 * 3 * 2 * 6);
  assert.deepEqual(row(t, { quiet: 'true', size: 'lg' }, 'rest').parts.container!.bindings.radius, { token: 'control.sm.radius', from: 'variants.quiet.true' });
});

test('a spec that fails its checks is not expanded', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, 'height: control.{size}.height', 'height: control.{scale}.height');
  assert.deepEqual([...tables(dir).keys()], ['card', 'icon']);
});

test('contrast is checked on every row, per kind, with the rows and axes where it fails', () => {
  assert.deepEqual(errors(withSampleSpecs()), []);
  const dir = withSampleSpecs();
  edit(dir, BUTTON, 'background: color.action.{emphasis}.background-hover', 'background: color.action.{emphasis}.foreground');
  const issues = errors(dir);
  assert.deepEqual(issues.map((i) => i.field).sort(), ['accessibility.contrast.non-text', 'accessibility.contrast.text', 'accessibility.contrast.non-text', 'accessibility.contrast.text'].sort());
  const text = issues.find((i) => i.field === 'accessibility.contrast.text' && i.expected.includes('primary'))!;
  assert.match(text.expected, /at least 4\.5:1 for label .* but color\.action\.primary\.foreground on color\.action\.primary\.foreground is 1\.00:1 \(emphasis primary, any size, state hover; any brand, any theme, any density\)/);
  assert.match(text.fix, /tokens\.states\.hover/);
  assert.ok(text.line);
});

test('disabled rows are exempt from contrast', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, 'background: color.action.disabled.background', 'background: color.action.disabled.foreground');
  assert.deepEqual(errors(dir), []);
});

test('a spec that declares no contrast, or only one minimum, is checked at WCAG AA for the rest', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, 'background: color.action.{emphasis}.background-hover', 'background: color.action.{emphasis}.foreground');
  edit(dir, BUTTON, '  contrast:\n    text: 4.5\n    non-text: 3\n', '');
  const issues = errors(dir);
  assert.deepEqual([...new Set(issues.map((i) => i.field))].sort(), ['accessibility.contrast.non-text', 'accessibility.contrast.text']);
  assert.match(issues.find((i) => i.field === 'accessibility.contrast.text')!.expected, /at least 4\.5:1/);
  assert.ok(validateSpecs(dir, tokens).tables.has('button'));

  edit(dir, BUTTON, '  role: button\n', '  role: button\n  contrast:\n    text: 7\n');
  assert.match(errors(dir).find((i) => i.field === 'accessibility.contrast.non-text')!.expected, /at least 3:1/);
});

test('ds build writes a table per spec, and check mode reports a hand edit', () => {
  const dir = withSampleSpecs();
  const files = buildSpecTables(tables(dir));
  assert.deepEqual([...files.keys()], [`${SPECS_PACKAGE}/GENERATED.md`, `${SPECS_PACKAGE}/button.json`, `${SPECS_PACKAGE}/card.json`, `${SPECS_PACKAGE}/icon.json`]);
  writeSpecTables(dir, files);
  assert.deepEqual(checkSpecTables(dir, files), []);
  const path = join(dir, SPECS_PACKAGE, 'icon.json');
  writeFileSync(path, readFileSync(path, 'utf8').replace('icon.size.sm', 'icon.size.md'));
  assert.match(checkSpecTables(dir, files)[0]?.expected ?? '', /to match the specs/);
});

test('the Button spec expands with its spinner on while loading, following the container in every state', () => {
  const t = validateSpecs(REPO, tokens).tables.get('button')!;
  assert.equal(t.rows.length, 2 * 3 * 6);
  const spinner = row(t, { emphasis: 'primary', size: 'sm' }, 'disabled').parts.spinner!;
  assert.deepEqual({ when: spinner.when, props: spinner.props }, { when: 'loading', props: { name: 'loader-circle', size: 'sm', label: '{loading-label}' } });
  assert.deepEqual(spinner.bindings.foreground, { token: 'color.action.disabled.foreground', from: 'states.disabled', inherited: 'container' });
});

test('a border, or the background, tells a part apart from every surface, and a focus ring contrasts with each', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, 'border-color: color.action.secondary.border', 'border-color: color.surface.default');
  edit(dir, BUTTON, 'focus-ring-color: color.focus.ring', 'focus-ring-color: color.surface.raised');
  const issues = errors(dir).map((i) => i.expected);
  assert.ok(issues.some((e) => /container's border, or its background, against color\.surface\.(default|raised|sunken)/.test(e)), issues.join('\n'));
  assert.ok(issues.some((e) => /container's focus ring against color\.surface\.(default|sunken)/.test(e)), issues.join('\n'));
});

test('text with no background behind it must be readable on every surface', () => {
  const dir = withSampleSpecs();
  const field = 'specs/text-field/text-field.spec.yaml';
  mkdirSync(join(dir, 'specs/text-field'));
  copyFileSync(join(REPO, field), join(dir, field));
  assert.deepEqual(errors(dir), []);
  edit(dir, field, '    error-message:\n      foreground: color.text.danger', '    error-message:\n      foreground: color.text.muted');
  const found = errors(dir);
  assert.deepEqual(found.map((i) => i.field), ['accessibility.contrast.text']);
  assert.match(found[0]!.expected, /error-message's text against color\.surface\.sunken, but color\.text\.muted on color\.surface\.sunken is 4\.48:1/);
});
