// React generator, the renderer (ADR 046): any spec whose role has a recipe becomes a component. The spec gives
// the props, the parts in order, what turns each on, and every styled value; the recipe gives the element; an
// override, in a file named for its component, gives the little neither can say. Anything in a spec that
// nothing here renders fails generation and is named, so a spec never promises what the component drops.

import type { Spec, State } from '../../cli/src/lib/specs.ts';
import { isOverlay, layersOf, placeholderOf, textPropOf } from '../../cli/src/lib/specs.ts';
import type { ReactInputs } from './index.ts';
import { banner } from './banner.ts';
import { componentCss, partClass, rootPart } from './css.ts';
import { camel, childElement, componentDeprecation, deprecationImport, deprecationWarnings, eventMembers, pascal, propBindings, propMembers, requiredWith, usesIcon, whenOf } from './props.ts';
import { RECIPES } from './recipes.ts';
import type { Recipe } from './recipes.ts';

export interface Override {
  /** What the override reads from the spec. Generation fails if the spec stops declaring one. */
  reads: { props?: string[]; parts?: string[] };
  /** Lines for the component's doc comment. */
  notes?: string[];
  /** Values imported from react, and other import lines. */
  react?: string[];
  imports?: string[];
  setup?: string[];
  /** Spread before the element's own attributes, and attributes added after the variants. */
  spread?: string[];
  attributes?: string[];
  /** What the root holds, in place of its parts. */
  children?: string;
  /** Layout mechanics after the recipe's. */
  css?: string;
  /** More files in the component's folder, and what the package exports from them. */
  files?: (inputs: ReactInputs) => Array<[string, string]>;
  exports?: { values: string[]; types: string[]; from: string };
}

export const recipeOf = (spec: Spec): Recipe | undefined => RECIPES[spec.accessibility.role];

const isSet = <T>(x: T | undefined): x is T => x !== undefined;
const specPath = (spec: Spec) => `specs/${spec.name}/${spec.name}.spec.yaml`;
/** The enum props a token layer depends on, each a data attribute the stylesheet selects by. A boolean that is
 *  only styled would be a state shown by color alone, so it is not one: a recipe or override must announce it. */
function styledProps(spec: Spec): string[] {
  const paths = layersOf(spec).flatMap(({ layer }) => Object.values(layer).flatMap((b) => Object.values(b)));
  const styled = new Set([...Object.keys(spec.tokens.variants ?? {}), ...(spec.tokens.sizes ? ['size'] : []), ...paths.flatMap((p) => [...p.matchAll(/\{([a-z0-9-]+)\}/g)].map((m) => m[1]!))]);
  return Object.keys(spec.props ?? {}).filter((p) => styled.has(p) && spec.props![p]!.type === 'enum');
}

/** A part as JSX: a child component, or the text of the prop it is named for, shown while its `when` holds. */
function partJsx(spec: Spec, part: string): string {
  const when = whenOf(spec, part);
  const text = textPropOf(spec, part);
  const span = (content: string, indent: string) => `<span className="${partClass(spec, part)}">\n${indent}  ${content}\n${indent}</span>`;
  if (spec.anatomy[part]!.component) {
    const child = childElement(spec, part);
    // An overlay needs a box of its own to place.
    if (isOverlay(spec, part)) return `{${when} && (\n        ${span(child, '        ')}\n      )}`;
    return when ? `{${when} && ${child}}` : child;
  }
  if (!text) throw new Error(`nothing in generators/react/ draws the part ${part} of ${specPath(spec)}: it is not a component, and no string prop has its name; add either to the spec, or draw it in an override (generators/react/${spec.name}.ts)`);
  const content = `{${camel(text)}}`;
  return when ? `{${when} && (\n        ${span(content, '        ')}\n      )}` : span(content, '      ');
}

/** The string props that come with a state, such as a loading label: each is marked present on the root. */
const stateLabels = (spec: Spec) => Object.entries(spec.props ?? {}).flatMap(([name, p]) => (p['required-with'] && spec.props![p['required-with']]?.state ? [name] : []));

