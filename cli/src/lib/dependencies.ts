// The Dependencies and Styling data for Storybook's Architecture pages (m7-analysis). ds analyze builds it from
// the specs, their resolved tables (packages/specs/), the token data (packages/tokens/explorer.json), each
// token's references as written in tokens/, and the generated files. Datum's dependencies run mostly through
// tokens, so a component's data names what it places, the glyphs it passes, every token it binds with the
// rows that bind it, and the files generated from it; each token names the tokens it references, the ones that
// reference it, and the component parts that bind it.
//
// No file access here: ds analyze and the Storybook pages (in the browser) run these same functions, so a
// blast radius on the page is computed by the code the CLI tests.

import type { Spec } from './specs.ts';
import type { ResolvedTable } from './expand.ts';
import type { ExplorerToken, Tier } from './tokens/explorer-types.ts';

export interface DependencyInputs {
  specs: Spec[];
  tables: ResolvedTable[];
  tokens: ExplorerToken[];
  /** For each token: the tokens its value references in any source file (a composite's fields included), and those files. */
  refs: Record<string, { refs: string[]; files: string[] }>;
  /** Every generated file, repo-relative: each component's are picked out by name. */
  outputs: string[];
}

/** One part property of one component that binds a token, and how many of its resolved rows do. */
export interface TokenUse {
  component: string;
  part: string;
  property: string;
  rows: number;
}

export interface TokenEntry {
  path: string;
  type: string;
  tier: Tier;
  provisional?: true;
  /** The axes whose context changes its value. */
  dependsOn: string[];
  /** The tokens its value references directly, in any context. */
  refs: string[];
  /** The tokens that reference it directly. */
  referencedBy: string[];
  /** The source files that define it. */
  files: string[];
  usedBy: TokenUse[];
}

export interface BindingEntry {
  part: string;
  property: string;
  tokens: Array<{ token: string; rows: number; layers: string[]; inherited?: string }>;
}

export interface ComponentEntry {
  name: string;
  title: string;
  category: string;
  status: Spec['status'];
  spec: string;
  /** Components it places (instance edges), with the parts that are them. */
  places: Array<{ component: string; parts: string[] }>;
  placedBy: Array<{ component: string; parts: string[] }>;
  /** Glyphs it always passes, by name. */
  glyphs: string[];
  /** Its icon props: any glyph in the icon set. */
  iconProps: string[];
  bindings: BindingEntry[];
  /** For each resolved row, the tokens it binds, as indexes into DependencyData.tokens. */
  rowTokens: number[][];
  outputs: string[];
}

export interface DependencyData {
  components: ComponentEntry[];
  tokens: TokenEntry[];
}

const sortBy = <T>(xs: T[], key: (x: T) => string) => [...xs].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
const uniq = (xs: string[]) => [...new Set(xs)].sort();

/** The generated files of one component, by the folders and names each generator writes. */
export function componentOutputs(name: string, outputs: string[]): string[] {
  const mine = (p: string) =>
    p.startsWith(`packages/react/src/${name}/`) ||
    p === `stories/${name}.stories.tsx` ||
    p === `packages/specs/${name}.json` ||
    p === `packages/docs/${name}.json` ||
    p === `packages/docs/${name}.md` ||
    p === `packages/figma/code-connect/${name}.figma.ts` ||
    new RegExp(`^packages/figma/\\d+-${name}\\.js$`).test(p);
  return outputs.filter(mine).sort();
}

