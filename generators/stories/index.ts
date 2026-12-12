// Stories generator. Pure function: the specs that have a React component, their Storybook titles, and the
// container steps' widths in, the files of stories/ out (ADR 021). The ds CLI owns reading and writing.
// Each story file shows its component in up to four stories, all from the spec: Default (the spec's defaults
// and examples, with a control per prop), Combinations (every combination of the props its token layers
// depend on, at rest and in each state), Accessibility (the spec's accessibility contract, checked on the
// rendered component; ADR 022), and, for a component that responds to its container, Containers (one frame
// per container step). The toolbar in storybook/.storybook/preview.ts applies brand, theme, density, direction,
// and the pseudo-locale to every story. Each file also sets the component's Docs page to the ComponentDocs
// block with its packages/docs/<name>.json (ADR 033).

import type { Spec } from '../../cli/src/lib/specs.ts';
import { dimensionsOf } from '../../cli/src/lib/expand.ts';
import { STATES } from '../../cli/src/lib/specs.ts';
import { STATE_ATTRIBUTES } from '../react/css.ts';
import { banner } from '../react/banner.ts';
import { camel, pascal } from '../react/props.ts';

export const STORIES_DIR = 'stories';

export interface StoryInputs {
  /** Each component's Storybook title, such as Components/Actions/Button, from the navigation data. */
  titles: Map<string, string>;
  /** Each container step's CSS width (container.<step>), for components with container layers (ADR 020). */
  containers: Map<string, string>;
}

const literal = (value: string | number | boolean) => (typeof value === 'string' ? `'${value.replace(/'/g, "\\'")}'` : String(value));
const list = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const object = (entries: Array<[string, string]>) => `{ ${entries.map(([k, v]) => `${k}: ${v}`).join(', ')} }`;

/** The args a story starts from: every default that has a value, then every example. */
function argsOf(spec: Spec): Array<[string, string]> {
  const args: Array<[string, string]> = [];
  for (const [name, prop] of Object.entries(spec.props ?? {})) {
    if (prop.example !== undefined) args.push([camel(name), literal(prop.example)]);
    else if (prop.default !== undefined && prop.default !== null) args.push([camel(name), literal(prop.default)]);
  }
  for (const event of Object.keys(spec.behavior.events ?? {})) args.push([`on${pascal(event)}`, 'fn()']);
  return args;
}

/**
 * A control and description for every prop, from the spec rather than from reading the component's types, so
 * Controls and the Docs args table say what the spec says: an enum is a radio, an icon a glyph picker (an
 * optional one can be none), and events are actions.
 */
function argTypesOf(spec: Spec): Array<[string, string]> {
  const types: Array<[string, string]> = Object.entries(spec.props ?? {}).map(([name, p]) => {
    const fields: Array<[string, string]> = [['description', literal(p.description)]];
    if (p.type === 'enum') fields.push(['control', "'inline-radio'"], ['options', `[${(p.values ?? []).map((v) => literal(v)).join(', ')}]`]);
    else if (p.type === 'icon') fields.push(['control', "'select'"], ...(p.required ? [['options', 'iconNames'] as [string, string]] : [['options', "['none', ...iconNames]"], ['mapping', '{ none: undefined }']] as Array<[string, string]>));
    else fields.push(['control', literal(p.type === 'string' ? 'text' : p.type)]);
    const summary = p.type === 'icon' ? 'IconName' : p.type === 'enum' ? (p.values ?? []).map((v) => `'${v}'`).join(' | ') : p.type;
    const table = [['type', `{ summary: ${JSON.stringify(summary)} }`], ...(p.default !== undefined && p.default !== null ? [['defaultValue', `{ summary: ${JSON.stringify(String(p.default))} }`]] : [])] as Array<[string, string]>;
    fields.push(['table', object(table)]);
    if (p.required) fields.push(['type', "{ name: 'string', required: true }"]);
    return [camel(name), object(fields)];
  });
  for (const [event, e] of Object.entries(spec.behavior.events ?? {})) types.push([`on${pascal(event)}`, object([['description', literal(e.description)], ['table', "{ category: 'events' }"]])]);
  return types;
}

/** How each state is shown: by the boolean prop that turns it on, or by forcing React Aria's data attribute. */
function statesOf(spec: Spec): string[] {
  const props = Object.entries(spec.props ?? {});
  return [
    `{ name: 'rest' }`,
    ...STATES.filter((s) => spec.states?.includes(s)).map((s) => {
      const prop = props.find(([, p]) => p.state === s);
      return prop ? `{ name: '${s}', props: { ${camel(prop[0])}: true } }` : `{ name: '${s}', attribute: '${STATE_ATTRIBUTES[s]}' }`;
    }),
  ];
}

