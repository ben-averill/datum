// Glyph names in specs: a prop of type icon holds the name of a glyph in icons/icons.yaml. Wherever a spec
// writes a name out (an icon prop's default or example, or a literal passed to a child's icon prop), it must be in
// the set. A name passed on as {prop} needs no check here: composition requires the parent prop to be an
// icon prop too, so the name is checked where it is finally written, in a spec or by the generated code.

import type { Issue } from './issues.ts';
import type { LoadedYaml } from './yaml.ts';
import { pathToField } from './yaml.ts';
import type { Spec } from './specs.ts';
import { placeholderOf } from './specs.ts';
import { closest } from './closest.ts';
import { ICONS_FILE, lucide } from './icons.ts';

/**
 * @param specs every spec that passed the schema
 * @param glyphs the names in icons/icons.yaml
 */
export function checkGlyphs(specs: LoadedYaml<Spec>[], glyphs: string[]): Issue[] {
  const issues: Issue[] = [];
  const byName = new Map(specs.map((s) => [s.data.name, s.data]));
  const set = new Set(glyphs);

  for (const y of specs) {
    const check = (path: Array<string | number>, name: unknown) => {
      if (typeof name !== 'string' || set.has(name)) return;
      const fix =
        name in lucide().nodes
          ? `add it to the icon set with npm run ds -- icon add ${name}, or use a glyph already in it`
          : `use a glyph in the set, such as ${closest(name, set).join(', ')}, or add one with npm run ds -- icon add <name>`;
      issues.push({ severity: 'error', file: y.file, line: y.lineOf(path), field: pathToField(path), expected: `a glyph in ${ICONS_FILE}, but ${name} is not one`, fix });
    };

    for (const [prop, p] of Object.entries(y.data.props ?? {})) {
      if (p.type === 'icon' && p.default != null) check(['props', prop, 'default'], p.default);
      if (p.type === 'icon' && p.example !== undefined) check(['props', prop, 'example'], p.example);
    }
    for (const [part, a] of Object.entries(y.data.anatomy)) {
      const child = a.component ? byName.get(a.component) : undefined;
      for (const [cp, value] of Object.entries(a.props ?? {})) {
        if (child?.props?.[cp]?.type === 'icon' && placeholderOf(value) === undefined) check(['anatomy', part, 'props', cp], value);
      }
    }
  }
  return issues;
}
