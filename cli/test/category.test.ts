import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { validateSpecs } from '../src/stages/validate-specs.ts';
import { generateNavigation, NAVIGATION_DATA } from '../src/stages/generate-navigation.ts';
import { buildNavigation } from '../../generators/navigation/index.ts';
import type { Navigation } from '../../generators/navigation/index.ts';
import { withSampleSpecs, edit } from './helpers.ts';

const BUTTON = 'specs/button/button.spec.yaml';
const CATEGORIES = 'specs/categories.yaml';
const errors = (dir: string) => validateSpecs(dir).issues.filter((i) => i.severity === 'error');

test('every spec names a category', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, 'category: actions\n', '');
  const [issue] = errors(dir);
  assert.equal(issue?.field, 'category');
  assert.match(issue?.fix ?? '', /add "category"/);
});

test('a category must be one listed in specs/categories.yaml', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, 'category: actions', 'category: buttons');
  const [issue] = errors(dir);
  assert.equal(issue?.file, BUTTON);
  assert.equal(issue?.field, 'category');
  assert.match(issue?.expected ?? '', /actions, forms, navigation, feedback, data-display, media, layout/);
  assert.match(issue?.fix ?? '', /add buttons to specs\/categories\.yaml/);
  assert.ok(issue?.line);
});

test('the category list is checked against its schema, and a broken list is reported once', () => {
  const dir = withSampleSpecs();
  edit(dir, CATEGORIES, '    title: Forms\n', '');
  const issues = errors(dir);
  assert.deepEqual(issues.map((i) => `${i.file} ${i.field}`), [`${CATEGORIES} categories[1].title`]);
});

test('category ids are unique', () => {
  const dir = withSampleSpecs();
  edit(dir, CATEGORIES, '  - id: forms', '  - id: actions');
  const [issue] = errors(dir);
  assert.equal(issue?.field, 'categories[1].id');
  assert.match(issue?.expected ?? '', /"actions" repeats/);
});

test('specs without a category list are told to add one', () => {
  const dir = withSampleSpecs();
  rmSync(join(dir, CATEGORIES));
  const issue = errors(dir).find((i) => i.file === CATEGORIES);
  assert.match(issue?.expected ?? '', /to exist/);
});

test('navigation keeps the category order, empty categories included, with a story title per component', () => {
  const nav = buildNavigation(
    [
      { id: 'forms', title: 'Forms', description: 'f' },
      { id: 'actions', title: 'Actions', description: 'a' },
    ],
    [
      { name: 'toggle', title: 'Toggle', category: 'actions', status: 'beta', description: 't' },
      { name: 'button', title: 'Button', category: 'actions', status: 'draft', description: 'b' },
    ] as never,
  );
  assert.deepEqual(nav.categories.map((c) => c.id), ['forms', 'actions']);
  assert.deepEqual(nav.categories[0]!.components, []);
  assert.deepEqual(nav.categories[1]!.components.map((c) => c.storyTitle), ['Components/Actions/Button', 'Components/Actions/Toggle']);
});

test('ds progress writes the navigation data from the valid specs', () => {
  const dir = withSampleSpecs();
  const { written } = generateNavigation(dir, validateSpecs(dir));
  assert.deepEqual(written, [NAVIGATION_DATA]);
  const nav = JSON.parse(readFileSync(join(dir, NAVIGATION_DATA), 'utf8')) as Navigation;
  const placed = nav.categories.flatMap((c) => c.components.map((s) => `${c.id}/${s.name}`));
  assert.deepEqual(placed, ['actions/button', 'data-display/card', 'media/icon']);
});

test('Icon sits under Components/Media, and Button still composes it by name', () => {
  const dir = withSampleSpecs();
  const result = validateSpecs(dir);
  assert.deepEqual(result.issues, []);
  generateNavigation(dir, result);
  const nav = JSON.parse(readFileSync(join(dir, NAVIGATION_DATA), 'utf8')) as Navigation;
  assert.equal(nav.categories.find((c) => c.id === 'media')?.components[0]?.storyTitle, 'Components/Media/Icon');
  const button = result.specs.find((s) => s.data.name === 'button')!.data;
  assert.deepEqual(Object.values(button.anatomy).flatMap((p) => (p.component ? [p.component] : [])), ['icon', 'icon']);
});

test('moving a component is a one-field change', () => {
  const dir = withSampleSpecs();
  edit(dir, BUTTON, 'category: actions', 'category: forms');
  generateNavigation(dir, validateSpecs(dir));
  const nav = JSON.parse(readFileSync(join(dir, NAVIGATION_DATA), 'utf8')) as Navigation;
  assert.equal(nav.categories.find((c) => c.id === 'forms')?.components[0]?.storyTitle, 'Components/Forms/Button');
});