/** Fails on anything the spec promises that the recipe and override do not deliver, naming it (ADR 046). */
function check(spec: Spec, recipe: Recipe, o: Override | undefined): void {
  const props = spec.props ?? {};
  const events = Object.keys(spec.behavior.events ?? {});
  const { role, name, focus, keyboard, states } = spec.accessibility;
  const theRecipe = `the ${role} recipe (generators/react/recipes.ts)`;
  const fail = (found: string[], message: (list: string) => string) => {
    if (found.length) throw new Error(message(found.join(', ')));
  };

  const nameRead = recipe.named && name ? [name] : [];
  const gone = (from: { props?: string[]; parts?: string[] }) => [
    ...(from.props ?? []).filter((p) => !props[p]).map((p) => `prop ${p}`),
    ...(from.parts ?? []).filter((p) => !spec.anatomy[p]).map((p) => `part ${p}`),
  ];
  const missing = (list: string) => `reads the ${list}, which ${specPath(spec)} does not declare; update it with the spec`;
  fail(Object.keys(recipe.events ?? {}).filter((e) => !events.includes(e)).map((e) => `event ${e}`), (l) => `${theRecipe} ${missing(l)}`);
  if (o) fail(gone(o.reads), (l) => `the ${spec.title} override (generators/react/${spec.name}.ts) ${missing(l)}`);

  const c = recipe.contract;
  fail([
    ...(c.patterns.includes(spec.behavior.pattern) ? [] : [`behavior.pattern ${spec.behavior.pattern}`]),
    ...(keyboard ?? []).flatMap((k) => k.keys).filter((k) => !c.keys?.includes(k)).map((k) => `the key ${k}`),
    ...(['tab-stop', 'disabled'] as const).filter((k) => focus?.[k] !== undefined && focus[k] !== (c.focus?.[k] ?? false)).map((k) => `accessibility.focus.${k} ${focus![k]}`),
    ...(Object.entries(states ?? {}) as Array<[State, string]>).filter(([s, aria]) => c.states?.[s] !== aria).map(([s, aria]) => `accessibility.states.${s} ${aria}`),
    ...(['part', 'described-by', 'announced'] as const).filter((k) => spec.accessibility[k] !== undefined).map((k) => `accessibility.${k}`),
  ], (l) => `${theRecipe} does not deliver what ${specPath(spec)} asks for: ${l}`);
  if (recipe.drawnByOverride && !o?.children) throw new Error(`${theRecipe} needs an override with children to draw ${specPath(spec)}; add generators/react/${spec.name}.ts`);

  // What is drawn: by the override when it draws the children, else by walking the parts.
  const parts = Object.entries(spec.anatomy).slice(1);
  if (!recipe.named && name && !parts.some(([part, p]) => textPropOf(spec, part) === name && !p.when)) {
    throw new Error(`${specPath(spec)} is named by ${name}, but no part always shows it, so the ${role} could have no name; add a part ${name} without when`);
  }
  if (recipe.states?.loading && Object.values(props).some((p) => p.state === 'loading') && !(parts.some(([part]) => isOverlay(spec, part)) && stateLabels(spec).length)) {
    throw new Error(`${specPath(spec)} has a loading state, so it needs a component part shown by it and a string prop with required-with naming it, or loading would be neither seen nor announced`);
  }
  const drawn = o?.children ? [] : parts.flatMap(([part, p]) => [textPropOf(spec, part), p.when, ...Object.values(p.props ?? {}).map(placeholderOf)]);
  const rendered = new Set([...styledProps(spec), ...(recipe.passes ?? []), ...nameRead, ...(o?.reads.props ?? []), ...drawn]);
  fail([
    ...Object.entries(props).filter(([p, { state }]) => (state ? !recipe.states?.[state] : !rendered.has(p))).map(([p]) => `prop ${p}`),
    ...events.filter((e) => !recipe.events?.[e]).map((e) => `event ${e}`),
    ...(o?.children ? parts.filter(([part]) => !o.reads.parts?.includes(part)).map(([part]) => `part ${part}`) : []),
  ], (l) => `nothing in generators/react/ renders the ${l} of ${specPath(spec)}; map it in ${theRecipe}, or in an override`);
}

