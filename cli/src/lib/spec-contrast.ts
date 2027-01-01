// Contrast on the resolved table: each part's foreground against the background it sits on, in every
// combination of props and state and every brand, theme, and density, at the minimums the spec's
// accessibility.contrast declares, or WCAG AA for any it leaves out. Text parts (those binding typography) use the text minimum; graphical
// parts (child components such as icons, and parts binding a size) use the non-text minimum.
//
// - A part sits on its own background, or else the root part's. A part with no background in that chain
//   sits on whatever surface holds the component, so its text is checked against every surface.
// - Disabled rows are skipped: WCAG 2.2 exempts inactive components from contrast minimums.
// - Against the page: a part with a border is told apart from every surface (color.surface.default, raised,
//   sunken) by its background or its border, and a focus ring, drawn outside the part, meets the non-text
//   minimum against every surface (WCAG 1.4.11).
// - A failing pair of tokens is reported once, with the rows and axes where it fails.

import type { Issue } from './issues.ts';
import type { LoadedYaml } from './yaml.ts';
import type { Spec } from './specs.ts';
import type { ResolvedTable } from './expand.ts';
import type { PermutationTokens } from './tokens/contrast.ts';
import { contrastRatio, describe } from './tokens/contrast.ts';

type Kind = 'text' | 'non-text';

const WCAG_AA: Record<Kind, number> = { text: 4.5, 'non-text': 3 };

interface Pair {
  kind: Kind;
  min: number;
  foreground: string;
  background: string;
  parts: Set<string>;
  rows: Array<Record<string, string>>;
  layers: Set<string>;
}

export function checkTableContrast(y: LoadedYaml<Spec>, table: ResolvedTable, perms: PermutationTokens[]): Issue[] {
  // WCAG AA is the floor: a minimum the spec leaves out (or the whole field) checks at AA.
  const mins = { ...WCAG_AA, ...y.data.accessibility.contrast };
  if (!perms.length) return [];
  const root = Object.keys(y.data.anatomy)[0]!;
  const checked = table.rows.filter((r) => r.state !== 'disabled');
  const label = (r: (typeof checked)[number]) => ({ ...r.props, state: r.state });

  const pairs = new Map<string, Pair>();
  for (const row of checked) {
    for (const [name, part] of Object.entries(row.parts)) {
      const fg = part.bindings.foreground;
      const bg = part.bindings.background ?? row.parts[root]!.bindings.background;
      if (!fg || !bg) continue;
      const kind: Kind | undefined = part.bindings.typography ? 'text' : part.component || part.bindings.size ? 'non-text' : undefined;
      const min = kind && mins[kind];
      if (!kind || min === undefined) continue;
      const key = `${kind}|${fg.token}|${bg.token}`;
      const pair = pairs.get(key) ?? { kind, min, foreground: fg.token, background: bg.token, parts: new Set(), rows: [], layers: new Set() };
      pair.parts.add(name);
      pair.rows.push(label(row));
      pair.layers.add(fg.from).add(bg.from);
      pairs.set(key, pair);
    }
  }

  const issues: Issue[] = [];
  const maps = perms.map((p) => new Map(p.tokens.map((t) => [t.path, t.value])));
  for (const pair of pairs.values()) {
    let worst = Infinity;
    const failed: PermutationTokens['inputs'][] = [];
    perms.forEach((p, i) => {
      const fg = maps[i]!.get(pair.foreground);
      const bg = maps[i]!.get(pair.background);
      if (typeof fg !== 'string' || typeof bg !== 'string') return;
      const ratio = contrastRatio(fg, bg);
      if (ratio < pair.min) {
        failed.push(p.inputs);
        worst = Math.min(worst, ratio);
      }
    });
    if (!failed.length) continue;
    const field = ['accessibility', 'contrast', pair.kind];
    const where = describe(pair.rows, checked.map(label));
    issues.push({
      severity: 'error',
      file: y.file,
      line: y.lineOf(field),
      field: field.join('.'),
      expected: `${pair.kind} contrast of at least ${pair.min}:1 for ${[...pair.parts].join(', ')} on the background it sits on, but ${pair.foreground} on ${pair.background} is ${worst.toFixed(2)}:1 (${where}; ${describe(failed, perms.map((p) => p.inputs))})`,
      fix: `change ${pair.foreground} or ${pair.background} in tokens/ (and declare the pair in org.datum.contrast so the token gate guards it), or bind other tokens in ${[...pair.layers].map((l) => `tokens.${l}`).join(' or ')}`,
    });
  }
  issues.push(...checkAgainstSurfaces(y, checked, label, mins, perms, maps));
  return issues;
}

