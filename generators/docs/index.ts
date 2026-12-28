// Docs generator (ADR 033). Pure function: the specs that have a React component, their resolved tables, the
// categories, the token explorer data, and the decision log in; the files of packages/docs/ out. The ds CLI
// owns reading and writing. Each component gets <name>.json, the data its Storybook Docs page shows
// (storybook/blocks/docs.tsx), and <name>.md, the same page as Markdown for agents and for reading on GitHub.
// Everything here is a fact from a source; judgment (usage) is written in the spec.

import type { Category, Spec } from '../../cli/src/lib/specs.ts';
import { layersOf } from '../../cli/src/lib/specs.ts';
import type { ResolvedTable } from '../../cli/src/lib/expand.ts';
import type { ExplorerData } from '../../cli/src/lib/tokens/explorer-types.ts';
import type { Adr } from '../../cli/src/lib/adrs.ts';
import { decisionsOf } from '../../cli/src/lib/adrs.ts';
import { camel, pascal, propType } from '../react/props.ts';
import type { DocsData, DocsDeprecation, DocsLink, DocsRowBinding, DocsToken } from './types.ts';
import type { Deprecation } from '../../cli/src/lib/tokens/deprecation.ts';
import type { MigrationRelease } from './migration.ts';
import { MIGRATION_FILE, migrationMarkdown } from './migration.ts';
import type { Scenario } from '../../cli/src/lib/pipeline.ts';
import { PLAYBOOKS_FILE, playbooksMarkdown } from './playbooks.ts';

export const DOCS_PACKAGE = 'packages/docs';
export const REACT_IMPORT = '@datum/react';

export interface DocsInputs {
  specs: Spec[];
  tables: Map<string, ResolvedTable>;
  categories: Category[];
  explorer: ExplorerData;
  adrs: Adr[];
  /** The repository's web address, for links; without one, links are paths from the repo root. */
  repository?: string;
  /** The change scenarios in pipeline.yaml, written as playbooks.md (ADR 037). */
  scenarios?: Scenario[];
  /** ADR 042: the release a deprecation first shipped in, by key (component:<name>, prop:<name>.<prop>, value:<name>.<prop>.<value>, token:<path>, icon:<name>); unreleased when none. */
  since?: (key: string) => string;
  /** The icon set, for the migration guide. */
  icons?: Array<{ name: string; deprecated?: { reason: string; replacement?: string } }>;
  /** The release snapshots, oldest first, for the migration guide's removals. */
  releases?: MigrationRelease[];
}

const literal = (value: string | number | boolean | null | undefined) => (value === undefined || value === null ? undefined : String(value));

/** A layer's place in the spec, as a reader would name it. */
function layerTitle(path: string[]): string {
  const [kind, a, b] = path.slice(1);
  if (kind === 'base') return 'Base';
  if (kind === 'variants') return `${camel(a!)}: ${b}`;
  if (kind === 'sizes') return `size: ${a}`;
  if (kind === 'containers') return `container ${a} and wider`;
  return `${a} state`;
}

/** A use of the component with its required props, each set to its example or default. */
function exampleOf(spec: Spec, component: string): string {
  const attrs = Object.entries(spec.props ?? {})
    .filter(([, p]) => p.required)
    .map(([name, p]) => {
      const v = p.example ?? p.default;
      if (v === undefined || v === null) return undefined;
      if (typeof v === 'boolean') return v ? camel(name) : undefined;
      return typeof v === 'number' ? `${camel(name)}={${v}}` : `${camel(name)}="${v}"`;
    })
    .filter(Boolean);
  return `<${component}${attrs.length ? ` ${attrs.join(' ')}` : ''} />`;
}

/** What npm run test-storybook runs each story in (storybook/vitest.config.ts makes the same list). */
function testModes(explorer: ExplorerData): string[] {
  const axis = (name: string) => explorer.axes.find((a) => a.name === name);
  const brand = axis('brand');
  const theme = axis('theme');
  const density = axis('density');
  const modes = (brand?.contexts ?? ['default']).flatMap((b) => (theme?.contexts ?? ['default']).map((t) => `brand ${b}, ${t} theme`));
  modes.push('right to left, at the defaults');
  for (const d of density?.contexts ?? []) if (d !== density!.default) modes.push(`${d} density, at the defaults`);
  return modes;
}