/**
 * The spec's accessibility contract as data for storybook/blocks/contract.tsx (ADR 022): the role and naming
 * prop, a case per state a prop turns on (and unnamed when the name is optional), the keys that fire each event,
 * the events each state blocks, focus, and the attribute that announces each state. A part shown in a state and
 * named by one of this component's props (Button's spinner, named by loading-label) names the component then.
 */
function contractOf(spec: Spec, specs: Map<string, Spec>): string {
  const a = spec.accessibility;
  const props = Object.entries(spec.props ?? {});
  const stateProp = (state: string) => props.find(([, p]) => p.state === state)?.[0];
  const nameOptional = a.name !== undefined && !spec.props?.[a.name]?.required;
  const cases = [
    `{ name: 'rest' }`,
    ...STATES.filter((s) => stateProp(s)).map((s) => `{ name: '${s}', props: { ${camel(stateProp(s)!)}: true } }`),
    ...(nameOptional ? [`{ name: 'unnamed', props: { ${camel(a.name!)}: undefined } }`] : []),
  ];
  const namedIn: Array<[string, string]> = [];
  for (const part of Object.values(spec.anatomy)) {
    const state = props.find(([n, p]) => n === part.when && p.state)?.[1].state;
    const childName = part.component ? specs.get(part.component)?.accessibility.name : undefined;
    const value = childName ? part.props?.[childName] : undefined;
    const prop = typeof value === 'string' ? /^\{([a-z0-9-]+)\}$/.exec(value)?.[1] : undefined;
    if (state && prop) namedIn.push([state, literal(camel(prop))]);
  }
  const events = spec.behavior.events ?? {};
  const keysFor = (event: string) => (a.keyboard ?? []).filter((k) => k.fires === event).flatMap((k) => k.keys);
  const fields: Array<[string, string]> = [['role', literal(a.role)]];
  if (a.name) fields.push(['name', literal(camel(a.name))]);
  if (nameOptional) fields.push(['nameOptional', 'true']);
  if (namedIn.length) fields.push(['namedIn', object(namedIn)]);
  fields.push(['cases', `[${cases.join(', ')}]`]);
  if (a.keyboard?.length) fields.push(['keyboard', `[${a.keyboard.map((k) => object([['keys', `[${k.keys.map((x) => literal(x)).join(', ')}]`], ['handler', literal(`on${pascal(k.fires)}`)]])).join(', ')}]`]);
  const blocked = Object.entries(events).filter(([, e]) => e['blocked-by']?.length);
  if (blocked.length) fields.push(['blocked', `[${blocked.map(([event, e]) => object([['handler', literal(`on${pascal(event)}`)], ['keys', `[${keysFor(event).map((x) => literal(x)).join(', ')}]`], ['by', `[${e['blocked-by']!.map((x) => literal(x)).join(', ')}]`]])).join(', ')}]`]);
  if (a.focus) fields.push(['focus', object([['tabStop', String(a.focus['tab-stop'])], ...(a.focus.disabled ? [['disabled', literal(a.focus.disabled)] as [string, string]] : [])])]);
  if (a.states && Object.keys(a.states).length) fields.push(['announced', object(Object.entries(a.states).map(([state, attr]) => [literal(state), literal(attr!)]))]);
  return `{\n${fields.map(([k, v]) => `  ${k}: ${v},`).join('\n')}\n}`;
}

