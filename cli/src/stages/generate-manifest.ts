// Stage generate-manifest: writes packages/manifest/manifest.json and llms.txt at the repo root (ADR 038), from
// each component's docs data, the token explorer data, the icon set, and the change scenarios in pipeline.yaml.
// Run by ds generate after the docs, and committed, so ds generate --check fails on drift.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Issue } from '../lib/issues.ts';
import type { DocsData } from '../../../generators/docs/types.ts';
import { checkPackage, writeOutput, writePackage } from '../lib/outputs.ts';
import { buildExplorer } from '../lib/tokens/explorer.ts';
import { readPipeline } from '../lib/pipeline-file.ts';
import type { TokenResult } from './validate-tokens.ts';
import { DOCS_PACKAGE } from './generate-docs.ts';
import { ICONS_PACKAGE } from '../lib/icons.ts';
import { LLMS_FILE, MANIFEST_PACKAGE, generateManifest } from '../../../generators/manifest/index.ts';
import { readSkill, skillNames } from '../lib/skills.ts';
import { deprecationReleases, packageVersion, siteUrlOf } from '../lib/release.ts';

export { LLMS_FILE, MANIFEST_PACKAGE };
const COMMAND = 'npm run generate';

/** The manifest files, from the docs files and icon files ds generate has just built. */
export function buildManifestFiles(root: string, tokens: TokenResult, docs: Map<string, string>, iconFiles: Map<string, string>): Map<string, string> {
  const data = [...docs].filter(([path]) => path.startsWith(`${DOCS_PACKAGE}/`) && path.endsWith('.json')).map(([, json]) => JSON.parse(json) as DocsData);
  const icons = JSON.parse(iconFiles.get(`${ICONS_PACKAGE}/icons.json`) ?? '{"icons":[]}').icons as Array<{ name: string; mirror: boolean; deprecated?: { reason: string; replacement?: string } }>;
  return generateManifest({ docs: data, explorer: buildExplorer(root, tokens.resolver!, tokens.permutations), icons, scenarios: readPipeline(root).scenarios ?? [], skills: skillNames(root).flatMap((n) => readSkill(root, n, []) ?? []), release: packageVersion(root), since: deprecationReleases(root), site: siteUrlOf(root) });
}

const inPackage = (files: Map<string, string>) => new Map([...files].filter(([path]) => path.startsWith(`${MANIFEST_PACKAGE}/`)));

export function writeManifest(root: string, files: Map<string, string>): string[] {
  writeOutput(join(root, LLMS_FILE), files.get(LLMS_FILE)!);
  return [...writePackage(root, MANIFEST_PACKAGE, inPackage(files)), LLMS_FILE];
}

export function checkManifest(root: string, files: Map<string, string>): Issue[] {
  const source = 'the docs data, the tokens, the icon set, pipeline.yaml, and generators/manifest/';
  const issues = checkPackage(root, MANIFEST_PACKAGE, inPackage(files), source, COMMAND);
  const path = join(root, LLMS_FILE);
  const current = existsSync(path) ? readFileSync(path, 'utf8').replace(/\r\n/g, '\n') : null;
  if (current !== files.get(LLMS_FILE)) {
    issues.push({ severity: 'error', file: LLMS_FILE, field: '', expected: current === null ? `${LLMS_FILE} to exist` : `${LLMS_FILE} to match ${source}`, fix: `run ${COMMAND} and commit the result; never edit ${LLMS_FILE} by hand` });
  }
  return issues;
}
