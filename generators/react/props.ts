// React generator, the props contract. Pure function: a spec in, its props interface out.
// A component's API is its spec's props, with names in camelCase (icon-leading becomes iconLeading), plus a
// ref and aria or data attributes; it takes no className or style (ADR 017, decision 4).

import type { Prop, Spec } from '../../cli/src/lib/specs.ts';

export const camel = (name: string) => name.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());
export const pascal = (name: string) => camel(name).replace(/^./, (c) => c.toUpperCase());

/** The TypeScript type of a prop. An icon prop takes a glyph name from the generated IconName union (ADR 010). */
export function propType(prop: Prop): string {
  switch (prop.type) {
    case 'enum': return (prop.values ?? []).map((v) => `'${v}'`).join(' | ');
    case 'boolean': return 'boolean';
    case 'string': return 'string';
    case 'number': return 'number';
    case 'icon': return 'IconName';
  }
}

const literal = (value: string | number | boolean) => (typeof value === 'string' ? `'${value}'` : String(value));

/** Text safe inside a doc comment. */
const doc = (s: string) => s.replaceAll('*/', '* /');

/** The spec's props as interface members, each with its description, default, and deprecation as a doc comment.
 *  A deprecated prop gets @deprecated, so editors strike it through; TypeScript cannot mark one value of a union,
 *  so deprecated values are listed in the prop's comment (ADR 042). */
export function propMembers(spec: Spec): string[] {
  return Object.entries(spec.props ?? {}).map(([name, prop]) => {
    const def = prop.default !== undefined && prop.default !== null ? `\n   * @default ${literal(prop.default)}` : '';
    const values = Object.entries(prop['deprecated-values'] ?? {}).map(([v, d]) => `\n   * Deprecated value '${v}'${d.replacement ? ` (use '${d.replacement}')` : ''}: ${doc(d.reason)}`).join('');
    const dep = prop.deprecated ? `\n   * @deprecated ${prop.deprecated.replacement ? `Use ${camel(prop.deprecated.replacement)}. ` : ''}${doc(prop.deprecated.reason)}` : '';
    return `  /**\n   * ${prop.description}${values}${def}${dep}\n   */\n  ${camel(name)}${prop.required ? '' : '?'}: ${propType(prop)};`;
  });
}

/** Whether a component, any of its props, or any value is deprecated, so its file imports warnDeprecated. */
export const hasDeprecations = (spec: Spec) => !!spec.deprecated || Object.values(spec.props ?? {}).some((p) => p.deprecated || p['deprecated-values']);

/** The @deprecated tag for a deprecated component's doc comment, or nothing. */
export const componentDeprecation = (spec: Spec) =>
  spec.deprecated ? `\n *\n * @deprecated ${spec.deprecated.replacement ? `Use ${pascal(spec.deprecated.replacement)}. ` : ''}${doc(spec.deprecated.reason)}` : '';

/** The import a template adds when the component warns about deprecations. */
export const deprecationImport = (spec: Spec) => (hasDeprecations(spec) ? "\nimport { warnDeprecated } from '../deprecated.ts';" : '');

/** The first statements of a component's body: in development, a warning the first time a deprecated component,
 *  prop, or value is used, naming the replacement (ADR 042). */
export function deprecationWarnings(spec: Spec): string {
  const title = pascal(spec.name);
  const lines: string[] = [];
  const say = (key: string, message: string, when?: string) => {
    const call = `warnDeprecated(${JSON.stringify(key)}, ${JSON.stringify(message)});`;
    lines.push(when ? `  if (${when}) ${call}` : `  ${call}`);
  };
  const instead = (r: string | undefined, what: (r: string) => string) => (r ? ` Use ${what(r)} instead.` : '');
  if (spec.deprecated) say(`component:${spec.name}`, `${title} is deprecated: ${spec.deprecated.reason}${instead(spec.deprecated.replacement, pascal)}`);
  for (const [name, p] of Object.entries(spec.props ?? {})) {
    const prop = camel(name);
    if (p.deprecated) say(`prop:${spec.name}.${prop}`, `${title}'s ${prop} prop is deprecated: ${p.deprecated.reason}${instead(p.deprecated.replacement, camel)}`, `${prop} !== undefined`);
    for (const [v, d] of Object.entries(p['deprecated-values'] ?? {})) {
      say(`value:${spec.name}.${prop}.${v}`, `${prop}="${v}" on ${title} is deprecated: ${d.reason}${instead(d.replacement, (r) => `${prop}="${r}"`)}`, `${prop} === '${v}'`);
    }
  }
  return lines.length ? `${lines.join('\n')}\n` : '';
}

/**
 * The props a boolean prop brings with it (required-with), as an intersection to add to the props type:
 * with loading, loadingLabel must be set. A use passing a boolean variable must pass the label too.
 */
export function requiredWith(spec: Spec): string {
  const groups = new Map<string, string[]>();
  for (const [name, prop] of Object.entries(spec.props ?? {})) {
    const w = prop['required-with'];
    if (w) groups.set(w, [...(groups.get(w) ?? []), name]);
  }
  return [...groups].map(([flag, names]) => {
    const off = [`${camel(flag)}?: false`, ...names.map((n) => `${camel(n)}?: ${propType(spec.props![n]!)}`)].join('; ');
    const on = [`${camel(flag)}: boolean`, ...names.map((n) => `${camel(n)}: ${propType(spec.props![n]!)}`)].join('; ');
    return ` & ({ ${off} } | { ${on} })`;
  }).join('');
}

/** Destructuring for the component's parameters, with each spec default filled in. */
export function propBindings(spec: Spec): string[] {
  return Object.entries(spec.props ?? {}).map(([name, prop]) =>
    prop.default !== undefined && prop.default !== null ? `${camel(name)} = ${literal(prop.default)}` : camel(name),
  );
}

/** Whether any prop takes a glyph name, so the file must import IconName. */
export const usesIcon = (spec: Spec) => Object.values(spec.props ?? {}).some((p) => p.type === 'icon');

/** The guard that shows a part with `when`: the boolean prop, or an optional prop being set. */
export function whenOf(spec: Spec, part: string): string | undefined {
  const when = spec.anatomy[part]?.when;
  return when ? camel(when) : undefined;
}

/**
 * A part that is another component, as JSX: the child component with the props the spec passes it, each a
 * literal or a parent prop ({size} becomes size={size}). Parents never style a child (ADR 014).
 */
export function childElement(spec: Spec, part: string): string {
  const p = spec.anatomy[part]!;
  const attrs = Object.entries(p.props ?? {}).map(([name, value]) => {
    const placeholder = typeof value === 'string' ? /^\{([a-z0-9-]+)\}$/.exec(value)?.[1] : undefined;
    if (placeholder) return `${camel(name)}={${camel(placeholder)}}`;
    return typeof value === 'string' ? `${camel(name)}="${value}"` : `${camel(name)}={${String(value)}}`;
  });
  return `<${pascal(p.component!)} ${attrs.join(' ')} />`;
}

/** The spec's events as optional handler props, each typed by the platform. */
export function eventMembers(spec: Spec, typeOf: (event: string) => string): string[] {
  return Object.entries(spec.behavior.events ?? {}).map(([event, e]) => {
    const blocked = e['blocked-by']?.length ? ` Not called while ${e['blocked-by'].join(' or ')}.` : '';
    return `  /**\n   * ${e.description}${blocked}\n   */\n  on${pascal(event)}?: ${typeOf(event)};`;
  });
}
