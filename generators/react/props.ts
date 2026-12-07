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

/** The spec's props as interface members, each with its description and default as a doc comment. */
export function propMembers(spec: Spec): string[] {
  return Object.entries(spec.props ?? {}).map(([name, prop]) => {
    const def = prop.default !== undefined && prop.default !== null ? `\n   * @default ${literal(prop.default)}` : '';
    return `  /**\n   * ${prop.description}${def}\n   */\n  ${camel(name)}${prop.required ? '' : '?'}: ${propType(prop)};`;
  });
}

/** Destructuring for the component's parameters, with each spec default filled in. */
export function propBindings(spec: Spec): string[] {
  return Object.entries(spec.props ?? {}).map(([name, prop]) =>
    prop.default !== undefined && prop.default !== null ? `${camel(name)} = ${literal(prop.default)}` : camel(name),
  );
}

/** Whether any prop takes a glyph name, so the file must import IconName. */
export const usesIcon = (spec: Spec) => Object.values(spec.props ?? {}).some((p) => p.type === 'icon');
