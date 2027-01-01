// The Figma generator (ADR 030): chunks that parse and fit figma_execute, CSS font weight matching in the
// runtime, and generation failing, with the part and property named, on anything Figma cannot draw.

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { REPO, plainButton } from './helpers.ts';
import { expandSpec } from '../src/lib/expand.ts';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { glyphsOf, validateIcons } from '../src/stages/validate-icons.ts';
import { tokensFor, validateSpecs } from '../src/stages/validate-specs.ts';
import { buildIcons } from '../src/stages/build-icons.ts';
import { buildFigma } from '../src/lib/tokens/figma.ts';
import { ICONS_PACKAGE } from '../src/lib/icons.ts';
import type { IconPackage } from '../src/lib/icon-package-types.ts';
import type { ResolvedTable } from '../src/lib/expand.ts';
import { CHUNK_LIMIT, FIGMA_PACKAGE, generateFigma, glyphSvg, resolveDefault, runtimeSection } from '../../generators/figma/index.ts';
import type { FigmaInputs } from '../../generators/figma/index.ts';

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (...args: string[]) => () => Promise<unknown>;
let inputs: FigmaInputs;

before(async () => {
  const tokens = await validateTokens(REPO);
  const icons = validateIcons(REPO);
  const specs = validateSpecs(REPO, tokensFor(REPO, tokens), glyphsOf(icons));
  const iconFiles = buildIcons(icons.set!);
  inputs = {
    payload: buildFigma(REPO, tokens.resolver!, tokens.permutations).payload,
    tables: specs.tables,
    specs: specs.specs.map((s) => s.data),
    categories: specs.categories ?? [],
    icons: JSON.parse(iconFiles.get(`${ICONS_PACKAGE}/icons.json`)!) as IconPackage,
  };
});

const DATA = (code: string) => JSON.parse(code.match(/^const DATA = (.*);$/m)![1]!) as Record<string, any>;
const withTables = (edit: (t: Map<string, ResolvedTable>) => void): FigmaInputs => {
  const tables = new Map([...inputs.tables].map(([k, v]) => [k, structuredClone(v)]));
  edit(tables);
  return { ...inputs, tables };
};

test('chunks run in order, preflight first and each component after the ones it uses, each parsing and fitting figma_execute', () => {
  const out = generateFigma(inputs);
  assert.deepEqual(out.issues, []);
  const manifest = JSON.parse(out.files.get(`${FIGMA_PACKAGE}/manifest.json`)!);
  assert.deepEqual(manifest.chunks.map((c: { chunk: string }) => c.chunk), ['preflight', 'variables', 'text-styles', 'glyphs', 'icon', 'button']);
  assert.equal(manifest.chunks[0].writes, false);
  for (const c of manifest.chunks) {
    const code = out.files.get(`${FIGMA_PACKAGE}/${c.file}`)!;
    assert.ok(Buffer.byteLength(code) <= CHUNK_LIMIT, `${c.file} is over the limit`);
    assert.doesNotThrow(() => new AsyncFunction(code), c.file);
    assert.match(code, /^const PRUNE = false;$/m, `${c.file} removes nothing unless asked`);
    assert.equal(DATA(code).file, 'Datum');
  }
});

