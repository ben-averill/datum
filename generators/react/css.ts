// React generator, styles. Pure function: a spec in, its CSS out (ADR 017, decision 3).
// The spec's token layers become rules in a datum.components cascade layer, in the spec's resolution order
// (base, variants, sizes, then states in precedence order; ADR 012). Every condition (a variant, a size, a
// placeholder's value, a state) sits inside :where(), so every rule for a part has the same specificity and
// the later layer wins by source order, exactly as the layers resolve in the spec and its table.
// A component with container layers (ADR 020) is a named container, and each step's rules sit in an
// @container block at that step's width, after sizes and before states. A container query cannot read a
// custom property, so the width is written in, with its token named beside it.

import { STATES } from '../../cli/src/lib/specs.ts';
import type { Layer, Property, Spec, State } from '../../cli/src/lib/specs.ts';
import { physicalDeclarations } from '../../cli/src/lib/direction.ts';

/** The React Aria data attribute that marks each spec state on the rendered element (ADR 017, decision 2). */
export const STATE_ATTRIBUTES: Record<State, string> = {
  hover: 'data-hovered',
  pressed: 'data-pressed',
  'focus-visible': 'data-focus-visible',
  invalid: 'data-invalid',
  loading: 'data-pending',
  disabled: 'data-disabled',
};

/** The custom property packages/tokens/css/datum.css declares for a token path. */
export const cssVar = (path: string) => `var(--${path.replaceAll('.', '-')})`;

/** The CSS declarations for one binding property. Values always come from the token; only mechanics are literal. */
export function declarations(property: Property, path: string): string[] {
  const v = cssVar(path);
  switch (property) {
    case 'background': return [`background-color: ${v}`];
    case 'foreground': return [`color: ${v}`];
    case 'border-color': return [`border-color: ${v}`];
    case 'border-width': return [`border-width: ${v}`, 'border-style: solid'];
    case 'radius': return [`border-radius: ${v}`];
    case 'height': return [`block-size: ${v}`];
    // A minimum, so text that wraps or grows (200% zoom, text spacing) is never clipped (WCAG 1.4.10, 1.4.12).
    case 'min-height': return [`min-block-size: ${v}`];
    case 'min-width': return [`min-inline-size: ${v}`];
    case 'size': return [`inline-size: ${v}`, `block-size: ${v}`];
    case 'stroke-width': return [`stroke-width: ${v}`];
    case 'padding-inline': return [`padding-inline: ${v}`];
    case 'padding-block': return [`padding-block: ${v}`];
    case 'gap': return [`gap: ${v}`];
    // A typography composite is a font shorthand plus its letter spacing, which the shorthand cannot carry.
    case 'typography': return [`font: ${v}`, `letter-spacing: ${cssVar(`${path}.letter-spacing`)}`];
    case 'focus-ring-color': return [`outline-color: ${v}`];
    case 'focus-ring-width': return [`outline-width: ${v}`, 'outline-style: solid'];
    case 'focus-ring-offset': return [`outline-offset: ${v}`];
  }
}

/** The class of a part: the root part is datum-<component>, the others datum-<component>-<part>. */
export const rootPart = (spec: Spec) => Object.keys(spec.anatomy)[0]!;
export const partClass = (spec: Spec, part: string) => (part === rootPart(spec) ? `datum-${spec.name}` : `datum-${spec.name}-${part}`);

/** The attribute condition for a prop's value on the root element. */
function valueCondition(spec: Spec, prop: string, value: string): string {
  if (spec.props?.[prop]?.type === 'boolean') return value === 'true' ? `[data-${prop}]` : `:not([data-${prop}])`;
  return `[data-${prop}='${value}']`;
}

const placeholdersIn = (path: string) => [...new Set([...path.matchAll(/\{([a-z][a-z0-9]*(?:-[a-z0-9]+)*)\}/g)].map((m) => m[1]!))];

/** Every combination of values for the given enum props. */
function combinations(spec: Spec, props: string[]): Array<Record<string, string>> {
  return props.reduce<Array<Record<string, string>>>((acc, p) => acc.flatMap((c) => (spec.props?.[p]?.values ?? []).map((v) => ({ ...c, [p]: v }))), [{}]);
}

