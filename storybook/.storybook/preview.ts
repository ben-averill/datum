import type { Preview } from '@storybook/react-vite';
// Every page and block styles itself with Datum tokens; the default brand, theme, and density apply on :root.
import '../../packages/tokens/css/datum.css';
import { datumTheme } from './theme.ts';
import type { Navigation } from '../../generators/navigation/index.ts';
import navigation from '../.generated/navigation.json';

// Components are listed by category, in the order of specs/categories.yaml (ds progress writes the data).
const categories = (navigation as unknown as Navigation).categories.map((c) => c.title);

const preview: Preview = {
  parameters: {
    // The docs page around the blocks (MDX headings and text) uses the same token theme as the sidebar.
    docs: { theme: datumTheme },
    options: {
      storySort: {
        order: ['Start Here', 'Project Status', 'Architecture', 'Decisions', 'Foundations', ['Tokens', 'Iconography'], 'Components', ['Overview', ...categories], 'Patterns', 'Releases', 'Agents', 'Governance'],
      },
    },
  },
};

export default preview;
