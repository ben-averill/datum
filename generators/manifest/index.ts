// Manifest generator (ADR 038). Pure function: each component's docs data (packages/docs/<name>.json, already
// joined from its spec and resolved table), the token explorer data, the icon set, and the change scenarios in;
// packages/manifest/manifest.json and llms.txt out. The manifest is a compact index for agents and the later MCP
// server: what exists and how it is used, with links to the files that hold every row and value.

import type { DocsData } from '../docs/types.ts';
import type { ExplorerData } from '../../cli/src/lib/tokens/explorer-types.ts';
import type { Scenario } from '../../cli/src/lib/pipeline.ts';
import type { Manifest, ManifestComponent, ManifestToken } from './types.ts';

export const MANIFEST_PACKAGE = 'packages/manifest';
export const MANIFEST_FILE = `${MANIFEST_PACKAGE}/manifest.json`;
export const LLMS_FILE = 'llms.txt';

const NAME = 'Datum';
const DESCRIPTION = 'A small, unbranded design system. YAML specs and DTCG tokens are the only sources; React, Storybook, Figma, and docs are generated from them by the ds CLI. Color and type values are placeholders.';

const LINKS = {
  llms: LLMS_FILE,
  design: 'DESIGN.md',
  tokens: 'packages/tokens/explorer.json',
  icons: 'packages/icons/icons.json',
  playbooks: 'packages/docs/playbooks.md',
  migration: 'packages/docs/migration.md',
  agents: 'AGENTS.md',
  decisions: 'docs/decisions/',
};

export interface ManifestInputs {
  docs: DocsData[];
  explorer: ExplorerData;
  icons: Array<{ name: string; mirror: boolean; deprecated?: { reason: string; replacement?: string } }>;
  scenarios: Scenario[];
  /** ADR 042: the release a deprecation first shipped in, by key (token:<path>, icon:<name>); unreleased when none. */
  since?: (key: string) => string;
  skills: Array<{ name: string; description: string }>;
  release: string;
  /** The docs site, one folder per release (ADR 043); empty when there is none. */
  site?: string;
}


function componentOf(d: DocsData): ManifestComponent {
  const bindings = new Map<string, Array<{ from: string; token: string }>>();
  for (const layer of d.layers) {
    for (const b of layer.bindings) {
      const target = `${b.part}.${b.property}`;
      if (!bindings.has(target)) bindings.set(target, []);
      bindings.get(target)!.push({ from: layer.from, token: b.token });
    }
  }
  const a = d.accessibility;
  return {
    name: d.name,
    title: d.title,
    description: d.description,
    status: d.status,
    ...(d.deprecated ? { deprecated: d.deprecated } : {}),
    category: d.category.id,
    component: d.component,
    import: d.import,
    example: d.example,
    props: d.props,
    parts: d.anatomy.map(({ part, ...rest }) => ({ name: part, ...rest })),
    states: d.states,
    events: d.events,
    accessibility: {
      pattern: a.pattern,
      role: a.role,
      ...(a.name ? { name: a.name } : {}),
      keyboard: a.keyboard,
      ...(a.focus ? { focus: a.focus } : {}),
      announced: a.announced,
    },
    usage: d.usage,
    bindings: [...bindings].map(([target, layers]) => ({ target, layers })),
    tokens: Object.keys(d.tokens).sort(),
    links: {
      docs: `packages/docs/${d.name}.md`,
      data: `packages/docs/${d.name}.json`,
      table: `packages/specs/${d.name}.json`,
      storybook: `Components/${d.category.title}/${d.title}`,
    },
  };
}

export function buildManifest(inputs: ManifestInputs): Manifest {
  const since = inputs.since ?? (() => 'unreleased');
  const components = [...inputs.docs].sort((a, b) => a.name.localeCompare(b.name)).map(componentOf);
  const boundBy = new Map<string, string[]>();
  for (const c of components) for (const t of c.tokens) boundBy.set(t, [...(boundBy.get(t) ?? []), c.name]);
  const tokens: ManifestToken[] = inputs.explorer.tokens
    .filter((t) => t.tier === 'semantic' || t.tier === 'shared')
    .map((t) => ({
      path: t.path,
      cssVar: t.cssVar,
      type: t.type,
      tier: t.tier as ManifestToken['tier'],
      ...(t.provisional ? { provisional: true as const } : {}),
      ...(t.deprecated ? { deprecated: { ...t.deprecated, since: since(`token:${t.path}`) } } : {}),
      dependsOn: t.dependsOn,
      ...(t.contrast?.length ? { contrast: t.contrast.map((c) => ({ against: c.against, min: c.min })) } : {}),
      boundBy: boundBy.get(t.path) ?? [],
    }));
  return {
    version: 1,
    release: inputs.release,
    name: NAME,
    description: DESCRIPTION,
    links: { ...LINKS, site: inputs.site ?? '' },
    axes: inputs.explorer.axes,
    components,
    tokens,
    icons: inputs.icons.map((i) => ({ name: i.name, mirror: i.mirror, ...(i.deprecated ? { deprecated: { ...i.deprecated, since: since(`icon:${i.name}`) } } : {}) })),
    playbooks: inputs.scenarios.map((s) => ({ id: s.id, title: s.title, bump: s.bump, needs: s.needs ?? [], link: `${LINKS.playbooks}#${s.id}` })),
    skills: inputs.skills.map((s) => ({ name: s.name, description: s.description, link: `skills/${s.name}/SKILL.md` })),
  };
}