function docsOf(spec: Spec, table: ResolvedTable, inputs: DocsInputs): DocsData {
  const component = pascal(spec.name);
  const link = (label: string, path: string): DocsLink => ({ label, path, href: inputs.repository ? `${inputs.repository}/blob/main/${path}` : path });
  const category = inputs.categories.find((c) => c.id === spec.category);
  const since = inputs.since ?? (() => 'unreleased');
  const dep = (d: Deprecation, key: string, name: (s: string) => string = (s) => s): DocsDeprecation =>
    ({ reason: d.reason, ...(d.replacement ? { replacement: name(d.replacement) } : {}), ...(d.migration ? { migration: d.migration } : {}), since: since(key) });
  const rows = table.rows.map((r) => ({
    props: Object.fromEntries(Object.entries(r.props).map(([k, v]) => [camel(k), v])),
    ...(r.container ? { container: r.container } : {}),
    state: r.state,
    bindings: Object.entries(r.parts).flatMap(([part, p]) =>
      Object.entries(p.bindings).map(([property, b]): DocsRowBinding => ({ part, property, token: b!.token, from: b!.from, ...(b!.inherited ? { inherited: b!.inherited } : {}) })),
    ),
  }));
  const byPath = new Map(inputs.explorer.tokens.map((t) => [t.path, t]));
  const tokens: Record<string, DocsToken> = {};
  for (const path of [...new Set(rows.flatMap((r) => r.bindings.map((b) => b.token)))].sort()) {
    const t = byPath.get(path);
    if (!t) continue;
    tokens[path] = {
      cssVar: t.cssVar,
      type: t.type,
      tier: t.tier,
      ...(t.provisional ? { provisional: true as const } : {}),
      dependsOn: t.dependsOn,
      values: t.values.map((v) => (v.hex ? { value: v.value, hex: v.hex } : { value: v.value })),
      ...(t.deprecated ? { deprecated: { ...t.deprecated, since: since(`token:${path}`) } } : {}),
    };
  }
  const a = spec.accessibility;
  const pattern = spec.behavior.pattern;
  return {
    version: 1,
    name: spec.name,
    title: spec.title,
    description: spec.description,
    status: spec.status,
    ...(spec.deprecated ? { deprecated: dep(spec.deprecated, `component:${spec.name}`) } : {}),
    category: { id: spec.category, title: category?.title ?? spec.category },
    component,
    import: `import { ${component} } from '${REACT_IMPORT}';`,
    example: exampleOf(spec, component),
    usage: { do: spec.usage?.do ?? [], dont: spec.usage?.dont ?? [] },
    anatomy: Object.entries(spec.anatomy).map(([part, p]) => ({
      part,
      description: p.description,
      ...(p.component ? { component: pascal(p.component) } : {}),
      ...(p.when ? { when: camel(p.when) } : {}),
    })),
    props: Object.entries(spec.props ?? {}).map(([name, p]) => ({
      name: camel(name),
      type: propType(p),
      ...(literal(p.default) !== undefined ? { default: literal(p.default) } : {}),
      required: !!p.required,
      ...(p['required-with'] ? { requiredWith: camel(p['required-with']) } : {}),
      ...(p.state ? { state: p.state } : {}),
      description: p.description,
      ...(p.deprecated ? { deprecated: dep(p.deprecated, `prop:${spec.name}.${camel(name)}`, camel) } : {}),
      ...(p['deprecated-values'] ? { deprecatedValues: Object.fromEntries(Object.entries(p['deprecated-values']).map(([v, d]) => [v, dep(d, `value:${spec.name}.${camel(name)}.${v}`)])) } : {}),
    })),
    events: Object.entries(spec.behavior.events ?? {}).map(([name, e]) => ({ name: `on${pascal(name)}`, description: e.description, blockedBy: e['blocked-by'] ?? [] })),
    states: spec.states ?? [],
    dimensions: table.dimensions.map((d) => ({ prop: camel(d.prop), values: d.values })),
    layers: layersOf(spec).map(({ path, layer }) => ({
      title: layerTitle(path),
      from: path.slice(1).join('.'),
      bindings: Object.entries(layer).flatMap(([part, bindings]) => Object.entries(bindings).map(([property, token]) => ({ part, property, token: token as string }))),
    })),
    rows,
    axes: inputs.explorer.axes,
    permutations: inputs.explorer.permutations.map((p) => p.inputs),
    tokens,
    accessibility: {
      pattern,
      ...(pattern !== 'none' ? { patternUrl: `https://www.w3.org/WAI/ARIA/apg/patterns/${pattern}/` } : {}),
      role: a.role,
      ...(a.name ? { name: camel(a.name) } : {}),
      keyboard: (a.keyboard ?? []).map((k) => ({ keys: k.keys, fires: `on${pascal(k.fires)}` })),
      ...(a.focus ? { focus: { tabStop: a.focus['tab-stop'], ...(a.focus.disabled ? { disabled: a.focus.disabled } : {}) } } : {}),
      announced: Object.entries(a.states ?? {}).map(([state, attribute]) => ({ state, attribute: attribute! })),
      contrast: { ...(a.contrast?.text ? { text: a.contrast.text } : {}), ...(a.contrast?.['non-text'] ? { nonText: a.contrast['non-text'] } : {}) },
      tests: {
        modes: testModes(inputs.explorer),
        checks: [
          'axe-core, with the WCAG 2.0 to 2.2 A and AA rules, on every story',
          'the contract on this page (role, name, keyboard, focus, and announced states), on the Accessibility story',
          "in CI on Linux, each story's screenshot against its reference image",
        ],
        ...(inputs.repository ? { ci: `${inputs.repository}/actions/workflows/ci.yml?query=branch%3Amain` } : {}),
      },
    },
    decisions: decisionsOf(inputs.adrs, spec.name).map((d) => ({ number: d.number, title: d.title, status: d.status, href: link('', d.file).href })),
    source: [
      link('Spec', `specs/${spec.name}/${spec.name}.spec.yaml`),
      link('React component', `packages/react/src/${spec.name}/`),
      link('Resolved table', `packages/specs/${spec.name}.json`),
      link('Stories', `stories/${spec.name}.stories.tsx`),
    ],
  };
}

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');
const table = (head: string[], body: string[][]) => [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...body.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');
const code = (s: string) => `\`${s}\``;

/** The page as Markdown: everything but the live parts (the example, the stories, the token picker). */
/** When a deprecation shipped: since 0.2.0, or not yet released. */
const sinceText = (d: DocsDeprecation) => (d.since === 'unreleased' ? '(not yet released)' : `since ${d.since}`);

/** The deprecated values of each enum prop, as a list under the props table. */
function deprecatedValuesText(d: DocsData): string[] {
  const lines = d.props.flatMap((p) => Object.entries(p.deprecatedValues ?? {}).map(([v, x]) =>
    `- ${code(`${p.name}="${v}"`)} ${sinceText(x)}${x.replacement ? `, use ${code(`${p.name}="${x.replacement}"`)}` : ''}: ${x.reason}`));
  return lines.length ? ['Deprecated values:', '', ...lines, ''] : [];
}

export function markdownOf(d: DocsData): string {
  const defaults = Object.fromEntries(d.axes.map((a) => [a.name, a.default]));
  const at = d.permutations.findIndex((p) => Object.entries(defaults).every(([k, v]) => p[k] === v));
  const valueAt = (t: DocsToken) => {
    const v = t.values.length === 1 ? t.values[0]! : t.values[Math.max(at, 0)]!;
    return v.hex ? `${v.value} (${v.hex})` : v.value;
  };
  const a = d.accessibility;
  const out = [
    `<!-- Generated by ds generate from specs/${d.name}/${d.name}.spec.yaml (generators/docs/). Do not edit: change the spec or the generator, then run npm run generate. -->`,
    '',
    `# ${d.title}`,
    '',
    `${d.description}`,
    '',
    `Status: ${d.status}. Category: ${d.category.title}.`,
    '',
    ...(d.deprecated ? [`> **Deprecated** ${sinceText(d.deprecated)}: ${d.deprecated.reason}${d.deprecated.replacement ? ` Use ${pascal(d.deprecated.replacement)} instead.` : ''} See the [migration guide](migration.md).`, ''] : []),
    '```tsx',
    d.import,
    '',
    d.example,
    '```',
    '',
    '## Usage',
    '',
    ...(d.usage.do.length ? ['Do:', '', ...d.usage.do.map((u) => `- ${u}`), ''] : []),
    ...(d.usage.dont.length ? ["Don't:", '', ...d.usage.dont.map((u) => `- ${u}`), ''] : []),
    ...(d.usage.do.length + d.usage.dont.length ? [] : ['No usage guidance yet.', '']),
    '## Anatomy',
    '',
    table(['Part', 'What it is', 'Component', 'Shown when'], d.anatomy.map((p) => [code(p.part), p.description, p.component ?? '', p.when ? code(p.when) : 'always'])),
    '',
    '## Props',
    '',
    table(['Prop', 'Type', 'Default', 'Required', 'Description'], d.props.map((p) => [code(p.name), code(p.type), p.default !== undefined ? code(p.default) : '', p.required ? 'yes' : p.requiredWith ? `with ${code(p.requiredWith)}` : '', `${p.deprecated ? `**Deprecated** ${sinceText(p.deprecated)}${p.deprecated.replacement ? `, use ${code(p.deprecated.replacement)}` : ''}: ${p.deprecated.reason} ` : ''}${p.description}`])),
    '',
    ...deprecatedValuesText(d),
    ...(d.events.length ? ['### Events', '', table(['Event', 'Description', 'Not fired while'], d.events.map((e) => [code(e.name), e.description, e.blockedBy.join(', ')])), ''] : []),
    '## States',
    '',
    d.states.length ? `Besides rest: ${d.states.join(', ')}. A later state wins where several apply.` : 'Rest only.',
    '',
    '## Tokens',
    '',
    'Each layer sets bindings over the ones before it.',
    '',
    table(['Layer', 'Part', 'Property', 'Token'], d.layers.flatMap((l) => l.bindings.map((b) => [l.title, code(b.part), b.property, code(b.token)]))),
    '',
    `Values at the defaults (${Object.entries(defaults).map(([k, v]) => `${k} ${v}`).join(', ')}). Every row and permutation is in the JSON beside this file.`,
    '',
    table(['Token', 'Tier', 'Value', 'Changes with'], Object.entries(d.tokens).map(([path, t]) => [`${code(path)}${t.deprecated ? ` (deprecated${t.deprecated.replacement ? `, use ${code(t.deprecated.replacement)}` : ''})` : ''}`, t.provisional ? `${t.tier} (provisional)` : t.tier, valueAt(t), t.dependsOn.join(', ')])),
    '',
    '## Accessibility',
    '',
    `- Pattern: ${a.patternUrl ? `[${a.pattern}](${a.patternUrl})` : a.pattern}. Role: ${code(a.role)}.${a.name ? ` Accessible name: the ${code(a.name)} prop.` : ''}`,
    ...a.keyboard.map((k) => `- ${k.keys.join(' or ')}: ${code(k.fires)}.`),
    ...(a.focus ? [`- Focus: ${a.focus.tabStop ? 'a tab stop' : 'not a tab stop'}${a.focus.disabled ? `; ${a.focus.disabled} while disabled` : ''}.`] : []),
    ...a.announced.map((s) => `- ${s.state} is announced with ${code(s.attribute)}.`),
    ...(a.contrast.text || a.contrast.nonText ? [`- Contrast: ${[a.contrast.text ? `text ${a.contrast.text}:1` : '', a.contrast.nonText ? `non-text ${a.contrast.nonText}:1` : ''].filter(Boolean).join(', ')}, checked for every row in every permutation by ds validate.`] : []),
    '',
    `Tested by npm run test-storybook in each of: ${a.tests.modes.join('; ')}. In each mode it checks:`,
    '',
    ...a.tests.checks.map((c) => `- ${c}`),
    ...(a.tests.ci ? ['', `Latest results: [CI on main](${a.tests.ci}).`] : []),
    '',
    '## Decisions',
    '',
    ...(d.decisions.length ? d.decisions.map((x) => `- [ADR ${x.number}: ${x.title}](${x.href}) (${x.status})`) : ['No decision names this component yet; see the decision log in docs/decisions/.']),
    '',
    '## Source',
    '',
    ...d.source.map((s) => `- [${s.label}](${s.href}): ${code(s.path)}`),
    '',
  ];
  return out.join('\n');
}

const GENERATED_MD = `# Generated: do not edit

Everything in \`packages/docs/\` is generated by \`ds generate\` from the specs in \`specs/\`, their resolved
tables, the token values, the decision log in \`docs/decisions/\`, and the generator in \`generators/docs/\`
(ADR 033). To change a page, change its source or the generator and run \`npm run generate\`. Commit the
result. CI runs \`ds generate --check\` and fails when this folder does not match its sources.

Each component has two files:

- \`<name>.json\`: the data of its Storybook Docs page (Components / <category> / <Title> / Docs), shown by
  \`storybook/blocks/docs.tsx\`. Its shape is \`generators/docs/types.ts\`.
- \`<name>.md\`: the same page as Markdown, without the live parts, for agents and for reading here.

And one more, from the change scenarios in \`pipeline.yaml\` (ADR 037):

- \`playbooks.md\`: what to do for each kind of change, in order, with the command for each step.

And from the deprecations in the sources and the release snapshots in \`releases/\` (ADR 042):

- \`migration.md\`: what was deprecated or removed in each release, with the replacement and a before and after
  example.
`;

/** The files of packages/docs/, keyed by their path from the repo root. */
export function generateDocs(inputs: DocsInputs): Map<string, string> {
  const files = new Map<string, string>([[`${DOCS_PACKAGE}/GENERATED.md`, GENERATED_MD]]);
  for (const spec of inputs.specs) {
    const table = inputs.tables.get(spec.name);
    if (!table) continue;
    const data = docsOf(spec, table, inputs);
    files.set(`${DOCS_PACKAGE}/${spec.name}.json`, `${JSON.stringify(data, null, 2)}\n`);
    files.set(`${DOCS_PACKAGE}/${spec.name}.md`, markdownOf(data));
  }
  if (inputs.scenarios?.length) files.set(`${DOCS_PACKAGE}/${PLAYBOOKS_FILE}`, playbooksMarkdown(inputs.scenarios));
  files.set(`${DOCS_PACKAGE}/${MIGRATION_FILE}`, migrationMarkdown(inputs));
  return files;
}
