// The migration guide, packages/docs/migration.md (ADR 042). Pure function: the deprecations in the current
// sources and the release snapshots in; Markdown out. Each deprecation is filed under the release that first
// shipped it (or Unreleased), each removal under the release that removed it, newest first. Every entry names
// what changed, why, and the replacement, with a before and after example generated from the item's kind.

import type { Api, ApiDeprecation } from '../../cli/src/lib/release.ts';
import type { Spec } from '../../cli/src/lib/specs.ts';
import type { ExplorerData } from '../../cli/src/lib/tokens/explorer-types.ts';
import { camel, pascal } from '../react/props.ts';

export const MIGRATION_FILE = 'migration.md';
export const UNRELEASED = 'unreleased';

export interface MigrationRelease {
  version: string;
  api: Api;
}

export interface MigrationInputs {
  specs: Spec[];
  explorer: ExplorerData;
  icons?: Array<{ name: string; deprecated?: { reason: string; replacement?: string } }>;
  releases?: MigrationRelease[];
  since?: (key: string) => string;
}

type Kind = 'component' | 'prop' | 'value' | 'token' | 'icon';

interface Item {
  key: string;
  kind: Kind;
  /** The component's spec name, the token path, or the glyph. */
  name: string;
  /** A prop's React name. */
  prop?: string;
  value?: string;
  deprecation: ApiDeprecation;
}

const code = (s: string) => `\`${s}\``;
const cssVarOf = (path: string) => `--${path.replaceAll('.', '-')}`;

/** How the entry names what changed. */
function title(i: Item): string {
  if (i.kind === 'component') return `The ${pascal(i.name)} component`;
  if (i.kind === 'prop') return `${pascal(i.name)}'s ${code(i.prop!)} prop`;
  if (i.kind === 'value') return `${code(`${i.prop}="${i.value}"`)} on ${pascal(i.name)}`;
  if (i.kind === 'token') return `The ${code(i.name)} token`;
  return `The ${code(i.name)} icon`;
}

/** The before and after example: a code block per language, or none when nothing can be written for it. */
function example(i: Item): string[] {
  const r = i.deprecation.replacement;
  const block = (lang: string, before: string, after: string | undefined) => ['```' + lang, `// Before`, before, ...(after === undefined ? [] : ['', `// After`, after]), '```'];
  if (i.kind === 'token') {
    if (!r) return [];
    return [
      '```css', '/* Before */', `var(${cssVarOf(i.name)})`, '', '/* After */', `var(${cssVarOf(r)})`, '```',
      '',
      ...block('ts', `cssVar[${JSON.stringify(i.name)}]`, `cssVar[${JSON.stringify(r)}]`),
    ];
  }
  const tag = pascal(i.name);
  if (i.kind === 'component') return r ? block('tsx', `<${tag} />`, `<${pascal(r)} />`) : [];
  if (i.kind === 'prop') return block('tsx', `<${tag} ${i.prop}={value} />`, r ? `<${tag} ${r}={value} />` : `<${tag} />`);
  if (i.kind === 'value') return block('tsx', `<${tag} ${i.prop}="${i.value}" />`, r ? `<${tag} ${i.prop}="${r}" />` : `<${tag} />`);
  return block('tsx', `<Icon name="${i.name}" />`, r ? `<Icon name="${r}" />` : undefined);
}

function entry(i: Item, removed?: { deprecatedIn: string }): string[] {
  const d = i.deprecation;
  const what = removed ? `${title(i)} is removed. It was deprecated in ${removed.deprecatedIn}: ${d.reason}` : `${title(i)} is deprecated: ${d.reason}`;
  const replacement = d.replacement
    ? ` Use ${i.kind === 'component' ? `the ${pascal(d.replacement)} component` : i.kind === 'prop' ? code(d.replacement) : i.kind === 'value' ? code(`${i.prop}="${d.replacement}"`) : code(d.replacement)} instead.`
    : removed ? '' : ' It has no replacement; stop using it before it is removed.';
  const out = [`### ${title(i)}`, '', `${what}${/[.!?]$/.test(what) ? '' : '.'}${replacement}`, ''];
  const ex = example(i);
  if (ex.length) out.push(...ex, '');
  if (d.migration) out.push(d.migration, '');
  return out;
}

/** Every deprecated item an API holds. */
function itemsOf(api: Api): Item[] {
  const out: Item[] = [];
  for (const [name, c] of Object.entries(api.components)) {
    if (c.deprecated) out.push({ key: `component:${name}`, kind: 'component', name, deprecation: c.deprecated });
    for (const [prop, p] of Object.entries(c.props)) {
      if (p.deprecated) out.push({ key: `prop:${name}.${prop}`, kind: 'prop', name, prop, deprecation: p.deprecated });
      for (const [value, d] of Object.entries(p.deprecatedValues ?? {})) out.push({ key: `value:${name}.${prop}.${value}`, kind: 'value', name, prop, value, deprecation: d });
    }
  }
  for (const [path, t] of Object.entries(api.tokens)) if (t.deprecated) out.push({ key: `token:${path}`, kind: 'token', name: path, deprecation: t.deprecated });
  for (const [name, i] of Object.entries(api.icons)) if (i.deprecated) out.push({ key: `icon:${name}`, kind: 'icon', name, deprecation: i.deprecated });
  return out;
}

