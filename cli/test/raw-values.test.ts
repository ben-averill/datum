import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { rawValues } from '../src/lib/raw-values.ts';
import type { TokenValue } from '../src/lib/raw-values.ts';
import { checkRawValues } from '../../generators/react/index.ts';
import { tokensFor, validateSpecs } from '../src/stages/validate-specs.ts';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { glyphsOf, validateIcons } from '../src/stages/validate-icons.ts';
import { buildIcons } from '../src/stages/build-icons.ts';
import { buildReact, tokenValues } from '../src/stages/generate-react.ts';
import { REPO } from './helpers.ts';

const TOKENS: TokenValue[] = [
  { path: 'palette.blue.600', type: 'color', tier: 'primitive', value: 'oklch(0.52 0.17 256)' },
  { path: 'color.action.primary.background', type: 'color', tier: 'semantic', value: 'oklch(0.52 0.17 256)' },
  { path: 'color.action.primary.foreground', type: 'color', tier: 'semantic', value: '#ffffff' },
  { path: 'color.border.default', type: 'color', tier: 'semantic', value: '#d4d4d8' },
  { path: 'dimension.size.8', type: 'dimension', tier: 'primitive', value: '8px' },
  { path: 'space.sm', type: 'dimension', tier: 'semantic', value: '8px' },
  { path: 'space.md', type: 'dimension', tier: 'semantic', value: '12px' },
  { path: 'radius.md', type: 'dimension', tier: 'semantic', value: '6px' },
  { path: 'control.sm.height', type: 'dimension', tier: 'shared', value: '32px' },
  { path: 'border.width.default', type: 'dimension', tier: 'semantic', value: '1px' },
  { path: 'font.weight.medium', type: 'fontWeight', tier: 'primitive', value: '500' },
  { path: 'typography.label.md', type: 'typography', tier: 'semantic', value: '500 16px/1.5 system-ui' },
];

const found = (css: string, tokens?: TokenValue[]) => rawValues(css, tokens).map((r) => [r.line, r.raw, ...(r.use ? [r.use] : [])]);

test('a color, a length, or a font written by hand is found, wherever Datum has tokens for it', () => {
  const css = [
    '.a { color: #fff; background: rgb(0 0 0 / 50%); border: 1px solid red; }',
    '.b { padding-inline: 8px; gap: 0.5rem; border-radius: 6px; block-size: 32px; outline-offset: 2px; }',
    '.c { font-weight: 500; font-family: Arial, sans-serif; font: 600 14px/1.4 serif; line-height: 1.5; }',
    '.d { margin: var(--space-sm, 10px); }',
  ].join('\n');
  assert.deepEqual(found(css), [
    [1, '#fff'], [1, 'rgb(0 0 0 / 50%)'], [1, 'red'], [1, '1px'],
    [2, '8px'], [2, '0.5rem'], [2, '6px'], [2, '32px'], [2, '2px'],
    [3, '500'], [3, 'Arial sans-serif'], [3, '600 14px/1.4 serif'], [3, '1.5'],
    [4, '10px'],
  ]);
});

test('mechanics, tokens, and values Datum has no tokens for are not raw', () => {
  const css = [
    '/* color: #fff; padding: 8px */',
    '.a { margin: 0; padding: 0 auto; inset: 0; inline-size: 100%; max-block-size: 50vh; opacity: 0.5; flex: 1 1 auto; }',
    '.b { color: currentColor; background: transparent; border-style: solid; font: inherit; line-height: normal; }',
    '.c { padding-inline: var(--control-md-padding-inline); gap: calc(-1 * var(--space-sm)); transform: rotate(1turn) scaleX(-1); }',
    '.d { animation: datum-button-spin 1s linear infinite; transition: color 150ms ease; z-index: 1; box-shadow: 0 1px 2px var(--color-border-default); }',
    '@container datum-card (min-width: 32rem) {',
    '@media (max-width: 560px) { .e { display: none; } }',
  ].join('\n');
  assert.deepEqual(found(css), []);
});

