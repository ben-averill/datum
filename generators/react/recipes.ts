// React generator, the recipes (ADR 046): what every component with a role shares. A recipe names the element
// that plays the role, how the spec's states and events map to it, and its layout mechanics. It is keyed by the
// spec's accessibility.role, since behavior.pattern is none for every role the Authoring Practices has no
// pattern for. React Aria supplies the behavior of interactive roles (ADR 017).

import type { Accessibility, Spec, State } from '../../cli/src/lib/specs.ts';
import { isOverlay, textPropOf } from '../../cli/src/lib/specs.ts';
import { partClass, rootPart } from './css.ts';

export interface Recipe {
  /** The JSX element the root part renders, what its docs call it, and its DOM type. */
  element: { tag: string; noun: string; type: string };
  /** What the element delivers. Generation fails when a spec promises assistive technology or the keyboard more. */
  contract: { patterns: string[]; keys?: string[] } & Pick<Accessibility, 'focus' | 'states'>;
  /** Whether only an override can draw what the root holds. */
  drawnByOverride?: boolean;
  imports?: string[];
  /** The aria attributes an app may pass: all of them unless the spec's own props must win. */
  aria?: string;
  /** Spec props the element takes under their own name. */
  passes?: string[];
  /** The element's prop for each state a boolean spec prop sets. */
  states?: Partial<Record<State, string>>;
  /** The type of each event's handler. A recipe's events are part of its role, so its specs declare them. */
  events?: Record<string, string>;
  /** A statement before the return that names the element from the accessible name's prop, and the attributes after the others. */
  named?: (prop: string) => string;
  attributes?: string[];
  /** Layout mechanics only; every design value is a token rule after these. */
  css?: (spec: Spec) => string;
}

// The loading layout (ADR 015). The other parts stay in place but hidden, keeping the width, with the overlay
// centered over them. With a loading label the overlay is named by it and the hidden content leaves the
// accessible tree (visibility), so the name is the loading label; without one (which the props type refuses, but
// untyped code can do) the content stays in the name (opacity) and the overlay is decorative. It turns at one
// revolution a second until the system has motion tokens, and stands still for reduced motion.
function loadingCss(spec: Spec, root: string, overlay: string): string {
  const over = `.${partClass(spec, overlay)}`;
  const label = Object.keys(spec.props ?? {}).find((p) => spec.props![p]!['required-with'] === spec.anatomy[overlay]!.when);
  return `
${root}[data-pending] > :not(${over}) {
  opacity: 0;
}
${root}[data-pending][data-${label}] > :not(${over}) {
  visibility: hidden;
}
${over} {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
@media (prefers-reduced-motion: no-preference) {
  ${over} > .datum-${spec.anatomy[overlay]!.component} {
    animation: ${root.slice(1)}-spin 1s linear infinite;
  }
}
@keyframes ${root.slice(1)}-spin {
  to {
    transform: rotate(1turn);
  }
}`;
}

// React Aria gives a button a native disabled state, and a pending one that keeps focus, sets aria-disabled,
// ignores presses, and announces its name when loading starts and ends. The name comes from the spec's props,
// so aria-label and aria-labelledby, which would hide it, are left out. Text may wrap, and the height is a
// minimum that includes padding and border, so zoomed or spaced text is never clipped. In forced colors a
// border draws every button's edge. The native border and outline are cleared so only the spec's bindings draw them.
const button: Recipe = {
  element: { tag: 'AriaButton', noun: 'button', type: 'HTMLButtonElement' },
  contract: {
    patterns: ['button'],
    keys: ['Enter', 'Space'],
    focus: { 'tab-stop': true, disabled: 'skipped' },
    states: { disabled: 'aria-disabled', loading: 'aria-disabled' },
  },
  imports: ["import { Button as AriaButton } from 'react-aria-components';", "import type { PressEvent } from 'react-aria-components';"],
  aria: "Omit<AriaAttributes, 'aria-label' | 'aria-labelledby'>",
  passes: ['type'],
  states: { disabled: 'isDisabled', loading: 'isPending' },
  events: { press: '(event: PressEvent) => void' },
  css: (spec) => {
    const root = `.${partClass(spec, rootPart(spec))}`;
    const overlay = Object.keys(spec.anatomy).find((part) => isOverlay(spec, part));
    const text = Object.keys(spec.anatomy).filter((part) => textPropOf(spec, part)).map((part) => `
.${partClass(spec, part)} {
  min-inline-size: 0;
  overflow-wrap: anywhere;
  text-align: center;
}`);
    return `
${root} {
  position: relative;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  border-style: none;
  outline: none;
  user-select: none;
}${text.join('')}
@media (forced-colors: active) {
  ${root} {
    border: var(--border-width-default) solid ButtonText;
  }
}${overlay ? loadingCss(spec, root, overlay) : ''}`;
  },
};

// Without its name an image is decorative and hidden from assistive technology.
const img: Recipe = {
  element: { tag: 'svg', noun: 'svg', type: 'SVGSVGElement' },
  contract: { patterns: ['none'] },
  drawnByOverride: true,
  named: (prop) => `const accessible = ${prop} ? { role: 'img', 'aria-label': ${prop} } : { 'aria-hidden': true };`,
  attributes: ['focusable="false"', '{...accessible}'],
};

export const RECIPES: Record<string, Recipe> = { button, img };