/** Whether an API still has an item (a removed one is gone, along with its component or prop). */
function has(api: Api | Set<string>, i: Item): boolean {
  if (api instanceof Set) return api.has(i.key);
  const c = api.components[i.name];
  if (i.kind === 'component') return !!c;
  if (i.kind === 'prop') return !!c?.props[i.prop!];
  if (i.kind === 'value') { const p = c?.props[i.prop!]; return !!p && p.type.includes(`'${i.value}'`); }
  if (i.kind === 'token') return i.name in api.tokens;
  return i.name in api.icons;
}

/** The deprecations in the current sources, and the keys of everything that exists now. */
function current(inputs: MigrationInputs): { items: Item[]; keys: Set<string> } {
  const items: Item[] = [];
  const keys = new Set<string>();
  const keep = (d: { reason: string; replacement?: string; migration?: string }, rename: (s: string) => string = (s) => s): ApiDeprecation =>
    ({ reason: d.reason, ...(d.replacement ? { replacement: rename(d.replacement) } : {}), ...(d.migration ? { migration: d.migration } : {}) });
  for (const s of inputs.specs) {
    keys.add(`component:${s.name}`);
    if (s.deprecated) items.push({ key: `component:${s.name}`, kind: 'component', name: s.name, deprecation: keep(s.deprecated) });
    for (const [name, p] of Object.entries(s.props ?? {})) {
      const prop = camel(name);
      keys.add(`prop:${s.name}.${prop}`);
      for (const v of p.values ?? []) keys.add(`value:${s.name}.${prop}.${v}`);
      if (p.deprecated) items.push({ key: `prop:${s.name}.${prop}`, kind: 'prop', name: s.name, prop, deprecation: keep(p.deprecated, camel) });
      for (const [value, d] of Object.entries(p['deprecated-values'] ?? {})) items.push({ key: `value:${s.name}.${prop}.${value}`, kind: 'value', name: s.name, prop, value, deprecation: keep(d) });
    }
  }
  for (const t of inputs.explorer.tokens) {
    if (t.tier !== 'semantic' && t.tier !== 'shared') continue;
    keys.add(`token:${t.path}`);
    if (t.deprecated) items.push({ key: `token:${t.path}`, kind: 'token', name: t.path, deprecation: keep(t.deprecated) });
  }
  for (const i of inputs.icons ?? []) {
    keys.add(`icon:${i.name}`);
    if (i.deprecated) items.push({ key: `icon:${i.name}`, kind: 'icon', name: i.name, deprecation: keep(i.deprecated) });
  }
  return { items, keys };
}

export function migrationMarkdown(inputs: MigrationInputs): string {
  const since = inputs.since ?? (() => UNRELEASED);
  const releases = inputs.releases ?? [];
  const now = current(inputs);
  // Each group: the deprecations first shipped in it, and the removals it made.
  const groups = new Map<string, { deprecated: Item[]; removed: Array<{ item: Item; deprecatedIn: string }> }>();
  const group = (v: string) => groups.get(v) ?? (groups.set(v, { deprecated: [], removed: [] }), groups.get(v)!);
  for (const i of now.items) group(since(i.key)).deprecated.push(i);
  const steps: Array<{ before: Api; after: Api | Set<string>; version: string }> = releases.slice(1).map((r, n) => ({ before: releases[n]!.api, after: r.api, version: r.version }));
  if (releases.length) steps.push({ before: releases.at(-1)!.api, after: now.keys, version: UNRELEASED });
  for (const { before, after, version } of steps) {
    for (const i of itemsOf(before)) {
      // A removed component takes its props and values with it: one entry, for the component.
      const gone = (i.kind === 'prop' || i.kind === 'value') && !has(after, { ...i, kind: 'component', key: `component:${i.name}` });
      if (!gone && !has(after, i)) group(version).removed.push({ item: i, deprecatedIn: since(i.key) });
    }
  }
  const order = [UNRELEASED, ...releases.map((r) => r.version).reverse()].filter((v) => groups.has(v));
  const out = [
    '<!-- Generated by ds generate from the deprecations in the sources and the snapshots in releases/ (generators/docs/migration.ts). Do not edit. -->',
    '',
    '# Migration guide',
    '',
    'What was deprecated or removed in each release, newest first, with what to use instead (ADR 042). A deprecated item still works and builds warn where it is used; it is removed in a later release, which is a major release (a minor one before 1.0). The changelog links here.',
    '',
  ];
  if (!order.length) out.push('Nothing has been deprecated or removed yet.', '');
  for (const v of order) {
    const g = groups.get(v)!;
    out.push(`<a id="${v === UNRELEASED ? UNRELEASED : `v${v}`}"></a>`, '', `## ${v === UNRELEASED ? 'Unreleased' : v}`, '');
    if (g.removed.length) out.push(...g.removed.flatMap((r) => entry(r.item, { deprecatedIn: r.deprecatedIn })));
    if (g.deprecated.length) out.push(...g.deprecated.flatMap((i) => entry(i)));
  }
  return out.join('\n');
}
