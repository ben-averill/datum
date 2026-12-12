// Code Connect templates (ADR 032): for each component with a Figma template, a template file that reads the
// selected instance's Figma properties and writes the React element it stands for, and one batch template for
// every glyph, so a swapped or nested icon resolves to its name. A spec prop maps by what it is in Figma:
// - an enum prop that is a variant dimension reads the variant, leaving out its default;
// - a boolean prop that is a state is true in that state's variants; a string prop required with it (such as a
//   loading label) shows its example there, since Figma has no field for it;
// - a string prop that is a text property reads the text;
// - an icon prop reads the glyph's name, from a swap property or from the nested Icon its part places.
// Props Figma has no counterpart for are left out, and the template names them. The Figma URL of each
// component is a placeholder, <figma:component/NAME> or <figma:glyph/NAME>, which figma.config.json
// substitutes; ds figma sync writes that file from the node ids in the file (ADR 032).

import type { Spec } from '../../cli/src/lib/specs.ts';
import type { ResolvedTable } from '../../cli/src/lib/expand.ts';
import type { PropertySpec } from './parts.ts';
import { title } from './parts.ts';
import { camel, pascal } from '../react/props.ts';

export const CODE_CONNECT_DIR = 'code-connect';
export const REACT_IMPORT = '@datum/react';
/** The placeholder figma.config.json replaces with the node's URL. */
export const placeholder = (kind: 'component' | 'glyph', name: string) => `<figma:${kind}/${name}>`;
/** Every placeholder a set of Code Connect files names. */
export const placeholdersIn = (text: string) => [...text.matchAll(/<figma:(component|glyph)\/[a-z0-9-]+>/g)].map((m) => m[0]);

interface Mapping {
  /** The React prop. */
  prop: string;
  /** Template code reading it from the instance. */
  expr: string;
}

const quote = (s: string) => `'${s.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
const objectOf = (entries: Array<[string, string]>) => `{ ${entries.map(([k, v]) => `${quote(k)}: ${v}`).join(', ')} }`;

/** How each spec prop reads from the Figma component, and the props Figma has no counterpart for. */
export function mappingsOf(spec: Spec, table: ResolvedTable, properties: PropertySpec[]): { mappings: Mapping[]; omitted: string[] } {
  const mappings: Mapping[] = [];
  const omitted: string[] = [];
  const props = spec.props ?? {};
  const states: readonly string[] = table.states;
  const named = (type: PropertySpec['type'], name: string) => properties.find((p) => p.type === type && p.name === name);
  for (const [name, p] of Object.entries(props)) {
    const prop = camel(name);
    const withState = p['required-with'] ? props[p['required-with']]?.state : undefined;
    if (p.type === 'enum' && table.dimensions.some((d) => d.prop === name)) {
      const values = (p.values ?? []).filter((v) => v !== p.default);
      mappings.push({ prop, expr: `instance.getEnum(${quote(title(name))}, ${objectOf(values.map((v) => [v, quote(v)]))})` });
    } else if (p.type === 'boolean' && p.state && states.includes(p.state)) {
      mappings.push({ prop, expr: `instance.getEnum('State', ${objectOf([[p.state, 'true']])})` });
    } else if (p.type === 'string' && withState && states.includes(withState)) {
      mappings.push({ prop, expr: `instance.getEnum('State', ${objectOf([[withState, quote(p.example ?? '')]])})` });
    } else if (p.type === 'string' && named('text', title(name))) {
      mappings.push({ prop, expr: `instance.getString(${quote(title(name))})` });
    } else if (p.type === 'icon') {
      const swap = properties.find((s) => s.type === 'swap');
      const part = Object.entries(spec.anatomy ?? {}).find(([, a]) => (a as { when?: string }).when === name && (a as { component?: string }).component);
      if (swap && !part) mappings.push({ prop, expr: `glyphOf(instance.getInstanceSwap(${quote(swap.name)}))` });
      else if (part && named('boolean', title(name))) mappings.push({ prop, expr: `instance.getBoolean(${quote(title(name))}) ? glyphOf(instance.findInstance(${quote(part[0])})) : undefined` });
      else omitted.push(name);
    } else omitted.push(name);
  }
  return { mappings, omitted };
}

const HELPERS = `const instance = figma.selectedInstance
const prop = (name, value) => figma.helpers.react.renderProp(name, value)
// The name of the glyph an Icon instance or a glyph shows, from what its own template exposes.
const glyphOf = (node) => (node && typeof node.hasCodeConnect === 'function' && node.hasCodeConnect() ? node.executeTemplate().metadata.props.name : undefined)`;

/** The Code Connect template for one component. */
export function componentTemplate(spec: Spec, table: ResolvedTable, properties: PropertySpec[]): string {
  const component = pascal(spec.name);
  const { mappings, omitted } = mappingsOf(spec, table, properties);
  const attrs = mappings.map((m) => `\${prop(${quote(m.prop)}, ${m.prop})}`).join('');
  return [
    `// url=${placeholder('component', spec.name)}`,
    `// source=packages/react/src/${spec.name}/${component}.tsx`,
    `// component=${component}`,
    `// Generated by ds generate from specs/${spec.name}/${spec.name}.spec.yaml (ADR 032): do not edit.`,
    ...(omitted.length ? [`// Not in Figma, so not in the snippet: ${omitted.join(', ')}.`] : []),
    `import figma from 'figma'`,
    '',
    HELPERS,
    '',
    ...mappings.map((m) => `const ${m.prop} = ${m.expr}`),
    '',
    'export default {',
    `  example: figma.code\`<${component}${attrs} />\`,`,
    `  imports: [${quote(`import { ${component} } from "${REACT_IMPORT}"`)}],`,
    `  id: ${quote(spec.name)},`,
    `  metadata: { nestable: true, props: { ${mappings.map((m) => m.prop).join(', ')} } },`,
    '}',
    '',
  ].join('\n');
}

/** The batch template and its list: every glyph component stands for an Icon with that name. */
export function glyphTemplates(glyphs: string[]): { template: string; batch: string } {
  const template = [
    `// Generated by ds generate from icons/icons.yaml (ADR 032): do not edit.`,
    `import figma from 'figma'`,
    '',
    'export default {',
    `  example: figma.code\`<Icon name="\${figma.batch.name}" />\`,`,
    `  imports: [${quote(`import { Icon } from "${REACT_IMPORT}"`)}],`,
    '  id: `glyph-${figma.batch.name}`,',
    '  metadata: { nestable: true, props: { name: figma.batch.name } },',
    '}',
    '',
  ].join('\n');
  const batch = JSON.stringify({ templateFile: './glyphs.figma.batch.ts', components: glyphs.map((name) => ({ url: placeholder('glyph', name), name })) }, null, 2) + '\n';
  return { template, batch };
}