export function buildDependencies(input: DependencyInputs): DependencyData {
  const tokenPaths = input.tokens.map((t) => t.path);
  const index = new Map(tokenPaths.map((p, i) => [p, i]));
  const referencedBy = new Map<string, string[]>();
  for (const [path, r] of Object.entries(input.refs)) for (const ref of r.refs) referencedBy.set(ref, [...(referencedBy.get(ref) ?? []), path]);
  const uses = new Map<string, TokenUse[]>();
  const placedBy = new Map<string, Map<string, string[]>>();

  const components = sortBy(input.specs, (s) => s.name).map((spec): ComponentEntry => {
    const table = input.tables.find((t) => t.component === spec.name);
    const places = new Map<string, string[]>();
    const glyphs: string[] = [];
    for (const [part, p] of Object.entries(spec.anatomy)) {
      if (!p.component) continue;
      places.set(p.component, [...(places.get(p.component) ?? []), part]);
      const name = p.props?.name;
      if (p.component === 'icon' && typeof name === 'string' && !name.startsWith('{')) glyphs.push(name);
    }
    for (const [c, parts] of places) {
      const by = placedBy.get(c) ?? new Map<string, string[]>();
      by.set(spec.name, parts);
      placedBy.set(c, by);
    }

    // part.property -> token -> { rows, layers, inherited }
    const bound = new Map<string, Map<string, { rows: number; layers: Set<string>; inherited?: string }>>();
    const rowTokens = (table?.rows ?? []).map((row) => {
      const inRow = new Set<number>();
      for (const [part, rp] of Object.entries(row.parts)) {
        for (const [property, b] of Object.entries(rp.bindings)) {
          if (!b) continue;
          const key = `${part}\u0000${property}`;
          const byToken = bound.get(key) ?? new Map();
          const e = byToken.get(b.token) ?? { rows: 0, layers: new Set<string>(), ...(b.inherited ? { inherited: b.inherited } : {}) };
          e.rows++;
          e.layers.add(b.from);
          byToken.set(b.token, e);
          bound.set(key, byToken);
          const i = index.get(b.token);
          if (i !== undefined) inRow.add(i);
        }
      }
      return [...inRow].sort((a, b) => a - b);
    });

    const bindings: BindingEntry[] = [...bound].map(([key, byToken]) => {
      const [part, property] = key.split('\u0000') as [string, string];
      const tokens = sortBy([...byToken], ([t]) => t).map(([token, e]) => {
        uses.set(token, [...(uses.get(token) ?? []), { component: spec.name, part, property, rows: e.rows }]);
        return { token, rows: e.rows, layers: [...e.layers], ...(e.inherited ? { inherited: e.inherited } : {}) };
      });
      return { part, property, tokens };
    });

    return {
      name: spec.name,
      title: spec.title,
      category: spec.category,
      status: spec.status,
      spec: `specs/${spec.name}/${spec.name}.spec.yaml`,
      places: [...places].map(([component, parts]) => ({ component, parts })),
      placedBy: [],
      glyphs: uniq(glyphs),
      iconProps: Object.entries(spec.props ?? {}).filter(([, p]) => p.type === 'icon').map(([n]) => n),
      bindings,
      rowTokens,
      outputs: componentOutputs(spec.name, input.outputs),
    };
  });
  for (const c of components) c.placedBy = sortBy([...(placedBy.get(c.name) ?? [])], ([n]) => n).map(([component, parts]) => ({ component, parts }));

  const tokens = input.tokens.map((t): TokenEntry => ({
    path: t.path,
    type: t.type,
    tier: t.tier,
    ...(t.provisional ? { provisional: true as const } : {}),
    dependsOn: t.dependsOn,
    refs: uniq(input.refs[t.path]?.refs ?? []),
    referencedBy: uniq(referencedBy.get(t.path) ?? []),
    files: uniq(input.refs[t.path]?.files ?? []),
    usedBy: uses.get(t.path) ?? [],
  }));
  return { components, tokens };
}

export type BlastPick = { token: string } | { component: string };

export interface Blast {
  /** The tokens whose value changes: the one picked and every token that references it, at any depth. */
  tokens: string[];
  /** Components that change: those binding a changed token (with the rows that do), the one picked, and every
   *  component that places one of those, through instance edges at any depth. */
  components: Array<{ name: string; rows: number; total: number; via: 'picked' | 'binds' | 'places'; through?: string }>;
  /** Generated files rewritten. A token value change rewrites the token outputs (packages/tokens/, the Figma
   *  variables chunk) and the docs of each component that binds a changed token, which show resolved values; its
   *  CSS, React, stories, and resolved table name tokens, not values, so they stay. A component change can rewrite
   *  each of its own files. A placer's files change only when a change reaches what it passes (a renamed prop),
   *  so they are never listed: ds sync shows the rest when it runs. */
  outputs: string[];
}