/** llms.txt in the llmstxt.org format: the project's name, a summary, and sections of links with notes. */
export function llmsTxt(m: Manifest): string {
  const bound = m.tokens.filter((t) => t.boundBy.length).length;
  const lines = [
    `# ${m.name}`,
    '',
    `> ${m.description}`,
    '',
    `Generated by ds generate from the specs, the tokens, the icon set, and pipeline.yaml. Paths are relative to this file. Read [AGENTS.md](${m.links.agents}) before changing anything: only the sources are edited, and every generated file is rebuilt from them.`,
    '',
    '## Components',
    '',
    ...m.components.map((c) => `- [${c.title}](${c.links.docs}): ${c.description} Status ${c.status}; \`${c.import}\`.`),
    '',
    '## Tokens and icons',
    '',
    `- [Token values](${m.links.tokens}): every token in each brand, theme, and density (${m.axes.map((x) => x.name).join(', ')}), with its tier, references, and contrast.`,
    `- [Token rules](tokens/AGENTS.md): the tiers and how to add or change a token. Specs bind the semantic and shared tiers only: ${m.tokens.length} tokens, ${bound} bound by a component today.`,
    `- [Icon set](${m.links.icons}): ${m.icons.length} Lucide glyphs, each with whether it mirrors in right-to-left layouts.`,
    '',
    '## Design context',
    '',
    `- [DESIGN.md](${m.links.design}): the default brand's values, component recipes, and rules in Google Labs' design.md format; one per brand in packages/design/<brand>/DESIGN.md.`,
    '',
    '## Skills',
    '',
    `Agent Skills for building with Datum; install them with npx skills add ben-averill/datum.`,
    '',
    ...m.skills.map((s) => `- [${s.name}](${s.link}): ${s.description}`),
    '',
    '## Changing the system',
    '',
    `- [Change playbooks](${m.links.playbooks}): the steps for each kind of change, in order.`,
    `- [Migration guide](${m.links.migration}): what was deprecated or removed in each release, and what to use instead.`,
    `- [Agent rules](${m.links.agents}): the source of truth, the commands, and the working rules.`,
    '- [Spec rules](specs/AGENTS.md): how a component spec is written.',
    `- [Decision log](${m.links.decisions}): every architecture decision, numbered.`,
    '',
    ...(m.links.site ? [`Docs for each release: ${m.links.site}, one folder per release (v<version>/) with this file in it, and next/ for unreleased changes.`, ''] : []),
    '## Machine-readable',
    '',
    `- [Manifest](${MANIFEST_FILE}): every component's props, parts, states, accessibility, usage, and token bindings; the bindable tokens and what binds them; the icons; and the playbooks. Its shape is schema/manifest.schema.json.`,
    '',
  ];
  return lines.join('\n');
}

const GENERATED_MD = `# Generated: do not edit

Everything in \`packages/manifest/\` is generated by \`ds generate\` from the component docs data
(\`packages/docs/\`), the token values, the icon set, and the change scenarios in \`pipeline.yaml\`, with the
generator in \`generators/manifest/\` (ADR 038). It also writes \`llms.txt\` at the repository root. Commit the
result. CI runs \`ds generate --check\` and fails when they do not match their sources.

- \`manifest.json\`: a compact index of the system for agents, with links to the files that hold every row and
  value. Its shape is \`schema/manifest.schema.json\` (and \`generators/manifest/types.ts\`).

Not to be confused with \`packages/figma/manifest.json\`, the order of the Figma chunks.
`;

/** The files the manifest stage writes, keyed by their path from the repo root. */
export function generateManifest(inputs: ManifestInputs): Map<string, string> {
  const manifest = buildManifest(inputs);
  return new Map([
    [`${MANIFEST_PACKAGE}/GENERATED.md`, GENERATED_MD],
    [MANIFEST_FILE, `${JSON.stringify(manifest, null, 2)}\n`],
    [LLMS_FILE, llmsTxt(manifest)],
  ]);
}

