// Contrast on the resolved table: each part's foreground against the background it sits on, in every
// combination of props and state and every brand, theme, and density, at the minimums the spec's
// accessibility.contrast declares, or WCAG AA for any it leaves out. Text parts (those binding typography) use the text minimum; graphical
// parts (child components such as icons, and parts binding a size) use the non-text minimum.
//
// - A part sits on its own background, or else the root part's. A part with no background in that chain
//   sits on whatever surface holds the component, which the token gate (org.datum.contrast) covers.
// - Disabled rows are skipped: WCAG 2.2 exempts inactive components from contrast minimums.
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
  return issues;
}
