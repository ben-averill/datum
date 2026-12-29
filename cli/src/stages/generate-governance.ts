// Stage generate-governance: the Storybook data for Governance / Contributing, Naming, and Repo map and for
// Decisions (ADR 044), from CONTRIBUTING.md, CODE_OF_CONDUCT.md, the Rules sections of tokens/AGENTS.md and
// specs/AGENTS.md, AGENTS.md's Source of truth table, the ADRs, and the proposals. It fails, naming the file
// and heading, when a section it shows is missing, so a page never shows nothing in silence.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildGovernance } from '../lib/governance.ts';
import type { Issue } from '../lib/issues.ts';
import { repoUrlOf } from '../lib/skills.ts';

export const GOVERNANCE_DATA = 'storybook/.generated/governance.json';

/** The file this stage writes, and an error for each section it needs that is missing. */
export function governanceFiles(root: string, repoUrl = repoUrlOf(root)): { files: Map<string, string>; issues: Issue[] } {
  const { data, issues } = buildGovernance(root, repoUrl);
  return { files: new Map([[GOVERNANCE_DATA, JSON.stringify(data, null, 2) + '\n']]), issues };
}

export function generateGovernance(root: string): { written: string[]; issues: Issue[] } {
  const { files, issues } = governanceFiles(root);
  if (issues.some((i) => i.severity === 'error')) return { written: [], issues };
  mkdirSync(join(root, 'storybook/.generated'), { recursive: true });
  for (const [rel, content] of files) writeFileSync(join(root, rel), content);
  return { written: [...files.keys()], issues };
}
