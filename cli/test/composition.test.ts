import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSpecs } from '../src/stages/validate-specs.ts';
import { withSampleSpecs, edit } from './helpers.ts';

const BUTTON = 'specs/button/button.spec.yaml';
const ICON = 'specs/icon/icon.spec.yaml';

/** A project copy with the sample Button, which composes the sample Icon. */
const withSamples = withSampleSpecs;
const errors = (dir: string) => validateSpecs(dir).issues.filter((i) => i.severity === 'error');
const only = (dir: string) => {
  const all = errors(dir);
  assert.equal(all.length, 1, JSON.stringify(all, null, 2));
  return all[0]!;
};

test('a parent that binds tokens on a component part is told to pass a prop instead', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '    label:\n      typography:', '    icon-leading:\n      foreground: color.icon.default\n    label:\n      typography:');
  const issue = only(dir);
  assert.equal(issue.field, 'tokens.base.icon-leading');
  assert.match(issue.expected, /it is the icon component, which owns its own tokens/);
  assert.match(issue.fix, /pass icon a prop instead/);
  assert.ok(issue.line);
});

test('the same holds in every layer', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '        foreground: color.action.disabled.foreground', '        foreground: color.action.disabled.foreground\n      icon-trailing:\n        size: icon.size.sm');
  assert.equal(only(dir).field, 'tokens.states.disabled.icon-trailing');
});

test('a component part names an existing spec, and not its own', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '    component: icon\n    when: icon-leading', '    component: glyph\n    when: icon-leading');
  edit(dir, BUTTON, '    component: icon\n    when: icon-trailing', '    component: button\n    when: icon-trailing');
  const issues = errors(dir);
  assert.ok(issues.some((i) => i.field === 'anatomy.icon-leading.component' && /specs\/glyph\/glyph\.spec\.yaml/.test(i.expected)), JSON.stringify(issues));
  assert.ok(issues.some((i) => i.field === 'anatomy.icon-trailing.component' && /not this one/.test(i.expected)), JSON.stringify(issues));
});

test('a child that fails on its own is not reported again as missing', () => {
  const dir = withSamples();
  edit(dir, ICON, 'status: draft', 'status: final');
  const issues = errors(dir);
  assert.deepEqual(issues.map((i) => `${i.file} ${i.field}`), [`${ICON} status`]);
});

test('a passed prop must be one the child declares', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '      name: "{icon-leading}"\n', '      name: "{icon-leading}"\n      tone: muted\n');
  const issue = only(dir);
  assert.equal(issue.field, 'anatomy.icon-leading.props.tone');
  assert.match(issue.expected, /a prop of icon \(name, label, size\)/);
});

test('a literal must fit the child prop', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '      size: "{size}"\n  label:', '      size: xl\n  label:');
  const issue = only(dir);
  assert.equal(issue.field, 'anatomy.icon-leading.props.size');
  assert.match(issue.expected, /an enum of sm, md, lg/);
});

test('a placeholder names a parent prop of the same type whose values the child accepts', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '      name: "{icon-leading}"', '      name: "{icon}"');
  edit(dir, BUTTON, '      name: "{icon-trailing}"\n      size: "{size}"', '      name: "{disabled}"\n      size: "{emphasis}"');
  const issues = errors(dir);
  const by = (f: string) => issues.find((i) => i.field === f);
  assert.match(by('anatomy.icon-leading.props.name')?.expected ?? '', /\{icon\} to name a prop of button/);
  assert.match(by('anatomy.icon-trailing.props.name')?.expected ?? '', /an icon for icon.name, but button.disabled is a boolean/);
  assert.match(by('anatomy.icon-trailing.props.size')?.expected ?? '', /primary, secondary are not/);
});

test('a prop the child requires must be passed', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '      name: "{icon-leading}"\n', '');
  const issue = only(dir);
  assert.equal(issue.field, 'anatomy.icon-leading');
  assert.match(issue.expected, /name passed to icon, which requires it/);
});

test('an optional prop feeding a required child prop needs the part to be conditional on it', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '    when: icon-leading\n', '');
  const issue = only(dir);
  assert.equal(issue.field, 'anatomy.icon-leading.props.name');
  assert.match(issue.fix, /add when: icon-leading to anatomy.icon-leading/);
});

test('when names a parent prop that can be off', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '    when: icon-leading', '    when: size');
  edit(dir, BUTTON, '    when: icon-trailing', '    when: trailing');
  const issues = errors(dir);
  const fields = issues.map((i) => i.field);
  assert.ok(issues.some((i) => i.field === 'anatomy.icon-leading.when' && /defaults to "md"/.test(i.expected)), JSON.stringify(issues));
  assert.ok(issues.some((i) => i.field === 'anatomy.icon-trailing.when' && /a prop of button/.test(i.expected)), fields.join(', '));
});

test('props on a part need a component', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '    description: The visible text naming the action.\n', '    description: The visible text naming the action.\n    props:\n      size: sm\n');
  const issue = only(dir);
  assert.equal(issue.field, 'anatomy.label.component');
  assert.match(issue.fix, /add "component", or remove "props"/);
});

test('null is a default for optional enum, string, and number props, but not booleans', () => {
  const dir = withSamples();
  edit(dir, BUTTON, '    default: false\n    state: disabled', '    default: null\n    state: disabled');
  const issue = only(dir);
  assert.equal(issue.field, 'props.disabled.default');
  assert.match(issue.expected, /a boolean/);
});

test('a component may not contain itself through another', () => {
  const dir = withSamples();
  edit(dir, ICON, '    description: The symbol. It binds no color, so it takes the foreground of the part around it.\n', '    description: The symbol.\n  badge:\n    description: A button inside the icon.\n    component: button\n    props:\n      label: Go\n');
  const issue = only(dir);
  assert.equal(issue.field, 'anatomy');
  assert.match(issue.expected, /button contains icon contains button|icon contains button contains icon/);
});

test('the root part is always there and is not another component', () => {
  const dir = withSamples();
  edit(dir, ICON, /(anatomy:\n {2}[a-z-]+:\n)/, '$1    when: label\n');
  const issue = only(dir);
  assert.match(issue.field, /^anatomy\.[a-z-]+\.when$/);
  assert.match(issue.expected, /the first part is the root/);
});

test('a text part that shows an optional prop needs when', () => {
  const dir = withSamples();
  edit(dir, 'specs/card/card.spec.yaml', '    required: true\n', '    default: null\n');
  const issue = errors(dir).find((i) => i.field === 'anatomy.title');
  assert.match(issue?.fix ?? '', /add when: title, or make title required/);
});