const FIGMA_MANIFEST = 'packages/figma/manifest.json';

/** The token outputs a token value change rewrites: every file under packages/tokens/, the Figma variables chunk,
 *  and the Figma manifest, which records each chunk's size. */
export const tokenOutputs = (outputs: string[]) =>
  outputs.filter((p) => p.startsWith('packages/tokens/') || /^packages\/figma\/\d+-variables\.js$/.test(p) || p === FIGMA_MANIFEST);

/** The files a value change rewrites for a component that binds the token: its docs, which show resolved values. */
const valueOutputs = (c: ComponentEntry) => c.outputs.filter((p) => p.startsWith('packages/docs/'));

/** What changing one or more tokens and components changes. Several picks are one change: rows are counted once. */
export function blastRadius(data: DependencyData, picks: BlastPick | BlastPick[], outputs: string[] = []): Blast {
  const list = Array.isArray(picks) ? picks : [picks];
  const byName = new Map(data.components.map((c) => [c.name, c]));
  const byPath = new Map(data.tokens.map((t) => [t.path, t]));
  const changed = new Set<string>();
  const hits = new Map<string, Blast['components'][number]>();
  const files = new Set<string>();

  const queue = list.flatMap((p) => ('token' in p && byPath.has(p.token) ? [p.token] : []));
  while (queue.length) {
    const p = queue.shift()!;
    if (changed.has(p)) continue;
    changed.add(p);
    queue.push(...(byPath.get(p)?.referencedBy ?? []));
  }
  const ids = new Set(data.tokens.flatMap((t, i) => (changed.has(t.path) ? [i] : [])));
  for (const c of data.components) {
    const rows = c.rowTokens.filter((r) => r.some((i) => ids.has(i))).length;
    if (rows) hits.set(c.name, { name: c.name, rows, total: c.rowTokens.length, via: 'binds' });
  }
  if (changed.size) tokenOutputs(outputs).forEach((f) => files.add(f));
  for (const h of hits.values()) valueOutputs(byName.get(h.name)!).forEach((f) => files.add(f));
  for (const p of list) {
    if (!('component' in p) || !byName.has(p.component)) continue;
    const c = byName.get(p.component)!;
    hits.set(c.name, { name: c.name, rows: c.rowTokens.length, total: c.rowTokens.length, via: 'picked' });
    c.outputs.forEach((f) => files.add(f));
    if (c.outputs.some((f) => f.startsWith('packages/figma/'))) files.add(FIGMA_MANIFEST);
  }

  // An instance edge carries the change on to each placer, which shows it through its instances.
  const placers = [...hits.keys()];
  while (placers.length) {
    const name = placers.shift()!;
    for (const by of byName.get(name)?.placedBy ?? []) {
      if (hits.has(by.component)) continue;
      const placer = byName.get(by.component)!;
      hits.set(by.component, { name: by.component, rows: 0, total: placer.rowTokens.length, via: 'places', through: name });
      placers.push(by.component);
    }
  }

  return { tokens: [...changed].sort(), components: sortBy([...hits.values()], (c) => c.name), outputs: [...files].sort() };
}

/** The blast radius of a change to these source paths: each token a token file defines, and each spec's component. */
export function blastOfPaths(data: DependencyData, paths: string[], outputs: string[] = []): Blast | null {
  const picks: BlastPick[] = [];
  for (const path of paths) {
    for (const t of data.tokens) if (t.files.includes(path) || (path.endsWith('/') && t.files.some((f) => f.startsWith(path)))) picks.push({ token: t.path });
    for (const c of data.components) if (c.spec === path || (path.endsWith('/') && c.spec.startsWith(path))) picks.push({ component: c.name });
  }
  return picks.length ? blastRadius(data, picks, outputs) : null;
}
