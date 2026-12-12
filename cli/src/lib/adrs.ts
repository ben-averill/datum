// The decision log: the ADRs in docs/decisions/, NNN-title.md, read for the component docs (ADR 033). An ADR may
// name the components whose spec it shaped in a header line, "- Components: button, icon". The line is
// optional and set by hand, since most ADRs use a component only as an example; ds validate checks that each
// name is a spec.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Issue } from './issues.ts';

export const DECISIONS_DIR = 'docs/decisions';

export interface Adr {
  /** The three-digit number, such as 029. */
  number: string;
  /** The decision, from the heading after "ADR NNN:". */
  title: string;
  /** The first word of its Status line: Accepted, Proposed, Superseded, or Deprecated. */
  status: string;
  /** Its path from the repo root. */
  file: string;
  /** The spec names on its Components line, in the order written. */
  components: string[];
  /** The line of its Components line, for messages. */
  componentsLine?: number;
}

const FILE = /^(\d{3})-[a-z0-9-]+\.md$/;

/** Every ADR in docs/decisions/, in number order; none when the folder is missing. */
export function readAdrs(root: string): Adr[] {
  const dir = join(root, DECISIONS_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => FILE.test(f))
    .sort()
    .map((f) => {
      const lines = readFileSync(join(dir, f), 'utf8').split(/\r?\n/);
      const heading = lines.find((l) => l.startsWith('# ')) ?? '';
      const status = lines.find((l) => l.startsWith('- Status:'))?.slice('- Status:'.length).trim() ?? '';
      const at = lines.findIndex((l) => l.startsWith('- Components:'));
      const components = at < 0 ? [] : lines[at]!.slice('- Components:'.length).split(',').map((s) => s.trim()).filter(Boolean);
      return {
        number: FILE.exec(f)![1]!,
        title: heading.replace(/^# (ADR \d+: )?/, '').trim(),
        status: /^[A-Za-z]+/.exec(status)?.[0] ?? '',
        file: `${DECISIONS_DIR}/${f}`,
        components,
        ...(at < 0 ? {} : { componentsLine: at + 1 }),
      };
    });
}

/** The ADRs that name a component, newest first. */
export const decisionsOf = (adrs: Adr[], component: string): Adr[] => adrs.filter((a) => a.components.includes(component)).reverse();

/** Each name on an ADR's Components line that is not a spec, or that repeats. */
export function checkAdrs(adrs: Adr[], specs: string[]): Issue[] {
  const issues: Issue[] = [];
  for (const a of adrs) {
    a.components.forEach((name, i) => {
      const where = { severity: 'error' as const, file: a.file, line: a.componentsLine, field: 'Components' };
      if (!specs.includes(name)) issues.push({ ...where, expected: `a spec name, but there is no specs/${name}/`, fix: `use one of: ${specs.join(', ')}, or remove ${name} from the line` });
      else if (a.components.indexOf(name) !== i) issues.push({ ...where, expected: `each component once, but ${name} repeats`, fix: `remove the second ${name}` });
    });
  }
  return issues;
}
