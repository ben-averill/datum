// DESIGN.md generator (ADR 039). Pure function: the token explorer data, each component's docs data, and the
// manifest in; one DESIGN.md per brand out, in Google Labs' design.md format (version alpha). Front matter holds the
// brand's values (colors in light and dark groups, typography, rounded, spacing) and a recipe per component variant
// and state, from the resolved rows. The body follows the format's section order, then Datum's own sections.
// Judgment the system has not made (brand, style, voice) is said to be a template default, never invented.

import type { DocsData } from '../docs/types.ts';
import type { ExplorerData, ExplorerToken } from '../../cli/src/lib/tokens/explorer-types.ts';
import type { Manifest } from '../manifest/types.ts';

export const DESIGN_PACKAGE = 'packages/design';
export const ROOT_DESIGN_FILE = 'DESIGN.md';
export const designFileOf = (brand: string) => `${DESIGN_PACKAGE}/${brand}/DESIGN.md`;

export interface DesignInputs {
  explorer: ExplorerData;
  docs: DocsData[];
  manifest: Manifest;
}

type Values = Record<string, string>;
const THEMES = ['light', 'dark'] as const;
// Deprecated tokens are left out, so an agent never picks one up as design context (ADR 042).
const BINDABLE = (t: ExplorerToken) => (t.tier === 'semantic' || t.tier === 'shared') && !t.deprecated;

/** The format's component properties, from Datum's part properties (root part only). */
const PROPERTY: Record<string, string> = {
  background: 'backgroundColor',
  foreground: 'textColor',
  typography: 'typography',
  radius: 'rounded',
  'padding-inline': 'padding',
  'min-height': 'height',
  size: 'size',
};

const q = (s: string) => JSON.stringify(s);
const rest = (path: string) => path.split('.').slice(1).join('-');

/** Where a Datum token lives in the front matter, or undefined when the front matter leaves it out. */
function refOf(t: ExplorerToken, theme: string): string | undefined {
  const [head, ...tail] = t.path.split('.');
  if (head === 'color') return t.dependsOn.includes('theme') ? `colors.${theme}.${rest(t.path)}` : `colors.${rest(t.path)}`;
  if (head === 'typography') return `typography.${rest(t.path)}`;
  if (head === 'radius') return `rounded.${tail.join('-')}`;
  if (head === 'space') return `spacing.${tail.join('-')}`;
  if (head === 'control' && tail.at(-1) === 'radius') return `rounded.control.${tail.slice(0, -1).join('-')}`;
  if (head === 'control' || head === 'icon') return t.type === 'dimension' ? `spacing.${head}.${tail.join('-')}` : undefined;
  return undefined;
}

/** A typography summary as the explorer writes it: "500 16px/1.5 family; letter-spacing 0px". */
function typographyOf(value: string): Values | undefined {
  const m = /^(\d+) (\S+)\/(\S+) (.+); letter-spacing (\S+)$/.exec(value);
  return m ? { fontFamily: m[4]!, fontSize: m[2]!, fontWeight: m[1]!, lineHeight: m[3]!, letterSpacing: m[5]! } : undefined;
}

function valueIn(explorer: ExplorerData, t: ExplorerToken, inputs: Record<string, string>): string {
  if (t.values.length === 1) return t.type === 'color' ? (t.values[0]!.hex ?? t.values[0]!.value) : t.values[0]!.value;
  const i = explorer.permutations.findIndex((p) => Object.entries(inputs).every(([k, v]) => p.inputs[k] === v));
  const v = t.values[i]!;
  return t.type === 'color' ? (v.hex ?? v.value) : v.value;
}

interface Recipe { name: string; props: Values }

