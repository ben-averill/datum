// Stage validate-skills: each published skill in skills/ (ADR 040). Its SKILL.md has the Agent Skills front matter
// (a name matching its folder, a description of at most 1,024 characters, no other fields), and every component,
// prop, value, glyph, token, link, and command it writes is one the system has and is not deprecated (lib/skills.ts,
// ADR 042).

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Issue } from '../lib/issues.ts';
import type { Spec } from '../lib/specs.ts';
import type { Skill } from '../lib/skills.ts';
import { checkSkill, readSkill, skillNames } from '../lib/skills.ts';
import type { SpecTokens } from './validate-specs.ts';
import type { Deprecation } from '../lib/tokens/deprecation.ts';
import { deprecatedTokens } from '../lib/tokens/deprecation.ts';

export interface SkillResult {
  skills: Skill[];
  issues: Issue[];
}

export function validateSkills(root: string, specs: Spec[], tokens?: SpecTokens, glyphs?: string[], deprecatedIcons: Map<string, Deprecation> = new Map()): SkillResult {
  const issues: Issue[] = [];
  const pkg = join(root, 'package.json');
  const scripts = existsSync(pkg) ? (JSON.parse(readFileSync(pkg, 'utf8')) as { scripts?: Record<string, string> }).scripts ?? {} : {};
  const bindable = tokens ? new Set([...tokens.info].filter(([, i]) => i.tier === 'semantic' || i.tier === 'shared').map(([p]) => p)) : undefined;
  const deprecatedTokensOf = tokens?.permutations[0] ? deprecatedTokens(tokens.permutations[0].tokens) : new Map<string, Deprecation>();
  const skills: Skill[] = [];
  for (const name of skillNames(root)) {
    const skill = readSkill(root, name, issues);
    if (!skill) continue;
    skills.push(skill);
    issues.push(...checkSkill(root, skill, { specs, tokens: bindable, glyphs, scripts, deprecated: { tokens: deprecatedTokensOf, icons: deprecatedIcons } }));
  }
  return { skills, issues };
}
