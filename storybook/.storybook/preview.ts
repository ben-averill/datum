import type { Preview } from '@storybook/react-vite';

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