interface Rule {
  part: string;
  conditions: string;
  declarations: string[];
  /** The container step whose width the rule applies at and above (ADR 020). */
  container?: string;
}

function rulesOf(spec: Spec, layer: Layer, conditions: string): Rule[] {
  const rules = new Map<string, Rule>();
  for (const [part, bindings] of Object.entries(layer)) {
    for (const [property, path] of Object.entries(bindings) as Array<[Property, string]>) {
      const placeholders = placeholdersIn(path);
      for (const values of combinations(spec, placeholders)) {
        const filled = path.replace(/\{([a-z0-9-]+)\}/g, (_, p: string) => values[p]!);
        const all = conditions + placeholders.map((p) => valueCondition(spec, p, values[p]!)).join('');
        const key = `${part}|${all}`;
        if (!rules.has(key)) rules.set(key, { part, conditions: all, declarations: [] });
        rules.get(key)!.declarations.push(...declarations(property, filled));
      }
    }
  }
  return [...rules.values()];
}

function selector(spec: Spec, rule: Rule): string {
  const root = `.${partClass(spec, rootPart(spec))}${rule.conditions ? `:where(${rule.conditions})` : ''}`;
  return rule.part === rootPart(spec) ? root : `${root} .${partClass(spec, rule.part)}`;
}

/** Every rule of a spec's token layers, in resolution order. */
export function tokenRules(spec: Spec): Rule[] {
  const t = spec.tokens;
  return [
    ...rulesOf(spec, t.base, ''),
    ...Object.entries(t.variants ?? {}).flatMap(([prop, values]) => Object.entries(values).flatMap(([value, layer]) => rulesOf(spec, layer, valueCondition(spec, prop, value)))),
    ...Object.entries(t.sizes ?? {}).flatMap(([value, layer]) => rulesOf(spec, layer, valueCondition(spec, 'size', value))),
    ...Object.entries(t.containers ?? {}).flatMap(([step, layer]) => rulesOf(spec, layer, '').map((r) => ({ ...r, container: step }))),
    ...STATES.flatMap((state) => (t.states?.[state] ? rulesOf(spec, t.states[state], `[${STATE_ATTRIBUTES[state]}]`) : [])),
  ];
}

/**
 * The component's stylesheet. `structure` is the recipe's and override's layout mechanics (display, alignment), which are
 * not design values and so are not tokens; it comes first so the token rules can never be overridden by it.
 * It fails on a declaration that names a left or right side, which a right-to-left layout would not follow
 * (ADR 019). `steps` gives each container step's CSS width (container.<step>), for a spec with containers.
 */
export function componentCss(spec: Spec, header: string, structure: string, steps: Map<string, string> = new Map()): string {
  const root = partClass(spec, rootPart(spec));
  const block = (r: Rule, indent: string) => `${indent}${selector(spec, r)} {\n${r.declarations.map((d) => `${indent}  ${d};`).join('\n')}\n${indent}}`;
  const rules: string[] = [];
  let open: string | undefined;
  for (const r of tokenRules(spec)) {
    if (r.container !== open) {
      if (open) rules.push('  }');
      open = r.container;
      if (open) {
        const width = steps.get(open);
        if (!width) throw new Error(`the ${spec.name} stylesheet needs the width of container.${open}, which the generator was not given; run it through ds generate, which reads it from the tokens`);
        rules.push(`  /* container.${open} */\n  @container ${root} (min-width: ${width}) {`);
      }
    }
    rules.push(block(r, open ? '    ' : '  '));
  }
  if (open) rules.push('  }');
  // A component that responds to its width is a named container, so its parts answer to it, not to an outer one.
  const container = spec.tokens.containers ? `  .${root} {\n    container: ${root} / inline-size;\n  }` : '';
  const body = [structure.trim().split('\n').map((l) => `  ${l}`).join('\n'), container, ...rules].filter((l) => l.trim()).join('\n');
  const css = `${header}\n\n@layer datum.components {\n${body}\n}\n`;
  const physical = physicalDeclarations(css).map((p) => `line ${p.line}, ${p.declaration} (use ${p.use})`);
  if (physical.length) {
    throw new Error(`the ${spec.name} stylesheet names a left or right side, which a right-to-left layout would not follow: ${physical.join('; ')}; fix its recipe or override in generators/react/`);
  }
  return css;
}
