import { validateProject } from '../stages/validate-project.ts';
import { generateProgress } from '../stages/generate-progress.ts';
import { validateSpecs } from '../stages/validate-specs.ts';
import { generateNavigation } from '../stages/generate-navigation.ts';
import { generateAuthoring } from '../stages/generate-authoring.ts';
import { generateGovernance, governanceFiles } from '../stages/generate-governance.ts';
import { formatIssue } from '../lib/issues.ts';

export function runProgress(root: string, opts: { json: boolean; check: boolean }): number {
  const files = validateProject(root);
  const result = generateProgress(root, files, { check: opts.check });
  // The governance data is gitignored too, but a section it shows going missing is an error even under --check.
  result.issues.push(...(opts.check ? governanceFiles(root).issues : generateGovernance(root).issues));
  // The navigation and authoring data are gitignored, so --check has nothing to compare them with.
  if (!opts.check && result.issues.length === 0) {
    result.written.push('storybook/.generated/governance.json');
    result.written.push(...generateNavigation(root, validateSpecs(root)).written);
    result.written.push(...generateAuthoring(root, files).written);
  }
  const ok = result.issues.length === 0;
  if (opts.json) console.log(JSON.stringify({ ok, written: result.written, issues: result.issues }, null, 2));
  else {
    for (const i of result.issues) console.log(formatIssue(i));
    if (opts.check) console.log(ok ? 'ds progress --check: PROGRESS.md matches progress.yaml and logs/sessions/' : 'ds progress --check: drift found');
    else if (ok) console.log(`ds progress: wrote ${result.written.join(', ')}`);
  }
  return ok ? 0 : 1;
}
