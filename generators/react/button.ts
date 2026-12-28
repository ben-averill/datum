// React generator, the Button template, on React Aria's Button (ADR 017). The spec gives the props, the press
// event, the child Icons and the props each gets, and every styled value; this template gives the markup and
// the loading layout (ADR 015): the icons and label stay in place but hidden, keeping the button's width, with
// the spinner centered over them. With a loading label the spinner is named by it and the hidden content
// leaves the accessible tree (visibility), so the button's name is the loading label; without one (which the
// props type refuses, but untyped code can do) the content stays in the name (opacity) and the spinner is decorative. The label is the app's text, like the button's
// label, so the system ships no words of its own to translate.
// React Aria supplies the behavior: a native disabled button, and a pending one that keeps focus, sets
// aria-disabled, ignores presses, and announces its name when loading starts and ends.

import type { Spec } from '../../cli/src/lib/specs.ts';
import { componentCss } from './css.ts';
import { childElement, componentDeprecation, deprecationImport, deprecationWarnings, eventMembers, propBindings, propMembers, requiredWith, whenOf } from './props.ts';
import { banner } from './banner.ts';

/** The props and parts the template's render code reads. The generator fails if the spec stops declaring one. */
const NEEDS = { props: ['emphasis', 'size', 'label', 'icon-leading', 'icon-trailing', 'disabled', 'loading', 'loading-label', 'type'], parts: ['container', 'icon-leading', 'label', 'icon-trailing', 'spinner'], events: ['press'] };

function buttonTsx(spec: Spec): string {
  const child = (part: string) => {
    const when = whenOf(spec, part);
    return when ? `{${when} && ${childElement(spec, part)}}` : childElement(spec, part);
  };
  return `${banner('specs/button/button.spec.yaml', 'generators/react/button.ts')}

import type { AriaAttributes, Ref } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import type { PressEvent } from 'react-aria-components';
import { Icon } from '../icon/Icon.tsx';
import type { IconName } from '../icon/glyphs.ts';${deprecationImport(spec)}

/** The props of ${spec.title}, from its spec, before the props one prop brings with it. */
interface ButtonBaseProps extends Omit<AriaAttributes, 'aria-label' | 'aria-labelledby'> {
${propMembers(spec).join('\n')}
${eventMembers(spec, () => '(event: PressEvent) => void').join('\n')}
  /** The rendered button element. */
  ref?: Ref<HTMLButtonElement>;
  /** Data attributes, passed to the button element. */
  [attribute: \`data-\${string}\`]: string | number | boolean | undefined;
}

/** The props of ${spec.title}, from its spec. */
export type ButtonProps = ButtonBaseProps${requiredWith(spec)};

/**
 * ${spec.description}
 *
 * Disabled, it leaves the tab order as a native disabled button does. Loading, it keeps its focus and width,
 * ignores presses, and shows the spinner over its hidden icons and label; its loading label, required with
 * loading, is its accessible name until loading ends. Its type is button unless set to submit or reset a form.${componentDeprecation(spec)}
 */
export function Button({ ${propBindings(spec).join(', ')}, onPress, ref, ...attributes }: ButtonProps) {
${deprecationWarnings(spec)}  return (
    <AriaButton
      {...attributes}
      ref={ref}
      className="datum-button"
      type={type}
      data-emphasis={emphasis}
      data-size={size}
      data-loading-label={loadingLabel ? '' : undefined}
      isDisabled={disabled}
      isPending={loading}
      onPress={onPress}
    >
      ${child('icon-leading')}
      <span className="datum-button-label">
        {label}
      </span>
      ${child('icon-trailing')}
      {${whenOf(spec, 'spinner')} && (
        <span className="datum-button-spinner">
          ${childElement(spec, 'spinner')}
        </span>
      )}
    </AriaButton>
  );
}
`;
}

// Layout mechanics only; every design value is a token rule after these. The label may wrap, and the
// container's height is a minimum that includes its padding and border, so zoomed or spaced text is never
// clipped. The name comes from label (and loading-label), so the props leave out aria-label and
// aria-labelledby, which would hide the loading label. In forced colors a border draws every button's edge. The native border and outline are
// cleared so only the spec's bindings draw them. The spinner turns at one revolution a second until the
// system has motion tokens, and stands still when the reader asks for reduced motion.
const STRUCTURE = `
.datum-button {
  position: relative;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  border-style: none;
  outline: none;
  user-select: none;
}
.datum-button-label {
  min-inline-size: 0;
  overflow-wrap: anywhere;
  text-align: center;
}
@media (forced-colors: active) {
  .datum-button {
    border: var(--border-width-default) solid ButtonText;
  }
}
.datum-button[data-pending] > :not(.datum-button-spinner) {
  opacity: 0;
}
.datum-button[data-pending][data-loading-label] > :not(.datum-button-spinner) {
  visibility: hidden;
}
.datum-button-spinner {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
@media (prefers-reduced-motion: no-preference) {
  .datum-button-spinner > .datum-icon {
    animation: datum-button-spin 1s linear infinite;
  }
}
@keyframes datum-button-spin {
  to {
    transform: rotate(1turn);
  }
}`;

/** The Button component's files, keyed by their path in packages/react. */
export function buttonFiles(spec: Spec, steps?: Map<string, string>): Map<string, string> {
  const missing = [
    ...NEEDS.props.filter((p) => !spec.props?.[p]).map((p) => `prop ${p}`),
    ...NEEDS.parts.filter((p) => !spec.anatomy[p]).map((p) => `part ${p}`),
    ...NEEDS.events.filter((e) => !spec.behavior.events?.[e]).map((e) => `event ${e}`),
  ];
  if (missing.length) throw new Error(`the Button template (generators/react/button.ts) reads the ${missing.join(', ')}, which specs/button/button.spec.yaml no longer declares; update the template with the spec`);
  return new Map([
    ['src/button/Button.tsx', buttonTsx(spec)],
    ['src/button/button.css', componentCss(spec, banner('specs/button/button.spec.yaml', 'generators/react/button.ts', 'css'), STRUCTURE, steps)],
  ]);
}
