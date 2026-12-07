import type { Preview } from '@storybook/react-vite';
// Every page and block styles itself with Datum tokens; the default brand, theme, and density apply on :root.
import '../../packages/tokens/css/datum.css';
import { datumTheme } from './theme.ts';

const preview: Preview = {
  parameters: {
    // The docs page around the blocks (MDX headings and text) uses the same token theme as the sidebar.
    docs: { theme: datumTheme },
    options: {
      storySort: {
        order: ['Start Here', 'Project Status', 'Architecture', 'Decisions', 'Foundations', 'Components', 'Patterns', 'Releases', 'Agents', 'Governance'],
      },
    },
  },
};

export default preview;