/** One recipe per variant and state at the default size, holding the properties that differ from rest. */
function recipesOf(d: DocsData, tokens: Map<string, ExplorerToken>): Recipe[] {
  const defaults = Object.fromEntries(d.dimensions.map((dim) => [dim.prop, d.props.find((p) => p.name === dim.prop)?.default?.replace(/'/g, '') ?? dim.values[0]!]));
  const variants = d.dimensions.filter((dim) => dim.prop !== 'size');
  const root = d.anatomy[0]?.part;
  const propsOf = (row: DocsData['rows'][number]) => {
    const out: Values = {};
    for (const b of row.bindings) {
      const key = PROPERTY[b.property];
      const t = tokens.get(b.token);
      const ref = t && refOf(t, 'light');
      if (!key || !ref || (b.part !== root && key !== 'size' && key !== 'typography')) continue;
      out[key] ??= `{${ref}}`;
    }
    return out;
  };
  const recipes: Recipe[] = [];
  const atDefault = (row: DocsData['rows'][number], except: string[]) => d.dimensions.every((dim) => except.includes(dim.prop) || row.props[dim.prop] === defaults[dim.prop]) && !row.container;
  for (const row of d.rows.filter((r) => atDefault(r, variants.map((v) => v.prop)))) {
    const base = [d.name, ...variants.map((v) => row.props[v.prop]!)].join('-');
    const props = propsOf(row);
    if (row.state === 'rest') { if (Object.keys(props).length) recipes.push({ name: base, props }); continue; }
    const restRow = d.rows.find((r) => r.state === 'rest' && d.dimensions.every((dim) => r.props[dim.prop] === row.props[dim.prop]) && r.container === row.container);
    const before = restRow ? propsOf(restRow) : {};
    const changed = Object.fromEntries(Object.entries(props).filter(([k, v]) => before[k] !== v));
    if (Object.keys(changed).length) recipes.push({ name: `${base}-${row.state}`, props: changed });
  }
  const size = d.dimensions.find((dim) => dim.prop === 'size');
  if (size) {
    for (const value of size.values) {
      const row = d.rows.find((r) => r.state === 'rest' && r.props.size === value && atDefault(r, ['size']));
      if (!row) continue;
      const props = Object.fromEntries(Object.entries(propsOf(row)).filter(([k]) => ['height', 'padding', 'size', 'rounded', 'typography'].includes(k)));
      if (Object.keys(props).length) recipes.push({ name: `${d.name}-${value}`, props });
    }
  }
  return recipes;
}

function yamlMap(entries: Array<[string, string | Values]>, indent: number): string[] {
  const pad = ' '.repeat(indent);
  return entries.flatMap(([k, v]) => (typeof v === 'string' ? [`${pad}${k}: ${q(v)}`] : [`${pad}${k}:`, ...Object.entries(v).map(([k2, v2]) => `${pad}  ${k2}: ${/^\d+$/.test(v2) ? v2 : q(v2)}`)]));
}

function frontMatter(i: DesignInputs, brand: string, tokens: ExplorerToken[], recipes: Recipe[]): string[] {
  const ctx = (theme: string) => ({ brand, theme, density: i.explorer.axes.find((a) => a.name === 'density')!.default });
  const colors = tokens.filter((t) => t.type === 'color');
  const flat = colors.filter((t) => !t.dependsOn.includes('theme'));
  const themed = colors.filter((t) => t.dependsOn.includes('theme'));
  const lines = [
    '---',
    'version: alpha',
    `name: ${q(`${i.manifest.name}, brand ${brand}`)}`,
    `description: ${q(`${i.manifest.description} This file is brand ${brand} at the default density, with light and dark colors.`)}`,
    'omitted:',
    '  - section: motion',
    `    reason: ${q('Datum defines no motion tokens yet; components animate only through their states.')}`,
    'colors:',
    `  primary: ${q(`{colors.light.${rest('color.action.primary.background')}}`)}`,
    ...yamlMap(flat.map((t) => [rest(t.path), valueIn(i.explorer, t, ctx('light'))]), 2),
    ...THEMES.flatMap((theme) => [`  ${theme}:`, ...yamlMap(themed.map((t) => [rest(t.path), valueIn(i.explorer, t, ctx(theme))]), 4)]),
    'typography:',
    ...yamlMap(tokens.filter((t) => t.type === 'typography').flatMap((t) => { const v = typographyOf(valueIn(i.explorer, t, ctx('light'))); return v ? [[rest(t.path), v] as [string, Values]] : []; }), 2),
    'rounded:',
    ...yamlMap(tokens.filter((t) => t.path.startsWith('radius.')).map((t) => [rest(t.path), valueIn(i.explorer, t, ctx('light'))]), 2),
    '  control:',
    ...yamlMap(tokens.filter((t) => /^control\.[^.]+\.radius$/.test(t.path)).map((t) => [t.path.split('.')[1]!, valueIn(i.explorer, t, ctx('light'))]), 4),
    'spacing:',
    ...yamlMap(tokens.filter((t) => t.path.startsWith('space.')).map((t) => [rest(t.path), valueIn(i.explorer, t, ctx('light'))]), 2),
    ...(['control', 'icon'] as const).flatMap((group) => [`  ${group}:`, ...yamlMap(tokens.filter((t) => t.path.startsWith(`${group}.`) && t.type === 'dimension' && !t.path.endsWith('.radius')).map((t) => [rest(t.path), valueIn(i.explorer, t, ctx('light'))]), 4)]),
    'components:',
    ...yamlMap(recipes.map((r) => [r.name, r.props]), 2),
    '---',
  ];
  return lines;
}

function body(i: DesignInputs, brand: string, tokens: ExplorerToken[], link: (path: string) => string): string[] {
  const m = i.manifest;
  const brands = m.axes.find((a) => a.name === 'brand')!;
  const density = m.axes.find((a) => a.name === 'density')!;
  const colors = tokens.filter((t) => t.type === 'color');
  const roles = [...new Set(colors.map((t) => t.path.split('.')[1]!))];
  const text = colors.filter((t) => t.contrast?.length);
  const typography = tokens.filter((t) => t.type === 'typography');
  const families = [...new Set(typography.map((t) => typographyOf(t.values[0]!.value)?.fontFamily).filter(Boolean))];
  const rules = [
    'Components MUST bind semantic or shared tokens (`color.*`, `typography.*`, `space.*`, `radius.*`, `control.*`, and the rest), never palette, dimension, font, or brand tokens.',
    'Text MUST meet 4.5:1 against its surface, and borders, icons, and focus rings 3:1, in every brand and theme; disabled states are exempt.',
    'Hover, pressed, and focus-visible are states the component shows on its own; they MUST NOT be props.',
    'A value that differs between brands, themes, or densities MUST come from a token, so switching `data-brand`, `data-theme`, or `data-density` changes it.',
    'A new shared-tier group (such as `control`) SHOULD be used by at least two components.',
  ];
  return [
    `# ${m.name}: brand ${brand}`,
    '',
    `Generated by ds generate from the tokens and the component specs (ADR 039). Do not edit: change the sources, then run npm run generate. The other brands' files are in ${brands.contexts.filter((b) => b !== brand).map((b) => `[brand ${b}](${link(designFileOf(b))})`).join(', ') || 'none'}; the machine-readable index is [the manifest](${link('packages/manifest/manifest.json')}).`,
    '',
    '## Overview',
    '',
    `${m.name} is an unbranded, spec-driven design system, built to be forked: a template for trying design system pipelines and architectures. Its YAML specs and DTCG tokens are the only sources, and React, Storybook, Figma, and docs are generated from them.`,
    '',
    `This file describes brand ${brand}, one of ${brands.contexts.length} placeholder brands (${brands.contexts.join(', ')}). Every hue, type family, and radius here is a placeholder that a fork replaces. What carries over is the structure: the token tiers, the brand, theme, and density axes, and the rules under Do's and Don'ts.`,
    '',
    '- **Brand and style:** a template default. No personality, audience, or mood has been chosen; when a fork chooses one, it belongs here, written in the sources.',
    `- **Feel:** neutral and functional, with one accent color for actions and ${density.contexts.length} densities (${density.contexts.join(' and ')}).`,
    '',
    '## Colors',
    '',
    `Colors are semantic roles, never raw palette steps: ${roles.map((r) => `${r} (${colors.filter((t) => t.path.split('.')[1] === r).length})`).join(', ')}. Each role has a light and a dark value, under \`colors.light\` and \`colors.dark\`; \`primary\` is the primary action background. The values are oklch placeholders derived from one hue per brand, written here as sRGB hex.`,
    '',
    `${text.length} foreground colors declare the surfaces they must stand apart from, and \`ds validate\` checks each pair in every brand and theme.`,
    '',
    '## Typography',
    '',
    `${typography.length} composites in four roles: body, label, heading, and code, each in sm, md, and lg. Families are system font stacks (${families.length} in this brand), placeholders for a fork's type. Headings keep their size in both densities; body, label, and control text step down one size in compact.`,
    '',
    '## Layout',
    '',
    `Spacing is a scale from \`space.2xs\` to \`space.2xl\` at the ${density.default} density; compact tightens it. Controls share one sizing group, \`control.{sm,md,lg}\` (height, padding, gap, radius), so a button and a future input line up. Components that fill their container may respond to its width at \`container.sm\`, \`container.md\`, and \`container.lg\`.`,
    '',
    '## Elevation & Depth',
    '',
    'There are no shadow tokens. Hierarchy comes from three surfaces, `surface.default`, `surface.raised`, and `surface.sunken`, and from borders: a part with a border must stand apart from every surface by its border or its background.',
    '',
    '## Shapes',
    '',
    'Corners come from `rounded` (sm, md, lg, full); controls take theirs from `rounded.control`, one per control size, which each brand maps to its own step.',
    '',
    '## Voice & Content Strategy',
    '',
    'A template default: no tone of voice has been chosen. The rules that exist are per component, in each spec\'s usage guidance, such as naming a button\'s action with a verb. Interface copy in sentence case.',
    '',
    '## Components',
    '',
    ...m.components.flatMap((c) => [
      `### ${c.title}`,
      '',
      `${c.description} \`${c.import}\``,
      '',
      `Recipes: the \`${c.name}-*\` keys under \`components\`, one per variant and state at the default size, and one per size. The full API, every resolved row, and the accessibility contract are on [its docs page](${link(c.links.docs)}).`,
      '',
    ]),
    "## Do's and Don'ts",
    '',
    ...rules.map((r) => `- ${r}`),
    ...m.components.flatMap((c) => [...c.usage.do.map((x) => `- Do (${c.title.toLowerCase()}): ${x}`), ...c.usage.dont.map((x) => `- Don't (${c.title.toLowerCase()}): ${x}`)]),
    '',
    '## Accessibility',
    '',
    'Every component follows a WAI-ARIA Authoring Practices pattern, named in its spec. Every story is tested in each brand and theme, right to left, and compact, with axe-core, and each component\'s accessibility contract (role, name, keys, focus, announced states) is checked on the rendered component.',
    '',
    '## Icons',
    '',
    `${m.icons.length} Lucide glyphs; ${m.icons.filter((x) => x.mirror).length} mirror in right-to-left layouts (${m.icons.filter((x) => x.mirror).map((x) => x.name).join(', ')}). Icons take their size from \`spacing.icon\`, matching the line height of text at the same size, and follow the text color unless given a tone. The set is in [icons.json](${link(m.links.icons)}).`,
    '',
    '## Axes',
    '',
    ...m.axes.map((a) => `- **${a.name}:** ${a.contexts.join(', ')} (default ${a.default}). Set \`data-${a.name}\` on any element; nested regions work in any order.`),
    '',
    `Every value in every combination is in [the token data](${link(m.links.tokens)}).`,
    '',
  ];
}

/** One DESIGN.md per brand, and the default brand's at the repo root, keyed by their path from the repo root. */
export function generateDesignMd(i: DesignInputs): Map<string, string> {
  const tokens = i.explorer.tokens.filter(BINDABLE);
  const byPath = new Map(tokens.map((t) => [t.path, t]));
  const recipes = i.docs.slice().sort((a, b) => a.name.localeCompare(b.name)).flatMap((d) => recipesOf(d, byPath));
  const brands = i.explorer.axes.find((a) => a.name === 'brand')!;
  const files = new Map<string, string>();
  const write = (path: string, brand: string) => {
    const depth = path.split('/').length - 1;
    const link = (target: string) => `${'../'.repeat(depth)}${target}`;
    files.set(path, [...frontMatter(i, brand, tokens, recipes), '', ...body(i, brand, tokens, link)].join('\n'));
  };
  for (const brand of brands.contexts) write(designFileOf(brand), brand);
  write(ROOT_DESIGN_FILE, brands.default);
  return files;
}
