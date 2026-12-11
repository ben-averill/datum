// The accessibility contract check behind each generated Accessibility story (ADR 022). Display and test only:
// the contract is data the stories generator writes from a spec's accessibility and behavior sections, and
// this file turns it into steps in Storybook's Interactions panel, which the Vitest addon runs in CI.
//
// The story renders one instance of the component per case (rest, then each state a prop turns on, then
// unnamed for a component whose name is optional), each in a wrapper marked data-case, sharing one set of
// event handlers. The checks press and tab through those instances.

import type { ReactNode } from 'react';
import { expect, within } from 'storybook/test';
import type { StoryContext } from '@storybook/react-vite';
import { pseudoLocalize } from './pseudo.ts';

type Value = string | boolean | undefined;

/** One rendered instance: rest, a state turned on by its prop, or unnamed. */
export interface ContractCase { name: string; props?: Record<string, Value> }

/** A spec's accessibility rules, as the generator writes them. Prop and handler names are React names. */
export interface Contract {
  role: string;
  /** The string prop that names the component. */
  name?: string;
  /** Whether the name prop is optional: unset, the component is decorative and hidden from assistive technology. */
  nameOptional?: boolean;
  /** A state in which another prop names the component, such as loading named by loadingLabel. */
  namedIn?: Record<string, string>;
  cases: ContractCase[];
  /** Keys that fire an event, on the rest case. */
  keyboard?: Array<{ keys: string[]; handler: string }>;
  /** Events that do nothing while a state is on, by pointer and by the keys that fire them. */
  blocked?: Array<{ handler: string; keys: string[]; by: string[] }>;
  focus?: { tabStop: boolean; disabled?: 'focusable' | 'skipped' };
  /** The ARIA attribute that announces each state. */
  announced?: Record<string, string>;
}

/** Renders each case in a wrapper the checks can find. */
export function ContractCases({ cases, render }: { cases: ContractCase[]; render: (props: Record<string, Value>) => ReactNode }) {
  return (
    <div className="ds-story-cases">
      {cases.map((c) => <div key={c.name} data-case={c.name}>{render(c.props ?? {})}</div>)}
    </div>
  );
}

/** user-event's name for a key in a spec. */
const keyOf = (key: string) => (key === 'Space' ? ' ' : `{${key}}`);

/** Whether the accessibility tree reports an element's state: the ARIA attribute, or its native equivalent. */
export function announces(el: Element, attribute: string): boolean {
  if (el.getAttribute(attribute) === 'true') return true;
  if (attribute === 'aria-disabled') return el.matches(':disabled');
  if (attribute === 'aria-checked') return el.matches(':checked');
  if (attribute === 'aria-invalid') return el.matches(':invalid');
  return false;
}

export async function checkContract(context: StoryContext, contract: Contract) {
  const { canvasElement, args, globals, step, userEvent } = context;
  const text = (value: unknown) => (globals.pseudo === 'on' && typeof value === 'string' ? pseudoLocalize(value) : value);
  const scope = (name: string) => within(canvasElement.querySelector<HTMLElement>(`[data-case="${name}"]`)!);
  const element = (name: string) => scope(name).getByRole(contract.role, { hidden: true });
  const handler = (name: string) => args[name] as { mock?: { calls: unknown[] }; mockClear?: () => void };
  const calls = (name: string) => handler(name).mock?.calls.length ?? 0;

  await step(`rest: a ${contract.role}${contract.name ? ` named by ${contract.name}` : ''}`, async () => {
    if (contract.name) await expect(scope('rest').getByRole(contract.role, { name: text(args[contract.name]) as string })).toBeVisible();
    else await expect(scope('rest').getByRole(contract.role)).toBeVisible();
  });

  if (contract.nameOptional) {
    await step(`unnamed: without ${contract.name}, hidden from assistive technology`, async () => {
      await expect(scope('unnamed').queryByRole(contract.role), `without ${contract.name} it should be hidden from assistive technology`).toBeNull();
    });
  }

  for (const [state, prop] of Object.entries(contract.namedIn ?? {})) {
    await step(`${state}: named by ${prop}`, async () => {
      await expect(scope(state).getByRole(contract.role, { name: text(args[prop]) as string, hidden: true })).toBeInTheDocument();
    });
  }

  for (const [state, attribute] of Object.entries(contract.announced ?? {})) {
    await step(`${state}: announced by ${attribute}, and rest is not`, async () => {
      await expect(announces(element(state), attribute), `${state} should be announced by ${attribute}`).toBe(true);
      await expect(announces(element('rest'), attribute), `rest should not be announced by ${attribute}`).toBe(false);
    });
  }

  // Blocked events first, while every handler has not been called yet.
  for (const rule of contract.blocked ?? []) {
    for (const state of rule.by) {
      await step(`${state}: ${rule.handler} is not called by a press or by ${rule.keys.join(' or ')}`, async () => {
        handler(rule.handler).mockClear?.();
        const el = element(state);
        await userEvent.click(el);
        el.focus();
        if (el === el.ownerDocument.activeElement) for (const key of rule.keys) await userEvent.keyboard(keyOf(key));
        await expect(calls(rule.handler), `${rule.handler} should not be called while ${state}`).toBe(0);
      });
    }
  }

  for (const rule of contract.keyboard ?? []) {
    await step(`rest: ${rule.keys.join(' and ')} each call ${rule.handler}`, async () => {
      handler(rule.handler).mockClear?.();
      element('rest').focus();
      for (const [i, key] of rule.keys.entries()) {
        await userEvent.keyboard(keyOf(key));
        await expect(calls(rule.handler), `${key} should call ${rule.handler}`).toBe(i + 1);
      }
    });
  }

  if (contract.focus) {
    const { tabStop, disabled } = contract.focus;
    await step(`focus: ${tabStop ? 'a tab stop' : 'not a tab stop'}${disabled ? `, and ${disabled} while disabled` : ''}`, async () => {
      (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
      const reached = new Set<Element | null>();
      for (let i = 0; i <= contract.cases.length; i++) {
        await userEvent.tab();
        reached.add(canvasElement.ownerDocument.activeElement);
      }
      await expect(reached.has(element('rest')), tabStop ? 'Tab should reach it' : 'Tab should pass over it').toBe(tabStop);
      if (disabled) await expect(reached.has(element('disabled')), disabled === 'focusable' ? 'Tab should reach it while disabled' : 'Tab should pass over it while disabled').toBe(disabled === 'focusable');
    });
  }
}
