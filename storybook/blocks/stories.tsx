// What the generated stories in stories/ render with (ADR 021). Display only: every value comes from the
// story's args, the spec data the generator wrote into it, or the toolbar.
//
// withDatum applies the toolbar to every story: brand, theme, and density as the data attributes the token
// CSS reads (ADR 004), direction as dir together with React Aria's locale (ADR 019), and the pseudo-locale on
// the story's string props. It renders inside sb-unstyled, since Storybook's docs pages give every div an
// unlayered font size that beats the datum.components layer (ADR 020).

import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { Decorator } from '@storybook/react-vite';
import { I18nProvider } from 'react-aria-components';
import { pseudoLocalize } from './pseudo.ts';
import './stories.css';

/** What a generated story tells the frame, under parameters.datum. */
export interface StoryData {
  /** The string props the pseudo-locale expands, by their React names. */
  text?: string[];
  /** fill: the component takes the frame's full width, as it would its parent's. */
  width?: 'hug' | 'fill';
}

/** The locale React Aria reads direction from, for each reading direction. */
const LOCALES = { ltr: 'en-US', rtl: 'ar' } as const;

export const withDatum: Decorator = (Story, context) => {
  const { brand, theme, density, direction = 'ltr', pseudo = 'off' } = context.globals as Record<string, string | undefined>;
  const data = (context.parameters.datum ?? {}) as StoryData;
  const args = pseudo === 'on'
    ? Object.fromEntries(Object.entries(context.args).map(([k, v]) => [k, data.text?.includes(k) && typeof v === 'string' ? pseudoLocalize(v) : v]))
    : context.args;
  const locale = LOCALES[direction === 'rtl' ? 'rtl' : 'ltr'];
  return (
    <I18nProvider locale={locale}>
      <div className="sb-unstyled ds-story" data-brand={brand} data-theme={theme} data-density={density} data-width={data.width ?? 'hug'} dir={direction} lang={locale}>
        <Story args={args} />
      </div>
    </I18nProvider>
  );
};

/**
 * Keeps a state's data attribute on the element its child renders, as React Aria sets it on hover, press, or
 * keyboard focus, so the state shows in a static story. React Aria removes the attribute when the pointer
 * leaves; the observer puts it back.
 */
export function Forced({ attribute, children }: { attribute?: string; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const target = ref.current?.firstElementChild;
    if (!attribute || !target) return;
    const apply = () => { if (!target.hasAttribute(attribute)) target.setAttribute(attribute, 'true'); };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(target, { attributes: true, attributeFilter: [attribute] });
    return () => observer.disconnect();
  }, [attribute]);
  return <span ref={ref} className="ds-story-cell">{children}</span>;
}

type Value = string | boolean;
export interface Dimension { prop: string; values: Value[] }
export interface StoryState { name: string; props?: Record<string, Value>; attribute?: string }

function combine(dimensions: Dimension[]): Array<Record<string, Value>> {
  let combos: Array<Record<string, Value>> = [{}];
  for (const { prop, values } of dimensions) combos = combos.flatMap((c) => values.map((v) => ({ ...c, [prop]: v })));
  return combos;
}

/** A table with a row per combination of the dimensions and a column per state. */
export function CombinationGrid({ dimensions, states, render }: { dimensions: Dimension[]; states: StoryState[]; render: (props: Record<string, Value>) => ReactNode }) {
  const combos = combine(dimensions);
  return (
    <table className="ds-story-grid">
      <thead>
        <tr>
          <th scope="col">{dimensions.map((d) => d.prop).join(' · ') || 'Component'}</th>
          {states.map((s) => <th key={s.name} scope="col">{s.name}</th>)}
        </tr>
      </thead>
      <tbody>
        {combos.map((combo) => {
          const label = Object.values(combo).map(String).join(' · ') || 'default';
          return (
            <tr key={label}>
              <th scope="row">{label}</th>
              {states.map((s) => (
                <td key={s.name}>
                  <Forced attribute={s.attribute}>{render({ ...combo, ...s.props })}</Forced>
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** The component in a frame at each container step's width, and one just below the first step. */
export function ContainerSteps({ steps, render }: { steps: Array<{ name: string; width: string }>; render: () => ReactNode }) {
  const frames = [{ name: `below ${steps[0]?.name ?? ''}`.trim(), width: `calc(${steps[0]?.width ?? '20rem'} - 1px)` }, ...steps];
  return (
    <div className="ds-story-steps">
      {frames.map((f) => (
        <figure key={f.name} className="ds-story-step">
          <figcaption>{f.name} <span>{f.width}</span></figcaption>
          <div className="ds-story-frame" style={{ inlineSize: f.width }}>{render()}</div>
        </figure>
      ))}
    </div>
  );
}
