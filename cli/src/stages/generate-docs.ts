// Stage generate-docs: writes packages/docs/, a docs page per component as data for Storybook and as Markdown
// for agents (ADR 033), from the specs, their resolved tables, the token values, and the decision log; and
// playbooks.md, from the change scenarios in pipeline.yaml (ADR 037).
// Committed like the other packages, so ds generate --check fails on drift.

import type { Issue } from '../lib/issues.ts';
import type { ResolvedTable } from '../lib/expand.ts';
import type { Category, Spec } from '../lib/specs.ts';
import { checkPackage, writePackage } from '../lib/outputs.ts';
import { buildExplorer } from '../lib/tokens/explorer.ts';
import { readAdrs } from '../lib/adrs.ts';
import { readPipeline } from '../lib/pipeline-file.ts';
import type { TokenResult } from './validate-tokens.ts';
import { repositoryOf } from './generate-figma.ts';
import { DOCS_PACKAGE, generateDocs } from '../../../generators/docs/index.ts';
import { deprecationReleases, readSnapshot, releasedVersions } from '../lib/release.ts';

export { DOCS_PACKAGE };
const COMMAND = 'npm run generate';

/** The files of packages/docs/ for the specs that have a React component, keyed by their path from the repo root. */
export function buildDocs(root: string, tokens: TokenResult, tables: Map<string, ResolvedTable>, specs: Spec[], categories: Category[], icons?: Array<{ name: string; deprecated?: { reason: string; replacement?: string } }>): Map<string, string> {
  const explorer = buildExplorer(root, tokens.resolver!, tokens.permutations);
  return generateDocs({
    specs, tables, categories, explorer, adrs: readAdrs(root), repository: repositoryOf(root), scenarios: readPipeline(root).scenarios,
    // ADR 042: the release each deprecation shipped in, the icon set, and the snapshots, for the migration guide.
    since: deprecationReleases(root), icons: icons ?? [], releases: releasedVersions(root).map((version) => ({ version, api: readSnapshot(root, version) })),
  });
}

/** One component's files of packages/docs/. */
export const docsOf = (files: Map<string, string>, component: string) =>
  new Map([...files].filter(([path]) => path === `${DOCS_PACKAGE}/${component}.json` || path === `${DOCS_PACKAGE}/${component}.md`));

export const writeDocs = (root: string, files: Map<string, string>): string[] => writePackage(root, DOCS_PACKAGE, files);
export const checkDocs = (root: string, files: Map<string, string>): Issue[] => checkPackage(root, DOCS_PACKAGE, files, 'the specs, the tokens, the decisions, pipeline.yaml, and generators/docs/', COMMAND);
