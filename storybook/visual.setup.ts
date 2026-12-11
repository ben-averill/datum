// Visual regression (ADR 023): after each story's test, a screenshot of the story's frame is compared with
// its reference image in storybook/__screenshots__/<mode>/. vitest.config.ts loads this file only on Linux,
// because reference images are made only in the pinned Playwright container (in CI, or by the Update
// screenshots workflow); on other platforms the run checks accessibility alone.

import { afterEach, expect } from 'vitest';
import { page } from 'vitest/browser';

afterEach(async ({ task }) => {
  const frame = document.querySelector<HTMLElement>('.ds-story');
  if (!frame) return;
  await document.fonts.ready;
  // Anti-aliased pixels count: a small corner radius change is almost all anti-aliased edge (ADR 023).
  await expect.element(page.elementLocator(frame)).toMatchScreenshot(task.name, {
    comparatorName: 'pixelmatch',
    comparatorOptions: { includeAA: true },
  });
});