test('each raw value names the token a spec may bind that has its value, preferring one that suits the property', () => {
  const css = ['.a { padding-inline: 8px; }', '.a { border-radius: 0.375rem; }', '.a { background-color: oklch(0.52 0.17 256); }', '.a { color: #fff; }', '.a { block-size: 32px; }', '.a { border: 1px solid var(--color-border-default); }'].join('\n');
  assert.deepEqual(found(css, TOKENS), [
    [1, '8px', '8px is space.sm (var(--space-sm))'],
    [2, '0.375rem', '0.375rem is radius.md (var(--radius-md))'],
    [3, 'oklch(0.52 0.17 256)', 'oklch(0.52 0.17 256) is color.action.primary.background (var(--color-action-primary-background))'],
    [4, '#fff', '#fff is color.action.primary.foreground (var(--color-action-primary-foreground))'],
    [5, '32px', '32px is control.sm.height (var(--control-sm-height))'],
    [6, '1px', '1px is border.width.default (var(--border-width-default))'],
  ]);
});

test('a raw value no token has names the nearest token that suits the property', () => {
  assert.deepEqual(found('.a { gap: 9px; }', TOKENS), [[1, '9px', 'no token is 9px; the nearest that suits it is space.sm (var(--space-sm)), 8px']]);
  assert.deepEqual(found('.a { color: #fefefe; }', TOKENS), [[1, '#fefefe', 'no token is #fefefe; the nearest that suits it is color.action.primary.foreground (var(--color-action-primary-foreground)), #ffffff']]);
  // Only primitives carry font weights, so the primitive is named.
  assert.deepEqual(found('.a { font-weight: 500; }', TOKENS), [[1, '500', '500 is font.weight.medium (var(--font-weight-medium))']]);
  assert.deepEqual(found('.a { font: 600 14px/1.4 serif; }', TOKENS), [[1, '600 14px/1.4 serif', '600 14px/1.4 serif is raw; use a token, such as typography.label.md']]);
});

test('the generator refuses a component stylesheet with a raw value, naming the line and the token', () => {
  const button = { name: 'button' } as never;
  assert.throws(
    () => checkRawValues(button, 'src/button/button.css', '.datum-button {\n  display: flex;\n  padding-block: 8px;\n}', TOKENS),
    /the button stylesheet \(src\/button\/button\.css\) writes values by hand where a token belongs.*line 3, padding-block: 8px, where 8px is space\.sm \(var\(--space-sm\)\); bind the token in specs\/button\/button\.spec\.yaml/,
  );
  assert.doesNotThrow(() => checkRawValues(button, 'src/button/button.css', '.datum-button {\n  padding-block: var(--space-sm);\n}', TOKENS));
});

const cssFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (['node_modules', 'storybook-static', '.generated'].includes(e.name)) return [];
    const path = join(dir, e.name);
    return e.isDirectory() ? cssFiles(path) : e.name.endsWith('.css') ? [path] : [];
  });

test('every generated component stylesheet takes its values from tokens', async () => {
  const icons = validateIcons(REPO);
  const tokens = tokensFor(REPO, await validateTokens(REPO));
  const specs = validateSpecs(REPO, tokens, glyphsOf(icons)).specs.map((s) => s.data);
  const generated = [...buildReact(specs, buildIcons(icons.set!), tokens!.steps, tokenValues(tokens)).files].filter(([path]) => path.endsWith('.css'));
  assert.ok(generated.length >= 3);
  for (const [file, css] of generated) assert.deepEqual(rawValues(css), [], file);
});

test('Storybook stylesheets write no color by hand, so they follow brand and theme', () => {
  const storybook = cssFiles(join(REPO, 'storybook')).map((f) => [relative(REPO, f), readFileSync(f, 'utf8')] as const);
  assert.ok(storybook.length >= 3);
  // Their layout widths are the docs' own, not component values, so only colors are checked here (ADR 025).
  for (const [file, css] of storybook) assert.deepEqual(rawValues(css).filter((r) => r.type === 'color'), [], file);
});
