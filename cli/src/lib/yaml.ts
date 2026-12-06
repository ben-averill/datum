import { readFileSync } from 'node:fs';
import { LineCounter, parseDocument, isNode } from 'yaml';
import type { Document } from 'yaml';
import type { Issue } from './issues.ts';

export interface LoadedYaml<T> {
  file: string;
  data: T;
  lineOf: (path: Array<string | number>) => number | undefined;
  issues: Issue[];
}

// JSON pointer ("/milestones/2/tasks/0") to a path array, with numeric indexes.
export function pointerToPath(pointer: string): Array<string | number> {
  if (!pointer) return [];
  return pointer
    .split('/')
    .slice(1)
    .map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'))
    .map((p) => (/^\d+$/.test(p) ? Number(p) : p));
}

export function pathToField(path: Array<string | number>): string {
  return path.map((p) => (typeof p === 'number' ? `[${p}]` : `.${p}`)).join('').replace(/^\./, '');
}

export function loadYaml<T>(absPath: string, relPath: string): LoadedYaml<T> {
  const lineCounter = new LineCounter();
  const text = readFileSync(absPath, 'utf8');
  const doc: Document = parseDocument(text, { lineCounter, prettyErrors: true });
  const issues: Issue[] = doc.errors.map((e) => ({
    severity: 'error',
    file: relPath,
    line: e.linePos?.[0]?.line,
    field: '',
    expected: 'valid YAML',
    fix: e.message.split('\n')[0] ?? 'fix the YAML syntax',
  }));
  const lineOf = (path: Array<string | number>) => {
    for (let p = path; p.length >= 0; p = p.slice(0, -1)) {
      const node = p.length ? doc.getIn(p, true) : doc.contents;
      if (isNode(node) && node.range) return lineCounter.linePos(node.range[0]).line;
      if (p.length === 0) return undefined;
    }
    return undefined;
  };
  return { file: relPath, data: doc.toJS() as T, lineOf, issues };
}