/** The surfaces a component can sit on. */
export const SURFACES = ['color.surface.default', 'color.surface.raised', 'color.surface.sunken'] as const;

function checkAgainstSurfaces(
  y: LoadedYaml<Spec>,
  rows: ResolvedTable['rows'],
  label: (r: ResolvedTable['rows'][number]) => Record<string, string>,
  mins: Record<Kind, number>,
  perms: PermutationTokens[],
  maps: Map<string, unknown>[],
): Issue[] {
  const min = mins['non-text'];
  const root = Object.keys(y.data.anatomy)[0]!;
  interface Failure { kind: Kind; what: string; tokens: string; worst: number; rows: Array<Record<string, string>>; failed: PermutationTokens['inputs'][]; layer: string }
  const failures = new Map<string, Failure>();
  const ratio = (i: number, a: string, b: string) => {
    const fa = maps[i]!.get(a);
    const fb = maps[i]!.get(b);
    return typeof fa === 'string' && typeof fb === 'string' ? contrastRatio(fa, fb) : Infinity;
  };
  const note = (key: string, f: Omit<Failure, 'rows' | 'failed' | 'worst'>, row: Record<string, string>, inputs: PermutationTokens['inputs'], r: number) => {
    const cur = failures.get(key) ?? { ...f, worst: Infinity, rows: [], failed: [] };
    if (!cur.rows.some((x) => JSON.stringify(x) === JSON.stringify(row))) cur.rows.push(row);
    if (!cur.failed.includes(inputs)) cur.failed.push(inputs);
    cur.worst = Math.min(cur.worst, r);
    failures.set(key, cur);
  };
  for (const row of rows) {
    for (const [name, part] of Object.entries(row.parts)) {
      const border = part.bindings['border-color'];
      const ring = part.bindings['focus-ring-color'];
      const bg = part.bindings.background;
      const text = part.bindings.typography && !bg && !row.parts[root]!.bindings.background ? part.bindings.foreground : undefined;
      perms.forEach((p, i) => {
        for (const surface of SURFACES) {
          if (border) {
            const r = ratio(i, border.token, surface);
            const viaBackground = bg ? ratio(i, bg.token, surface) : 0;
            if (r < min && viaBackground < min) {
              note(`border|${name}|${border.token}|${surface}`, { kind: 'non-text', what: `${name}'s border, or its background, against ${surface}`, tokens: `${border.token} on ${surface}`, layer: border.from }, label(row), p.inputs, r);
            }
          }
          // Text with nothing behind it in the component sits straight on the surface.
          if (text) {
            const r = ratio(i, text.token, surface);
            if (r < mins.text) note(`text|${name}|${text.token}|${surface}`, { kind: 'text', what: `${name}'s text against ${surface}`, tokens: `${text.token} on ${surface}`, layer: text.from }, label(row), p.inputs, r);
          }
          if (ring) {
            const r = ratio(i, ring.token, surface);
            if (r < min) note(`ring|${name}|${ring.token}|${surface}`, { kind: 'non-text', what: `${name}'s focus ring against ${surface}`, tokens: `${ring.token} on ${surface}`, layer: ring.from }, label(row), p.inputs, r);
          }
        }
      });
    }
  }
  return [...failures.values()].map((f) => ({
    severity: 'error' as const,
    file: y.file,
    line: y.lineOf(['accessibility', 'contrast', f.kind]),
    field: `accessibility.contrast.${f.kind}`,
    expected: `${f.kind} contrast of at least ${mins[f.kind]}:1 for ${f.what}, but ${f.tokens} is ${f.worst.toFixed(2)}:1 (${describe(f.rows, rows.map(label))}; ${describe(f.failed, perms.map((p) => p.inputs))})`,
    fix: `change the token in tokens/ (and declare the pair in org.datum.contrast so the token gate guards it), or bind another in tokens.${f.layer}`,
  }));
}
