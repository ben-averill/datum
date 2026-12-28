// Published agent skills (ADR 040): the Agent Skills front matter, and every name a skill writes, checked against
// the system; the references ds generate writes; and the links from llms.txt and the manifest.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPO, withSampleSpecs } from './helpers.ts';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { tokensFor, validateSpecs } from '../src/stages/validate-specs.ts';
import { glyphsOf, validateIcons } from '../src/stages/validate-icons.ts';
import { validateSkills } from '../src/stages/validate-skills.ts';
import { relink, skillNames } from '../src/lib/skills.ts';

async function check(body: string, front = 'name: try-it\ndescription: Try a skill. Use when testing.') {
  const dir = withSampleSpecs();
  cpSync(join(REPO, 'icons'), join(dir, 'icons'), { recursive: true });
  mkdirSync(join(dir, 'skills/try-it'), { recursive: true });
  writeFileSync(join(dir, 'skills/try-it/SKILL.md'), `---\n${front}\n---\n\n${body}\n`);
  const tokens = await validateTokens(dir);
  const specTokens = tokensFor(dir, tokens);
  const icons = validateIcons(dir);
  const specs = validateSpecs(dir, specTokens, glyphsOf(icons));
  return validateSkills(dir, specs.specs.map((s) => s.data), specTokens, glyphsOf(icons)).issues;
}
const fields = (issues: Array<{ field: string }>) => issues.map((i) => i.field);

test('a skill that names only what exists passes', async () => {
  assert.deepEqual(await check('Use `<Button emphasis="secondary" iconLeading="plus" label="Add" loading onPress={add} />` on `color.surface.default`, styled with `var(--space-md)` and `var(--typography-body-md-letter-spacing)`.'), []);
});

test('the front matter follows the Agent Skills rules', async () => {
  assert.deepEqual(fields(await check('Body.', 'name: other-name\ndescription: Something.')), ['name'], 'the name matches the folder');
  assert.deepEqual(fields(await check('Body.', 'name: Try_It\ndescription: Something.')), ['name'], 'lowercase, digits, and hyphens');
  assert.deepEqual(fields(await check('Body.', `name: try-it\ndescription: ${'x'.repeat(1025)}`)), ['description'], 'at most 1,024 characters');
  assert.deepEqual(fields(await check('Body.', 'name: try-it\ndescription: Something.\nversion: 1')), ['version'], 'only the format\'s fields');
});

test('a component, prop, value, or glyph the system lacks fails', async () => {
  assert.deepEqual(fields(await check('`<Dialog />`')), ['Dialog']);
  assert.deepEqual(fields(await check('`<Button tone="loud" label="Go" />`')), ['Button.tone']);
  assert.deepEqual(fields(await check('`<Button emphasis="danger" label="Go" />`')), ['Button.emphasis']);
  assert.deepEqual(fields(await check('`<Button icon-leading="plus" label="Go" />`')), ['Button.icon-leading'], 'props are written as React writes them');
  assert.deepEqual(fields(await check('```tsx\n<Button iconLeading="no-such-glyph" label="Go" />\n```')), ['Button.iconLeading'], 'fenced code is checked too');
  assert.deepEqual(fields(await check('`<Button disabled="true" label="Go" />`')), ['Button.disabled'], 'a boolean is not a string');
});

test('a token, CSS variable, link, or command the system lacks fails', async () => {
  assert.deepEqual(fields(await check('`color.brand.hue`')), ['color.brand.hue']);
  assert.deepEqual(fields(await check('`var(--color-palette-blue-500)`')), ['--color-palette-blue-500'], 'primitives are not bindable');
  assert.deepEqual(fields(await check('[the docs](references/nothing.md)')), ['references/nothing.md'], 'only references ds generate writes');
  assert.deepEqual(fields(await check('[a file](notes.md)')), ['notes.md'], 'other links exist in the skill folder');
  assert.deepEqual(fields(await check('[outside](../../AGENTS.md)')), ['../../AGENTS.md'], 'an installed skill has nothing outside its folder');
  assert.deepEqual(fields(await check('Run `npm run no-such-script`.')), ['npm run no-such-script']);
  const issue = (await check('`<Button emphasis="danger" label="Go" />`'))[0]!;
  assert.equal(issue.file, 'skills/try-it/SKILL.md');
  assert.equal(issue.line, 6, 'each error names its line');
});

test('copied references link each other locally and the repository otherwise', () => {
  const copied = new Map([['packages/manifest/manifest.json', 'manifest.json']]);
  const out = relink('[m](../manifest/manifest.json) [s](../../specs/button/button.spec.yaml#props) [w](https://example.com)', 'packages/docs/button.md', copied, 'https://github.com/o/r');
  assert.equal(out, '[m](manifest.json) [s](https://github.com/o/r/blob/main/specs/button/button.spec.yaml#props) [w](https://example.com)');
});

test("the repository's skills are current, listed in llms.txt and the manifest, and carry their references", () => {
  const manifest = JSON.parse(readFileSync(join(REPO, 'packages/manifest/manifest.json'), 'utf8')) as { skills: Array<{ name: string; link: string }> };
  const llms = readFileSync(join(REPO, 'llms.txt'), 'utf8');
  assert.deepEqual(manifest.skills.map((s) => s.name), skillNames(REPO));
  for (const name of skillNames(REPO)) {
    assert.match(llms, new RegExp(`\\[${name}\\]\\(skills/${name}/SKILL\\.md\\)`));
    const skill = readFileSync(join(REPO, 'skills', name, 'SKILL.md'), 'utf8');
    for (const [, ref] of skill.matchAll(/\]\(references\/([^)]+)\)/g)) readFileSync(join(REPO, 'skills', name, 'references', ref!), 'utf8');
  }
});
