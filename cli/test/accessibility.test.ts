import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSpecs } from '../src/stages/validate-specs.ts';
import { withSampleSpecs, edit } from './helpers.ts';

const BUTTON = 'specs/button/button.spec.yaml';
const ICON = 'specs/icon/icon.spec.yaml';

const withSamples = withSampleSpecs;
const errors = (dir: string) => validateSpecs(dir).issues.filter((i) => i.severity === 'error');
const find = (dir: string, field: string) => {
  const all = errors(dir);
  const hit = all.find((i) => i.field === field);
  assert.ok(hit, `no error on ${field}: ${JSON.stringify(all, null, 2)}`);
  return hit;
};

test('every spec states its behavior and accessibility', () => {
  const dir = withSamples();
  edit(dir, ICON, /\nbehavior:[\s\S]*$/, '\n');
  const fields = errors(dir).map((i) => i.fix);
  assert.ok(fields.some((f) => /add "behavior"/.test(f)), fields.join('; '));
  assert.ok(fields.some((f) => /add "accessibility"/.test(f)), fields.join('; '));
});

test('pattern, role, and keys come from closed lists', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '  pattern: button', '  pattern: react-aria-button');
  edit(dir, BUTTON, '  role: button', '  role: clickable');
  edit(dir, BUTTON, '    - keys: [Enter, Space]', '    - keys: [Return]');
  assert.match(find(dir, 'behavior.pattern').expected, /"button"/);
  assert.match(find(dir, 'accessibility.role').expected, /"button"/);
  assert.match(find(dir, 'accessibility.keyboard[0].keys[0]').expected, /"Enter"/);
});

test('the name is a string prop, required on an interactive component', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '    description: The text naming the action.\n    required: true', '    description: The text naming the action.\n    default: null');
  assert.match(find(dir, 'accessibility.name').expected, /a required prop, since a button must always have a name/);
});

test('a name must name a string prop', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '  name: label', '  name: emphasis');
  assert.match(find(dir, 'accessibility.name').expected, /but emphasis is an enum/);
});

test('a role with semantics needs a name, and role none takes none', () => {
  const dir = withSamples();
  edit(dir, ICON, '  name: label\n', '');
  assert.match(find(dir, 'accessibility').expected, /role img needs an accessible name/);
  const dir2 = withSamples();
  edit(dir2, ICON, '  role: img', '  role: none');
  assert.match(find(dir2, 'accessibility.name').expected, /role none adds no semantics/);
});

test('an optional name makes a non-interactive component decorative, which is valid', () => {
  assert.deepEqual(errors(withSamples()), []);
});

test('keys fire declared events, and blocked-by names the spec\'s states', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '      fires: press', '      fires: activate');
  edit(dir, BUTTON, '      blocked-by: [disabled, loading]', '      blocked-by: [disabled, pressed, loading]');
  edit(dir, BUTTON, 'states: [hover, pressed, focus-visible', 'states: [hover, focus-visible');
  assert.match(find(dir, 'accessibility.keyboard[0].fires').expected, /an event in behavior.events \(press\)/);
  assert.match(find(dir, 'behavior.events.press.blocked-by[1]').fix, /add pressed to states/);
});

test('an interactive component needs a focus rule', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '  focus:\n    tab-stop: true\n    disabled: skipped\n', '');
  assert.match(find(dir, 'accessibility').fix, /add focus: \{ tab-stop: true \}/);
});

test('a tab stop needs the focus-visible state with a focus ring bound', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '        focus-ring-width: focus.ring.width\n', '');
  assert.match(find(dir, 'tokens.states').expected, /focus-ring-color and focus-ring-width/);
  const dir2 = withSamples();
  edit(dir2, BUTTON, 'states: [hover, pressed, focus-visible, loading', 'states: [hover, pressed, loading');
  assert.match(find(dir2, 'states').fix, /add focus-visible to states/);
});

test('a disabled interactive component says whether it keeps focus', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '    disabled: skipped\n', '');
  assert.match(find(dir, 'accessibility.focus').fix, /disabled: focusable .* or disabled: skipped/);
});

test('a non-interactive component has no keys, events, or tab stop', () => {
  const dir = withSamples();
  edit(dir, ICON, 'behavior:\n  pattern: none\n', 'behavior:\n  pattern: none\n  events:\n    press:\n      description: Pressed.\n');
  edit(dir, ICON, '  name: label\n', '  name: label\n  keyboard:\n    - keys: [Enter]\n      fires: press\n  focus:\n    tab-stop: true\n');
  for (const f of ['behavior.events', 'accessibility.keyboard', 'accessibility.focus.tab-stop']) assert.match(find(dir, f).expected, /pattern none has no interaction/);
});

test('every state a prop turns on is announced, and only those', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '    loading: aria-busy\n', '    hover: aria-pressed\n');
  assert.match(find(dir, 'accessibility.states').fix, /add loading: <attribute>/);
  assert.match(find(dir, 'accessibility.states.hover').fix, /interaction states such as hover are not announced/);
});

test('contrast minimums cannot go below WCAG AA', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '    text: 4.5', '    text: 3');
  const issue = find(dir, 'accessibility.contrast.text');
  assert.match(issue.expected, /at least 4.5/);
});

test('a pattern lists every key it activates on', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '    - keys: [Enter, Space]', '    - keys: [Enter]');
  assert.match(find(dir, 'accessibility.keyboard').expected, /Enter and Space among the keys, since the button pattern activates on each, but Space is missing/);
});

test('required-with names a boolean prop', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '    description: The text naming the action.\n    required: true', '    description: The text naming the action.\n    required: true\n  note:\n    type: string\n    description: A note.\n    default: null\n    required-with: label');
  assert.match(find(dir, 'props.note.required-with').expected, /a boolean prop of button, since note must be set whenever it is true, but label is a string/);
});

test('required-with keeps a null default and names another prop', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '    description: The text naming the action.\n    required: true', '    description: The text naming the action.\n    required: true\n  note:\n    type: string\n    description: A note.\n    default: Hi\n    required-with: disabled');
  assert.match(find(dir, 'props.note.required-with').expected, /default: null and another prop, since note is unset until disabled is true/);
});