test('Button has a variant per row, a text and a boolean property per prop-driven part, and states only as variants', () => {
  const button = DATA(generateFigma(inputs).files.get(`${FIGMA_PACKAGE}/06-button.js`)!);
  assert.equal(button.variants.length, 36);
  assert.equal(button.variants[0].name, 'Emphasis=primary, Size=sm, State=rest');
  assert.deepEqual(button.properties.map((p: { name: string }) => p.name), ['Label', 'Icon leading', 'Icon trailing']);
  const loading = button.variants.find((v: { name: string }) => v.name === 'Emphasis=primary, Size=md, State=loading').tree;
  assert.deepEqual(loading.children.map((c: { part: string; hidden?: boolean }) => [c.part, !!c.hidden]), [['icon-leading', true], ['label', true], ['icon-trailing', true], ['spinner', false]]);
  const focus = button.variants.find((v: { name: string }) => v.name === 'Emphasis=secondary, Size=md, State=focus-visible').tree;
  const ring = focus.children.find((c: { part: string }) => c.part === 'focus-ring');
  assert.deepEqual(ring, { part: 'focus-ring', kind: 'frame', bind: { strokes: 'color/focus/ring', strokeWeight: 'focus/ring/width', radius: 'control/md/radius' }, strokeAlign: 'OUTSIDE', position: 'ring', offset: 2 });
  assert.equal(focus.bind.minHeight, 'control/md/height');
  assert.equal(focus.children.find((c: { part: string }) => c.part === 'icon-leading').variant, 'Size=md, Tone=inherit');
});

test('a binding a part cannot carry in Figma fails generation, naming the part and the property', () => {
  const out = generateFigma(withTables((t) => {
    for (const row of t.get('button')!.rows) row.parts.label!.bindings['border-color'] = { token: 'color.action.secondary.border', from: 'base' };
  }));
  const issue = out.issues.find((i) => i.field === 'anatomy.label');
  assert.ok(issue, JSON.stringify(out.issues));
  assert.match(issue.expected, /a binding the Figma generator can draw on a text part, but label binds border-color/);
  assert.equal(out.issues.filter((i) => i.field === 'anatomy.label').length, 1, 'named once, not once per row');
});

test('a new component is drawn from its role with no code of its own, and a role with no layout is skipped (ADR 046)', () => {
  const chip = plainButton(inputs.specs.find((s) => s.name === 'button')!);
  const withChip = (role: string) => {
    chip.accessibility.role = role;
    return generateFigma({ ...inputs, specs: [...inputs.specs, chip], tables: new Map([...inputs.tables, ['chip', expandSpec(chip)]]) });
  };
  const out = withChip('button');
  assert.deepEqual(out.issues, []);
  assert.deepEqual(out.generated, ['icon', 'button', 'chip']);
  const data = DATA(out.files.get(`${FIGMA_PACKAGE}/07-chip.js`)!);
  assert.deepEqual(data.properties.map((p: { name: string }) => p.name), ['Label', 'Icon leading', 'Icon trailing']);
  assert.deepEqual(data.variants[0].tree.children.map((c: { part: string }) => c.part), ['icon-leading', 'label', 'icon-trailing']);
  assert.deepEqual(withChip('region').skipped, ['chip', 'text-field']);
});

test('an optional text part gets a text and a boolean property with different names', () => {
  const chip = plainButton(inputs.specs.find((s) => s.name === 'button')!);
  chip.anatomy.hint = { description: 'More.', when: 'hint' };
  chip.props!.hint = { type: 'string', description: 'More.', default: null, example: 'Optional' };
  const out = generateFigma({ ...inputs, specs: [...inputs.specs, chip], tables: new Map([...inputs.tables, ['chip', expandSpec(chip)]]) });
  const data = DATA(out.files.get(`${FIGMA_PACKAGE}/07-chip.js`)!);
  assert.deepEqual(data.properties.map((p: { name: string }) => p.name), ['Label', 'Hint', 'Icon leading', 'Icon trailing', 'Show hint']);
  const hint = data.variants[0].tree.children.find((c: { part: string }) => c.part === 'hint');
  assert.deepEqual([hint.textProperty, hint.visibleProperty, hint.text], ['Hint', 'Show hint', 'Optional']);
});

test('a token with no Figma variable fails generation and keeps that component out', () => {
  const out = generateFigma(withTables((t) => { t.get('button')!.rows[0]!.parts.container!.bindings.background = { token: 'color.action.nope', from: 'base' }; }));
  assert.match(out.issues[0]!.expected, /a Figma variable named color\/action\/nope/);
  assert.ok(![...out.files.keys()].some((f) => f.endsWith('-button.js')));
});

