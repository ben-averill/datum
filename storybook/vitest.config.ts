// npm run test-storybook: every story becomes a test in Chromium, through Storybook's Vitest addon, and
// axe-core checks each one (ADR 022). The generated Accessibility stories also check each spec's contract.
// Each project is one mode: every brand in every theme at the default density, then the defaults right to
// left. The modes come from the token build, so a new brand or theme is tested without editing this file.

import { join } from 'node:path';
import { defineConfig } from 'vitest/config';
import type { TestProjectInlineConfiguration } from 'vitest/config';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import explorer from '../packages/tokens/explorer.json' with { type: 'json' };

const { axes } = explorer;

const contexts = (name: string) => axes.find((a) => a.name === name)!;
const defaults = Object.fromEntries(axes.map((a) => [a.name, a.default]));
const modes: Array<Record<string, string>> = [
  ...contexts('brand').contexts.flatMap((brand) => contexts('theme').contexts.map((theme) => ({ ...defaults, brand, theme, direction: 'ltr' }))),
  { ...defaults, direction: 'rtl' },
];

const project = (mode: Record<string, string>): TestProjectInlineConfiguration => ({
  extends: true,
  plugins: [storybookTest({ configDir: join(import.meta.dirname, '.storybook') })],
  define: { 'import.meta.env.DATUM_MODE': JSON.stringify(JSON.stringify(mode)) },
  test: {
    name: `${mode.brand}-${mode.theme}-${mode.direction}`,
    browser: { enabled: true, headless: true, provider: playwright({}), instances: [{ browser: 'chromium' }] },
  },
});

export default defineConfig({ test: { projects: modes.map(project) } });