function storyFile(spec: Spec, inputs: StoryInputs, specs: Map<string, Spec>): string {
  const component = pascal(spec.name);
  const title = inputs.titles.get(spec.name);
  if (!title) throw new Error(`stories: no Storybook title for ${spec.name}; ds progress builds them from its category`);
  const text = Object.entries(spec.props ?? {}).filter(([, p]) => p.type === 'string').map(([n]) => `'${camel(n)}'`);
  const argTypes = argTypesOf(spec);
  const dimensions = dimensionsOf(spec).map(({ prop, values }) => {
    const type = spec.props?.[prop]?.type;
    return `{ prop: '${camel(prop)}', values: [${values.map((v) => (type === 'boolean' ? v : `'${v}'`)).join(', ')}] }`;
  });
  const steps = Object.keys(spec.tokens.containers ?? {});
  const widths = steps.map((step) => {
    const width = inputs.containers.get(step);
    if (!width) throw new Error(`stories: ${spec.name} needs the width of container.${step}; pass the container steps from the tokens`);
    return `{ name: '${step}', width: '${width}' }`;
  });
  const blocks = ['CombinationGrid', ...(steps.length ? ['ContainerSteps'] : [])];
  const imports = [component, ...(Object.values(spec.props ?? {}).some((p) => p.type === 'icon') ? ['iconNames'] : [])];
  const fill = spec.width === 'fill';
  const forced = (spec.states ?? []).filter((s) => !Object.values(spec.props ?? {}).some((p) => p.state === s));
  const stateNote = forced.length ? ` The ${list(forced)} state${forced.length === 1 ? ' is' : 's are'} forced with React Aria's data attributes, so ${forced.length === 1 ? 'it shows' : 'they show'} without a pointer or keyboard.` : '';

  return `${banner(`specs/${spec.name}/${spec.name}.spec.yaml`, 'generators/stories/index.ts')}

import type { Meta, StoryObj } from '@storybook/react-vite';
${spec.behavior.events && Object.keys(spec.behavior.events).length ? "import { fn } from 'storybook/test';\n" : ''}import { ${imports.join(', ')} } from '../packages/react/src/index.ts';
import { ${blocks.join(', ')} } from '../storybook/blocks/stories.tsx';
import { ContractCases, checkContract } from '../storybook/blocks/contract.tsx';
import type { Contract } from '../storybook/blocks/contract.tsx';
import { ComponentDocs } from '../storybook/blocks/docs.tsx';
import type { DocsData } from '../generators/docs/types.ts';
import docs from '../packages/docs/${spec.name}.json';

const meta = {
  title: '${title}',
  component: ${component},
  tags: ['autodocs'],
  parameters: {
    // The Docs page, generated from the spec (ADR 033): storybook/blocks/docs.tsx shows packages/docs/${spec.name}.json.
    docs: { page: () => <ComponentDocs data={docs as unknown as DocsData} /> },
    // The string props the pseudo-locale toolbar expands. A fill component gets the full width of the story.
    datum: { text: [${text.join(', ')}], width: '${fill ? 'fill' : 'hug'}' },
  },
  args: ${object(argsOf(spec))},
  argTypes: {
${argTypes.map(([k, v]) => `    ${k}: ${v},`).join('\n')}
  },
} satisfies Meta<typeof ${component}>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The accessibility rules in specs/${spec.name}/${spec.name}.spec.yaml, checked by the Accessibility story. */
const contract: Contract = ${contractOf(spec, specs)};

/** The spec's defaults and examples. Change any prop in Controls. */
export const Default: Story = {};

/** Every combination of the props the token layers depend on, at rest and in each state.${stateNote} */
export const Combinations: Story = {
  render: (args) => (
    <CombinationGrid
      dimensions={[${dimensions.join(', ')}]}
      states={[${statesOf(spec).join(', ')}]}
      render={(props) => <${component} {...args} {...props} />}
    />
  ),
};

/** The spec's accessibility contract, checked on the rendered component: each step shows in the Interactions panel. */
export const Accessibility: Story = {
  tags: ['!autodocs'],
  render: (args) => <ContractCases cases={contract.cases} render={(props) => <${component} {...args} {...props} />} />,
  play: (context) => checkContract(context, contract),
};
${steps.length ? `
/** At each container step's width, from the narrowest up, and just below the first. */
export const Containers: Story = {
  render: (args) => <ContainerSteps steps={[${widths.join(', ')}]} render={() => <${component} {...args} />} />,
};
` : ''}`;
}

const GENERATED_MD = (specs: Spec[]) => `# Generated: do not edit

Everything in \`stories/\` is generated by \`ds generate\` from the specs in \`specs/\` and the generator in
\`generators/stories/\` (ADR 021). To change a story, change its spec or the generator and run
\`npm run generate\`. Commit the result. CI runs \`ds generate --check\` and fails when this folder does not
match its sources.

Each file shows one component from \`packages/react/\`: Default (the spec's defaults and examples, with
controls), Combinations (every combination at rest and in each state), Accessibility (the spec's accessibility
contract, checked on the rendered component by \`storybook/blocks/contract.tsx\`), and Containers for a component
that responds to its container. \`npm run test-storybook\` runs every story as a test, with axe-core on each
(ADR 022). The Storybook toolbar sets brand, theme, density, direction, and the pseudo-locale for every
story; the helpers the stories render with live in \`storybook/blocks/stories.tsx\`. Each file sets its
component's Docs page to \`storybook/blocks/docs.tsx\`, which shows \`packages/docs/<name>.json\` (ADR 033).

| Component | Story |
| --- | --- |
${specs.map((s) => `| ${s.title} (\`specs/${s.name}/${s.name}.spec.yaml\`) | \`${s.name}.stories.tsx\` |`).join('\n')}
`;

/** The files of stories/, keyed by their path from the repo root. Pass only specs that have a React component. */
export function generateStories(specs: Spec[], inputs: StoryInputs): Map<string, string> {
  const sorted = [...specs].sort((a, b) => a.name.localeCompare(b.name));
  const files = new Map<string, string>();
  const byName = new Map(sorted.map((s) => [s.name, s]));
  for (const spec of sorted) files.set(`${STORIES_DIR}/${spec.name}.stories.tsx`, storyFile(spec, inputs, byName));
  files.set(`${STORIES_DIR}/GENERATED.md`, GENERATED_MD(sorted));
  return files;
}
