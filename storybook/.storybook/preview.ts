import type { Preview } from '@storybook/react-vite';
// Every page and block styles itself with Datum tokens; the default brand, theme, and density apply on :root.
import '../../packages/tokens/css/datum.css';
// The generated components' styles, in the datum.components layer after the tokens.
import '../../packages/react/src/styles.css';
import { datumTheme } from './theme.ts';
import type { Navigation } from '../../generators/navigation/index.ts';
import navigation from '../.generated/navigation.json';
import { axes } from '../../packages/tokens/explorer.json';
import { withDatum } from '../blocks/stories.tsx';

// Components are listed by category, in the order of specs/categories.yaml (ds progress writes the data).
const categories = (navigation as unknown as Navigation).categories.map((c) => c.title);

const title = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

// The toolbar for generated stories (ADR 021). Brand, theme, and density list the token axes from the build,
// so a new context appears here without editing this file. Direction and the pseudo-locale are fixed pairs.
const axisGlobals = Object.fromEntries(
  axes.map((a) => [a.name, { description: title(a.name), toolbar: { title: title(a.name), icon: a.name === 'theme' ? 'contrast' : a.name === 'density' ? 'grow' : 'paintbrush', items: a.contexts.map((c) => ({ value: c, title: c })), dynamicTitle: true } }]),
);

// The mode a test run renders in: npm run test-storybook runs every story once per mode (vitest.config.ts sets
// DATUM_MODE). In Storybook itself it is unset, and the toolbar starts at the defaults.
const mode = JSON.parse(import.meta.env.DATUM_MODE ?? '{}') as Record<string, string>;

const preview: Preview = {
  parameters: {
    // axe-core on every story, failing the test on any violation (ADR 022). Only WCAG 2.0 to 2.2 A and AA rules:
    // page-level best practices (landmarks, a main region, a page heading) do not apply to one component.
    a11y: {
      test: 'error',
      options: { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } },
    },
    // The docs page around the blocks (MDX headings and text) uses the same token theme as the sidebar.
    docs: { theme: datumTheme },
    options: {
      storySort: {
        order: ['Start Here', 'Project Status', 'Architecture', 'Decisions', 'Foundations', ['Tokens', 'Iconography'], 'Components', ['Overview', ...categories], 'Patterns', 'Releases', 'Agents', 'Governance', ['Contributing', 'Naming', 'Repo map', 'Code of conduct']],
      },
    },
  },
  globalTypes: {
    ...axisGlobals,
    direction: { description: 'Reading direction', toolbar: { title: 'Direction', icon: 'transfer', items: [{ value: 'ltr', title: 'Left to right' }, { value: 'rtl', title: 'Right to left' }], dynamicTitle: true } },
    pseudo: { description: 'Pseudo-locale: accented, expanded text', toolbar: { title: 'Pseudo-locale', icon: 'globe', items: [{ value: 'off', title: 'Pseudo-locale off' }, { value: 'on', title: 'Pseudo-locale on' }], dynamicTitle: true } },
  },
  initialGlobals: { ...Object.fromEntries(axes.map((a) => [a.name, a.default])), direction: 'ltr', pseudo: 'off', ...mode },
  decorators: [withDatum],
};

export default preview;
