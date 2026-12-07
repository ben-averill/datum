import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateSpecs } from '../src/stages/validate-specs.ts';
import { specsUsing } from '../src/lib/tokens/shared-tier.ts';
import { REPO, fixture, edit } from './helpers.ts';

const SAMPLES = join(REPO, 'cli/test/fixtures/specs');
const FILE = 'specs/button/button.spec.yaml';

/** A project copy with the sample Button and Icon specs in specs/. */
function withSample(): string {
  const dir = fixture();
  cpSync(SAMPLES, join(dir, 'specs'), { recursive: true });
  return dir;
}
const errors = (dir: string) => validateSpecs(dir).issues.filter((i) => i.severity === 'error');

test('the real repo specs validate with no errors', () => {
  assert.deepEqual(errors(REPO), []);
});

test('the sample specs, using every section, are valid', () => {
  const dir = withSample();
  const result = validateSpecs(dir);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.specs.map((s) => s.data.name), ['button', 'icon']);
});

test('a part name that is not lowercase-hyphenated is named, with the rule and a fix', () => {
  const dir = withSample();
  edit(dir, FILE, '  container:\n    description: The pressable', '  Container:\n    description: The pressable');
  const [issue] = errors(dir);
  assert.equal(issue?.field, 'anatomy.Container');
  assert.match(issue?.expected ?? '', /lowercase/);
  assert.match(issue?.fix ?? '', /rename "Container"/);
  assert.ok(issue?.line, 'points at a line');
});

test('an unknown binding property lists the allowed properties', () => {
  const dir = withSample();
  edit(dir, FILE, '      gap: control.{size}.gap', '      spacing: control.{size}.gap');
  const [issue] = errors(dir);
  assert.equal(issue?.field, 'tokens.base.container.spacing');
  assert.match(issue?.expected ?? '', /padding-inline.*gap/);
  assert.match(issue?.fix ?? '', /remove or rename "spacing"/);
});

test('a token reference with a malformed placeholder is rejected', () => {
  const dir = withSample();
  edit(dir, FILE, 'background: color.action.{emphasis}.background\n', 'background: color.action.{Emphasis}.background\n');
  const [issue] = errors(dir);
  assert.equal(issue?.field, 'tokens.base.container.background');
  assert.match(issue?.expected ?? '', /\{prop\}/);
});

test('a token reference with braces around the whole path is rejected', () => {
  const dir = withSample();
  edit(dir, FILE, 'focus-ring-color: color.focus.ring', 'focus-ring-color: "{color.focus.ring}"');
  assert.equal(errors(dir)[0]?.field, 'tokens.states.focus-visible.container.focus-ring-color');
});

test('a state outside the fixed set is rejected wherever it appears', () => {
  const dir = withSample();
  edit(dir, FILE, 'states: [hover, pressed', 'states: [hovered, pressed');
  edit(dir, FILE, '    state: loading', '    state: busy');
  const fields = errors(dir).map((i) => i.field);
  assert.ok(fields.includes('states[0]'), fields.join(', '));
  assert.ok(fields.includes('props.loading.state'), fields.join(', '));
});

test('an enum prop needs values, and only an enum prop has them', () => {
  const dir = withSample();
  edit(dir, FILE, '    values: [sm, md, lg]\n', '');
  edit(dir, FILE, '    description: The text naming the action.\n', '    description: The text naming the action.\n    values: [a, b]\n');
  const issues = errors(dir);
  assert.ok(issues.some((i) => i.field === 'props.size.values' && /add "values"/.test(i.fix)), JSON.stringify(issues));
  assert.ok(issues.some((i) => i.field === 'props.label' && /no values field/.test(i.expected)), JSON.stringify(issues));
});

test('only a boolean prop turns on a state', () => {
  const dir = withSample();
  edit(dir, FILE, '    default: md\n', '    default: md\n    state: hover\n');
  assert.ok(errors(dir).some((i) => i.field === 'props.size' && /only a boolean prop/.test(i.expected)));
});

test('a prop needs a default unless it is required, and a required prop has none', () => {
  const dir = withSample();
  edit(dir, FILE, '    default: primary\n', '');
  edit(dir, FILE, '    required: true\n', '    required: true\n    default: Save\n');
  const issues = errors(dir);
  assert.ok(issues.some((i) => i.field === 'props.emphasis.default'), JSON.stringify(issues));
  assert.ok(issues.some((i) => i.field === 'props.label' && /no default on a required prop/.test(i.expected)), JSON.stringify(issues));
});

test('an enum default must be a valid name and a boolean default a boolean', () => {
  const dir = withSample();
  edit(dir, FILE, '    default: md\n', '    default: Medium\n');
  edit(dir, FILE, '    default: false\n    state: disabled', '    default: "no"\n    state: disabled');
  const fields = errors(dir).map((i) => i.field);
  assert.ok(fields.includes('props.size.default'), fields.join(', '));
  assert.ok(fields.includes('props.disabled.default'), fields.join(', '));
});

test('the schema version is checked', () => {
  const dir = withSample();
  edit(dir, FILE, 'schema: 1', 'schema: 2');
  const [issue] = errors(dir);
  assert.equal(issue?.field, 'schema');
  assert.match(issue?.fix ?? '', /set it to 1/);
});

test('the spec name must match its folder', () => {
  const dir = withSample();
  edit(dir, FILE, 'name: button', 'name: action-button');
  const [issue] = errors(dir);
  assert.equal(issue?.field, 'name');
  assert.match(issue?.fix ?? '', /set name to button/);
});

test('a spec outside its folder, or a folder without its spec, is reported with where it belongs', () => {
  const dir = fixture();
  mkdirSync(join(dir, 'specs/icon'), { recursive: true });
  writeFileSync(join(dir, 'specs/icon/spec.yaml'), 'schema: 1\n');
  writeFileSync(join(dir, 'specs/link.spec.yaml'), 'schema: 1\n');
  const issues = errors(dir);
  assert.ok(issues.some((i) => i.file === 'specs/icon' && /add specs\/icon\/icon\.spec\.yaml/.test(i.fix)), JSON.stringify(issues));
  assert.ok(issues.some((i) => i.file === 'specs/link.spec.yaml' && /specs\/link\/link\.spec\.yaml/.test(i.fix)), JSON.stringify(issues));
});

test('a spec using a group through a placeholder counts as a user of that group', () => {
  const dir = withSample();
  assert.deepEqual(specsUsing(dir, 'control'), [FILE]);
});
