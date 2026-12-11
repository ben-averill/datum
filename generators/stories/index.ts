// Stories generator. Pure function: the specs that have a React component, their Storybook titles, and the
// container steps' widths in, the files of stories/ out (ADR 021). The ds CLI owns reading and writing.
// Each story file shows its component three ways, all from the spec: Default (the spec's defaults and
// examples, with a control per prop), Combinations (every combination of the props its token layers depend
// on, at rest and in each state), and, for a component that responds to its container, Containers (one frame
// per container step). The toolbar in storybook/.storybook/preview.ts applies brand, theme, density, direction,
// and the pseudo-locale to every story.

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

function storyFile(spec: Spec, inputs: StoryInputs): string {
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

const meta = {
  title: '${title}',
  component: ${component},
  tags: ['autodocs'],
  parameters: {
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
controls), Combinations (every combination at rest and in each state), and Containers for a component that responds
to its container. The Storybook toolbar sets brand, theme, density, direction, and the pseudo-locale for every
story; the helpers the stories render with live in \`storybook/blocks/stories.tsx\`.

| Component | Story |
| --- | --- |
${specs.map((s) => `| ${s.title} (\`specs/${s.name}/${s.name}.spec.yaml\`) | \`${s.name}.stories.tsx\` |`).join('\n')}
`;

/** The files of stories/, keyed by their path from the repo root. Pass only specs that have a React component. */
export function generateStories(specs: Spec[], inputs: StoryInputs): Map<string, string> {
  const sorted = [...specs].sort((a, b) => a.name.localeCompare(b.name));
  const files = new Map<string, string>();
  for (const spec of sorted) files.set(`${STORIES_DIR}/${spec.name}.stories.tsx`, storyFile(spec, inputs));
  files.set(`${STORIES_DIR}/GENERATED.md`, GENERATED_MD(sorted));
  return files;
}
