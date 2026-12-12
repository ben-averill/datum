// Accessibility and behavior contracts: the rules a spec states about roles, names, keys, focus, and
// states must hang together, because the generated tests (M5) verify each one as written.

import type { Issue } from './issues.ts';
import type { LoadedYaml } from './yaml.ts';
import { pathToField } from './yaml.ts';
import type { Spec } from './specs.ts';
import { aType } from './specs.ts';

/** Keys each WAI-ARIA Authoring Practices pattern requires, from its keyboard interaction section. */
export const PATTERN_KEYS: Record<string, readonly string[]> = {
  button: ['Enter', 'Space'],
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
  const interactive = b.pattern !== 'none';
  const silent = a.role === 'none';

  // The accessible name.
  if (a.name !== undefined) {
    const p = props[a.name];
    if (!p || p.type !== 'string') {
      err(['accessibility', 'name'], `a string prop of ${s.name}, but ${a.name} is ${p ? aType(p.type) : 'not declared'}`, `name the string prop that labels ${s.name}, such as label`);
    } else if (interactive && !p.required) {
      err(['accessibility', 'name'], `a required prop, since a ${b.pattern} must always have a name, but ${a.name} is optional`, `set required: true on ${a.name} and remove its default`);
    }
    if (silent) err(['accessibility', 'name'], 'no name, since role none adds no semantics to name', 'remove name, or give the component a role');
  } else if (!silent) {
    err(['accessibility'], `a name prop, since role ${a.role} needs an accessible name`, 'add name: <the string prop that labels the component>');
  }

  // Interaction: only an interactive pattern has keys, events, and a tab stop.
  if (interactive && !a.focus) err(['accessibility'], `a focus rule, since a ${b.pattern} is interactive`, 'add focus: { tab-stop: true }');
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
    const ring = Object.values(s.tokens.states?.['focus-visible'] ?? {});
    if (!states.includes('focus-visible')) {
      err(['states'], 'focus-visible among the states, since Tab reaches this component', 'add focus-visible to states');
    } else if (!ring.some((p) => p['focus-ring-color'] && p['focus-ring-width'])) {
      err(['tokens', 'states'], 'a focus ring in the focus-visible state: focus-ring-color and focus-ring-width on one part', 'bind both under tokens.states.focus-visible.<part>, for example color.focus.ring and focus.ring.width');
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
    if (!a.states?.[st]) err(['accessibility', 'states'], `an ARIA attribute announcing ${st}, which a prop turns on`, `add ${st}: <attribute>, for example disabled: aria-disabled or loading: aria-disabled`);
  }
  for (const st of Object.keys(a.states ?? {})) {
    if (!propStates.includes(st as (typeof propStates)[number])) {
      err(['accessibility', 'states', st], `a state a prop turns on (${propStates.join(', ') || 'none'})`, `remove ${st}; interaction states such as hover are not announced`);
    }
  }
  return issues;
}
