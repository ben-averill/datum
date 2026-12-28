import { validateProject } from '../stages/validate-project.ts';
import { generateAnalysis } from '../stages/analyze.ts';
import { formatIssue } from '../lib/issues.ts';
import type { AnalysisData } from '../lib/analysis.ts';

// ds analyze: storybook/.generated/analysis.json for the Architecture pages (ADR 035). The file is gitignored,
// so --check only builds the data and reports what stops it.
export function runAnalyze(root: string, opts: { json: boolean; check: boolean }): number {
  const files = validateProject(root);
  const errors = files.issues.filter((i) => i.severity === 'error');
  if (errors.length || !files.pipeline) {
    if (opts.json) console.log(JSON.stringify({ ok: false, issues: errors }, null, 2));
    else {
      for (const i of errors) console.log(formatIssue(i));
      console.log('ds analyze: failed; fix pipeline.yaml or progress.yaml first');
    }
    return 1;
  }
  const { written, data } = generateAnalysis(root, files.pipeline, files.progress, { check: opts.check });
  const p = files.pipeline;
  const what = `${p.stages.length} stages, ${p.edges.length} edges, ${(p.scenarios ?? []).length} change scenarios`;
  // For agents (the spec-reviewer among them): each component's and token's dependencies (ADR 036).
  const { dependencies } = JSON.parse([...data.values()][0]!) as AnalysisData;
  if (opts.json) console.log(JSON.stringify({ ok: true, written, stages: p.stages.length, scenarios: (p.scenarios ?? []).length, dependencies }, null, 2));
  else console.log(opts.check ? `ds analyze --check: the pipeline data builds (${what})` : `ds analyze: wrote ${written.join(', ')} (${what})`);
  return 0;
}
