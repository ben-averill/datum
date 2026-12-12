// Stage generate-figma: writes packages/figma/, the Plugin API chunks that build the Figma variables, text
// styles, glyphs, and component sets through the Figma Console MCP (ADR 030). Committed like the other
// packages, so a pull request shows what a token or spec change does in Figma, and ds generate --check fails
// on drift. Running the chunks in Figma is ds figma sync (m6-sync); until then an agent runs them in order.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Issue } from '../lib/issues.ts';
import type { ResolvedTable } from '../lib/expand.ts';
import type { Category, Spec } from '../lib/specs.ts';
import type { IconPackage } from '../lib/icon-package-types.ts';
import { checkPackage, writePackage } from '../lib/outputs.ts';
import { ICONS_PACKAGE } from '../lib/icons.ts';
import { buildFigma } from '../lib/tokens/figma.ts';
import type { TokenResult } from './validate-tokens.ts';
import { FIGMA_PACKAGE, generateFigma } from '../../../generators/figma/index.ts';
import type { FigmaOutput } from '../../../generators/figma/index.ts';

export { FIGMA_PACKAGE };
const COMMAND = 'npm run generate';

/**
 * The files of packages/figma/ keyed by their path from the repo root.
 * @param iconFiles the icon package build-icons produces, for the glyphs
 */
export function buildFigmaChunks(root: string, tokens: TokenResult, tables: Map<string, ResolvedTable>, specs: Spec[], categories: Category[], iconFiles: Map<string, string>): FigmaOutput {
  const payload = buildFigma(root, tokens.resolver!, tokens.permutations).payload;
  const icons = JSON.parse(iconFiles.get(`${ICONS_PACKAGE}/icons.json`)!) as IconPackage;
  return generateFigma({ payload, tables, specs, categories, icons, repository: repositoryOf(root) });
}

export const writeFigma = (root: string, files: Map<string, string>): string[] => writePackage(root, FIGMA_PACKAGE, files);
export const checkFigma = (root: string, files: Map<string, string>): Issue[] => checkPackage(root, FIGMA_PACKAGE, files, 'the tokens, the specs, and generators/figma/', COMMAND);

/** The repository's web address from package.json, without a .git suffix; none in a project without one. */
export function repositoryOf(root: string): string | undefined {
  const file = join(root, 'package.json');
  if (!existsSync(file)) return undefined;
  const repo = (JSON.parse(readFileSync(file, 'utf8')) as { repository?: string | { url?: string } }).repository;
  const url = typeof repo === 'string' ? repo : repo?.url;
  return url?.replace(/^git\+/, '').replace(/\.git$/, '');
}
