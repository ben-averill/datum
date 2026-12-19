// Reads pipeline.yaml. Kept apart from affected.ts and pipeline.ts, which hold no file access, so the Storybook
// pipeline page can import them and run the same computation in the browser.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import type { Pipeline } from './pipeline.ts';

export const readPipeline = (root: string) => parse(readFileSync(join(root, 'pipeline.yaml'), 'utf8')) as Pipeline;
