// The manifest and llms.txt (ADR 038): the real repo's files match their schema, every path they name exists, and
// the manifest holds what the brief asks of it, compactly.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { REPO } from './helpers.ts';
import type { Manifest } from '../../generators/manifest/types.ts';
import { LLMS_FILE, MANIFEST_FILE } from '../../generators/manifest/index.ts';

const manifest = JSON.parse(readFileSync(join(REPO, MANIFEST_FILE), 'utf8')) as Manifest;
const llms = readFileSync(join(REPO, LLMS_FILE), 'utf8');

test('the manifest matches schema/manifest.schema.json', () => {
  const schema = JSON.parse(readFileSync(join(REPO, 'schema/manifest.schema.json'), 'utf8'));
  const validate = new Ajv2020({ allErrors: true, strict: true }).compile(schema);
  assert.ok(validate(manifest), JSON.stringify(validate.errors, null, 2));
});

test('every path the manifest and llms.txt name exists', () => {
  const paths = [
    // The site link (ADR 043) is a URL, not a path in the repository.
    ...Object.values(manifest.links).filter((l) => l && !l.startsWith('https://')),
    ...manifest.components.flatMap((c) => [c.links.docs, c.links.data, c.links.table]),
    ...manifest.playbooks.map((p) => p.link.split('#')[0]!),
    ...[...llms.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]!),
  ];
  for (const p of new Set(paths)) assert.ok(existsSync(join(REPO, p)), `${p} exists`);
});

test('each playbook link names an anchor playbooks.md has', () => {
  const md = readFileSync(join(REPO, manifest.links.playbooks), 'utf8');
  for (const p of manifest.playbooks) assert.ok(md.includes(`<a id="${p.id}"></a>`), p.id);
});

test('the manifest lists each component with what the brief asks, and only the bindable tokens', () => {
  const button = manifest.components.find((c) => c.name === 'button')!;
  assert.ok(button.props.some((p) => p.name === 'emphasis' && /primary/.test(p.type)), 'props, with variants as enum types');
  assert.ok(button.states.includes('hover'), 'states');
  assert.ok(button.bindings.some((b) => b.target === 'container.background' && b.layers[0]!.from === 'base'), 'bindings by part property, in layer order');
  assert.equal(button.accessibility.role, 'button');
  assert.ok(button.usage.do.length > 0, 'usage guidance');
  assert.ok(manifest.tokens.every((t) => t.tier === 'semantic' || t.tier === 'shared'));
  for (const t of button.tokens) assert.ok(manifest.tokens.find((x) => x.path === t)?.boundBy.includes('button'), `${t} is bound by button`);
  assert.ok(llms.startsWith('# Datum\n\n> '), 'llms.txt opens with the name and a summary, as llmstxt.org asks');
});
