import { validateProject } from '../stages/validate-project.ts';
import { validateTokens } from '../stages/validate-tokens.ts';
import { tokensFor, validateSpecs } from '../stages/validate-specs.ts';
import { deprecatedGlyphsOf, glyphsOf, validateIcons } from '../stages/validate-icons.ts';
import { validateSkills } from '../stages/validate-skills.ts';
import type { Issue } from '../lib/issues.ts';
import { formatIssue, hasErrors, summarize } from '../lib/issues.ts';
import { changedSinceBase, isGitRepo } from '../lib/git.ts';
import { SESSIONS_DIR, countsAsWork, isSessionLog } from '../lib/changes.ts';
import { releaseIssues } from '../lib/release.ts';

// CI backstop for handoffs: a branch that changed work files must also log a session.
export function sessionLoggedIssues(root: string, base: string): Issue[] {
  if (!isGitRepo(root)) return [{ severity: 'error', file: '.', field: '--base', expected: 'a git repository', fix: 'run inside the repo' }];
  let changed: string[];
  try {
    changed = changedSinceBase(root, base);
  } catch (e) {
    return [{ severity: 'error', file: '.', field: '--base', expected: `a git ref that exists (got "${base}")`, fix: 'fetch the base branch, for example git fetch origin main' }];
  }
  const work = changed.filter(countsAsWork);
  if (work.length === 0 || changed.some(isSessionLog)) return [];
  const list = work.slice(0, 8).join(', ') + (work.length > 8 ? `, and ${work.length - 8} more` : '');
  return [{
    severity: 'error',
    file: SESSIONS_DIR,
    field: 'sessions',
    expected: `a session entry on this branch, because it changes ${list}`,
    fix: 'add an entry with a handoff note to logs/sessions/<milestone>.yaml, update task statuses and next in progress.yaml, run ds progress, and commit them',
  }];
}

export async function runValidate(root: string, opts: { json: boolean; base?: string }): Promise<number> {
  const { issues } = validateProject(root);
  const tokens = await validateTokens(root);
  issues.push(...tokens.issues);
  const icons = validateIcons(root);
  const specTokens = tokensFor(root, tokens);
  const specs = validateSpecs(root, specTokens, glyphsOf(icons));
  issues.push(...specs.issues);
  issues.push(...validateSkills(root, specs.specs.map((s) => s.data), specTokens, glyphsOf(icons), deprecatedGlyphsOf(icons)).issues);
  issues.push(...icons.issues);
  issues.push(...releaseIssues(root));
  if (opts.base) issues.push(...sessionLoggedIssues(root, opts.base));
  const ok = !hasErrors(issues);
  if (opts.json) console.log(JSON.stringify({ ok, summary: summarize(issues), issues }, null, 2));
  else {
    for (const i of issues) console.log(formatIssue(i));
    console.log(ok ? `ds validate: passed (${summarize(issues)})` : `ds validate: failed (${summarize(issues)})`);
  }
  return ok ? 0 : 1;
}
