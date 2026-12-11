import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { physicalDeclarations } from '../src/lib/direction.ts';
import { componentCss } from '../../generators/react/css.ts';
import { validateSpecs, tokensFor } from '../src/stages/validate-specs.ts';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { glyphsOf, validateIcons } from '../src/stages/validate-icons.ts';
import { buildIcons } from '../src/stages/build-icons.ts';
import { buildReact } from '../src/stages/generate-react.ts';
import { REPO } from './helpers.ts';

const found = (css: string) => physicalDeclarations(css).map((p) => [p.line, p.declaration, p.use]);

test('a declaration that names a left or right side is found, with its logical replacement', () => {
  const css = [
    '.a { margin-left: 0; padding-right: var(--space-sm); }',
    '.b { border-left-color: red; left: 0; }',
    '.c { border-top-right-radius: 4px; text-align: right; float: left; }',
    '.d { padding: 0 8px 0 4px; border-radius: 4px 0; }',
  ].join('\n');
  assert.deepEqual(found(css), [
    [1, 'margin-left: 0', 'margin-inline-start'],
    [1, 'padding-right: var(--space-sm)', 'padding-inline-end'],
    [2, 'border-left-color: red', 'border-inline-start-color'],
    [2, 'left: 0', 'inset-inline-start'],
    [3, 'border-top-right-radius: 4px', 'border-start-end-radius'],
    [3, 'text-align: right', 'text-align: end'],
    [3, 'float: left', 'float: inline-start'],
    [4, 'padding: 0 8px 0 4px', 'padding-block and padding-inline'],
    [4, 'border-radius: 4px 0', 'border-start-start-radius, border-start-end-radius, border-end-end-radius, and border-end-start-radius'],
  ]);
});

test('logical, symmetric, and top or bottom declarations pass, and so do comments, selectors, and the mirror transform', () => {
  const css = [
    '/* margin-left: 0 in a comment */',
    '.a:first-of-type { margin-inline-start: 0; inset: 0; top: 0; text-align: start; }',
    '.b { margin: 0 8px 4px; padding: 4px 8px 4px 8px; border-radius: var(--radius-md); }',
    '.c { border-radius: 4px 4px 0 0; margin: calc(-1 * var(--x)) 0; }',
    '.d[data-mirror]:dir(rtl) { transform: scaleX(-1); }',
    '@media (prefers-reduced-motion: no-preference) { .e { border-bottom: 1px solid; } }',
  ].join('\n');
  assert.deepEqual(found(css), []);
});

test('the generator refuses a template stylesheet that names a left or right side', () => {
  const button = { name: 'button', anatomy: { container: {} }, tokens: { base: {} } } as never;
  assert.throws(() => componentCss(button, '/* test */', '.datum-button-spinner {\n  margin-left: 4px;\n}'), /the button stylesheet names a left or right side.*line 5, margin-left: 4px \(use margin-inline-start\)/);
});

const cssFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (['node_modules', 'storybook-static', '.generated'].includes(e.name)) return [];
    const path = join(dir, e.name);
    return e.isDirectory() ? cssFiles(path) : e.name.endsWith('.css') ? [path] : [];
  });

test('every generated component stylesheet and every Storybook stylesheet follows the reading direction', async () => {
  const icons = validateIcons(REPO);
  const specs = validateSpecs(REPO, tokensFor(REPO, await validateTokens(REPO)), glyphsOf(icons)).specs.map((s) => s.data);
  const generated = [...buildReact(specs, buildIcons(icons.set!), new Map()).files].filter(([path]) => path.endsWith('.css'));
  assert.ok(generated.length >= 3);
  const storybook = cssFiles(join(REPO, 'storybook')).map((f) => [relative(REPO, f), readFileSync(f, 'utf8')] as const);
  assert.ok(storybook.length >= 3);
  for (const [file, css] of [...generated, ...storybook]) assert.deepEqual(physicalDeclarations(css), [], file);
});