test('a value is resolved through its aliases in the default modes', () => {
  assert.equal(resolveDefault(inputs.payload, 'focus/ring/offset'), 2);
  assert.equal(resolveDefault(inputs.payload, 'brand/font/family/body'), 'Segoe UI');
});

test('a glyph becomes a standalone 24 by 24 SVG with black strokes for the runtime to bind', () => {
  const svg = glyphSvg(inputs.icons, [['path', { d: 'M5 12h14' }], ['circle', { cx: '12', cy: '12', r: '3' }]]);
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" [^>]*width="24" height="24"/);
  assert.match(svg, /stroke="#000000"/);
  assert.match(svg, /<path d="M5 12h14"\/><circle cx="12" cy="12" r="3"\/><\/svg>$/);
});

test('the runtime picks the font style CSS would render for a weight', () => {
  const lib = new Function('DATA', 'figma', `${runtimeSection('preflight')}\nreturn { pickStyle, weightOf };`)({ chunk: 'test' }, {}) as { pickStyle: (s: string[], w: number) => string; weightOf: (s: string) => number | null };
  const segoe = ['Black', 'Bold', 'Bold Italic', 'Italic', 'Light', 'Regular', 'Semibold', 'Semilight'];
  assert.equal(lib.pickStyle(segoe, 500), 'Regular', '500 falls back to 400 first');
  assert.equal(lib.pickStyle(segoe, 600), 'Semibold');
  assert.equal(lib.pickStyle(segoe, 300), 'Light');
  assert.equal(lib.pickStyle(segoe, 350), 'Semilight');
  assert.equal(lib.pickStyle(['Regular', 'Bold', 'Italic'], 600), 'Bold', 'above 500 goes heavier first');
  assert.equal(lib.pickStyle(['Bold'], 400), 'Bold');
  assert.equal(lib.weightOf('Semi Bold'), 600);
  assert.equal(lib.weightOf('Bold Italic'), null);
});

test('each text style, glyph, and variant carries a hash that changes only with its own data', () => {
  const hashes = (i: FigmaInputs) => {
    const files = generateFigma(i).files;
    const glyphs = DATA(files.get(`${FIGMA_PACKAGE}/04-glyphs.js`)!).glyphs as Array<{ name: string; hash: string }>;
    const styles = DATA(files.get(`${FIGMA_PACKAGE}/03-text-styles.js`)!).styles as Array<{ name: string; hash: string }>;
    const variants = DATA(files.get(`${FIGMA_PACKAGE}/06-button.js`)!).variants as Array<{ name: string; hash: string }>;
    return new Map([...glyphs, ...styles, ...variants].map((x) => [x.name, x.hash]));
  };
  const before = hashes(inputs);
  assert.ok([...before.values()].every((h) => /^[0-9a-f]{12}$/.test(h)));
  assert.deepEqual(hashes(inputs), before, 'the same sources give the same hashes');
  const icons = structuredClone(inputs.icons);
  icons.icons.find((g) => g.name === 'plus')!.tags.push('more');
  const after = hashes({ ...inputs, icons });
  const changed = [...before].filter(([name, h]) => after.get(name) !== h).map(([name]) => name);
  assert.deepEqual(changed, ['plus']);
});

test('the runtime leaves a node whose hash mark matches, unless FORCE is set', () => {
  const lib = (force: boolean) => new Function('DATA', 'figma', 'FORCE', `${runtimeSection('glyphs')}\nreturn { unchanged, report };`)({ chunk: 'test' }, {}, force) as { unchanged: (n: object, h: string) => boolean; report: { unchanged: number } };
  const node = { getSharedPluginData: (_ns: string, key: string) => (key === 'hash' ? 'abc' : '') };
  const run = lib(false);
  assert.equal(run.unchanged(node, 'abc'), true);
  assert.equal(run.unchanged(node, 'abd'), false);
  assert.equal(run.report.unchanged, 1);
  assert.equal(lib(true).unchanged(node, 'abc'), false);
});