function componentTsx(spec: Spec, recipe: Recipe, o: Override | undefined, header: string): string {
  const name = pascal(spec.name);
  const { tag, noun, type } = recipe.element;
  const events = Object.keys(spec.behavior.events ?? {}).map((e) => `on${pascal(e)}`);
  const extra = requiredWith(spec);
  const from = (component: string, file: string) => (component === spec.name ? `./${file}` : `../${component}/${file}`);
  const children = [...new Set(Object.values(spec.anatomy).map((p) => p.component).filter(isSet))];
  const states = Object.entries(spec.props ?? {}).flatMap(([prop, p]) => (p.state && recipe.states?.[p.state] ? [`${recipe.states[p.state]}={${camel(prop)}}`] : []));
  const imports = [
    ...(o?.react ? [`import { ${o.react.join(', ')} } from 'react';`] : []),
    "import type { AriaAttributes, Ref } from 'react';",
    ...(recipe.imports ?? []),
    ...children.map((c) => `import { ${pascal(c)} } from '${from(c, `${pascal(c)}.tsx`)}';`),
    ...(o?.imports ?? []),
    ...(usesIcon(spec) ? [`import type { IconName } from '${from('icon', 'glyphs.ts')}';`] : []),
  ];
  const attributes = [
    '{...attributes}', ...(o?.spread ?? []), 'ref={ref}', `className="${partClass(spec, rootPart(spec))}"`,
    ...(recipe.passes ?? []).filter((p) => spec.props?.[p]).map((p) => `${camel(p)}={${camel(p)}}`),
    ...styledProps(spec).map((p) => `data-${p}={${camel(p)}}`),
    ...stateLabels(spec).map((p) => `data-${p}={${camel(p)} ? '' : undefined}`),
    ...(o?.attributes ?? []), ...states, ...events.map((e) => `${e}={${e}}`), ...(recipe.attributes ?? []),
  ];
  const body = o?.children ?? Object.keys(spec.anatomy).filter((p) => p !== rootPart(spec)).map((p) => partJsx(spec, p)).join('\n      ');
  const members = [
    ...propMembers(spec),
    ...eventMembers(spec, (e) => recipe.events![e]!),
    `  /** The rendered ${noun} element. */\n  ref?: Ref<${type}>;`,
    `  /** Data attributes, passed to the ${noun} element. */\n  [attribute: \`data-\${string}\`]: string | number | boolean | undefined;`,
  ];
  return `${header}

${imports.join('\n')}${deprecationImport(spec)}

/** The props of ${spec.title}, from its spec${extra ? ', before the props one prop brings with it' : ''}. */
${extra ? `interface ${name}BaseProps` : `export interface ${name}Props`} extends ${recipe.aria ?? 'AriaAttributes'} {
${members.join('\n')}
}
${extra ? `\n/** The props of ${spec.title}, from its spec. */\nexport type ${name}Props = ${name}BaseProps${extra};\n` : ''}
/**
 * ${spec.description}${o?.notes ? `\n *${o.notes.map((l) => `\n * ${l}`).join('')}` : ''}${componentDeprecation(spec)}
 */
export function ${name}({ ${[...propBindings(spec), ...events, 'ref', '...attributes'].join(', ')} }: ${name}Props) {
${deprecationWarnings(spec)}${[...(o?.setup ?? []), ...(recipe.named && spec.accessibility.name ? [recipe.named(camel(spec.accessibility.name))] : [])].map((l) => `  ${l}\n`).join('')}  return (
    <${tag}
${attributes.map((a) => `      ${a}`).join('\n')}
    >
      ${body}
    </${tag}>
  );
}
`;
}

/** A component's files, keyed by their path in packages/react. */
export function componentFiles(spec: Spec, recipe: Recipe, o: Override | undefined, inputs: ReactInputs): Map<string, string> {
  check(spec, recipe, o);
  const generator = `generators/react/${o ? `${spec.name}.ts` : 'recipes.ts'}`;
  const dir = `src/${spec.name}`;
  return new Map([
    [`${dir}/${pascal(spec.name)}.tsx`, componentTsx(spec, recipe, o, banner(specPath(spec), generator))],
    [`${dir}/${spec.name}.css`, componentCss(spec, banner(specPath(spec), generator, 'css'), (recipe.css?.(spec) ?? '') + (o?.css ?? ''), inputs.containers)],
    ...(o?.files?.(inputs) ?? []).map(([file, content]): [string, string] => [`${dir}/${file}`, content]),
  ]);
}
