import type { Preview } from '@storybook/react-vite';
// Every page and block styles itself with Datum tokens; the default brand, theme, and density apply on :root.
import '../../packages/tokens/css/datum.css';

const preview: Preview = {
  parameters: {
    options: {
      storySort: {
        order: ['Start Here', 'Project Status', 'Architecture', 'Decisions', 'Foundations', 'Components', 'Patterns', 'Releases', 'Agents', 'Governance'],
      },
    },
  },
};

export default preview;
