// Every validation problem is reported in one shape, so humans and agents can act on it:
// where it is (file, line, field), what was expected, and how to fix it.

export type Severity = 'error' | 'warning';

export interface Issue {
  severity: Severity;
  file: string;
  line?: number;
  field: string;
  expected: string;
  fix: string;
}

export function formatIssue(i: Issue): string {
  const where = i.line ? `${i.file}:${i.line}` : i.file;
  return `${i.severity} ${where} ${i.field || '(root)'}: expected ${i.expected}. Fix: ${i.fix}`;
}

export function hasErrors(issues: Issue[]): boolean {
  return issues.some((i) => i.severity === 'error');
}

export function summarize(issues: Issue[]): string {
  const errors = issues.filter((i) => i.severity === 'error').length;
  const warnings = issues.length - errors;
  return `${errors} error(s), ${warnings} warning(s)`;
}
