// Accessibility and behavior contracts: the rules a spec states about roles, names, keys, focus, and
// states must hang together, because the generated tests (M5) verify each one as written.

import type { Issue } from './issues.ts';
import type { LoadedYaml } from './yaml.ts';
import { pathToField } from './yaml.ts';
import type { Spec, State } from './specs.ts';
import { aType, textPropOf } from './specs.ts';

/** Keys each WAI-ARIA Authoring Practices pattern requires, from its keyboard interaction section. */
export const PATTERN_KEYS: Record<string, readonly string[]> = {
  button: ['Enter', 'Space'],
};

/** Roles a person interacts with that have no Authoring Practices pattern, so behavior.pattern is none. */
const INTERACTIVE_ROLES = ['textbox'];

/** The ARIA attributes that can announce each state a prop turns on. */
const STATE_ARIA: Partial<Record<State, readonly string[]>> = {
  invalid: ['aria-invalid'],
  loading: ['aria-disabled', 'aria-busy'],
  disabled: ['aria-disabled'],
};

export function checkAccessibility(y: LoadedYaml<Spec>): Issue[] {
  const s = y.data;
  const issues: Issue[] = [];
  const err = (path: Array<string | number>, expected: string, fix: string) =>
    issues.push({ severity: 'error', file: y.file, line: y.lineOf(path), field: pathToField(path), expected, fix });

  const a = s.accessibility;
  const b = s.behavior;
  const props = s.props ?? {};
  const states = s.states ?? [];
  const events = Object.keys(b.events ?? {});
  const interactive = b.pattern !== 'none' || INTERACTIVE_ROLES.includes(a.role);
  const kind = b.pattern === 'none' ? a.role : b.pattern;
  const silent = a.role === 'none';

  // The accessible name.
  if (a.name !== undefined) {
    const p = props[a.name];
    if (!p || p.type !== 'string') {
      err(['accessibility', 'name'], `a string prop of ${s.name}, but ${a.name} is ${p ? aType(p.type) : 'not declared'}`, `name the string prop that labels ${s.name}, such as label`);
    } else if (interactive && !p.required) {
      err(['accessibility', 'name'], `a required prop, since a ${kind} must always have a name, but ${a.name} is optional`, `set required: true on ${a.name} and remove its default`);
    }
    if (silent) err(['accessibility', 'name'], 'no name, since role none adds no semantics to name', 'remove name, or give the component a role');
  } else if (!silent) {
    err(['accessibility'], `a name prop, since role ${a.role} needs an accessible name`, 'add name: <the string prop that labels the component>');
  }

  // The part that plays the role, when it is not the root, and the text parts that describe it (ADR 047).
  if (a.part !== undefined) {
    const part = s.anatomy[a.part];
    const at = ['accessibility', 'part'];
    if (!part) err(at, `a part in the anatomy (${Object.keys(s.anatomy).join(', ')})`, `add ${a.part} to anatomy, or name one of those parts`);
    else if (a.part === Object.keys(s.anatomy)[0]) err(at, `a part inside the root, since the root plays the role when part is left out`, 'remove part');
    else if (part.component || part.when) err(at, `a part of ${s.name} itself that is always there, since it plays the role ${a.role}`, `remove ${part.component ? 'component' : 'when'} from anatomy.${a.part}, or name another part`);
    else if (textPropOf(s, a.part)) err(at, `a part that shows no string prop, since the recipe draws it, but ${s.name} has a string prop named ${a.part}`, `rename the part or the prop`);
  }
  for (const field of ['described-by', 'announced'] as const) (a[field] ?? []).forEach((name, i) => {
    const at = ['accessibility', field, i];
    if (!textPropOf(s, name)) err(at, `a text part, one that shows the string prop with its name, but ${name} is ${s.anatomy[name] ? 'not one' : 'not in the anatomy'}`, 'name a text part such as description, or remove it');
    else if (name === a.name) err(at, `a part other than ${name}, which is already the accessible name`, `remove ${name}`);
  });

  const textParts = Object.keys(s.anatomy).filter((name) => textPropOf(s, name));
  if (a.part !== undefined) {
    for (const name of textParts.filter((t) => t !== a.name && !a['described-by']?.includes(t))) {
      err(['accessibility', 'described-by'], `every text part beside the ${a.part} to be its name or to describe it, but ${name} is neither, so it would not be read with it`, `add ${name} to accessibility.described-by`);
    }
  }
  if (INTERACTIVE_ROLES.includes(a.role)) {
    if (b.pattern !== 'none') err(['behavior', 'pattern'], `none, since the Authoring Practices has no pattern for a ${a.role}`, 'set pattern: none');
    if (a.part === undefined && Object.keys(s.anatomy).length > 1) err(['accessibility'], `the part that plays the role ${a.role}, since the root holds other parts`, 'add part: <the part the person types in>');
    if (a.name !== undefined && !textParts.some((t) => t === a.name && !s.anatomy[t]!.when)) err(['accessibility', 'name'], `a visible label: a text part named ${a.name} that is always there`, `add anatomy.${a.name} without when`);
    if (a.focus && !a.focus['tab-stop']) err(['accessibility', 'focus', 'tab-stop'], `true, since a ${a.role} must be reachable by keyboard`, 'set tab-stop: true');
  }
  // An invalid value is explained in words that are shown, announced, and read with the control, never by color alone.
  if (states.includes('invalid')) {
    const turnsOn = Object.keys(props).find((p) => props[p]!.state === 'invalid');
    const message = textParts.find((t) => props[t]!['required-with'] === turnsOn && s.anatomy[t]!.when === turnsOn);
    if (!message) err(['states'], 'an error message with the invalid state: a string prop with required-with naming the prop that turns it on, shown by a text part with the same when', 'add one such as error-message, as specs/text-field does, or remove invalid');
    else for (const field of ['described-by', 'announced'] as const) {
      if (!a[field]?.includes(message)) err(['accessibility', field], `${message} in ${field}, since it explains an invalid value`, `add ${message} to accessibility.${field}`);
    }
  }

  // Interaction: only an interactive pattern has keys, events, and a tab stop.
  if (interactive && !a.focus) err(['accessibility'], `a focus rule, since a ${kind} is interactive`, 'add focus: { tab-stop: true }');
  if (!interactive) {
    if (a.keyboard) err(['accessibility', 'keyboard'], 'no keyboard rules, since pattern none has no interaction', 'remove keyboard, or set behavior.pattern');
    if (a.focus?.['tab-stop']) err(['accessibility', 'focus', 'tab-stop'], 'false, since pattern none has no interaction', 'set tab-stop: false, or set behavior.pattern');
    if (events.length) err(['behavior', 'events'], 'no events, since pattern none has no interaction', 'remove events, or set behavior.pattern');
  }
  (a.keyboard ?? []).forEach((k, i) => {
    if (!events.includes(k.fires)) err(['accessibility', 'keyboard', i, 'fires'], `an event in behavior.events (${events.join(', ') || 'none declared'})`, `declare ${k.fires} under behavior.events, or fire an existing event`);
  });
  // The keys an APG pattern activates on must each be listed.
  const needed = PATTERN_KEYS[b.pattern] ?? [];
  const listed = new Set((a.keyboard ?? []).flatMap((k) => k.keys));
  const missing = needed.filter((key) => !listed.has(key));
  if (missing.length) {
    err(['accessibility', 'keyboard'], `${needed.join(' and ')} among the keys, since the ${b.pattern} pattern activates on each, but ${missing.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} missing`, `add ${missing.join(' and ')} to the keys of the entry that fires the activation event`);
  }
  for (const [name, e] of Object.entries(b.events ?? {})) {
    (e['blocked-by'] ?? []).forEach((st, i) => {
      if (!states.includes(st)) err(['behavior', 'events', name, 'blocked-by', i], `a state of ${s.name} (${states.join(', ') || 'none listed'})`, `add ${st} to states, or remove it here`);
    });
  }

  // Focus treatment: a tab stop shows focus-visible with a ring.
  if (a.focus?.['tab-stop']) {
    const focused = a.part ?? Object.keys(s.anatomy)[0]!;
    const ring = s.tokens.states?.['focus-visible']?.[focused];
    if (!states.includes('focus-visible')) {
      err(['states'], 'focus-visible among the states, since Tab reaches this component', 'add focus-visible to states');
    } else if (!ring?.['focus-ring-color'] || !ring['focus-ring-width']) {
      err(['tokens', 'states'], 'a focus ring in the focus-visible state: focus-ring-color and focus-ring-width on ' + focused + ', the part that takes focus', `bind both under tokens.states.focus-visible.${focused}, for example color.focus.ring and focus.ring.width`);
    }
  }
  if (a.focus?.disabled && !states.includes('disabled')) {
    err(['accessibility', 'focus', 'disabled'], `a disabled state, but ${s.name} has none`, 'remove focus.disabled, or add the disabled state');
  }
  if (interactive && states.includes('disabled') && a.focus && !a.focus.disabled) {
    err(['accessibility', 'focus'], 'a rule for focus while disabled: focusable or skipped', 'add disabled: focusable (stays in the tab order, announced as disabled) or disabled: skipped');
  }

  // Every state a prop turns on is announced, and only those.
  const propStates = Object.values(props).flatMap((p) => (p.state ? [p.state] : []));
  for (const st of propStates) {
    if (!a.states?.[st]) err(['accessibility', 'states'], `an ARIA attribute announcing ${st}, which a prop turns on`, `add ${st}: <attribute>, for example disabled: aria-disabled, loading: aria-disabled, or invalid: aria-invalid`);
  }
  for (const [st, aria] of Object.entries(a.states ?? {})) {
    const allowed = STATE_ARIA[st as State];
    if (allowed && !allowed.includes(aria)) err(['accessibility', 'states', st], `${allowed.join(' or ')}, which announces ${st}, not ${aria}`, `set ${st}: ${allowed[0]}`);
    if (!propStates.includes(st as (typeof propStates)[number])) {
      err(['accessibility', 'states', st], `a state a prop turns on (${propStates.join(', ') || 'none'})`, `remove ${st}; interaction states such as hover are not announced`);
    }
  }
  return issues;
}
