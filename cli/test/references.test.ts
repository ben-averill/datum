import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSpecs, tokensFor } from '../src/stages/validate-specs.ts';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { REPO, withSampleSpecs, edit } from './helpers.ts';

const BUTTON = 'specs/button/button.spec.yaml';
const ICON = 'specs/icon/icon.spec.yaml';

// The fixtures copy the real tokens, so one resolution serves every test.
const tokens = tokensFor(REPO, await validateTokens(REPO));

const errors = (dir: string) => validateSpecs(dir, tokens).issues.filter((i) => i.severity === 'error');
const find = (dir: string, field: string) => {
  const all = errors(dir);
  const hit = all.find((i) => i.field === field);
  assert.ok(hit, `no error on ${field}: ${JSON.stringify(all, null, 2)}`);
  return hit;
};
const only = (dir: string) => {
  const all = errors(dir);
  assert.equal(all.length, 1, JSON.stringify(all, null, 2));
  return all[0]!;
};

test('the sample specs name only existing tokens of the right type and tier', () => {
  assert.ok(tokens, 'the real tokens resolve');
  assert.deepEqual(errors(withSampleSpecs()), []);
});

test('a binding names a part in the anatomy', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, '    label:\n      typography:', '    text:\n      typography:');
  const issue = only(dir);
  assert.equal(issue.field, 'tokens.base.text');
  assert.match(issue.expected, /a part in the anatomy \(container, icon-leading, label, icon-trailing\)/);
  assert.ok(issue.line);
});

test('a placeholder names an enum prop that always has a value', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, 'height: control.{size}.height', 'height: control.{scale}.height');
  edit(dir, BUTTON, 'gap: control.{size}.gap', 'gap: control.{label}.gap');
  assert.match(find(dir, 'tokens.base.container.height').expected, /\{scale\} to name a prop of button/);
  assert.match(find(dir, 'tokens.base.container.gap').expected, /an enum prop, whose values fill it in, but label is a string/);
  const dir2 = withSampleSpecs();
  edit(dir2, BUTTON, '    values: [sm, md, lg]\n    default: md', '    values: [sm, md, lg]\n    default: null');
  const issue = find(dir2, 'tokens.base.container.height');
  assert.match(issue.expected, /size is optional \(default: null\)/);
  assert.match(issue.fix, /give size a default/);
});

test('every value a placeholder takes names an existing token', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, '    values: [primary, secondary]', '    values: [primary, secondary, tertiary]');
  const issue = find(dir, 'tokens.base.container.background');
  assert.match(issue.expected, /for every value of emphasis, but color\.action\.tertiary\.background does not exist/);
  assert.match(issue.fix, /nearest color tokens: color\.action\./);
});

test('a misspelled token is named with the nearest tokens of the same type', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, 'focus-ring-color: color.focus.ring', 'focus-ring-color: color.focus.rings');
  const issue = only(dir);
  assert.equal(issue.field, 'tokens.states.focus-visible.container.focus-ring-color');
  assert.match(issue.fix, /nearest color tokens: color\.focus\.ring/);
});

test('in a variant layer, the layer\'s own prop fills its placeholder with one value', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, 'border-color: color.action.secondary.border', 'border-color: color.action.{emphasis}.border');
  assert.deepEqual(errors(dir), []);
});

test('primitives and brand slots are never bound', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, 'background: color.action.{emphasis}.background\n', 'background: palette.blue.500\n');
  edit(dir, BUTTON, 'border-color: color.action.secondary.border', 'border-color: brand.accent.500');
  assert.match(find(dir, 'tokens.base.container.background').expected, /palette\.blue\.500 is a primitive/);
  assert.match(find(dir, 'tokens.variants.emphasis.secondary.container.border-color').expected, /brand\.accent\.500 is a brand slot/);
});

