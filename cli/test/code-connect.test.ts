// Code Connect templates (ADR 032). Figma runs them on its servers, so these tests run each generated template
// against a stand-in for the documented template API: an instance with variant, text, boolean, and swap
// properties, nested instances whose own templates run, and figma.code joining its parts. renderProp follows
// the package's own rule: a string becomes name="value", true becomes name, false and undefined disappear.

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { REPO } from './helpers.ts';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { glyphsOf, validateIcons } from '../src/stages/validate-icons.ts';
import { tokensFor, validateSpecs } from '../src/stages/validate-specs.ts';
import { buildIcons } from '../src/stages/build-icons.ts';
import { buildFigmaChunks } from '../src/stages/generate-figma.ts';
import { codeConnectConfig, unlinked } from '../src/stages/figma-sync.ts';
import { placeholdersIn } from '../../generators/figma/code-connect.ts';

let files: Map<string, string>;
const DIR = 'packages/figma/code-connect';

before(async () => {
  const tokens = await validateTokens(REPO);
  const icons = validateIcons(REPO);
  const specs = validateSpecs(REPO, tokensFor(REPO, tokens), glyphsOf(icons));
  files = buildFigmaChunks(REPO, tokens, specs.tables, specs.specs.map((s) => s.data), specs.categories ?? [], buildIcons(icons.set!)).files;
});

interface Fake {
  template: string;
  props?: Record<string, string | boolean>;
  swaps?: Record<string, Fake>;
  layers?: Record<string, Fake>;
  batch?: Record<string, string>;
}

const renderProp = (name: string, value: unknown) => (typeof value === 'boolean' ? (value ? ` ${name}` : '') : typeof value === 'string' && value ? ` ${name}="${value}"` : '');

/** Runs a template as Figma would for one instance, and returns what it exports. */
function run(node: Fake): { example: string; metadata: { props: Record<string, unknown> } } {
  const handle = (n: Fake) => ({ hasCodeConnect: () => true, executeTemplate: () => run(n) });
  const instance = {
    getEnum: (name: string, map: Record<string, unknown>) => map[String(node.props?.[name])],
    getString: (name: string) => String(node.props?.[name] ?? ''),
    getBoolean: (name: string) => node.props?.[name] === true,
    getInstanceSwap: (name: string) => (node.swaps?.[name] ? handle(node.swaps[name]!) : undefined),
    findInstance: (layer: string) => (node.layers?.[layer] ? handle(node.layers[layer]!) : { type: 'ERROR' }),
  };
  const figma = {
    selectedInstance: instance,
    batch: node.batch,
    helpers: { react: { renderProp } },
    code: (parts: TemplateStringsArray, ...values: unknown[]) => parts.reduce((out, p, i) => out + p + (i < values.length && values[i] != null ? String(values[i]) : ''), ''),
  };
  const body = node.template.replace(/^import figma from 'figma'$/m, '').replace(/^export default /m, 'return ');
  return new Function('figma', body)(figma);
}

const tpl = (name: string) => files.get(`${DIR}/${name}`)!;
const glyph = (name: string): Fake => ({ template: tpl('glyphs.figma.batch.ts'), batch: { name } });
const icon = (name: string, props: Record<string, string> = { Size: 'md', Tone: 'inherit' }): Fake => ({ template: tpl('icon.figma.ts'), props, swaps: { Name: glyph(name) } });
const button = (props: Record<string, string | boolean>, layers: Record<string, Fake> = {}): Fake => ({
  template: tpl('button.figma.ts'),
  props: { Emphasis: 'primary', Size: 'md', State: 'rest', Label: 'Save', 'Icon leading': false, 'Icon trailing': false, ...props },
  layers,
});

test('a default Button shows only its label', () => {
  assert.equal(run(button({})).example, '<Button label="Save" />');
});

test('variants, a nested icon, and a state become props, defaults left out', () => {
  const out = run(button({ Emphasis: 'secondary', Size: 'lg', State: 'disabled', 'Icon leading': true }, { 'icon-leading': icon('plus') }));
  assert.equal(out.example, '<Button emphasis="secondary" size="lg" label="Save" iconLeading="plus" disabled />');
});

test('a hidden icon part is left out even though its layer is there', () => {
  assert.equal(run(button({ 'Icon trailing': false }, { 'icon-trailing': icon('chevron-down') })).example, '<Button label="Save" />');
});

test('loading shows the loading label from the spec, which Figma has no field for', () => {
  assert.equal(run(button({ State: 'loading' })).example, '<Button label="Save" loading loadingLabel="Saving" />');
});

test('an Icon reads its glyph from the swap, and a glyph alone is an Icon with its name', () => {
  assert.equal(run(icon('settings', { Size: 'sm', Tone: 'muted' })).example, '<Icon name="settings" size="sm" tone="muted" />');
  assert.equal(run(glyph('x')).example, '<Icon name="x" />');
});

test('every component and glyph is linked once figma.config.json lists its node', () => {
  const used = [...new Set([...files].filter(([p]) => p.startsWith(DIR)).flatMap(([, t]) => placeholdersIn(t)))];
  assert.ok(used.includes('<figma:component/button>') && used.includes('<figma:glyph/plus>'));
  const links = Object.fromEntries(used.map((p, i) => [p.slice(7, -1), `17:${i}`]));
  const config = codeConnectConfig({ fileName: 'Datum', fileKey: 'KEY', links });
  assert.deepEqual(unlinked(files, config), []);
  assert.match(config, /"<figma:component\/button>": "https:\/\/www\.figma\.com\/design\/KEY\/Datum\?node-id=17-\d+"/);
  const partial = codeConnectConfig({ fileName: 'Datum', fileKey: 'KEY', links: { 'component/button': '17:1' } });
  assert.match(unlinked(files, partial)[0]!.expected, /<figma:component\/icon>/);
  assert.match(unlinked(files, undefined)[0]!.fix, /figma sync/);
});
