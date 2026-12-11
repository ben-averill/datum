import type { StorybookConfig } from '@storybook/react-vite';

// Storybook is the home base, and it only displays. Every page reads data generated from repo files
// (run `ds progress`, which the storybook scripts do first), so it never becomes a second source of truth.
const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  // Listed in sidebar order. storySort does not order MDX-only pages, so the order lives here.
  // Generated stories (stories/, from the specs by ds generate) sort into Components by their titles.
  stories: ['../pages/StartHere.mdx', '../pages/ProjectStatus.mdx', '../pages/**/*.mdx', '../../stories/*.stories.tsx'],
  // a11y runs axe-core on every story; vitest turns every story into a test in Chromium (ADR 022).
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y', '@storybook/addon-vitest'],
  core: { disableTelemetry: true, disableWhatsNewNotifications: true },
};

export default config;
