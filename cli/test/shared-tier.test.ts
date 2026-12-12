import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { fixture } from './helpers.ts';

type Json = Record<string, any>;
const FIELD = 'control.$extensions.org.datum.shared';
const DENSITY = ['density/comfortable.json', 'density/compact.json'];
const shared = async (dir: string) => (await validateTokens(dir)).issues.filter((i) => i.field === FIELD);
function editJson(dir: string, file: string, change: (d: Json) => void): void {
  const path = join(dir, 'tokens', file);
  const doc = JSON.parse(readFileSync(path, 'utf8')) as Json;
  change(doc);
  writeFileSync(path, JSON.stringify(doc, null, 2));
}
function spec(dir: string, name: string, text: string): void {
  mkdirSync(join(dir, 'specs'), { recursive: true });
  writeFileSync(join(dir, 'specs', `${name}.yaml`), text);
}

test('every size of the control group has the same six properties in both densities', async () => {
  const r = await validateTokens(fixture());
  for (const p of r.permutations) {
    const names = p.tokens.filter((t) => t.path.startsWith('control.')).map((t) => t.path.slice('control.'.length)).sort();
    const props = ['font-size', 'gap', 'height', 'padding-block', 'padding-inline', 'radius'];
    assert.deepEqual(names, ['lg', 'md', 'sm'].flatMap((s) => props.map((q) => `${s}.${q}`)), p.key);
  }
});

test('a provisional group used by fewer than two specs is a warning that says why', async () => {
  const dir = fixture();
  const [none] = await shared(dir);
  assert.equal(none?.severity, 'warning');
  assert.equal(none?.file, 'tokens/density/comfortable.json');
  assert.match(none?.expected ?? '', /at least 2 component specs, but no spec uses control yet \(there is no specs\/ folder; specs arrive in M3\)\. It is provisional/);

  spec(dir, 'button', 'sizes:\n  md: control.md\n');
  spec(dir, 'badge', 'description: not a control, and no control tokens\n');
  const [one] = await shared(dir);
  assert.equal(one?.severity, 'warning');
  assert.match(one?.expected ?? '', /but only specs\/button\.yaml uses control\./);
});

test('once two specs use a provisional group, the warning asks to remove the flag', async () => {
  const dir = fixture();
  spec(dir, 'button', 'sizes:\n  md: control.md\n');
  spec(dir, 'input', 'height: "{control.sm.height}"\n');
  const [issue] = await shared(dir);
  assert.equal(issue?.severity, 'warning');
  assert.match(issue?.expected ?? '', /no "provisional" flag, because 2 specs use control now \(specs\/button\.yaml, specs\/input\.yaml\)/);

  for (const f of DENSITY) editJson(dir, f, (d) => { d.control.$extensions['org.datum.shared'] = {}; });
  assert.deepEqual(await shared(dir), []);
});

test('an admitted group used by fewer than two specs is an error', async () => {
  const dir = fixture();
  for (const f of DENSITY) editJson(dir, f, (d) => { d.control.$extensions['org.datum.shared'] = {}; });
  const [issue] = await shared(dir);
  assert.equal(issue?.severity, 'error');
  assert.match(issue?.fix ?? '', /reference control from a second component spec, or move its tokens into the spec/);
});

test('every file that defines a shared group carries the same marker, in a valid shape', async () => {
  const dir = fixture();
  editJson(dir, 'density/compact.json', (d) => { delete d.control.$extensions; });
  const [missing] = await shared(dir);
  assert.equal(missing?.severity, 'error');
  assert.equal(missing?.file, 'tokens/density/compact.json');
  assert.match(missing?.fix ?? '', /copy the org\.datum\.shared marker from tokens\/density\/comfortable\.json/);

  editJson(dir, 'density/compact.json', (d) => { d.control.$extensions = { 'org.datum.shared': { provisional: 'yes' } }; });
  const [shape] = await shared(dir);
  assert.equal(shape?.severity, 'error');
  assert.match(shape?.expected ?? '', /optional boolean "provisional"/);
});
