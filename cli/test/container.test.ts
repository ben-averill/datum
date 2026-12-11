import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { tokensFor, validateSpecs } from '../src/stages/validate-specs.ts';
import { checkContainers, containerSteps } from '../src/lib/tokens/containers.ts';
import { componentCss, tokenRules } from '../../generators/react/css.ts';
import type { Spec } from '../src/lib/specs.ts';
import type { TokenRecord } from '../src/lib/tokens/style-dictionary.ts';
import { REPO, edit, withSampleSpecs } from './helpers.ts';

const CARD = 'specs/card/card.spec.yaml';
const card = (): Spec => parse(readFileSync(join(REPO, 'cli/test/fixtures', CARD), 'utf8')) as Spec;
const STEPS = new Map([['sm', '20rem'], ['md', '32rem'], ['lg', '48rem']]);

async function check(dir: string) {
  return validateSpecs(dir, tokensFor(dir, await validateTokens(dir)));
}
const errorsIn = (r: Awaited<ReturnType<typeof check>>, file = CARD) =>
  r.issues.filter((i) => i.file === file && i.severity === 'error').map((i) => `${i.field}: ${i.expected}`);

test('the container steps are tokens, written in rem, the same in every brand, theme, and density', async () => {
  const tokens = await validateTokens(REPO);
  assert.deepEqual(tokens.issues.filter((i) => i.severity === 'error'), []);
  assert.deepEqual([...containerSteps(tokens.permutations[0]!.tokens)], [['sm', '20rem'], ['md', '32rem'], ['lg', '48rem']]);
});

test('a container step that differs between permutations, or is not a dimension, is an error naming both values', () => {
  const step = (value: unknown, type = 'dimension'): TokenRecord => ({ path: 'container.md', name: 'container-md', type, value, original: value, file: 'tokens/density/compact.json' });
  const issues = checkContainers([
    { key: 'density-comfortable', tokens: [step({ value: 512, unit: 'px' })] },
    { key: 'density-compact', tokens: [step({ value: 480, unit: 'px' })] },
  ]);
  assert.equal(issues.length, 1);
  assert.match(issues[0]!.expected, /the same value in every brand, theme, and density.*32rem in density-comfortable and 30rem in density-compact/);
  assert.match(issues[0]!.fix, /define container\.md once in tokens\/semantic\/base\.json/);
  assert.match(checkContainers([{ key: 'a', tokens: [step('#fff', 'color')] }])[0]!.expected, /a dimension token/);
});

test('the sample Card, a fill component with container layers, is valid', async () => {
  const r = await check(withSampleSpecs());
  assert.deepEqual(errorsIn(r), []);
});

test('only a fill component may have container layers', async () => {
  const dir = withSampleSpecs();
  edit(dir, CARD, 'width: fill', 'width: hug');
  assert.deepEqual(errorsIn(await check(dir)), ["tokens.containers: width: fill, since only a component that takes its parent's width can respond to it, but card is hug"]);
});

test('a container step must be a container token, listed from the narrowest up', async () => {
  const unknown = withSampleSpecs();
  edit(unknown, CARD, '    lg:\n', '    xl:\n');
  assert.deepEqual(errorsIn(await check(unknown)), ['tokens.containers.xl: a container step, a token container.<step> (sm, md, lg)']);

  const reversed = withSampleSpecs();
  edit(reversed, CARD, /  containers:\n[\s\S]*?(?=behavior:)/, '  containers:\n    lg:\n      title:\n        typography: typography.heading.lg\n    md:\n      title:\n        typography: typography.heading.md\n');
  const errors = errorsIn(await check(reversed));
  assert.equal(errors.length, 1);
  assert.match(errors[0]!, /^tokens\.containers\.md: container steps from the narrowest up.*md \(32rem\) follows lg \(48rem\)/);
});

test('a container layer cannot bind the root, which is the container', async () => {
  const dir = withSampleSpecs();
  edit(dir, CARD, '    lg:\n', '    lg:\n      container:\n        radius: radius.md\n');
  assert.deepEqual(errorsIn(await check(dir)), ['tokens.containers.lg.container: bindings for parts inside container, since container is the container and a container cannot respond to its own width']);
});

test('the resolved table gains a container axis, each step keeping the narrower ones, and Button has none', async () => {
  const r = await check(withSampleSpecs());
  const t = r.tables.get('card')!;
  assert.deepEqual(t.containers, ['none', 'md', 'lg']);
  assert.deepEqual(t.rows.map((row) => row.container), ['none', 'md', 'lg']);
  const at = (step: string, part: string) => t.rows.find((row) => row.container === step)!.parts[part]!.bindings;
  assert.deepEqual(at('none', 'body')['padding-inline'], { token: 'space.md', from: 'base' });
  assert.deepEqual(at('lg', 'body')['padding-inline'], { token: 'space.xl', from: 'containers.md' });
  assert.deepEqual(at('lg', 'title').typography, { token: 'typography.heading.lg', from: 'containers.lg' });
  const button = r.tables.get('button')!;
  assert.equal(button.containers, undefined);
  assert.ok(button.rows.every((row) => !('container' in row)));
});

test('container rules come after sizes and before states, each step in an @container block at its width', () => {
  const spec = card();
  spec.tokens.states = { hover: { body: { gap: 'space.md' } } };
  const rules = tokenRules(spec).map((r) => r.container ?? (r.conditions || 'base'));
  assert.deepEqual(rules, ['base', 'base', 'base', 'md', 'md', 'lg', '[data-hovered]']);

  const css = componentCss(card(), '/* test */', '', STEPS);
  assert.match(css, /\.datum-card \{\n {4}container: datum-card \/ inline-size;\n {2}\}/);
  assert.match(css, /\/\* container\.md \*\/\n {2}@container datum-card \(min-width: 32rem\) \{\n {4}\.datum-card \.datum-card-body \{\n {6}padding-inline: var\(--space-xl\);/);
  assert.ok(css.indexOf('(min-width: 32rem)') < css.indexOf('(min-width: 48rem)'));
});

test('a component without container layers is not a container, and a missing step width is an error', () => {
  const spec = card();
  delete spec.tokens.containers;
  assert.doesNotMatch(componentCss(spec, '/* test */', ''), /container|@container/);
  assert.throws(() => componentCss(card(), '/* test */', ''), /needs the width of container\.md.*run it through ds generate/);
});