test('a token has the type its property takes', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, 'gap: control.{size}.gap', 'gap: color.focus.ring');
  edit(dir, BUTTON, 'typography: typography.label.{size}', 'typography: control.{size}.height');
  assert.match(find(dir, 'tokens.base.container.gap').expected, /a dimension token for gap, but color\.focus\.ring is a color token/);
  assert.match(find(dir, 'tokens.base.label.typography').expected, /a typography token for typography, but control\.sm\.height is a dimension token/);
});

test('two variant props may not set the same part property', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, '  label:\n    type: string', '  tone:\n    type: enum\n    description: Color family.\n    values: [neutral, critical]\n    default: neutral\n  label:\n    type: string');
  edit(dir, BUTTON, '          border-width: border.width.default\n', '          border-width: border.width.default\n    tone:\n      critical:\n        container:\n          border-color: color.action.disabled.border\n');
  const issue = only(dir);
  assert.equal(issue.field, 'tokens.variants.tone.critical.container.border-color');
  assert.match(issue.expected, /emphasis sets it too/);
  assert.match(issue.fix, /under only one of emphasis and tone/);
});

test('variant keys name a styling prop and its values', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, '    emphasis:\n      secondary:', '    emphasis:\n      ghost:');
  edit(dir, BUTTON, '  variants:\n', '  variants:\n    disabled:\n      true:\n        label:\n          typography: typography.label.sm\n    tone:\n      loud:\n        label:\n          typography: typography.label.lg\n    size:\n      sm:\n        label:\n          typography: typography.label.sm\n');
  assert.match(find(dir, 'tokens.variants.emphasis.ghost').expected, /a value of emphasis \(primary, secondary\)/);
  assert.match(find(dir, 'tokens.variants.disabled').fix, /bind under tokens\.states\.disabled/);
  assert.match(find(dir, 'tokens.variants.tone').expected, /a prop of button/);
  assert.match(find(dir, 'tokens.variants.size').fix, /move tokens\.variants\.size to tokens\.sizes/);
});

test('size layers are values of the size prop', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, '  variants:\n', '  sizes:\n    xl:\n      label:\n        typography: typography.label.lg\n  variants:\n');
  assert.match(only(dir).expected, /a value of size \(sm, md, lg\)/);
  const dir2 = withSampleSpecs();
  edit(dir2, ICON, '  base:\n', '  sizes:\n    sm:\n      glyph:\n        size: icon.size.sm\n  base:\n');
  edit(dir2, ICON, '  size:\n    type: enum', '  scale:\n    type: enum');
  edit(dir2, ICON, 'size: icon.size.{size}', 'size: icon.size.{scale}');
  assert.equal(find(dir2, 'tokens.sizes').fix, 'add props.size with type enum and values such as [sm, md, lg]');
});

test('a state layer and a state a prop turns on are listed in states', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, 'states: [hover, pressed, focus-visible, loading, disabled]', 'states: [pressed, focus-visible, disabled]');
  assert.match(find(dir, 'tokens.states.hover').fix, /add hover to states/);
  assert.match(find(dir, 'props.loading.state').fix, /add loading to states/);
});

test('a beta or stable spec carries usage guidance', () => {
  const dir = withSampleSpecs();
  edit(dir, ICON, 'status: draft', 'status: beta');
  const issues = errors(dir).map((i) => `${i.field}: ${i.fix}`);
  assert.deepEqual(issues, ['usage: add usage.do with at least one short item', 'usage: add usage.dont with at least one short item']);
  const dir2 = withSampleSpecs();
  edit(dir2, BUTTON, 'status: draft', 'status: stable');
  assert.deepEqual(errors(dir2), []);
});

test('without tokens, the token checks are skipped and the rest still run', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, 'focus-ring-color: color.focus.ring', 'focus-ring-color: color.focus.rings');
  edit(dir, BUTTON, '    label:\n      typography:', '    text:\n      typography:');
  assert.deepEqual(validateSpecs(dir).issues.map((i) => i.field), ['tokens.base.text']);
});
