import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSpecs, tokensFor } from '../src/stages/validate-specs.ts';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { glyphsOf, validateIcons } from '../src/stages/validate-icons.ts';
import { REPO, withSampleSpecs, edit } from './helpers.ts';

const BUTTON = 'specs/button/button.spec.yaml';
const ICON = 'specs/icon/icon.spec.yaml';
const glyphs = glyphsOf(validateIcons(REPO))!;
const errors = (dir: string) => validateSpecs(dir, undefined, glyphs).issues.filter((i) => i.severity === 'error');
const only = (dir: string) => {
  const issues = errors(dir);
  assert.equal(issues.length, 1, JSON.stringify(issues));
  return issues[0]!;
};

test('a glyph name passed to a child as a literal must be in the icon set', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, '      name: "{icon-trailing}"', '      name: chevron-right');
  edit(dir, BUTTON, '    when: icon-trailing\n', '');
  assert.deepEqual(errors(dir), []);

  edit(dir, BUTTON, '      name: chevron-right', '      name: chevron-rihgt');
  const issue = only(dir);
  assert.equal(issue.field, 'anatomy.icon-trailing.props.name');
  assert.match(issue.expected, /a glyph in icons\/icons\.yaml, but chevron-rihgt is not one/);
  assert.match(issue.fix, /such as chevron-right/);
  assert.ok(issue.line);
});

test('a Lucide glyph missing from the set names the command that adds it', () => {
  const dir = withSampleSpecs();
  edit(dir, ICON, '    required: true', '    default: anchor');
  const issue = only(dir);
  assert.equal(issue.file, ICON);
  assert.equal(issue.field, 'props.name.default');
  assert.match(issue.fix, /npm run ds -- icon add anchor/);
});

test('a glyph name passed on as a prop must come from an icon prop', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, '  icon-leading:\n    type: icon', '  icon-leading:\n    type: string');
  const issue = only(dir);
  assert.equal(issue.field, 'anatomy.icon-leading.props.name');
  assert.match(issue.expected, /an icon for icon\.name, but button\.icon-leading is a string/);
});

test('without the icon set, glyph names are not checked', () => {
  const dir = withSampleSpecs();
  edit(dir, ICON, '    required: true', '    default: no-such-glyph');
  assert.deepEqual(validateSpecs(dir).issues, []);
  assert.equal(only(dir).field, 'props.name.default');
});

test('the Icon spec passes every check and follows the part around it unless a tone is set', async () => {
  const result = validateSpecs(REPO, tokensFor(REPO, await validateTokens(REPO)), glyphs);
  assert.deepEqual(result.issues.filter((i) => i.file.startsWith('specs/icon/')), []);
  const t = result.tables.get('icon')!;
  assert.deepEqual(t.dimensions, [{ prop: 'size', values: ['sm', 'md', 'lg'] }, { prop: 'tone', values: ['inherit', 'default', 'muted'] }]);
  assert.equal(t.rows.length, 9);
  const fg = (tone: string) => t.rows.find((r) => r.props.tone === tone && r.props.size === 'md')!.parts.glyph!.bindings.foreground?.token;
  assert.deepEqual([fg('inherit'), fg('default'), fg('muted')], [undefined, 'color.icon.default', 'color.icon.muted']);
  for (const r of t.rows) assert.deepEqual(r.parts.glyph!.bindings['stroke-width'], { token: 'icon.stroke-width', from: 'base' });
});
