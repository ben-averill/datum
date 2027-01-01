// Stage generate-progress: PROGRESS.md and the Storybook status data, from progress.yaml, logs/sessions/,
// and pipeline.yaml.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderProgressMarkdown, buildStatusData } from '../../../generators/progress/index.ts';
import type { Issue } from '../lib/issues.ts';
import type { ProjectFiles } from './validate-project.ts';

export const PROGRESS_MD = 'PROGRESS.md';
export const STORYBOOK_DATA = 'storybook/.generated/status.json';

export interface GenerateResult {
  written: string[];
  issues: Issue[];
}

/** The files this stage writes, from parsed and valid project files. generatedAt stamps the Storybook data. */
export function progressFiles(files: Required<Pick<ProjectFiles, 'progress'>> & ProjectFiles, generatedAt: string): Map<string, string> {
  const data = buildStatusData(files.progress, files.pipeline, files.issues, generatedAt);
  return new Map([
    [PROGRESS_MD, renderProgressMarkdown(files.progress)],
    [STORYBOOK_DATA, JSON.stringify(data, null, 2) + '\n'],
  ]);
}

// check=true writes nothing and reports drift between the sources and PROGRESS.md.
export function generateProgress(root: string, files: ProjectFiles, opts: { check: boolean }): GenerateResult {
  if (!files.progress) {
    return { written: [], issues: [{ severity: 'error', file: 'progress.yaml', field: '', expected: 'a valid progress.yaml', fix: 'run ds validate and fix the errors first' }] };
  }
  const markdown = renderProgressMarkdown(files.progress);
  const mdPath = join(root, PROGRESS_MD);
  if (opts.check) {
    const current = existsSync(mdPath) ? readFileSync(mdPath, 'utf8').replace(/\r\n/g, '\n') : null;
    if (current === markdown) return { written: [], issues: [] };
    return {
      written: [],
      issues: [{ severity: 'error', file: PROGRESS_MD, field: '', expected: current === null ? 'PROGRESS.md to exist' : 'PROGRESS.md to match progress.yaml and logs/sessions/', fix: 'run ds progress and commit the result; never edit PROGRESS.md by hand' }],
    };
  }
  const out = progressFiles({ ...files, progress: files.progress }, new Date().toISOString());
  mkdirSync(join(root, 'storybook/.generated'), { recursive: true });
  for (const [rel, content] of out) writeFileSync(join(root, rel), content);
  return { written: [...out.keys()], issues: [] };
}
