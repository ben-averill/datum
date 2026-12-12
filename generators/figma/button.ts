// Figma template for Button (ADR 030). The container is the component: an auto layout row that hugs its parts
// and grows from its minimum height, with its border inside its size (CSS border-box). Each part comes from
// the spec's anatomy: an Icon instance for a part that is a component, a text layer for the label. A part
// turned on by a prop gets a boolean property; one turned on by a state appears only in that state's
// variants. While loading, the other parts stay in the layout but invisible, so the button keeps its width,
// and the spinner sits centered over them. Focus-visible variants get a ring part at the ring offset.

import type { PartSpec, PropertySpec } from './parts.ts';
import { bindingsOf, childVariant, ringOf, title, variable } from './parts.ts';

const LABEL_PROP = 'label';

export const buttonTemplate = {
  properties: (spec, ctx): PropertySpec[] => {
    const states: readonly string[] = ctx.tables.get(spec.name)?.states ?? [];
    const out: PropertySpec[] = [{ name: title(LABEL_PROP), type: 'text', default: String(spec.props?.[LABEL_PROP]?.example ?? 'Label') }];
    for (const part of Object.values(spec.anatomy ?? {})) {
      const when = (part as { when?: string }).when;
      if (when && spec.props?.[when] && !states.includes(when)) out.push({ name: title(when), type: 'boolean', default: false });
    }
    return out;
  },
  tree: (spec, row, ctx) => {
    const table = ctx.tables.get(spec.name)!;
    const children: PartSpec[] = [];
    const container = row.parts.container!;
    const loading = row.state === 'loading';
    for (const [name, part] of Object.entries(row.parts)) {
      if (name === 'container') continue;
      const when = part.when;
      const byState = when !== undefined && table.states.includes(when as never);
      if (byState && row.state !== when) continue;
      if (part.component) {
        const child = ctx.specs.find((s) => s.name === part.component)!;
        const childTable = ctx.tables.get(child.name)!;
        const fixed = part.props?.name !== undefined && !String(part.props.name).startsWith('{') ? String(part.props.name) : undefined;
        children.push({
          part: name,
          kind: 'instance',
          set: child.name,
          variant: childVariant(child, childTable, part.props),
          glyph: fixed,
          stroke: part.bindings.foreground ? variable(part.bindings.foreground.token) : undefined,
          visibleProperty: when && !byState ? title(when) : undefined,
          exposed: !byState || undefined,
          hidden: (loading && !byState) || undefined,
          position: byState ? 'center' : undefined,
        });
      } else {
        const bind = bindingsOf(spec, name, part, 'text', ctx.issues);
        children.push({
          part: name,
          kind: 'text',
          style: part.bindings.typography ? variable(part.bindings.typography.token) : undefined,
          bind,
          text: String(spec.props?.[LABEL_PROP]?.example ?? 'Label'),
          textProperty: title(LABEL_PROP),
          hidden: loading || undefined,
        });
      }
    }
    const ring = ringOf(container, ctx);
    if (ring) children.push(ring);
    return {
      part: 'container',
      kind: 'component',
      layout: { direction: 'HORIZONTAL' },
      strokeAlign: 'INSIDE',
      bind: bindingsOf(spec, 'container', container, 'frame', ctx.issues),
      children,
    };
  },
} satisfies import('./parts.ts').FigmaTemplate;
