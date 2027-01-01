// Figma generator, the renderer (ADR 046): any spec whose role has a layout here becomes a component set. The
// root part is the component, an auto layout frame that hugs its parts and grows from its minimum height, with
// its border inside its size (CSS border-box). Each other part comes from the spec's anatomy: an instance for a
// part that is a component, a text layer for one named for a string prop. A part turned on by a prop gets a
// boolean property; one turned on by a state appears only in that state's variants. A component shown while
// loading sits centered over the other parts, which stay in the layout but invisible, so the width holds. Focus-visible variants get a ring part at the ring offset.

import { isOverlay, stateOf, textPropOf } from '../../cli/src/lib/specs.ts';
import type { Spec } from '../../cli/src/lib/specs.ts';
import type { FigmaTemplate, PartSpec, PropertySpec } from './parts.ts';
import { bindingsOf, childVariant, ringOf, title, variable } from './parts.ts';

/** The direction each role's parts sit in. */
const LAYOUTS: Record<string, 'HORIZONTAL' | 'VERTICAL'> = { button: 'HORIZONTAL' };

const sample = (spec: Spec, prop: string) => String(spec.props?.[prop]?.example ?? title(prop));

/** How a spec is drawn from its role, or undefined when its role has no layout yet. */
export function rendererOf(spec: Spec): FigmaTemplate | undefined {
  const direction = LAYOUTS[spec.accessibility.role];
  return direction && { properties, tree: tree(direction) };
}

/** The boolean property that shows a part. A text part shown by its own prop needs a name beside its text's. */
const visibleName = (spec: Spec, part: string, when: string) => (textPropOf(spec, part) === when ? `Show ${when.replaceAll('-', ' ')}` : title(when));

const properties: FigmaTemplate['properties'] = (spec): PropertySpec[] => {
  const parts = Object.entries(spec.anatomy);
  return [
    ...parts.flatMap(([name]) => (textPropOf(spec, name) ? [{ name: title(name), type: 'text' as const, default: sample(spec, name) }] : [])),
    ...parts.flatMap(([name, { when }]) => (when && !stateOf(spec, name) ? [{ name: visibleName(spec, name, when), type: 'boolean' as const, default: false }] : [])),
  ];
};

const tree = (direction: 'HORIZONTAL' | 'VERTICAL'): FigmaTemplate['tree'] => (spec, row, ctx) => {
  const [root, ...parts] = Object.entries(row.parts);
  const covered = parts.some(([name]) => isOverlay(spec, name) && stateOf(spec, name) === row.state);
  const children: PartSpec[] = [];
  for (const [name, part] of parts) {
    const state = stateOf(spec, name);
    if (state && state !== row.state) continue;
    const visibleProperty = part.when && !state ? visibleName(spec, name, part.when) : undefined;
    if (part.component) {
      const child = ctx.specs.find((s) => s.name === part.component)!;
      const glyph = part.props?.name;
      children.push({
        part: name,
        kind: 'instance',
        set: child.name,
        variant: childVariant(child, ctx.tables.get(child.name)!, part.props),
        glyph: glyph !== undefined && !String(glyph).startsWith('{') ? String(glyph) : undefined,
        stroke: part.bindings.foreground ? variable(part.bindings.foreground.token) : undefined,
        visibleProperty,
        exposed: !state || undefined,
        hidden: (covered && !state) || undefined,
        position: isOverlay(spec, name) ? 'center' : undefined,
      });
    } else if (textPropOf(spec, name)) {
      children.push({
        part: name,
        kind: 'text',
        style: part.bindings.typography ? variable(part.bindings.typography.token) : undefined,
        bind: bindingsOf(spec, name, part, 'text', ctx.issues),
        text: sample(spec, name),
        textProperty: title(name),
        visibleProperty,
        hidden: (covered && !state) || undefined,
      });
    } else if (!ctx.issues.some((i) => i.field === `anatomy.${name}`)) {
      ctx.issues.push({ severity: 'error', file: `specs/${spec.name}/${spec.name}.spec.yaml`, field: `anatomy.${name}`, expected: `a part the Figma generator can draw, but ${name} is not a component and no string prop has its name`, fix: `add either to the spec, or draw the component in an override in generators/figma/` });
    }
  }
  const ring = ringOf(root![1], ctx);
  if (ring) children.push(ring);
  return {
    part: root![0],
    kind: 'component',
    layout: { direction },
    strokeAlign: 'INSIDE',
    bind: bindingsOf(spec, root![0], root![1], 'frame', ctx.issues),
    children,
  };
};
