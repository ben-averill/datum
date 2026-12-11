// npm run test-storybook: every story becomes a test in Chromium, through Storybook's Vitest addon, and
// axe-core checks each one (ADR 022). The generated Accessibility stories also check each spec's contract.
// On Linux, each story's screenshot is also compared with its reference image (ADR 023, visual.setup.ts).
// Each project is one mode: every brand in every theme at the default density, then the defaults right to
// left, then the defaults at each other density. The modes come from the token build, so a new brand,
// theme, or density is tested without editing this file.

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
  ...contexts('density').contexts.filter((d) => d !== defaults.density).map((density) => ({ ...defaults, density, direction: 'ltr' })),
];

// Reference images exist only for Linux, made in the pinned Playwright container (ADR 023).
const visual = process.platform === 'linux';

const project = (mode: Record<string, string>): TestProjectInlineConfiguration => {
  const name = `${mode.brand}-${mode.theme}-${mode.density}-${mode.direction}`;
  return {
    extends: true,
    plugins: [storybookTest({ configDir: join(import.meta.dirname, '.storybook') })],
    define: { 'import.meta.env.DATUM_MODE': JSON.stringify(JSON.stringify(mode)) },
    test: {
      name,
      setupFiles: visual ? ['./visual.setup.ts'] : [],
      // Storybook's plugin turns off Vitest's file writes unless allowed here; the screenshots need them.
      // The server listens only on this machine.
      api: { allowWrite: true },
      browser: {
        enabled: true,
        headless: true,
        provider: playwright({}),
        instances: [{ browser: 'chromium' }],
        expect: {
          toMatchScreenshot: {
            // One folder per mode, inside the Vitest root (the stories live outside it, in ../stories).
            resolveScreenshotPath: ({ root, testFileName, arg, browserName, platform, ext }) =>
              join(root, '__screenshots__', name, testFileName, `${arg}-${browserName}-${platform}${ext}`),
          },
        },
      },
    },
  };
};

export default defineConfig({ test: { projects: modes.map(project) } });
