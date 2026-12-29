// Governance (ADR 044): the Storybook data for Governance / Contributing, Naming, and Repo map and for the
// Decisions page, read from the files that hold each rule, so the rules keep one home; and the check that the
// contribution files (CONTRIBUTING.md, CODE_OF_CONDUCT.md, and the GitHub templates) link only files that exist.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { readAdrs } from './adrs.ts';
import type { Issue } from './issues.ts';
import { relinkForSite } from './site.ts';

export const CONTRIBUTING = 'CONTRIBUTING.md';
export const CONDUCT = 'CODE_OF_CONDUCT.md';
export const PROPOSALS_DIR = 'docs/proposals';
/** The file whose "Source of truth" table is the repo map. */
export const REPO_MAP_FILE = 'AGENTS.md';
export const REPO_MAP_HEADING = 'Source of truth';
/** The files whose Rules section is shown on Governance / Naming, with what each governs. */
export const NAMING_FILES: ReadonlyArray<{ file: string; title: string }> = [
  { file: 'tokens/AGENTS.md', title: 'Tokens' },
  { file: 'specs/AGENTS.md', title: 'Specs' },
];
export const RULES_HEADING = 'Rules';
/** The contribution files whose links are checked. */
export const TEMPLATE_DIR = '.github/ISSUE_TEMPLATE';
export const PR_TEMPLATE = '.github/pull_request_template.md';

export interface Decision {
  number: string;
  title: string;
  status: string;
  date: string;
  file: string;
  components: string[];
}

export interface Proposal {
  file: string;
  title: string;
  /** The first word of its Status line: Accepted, Proposed, or Rejected. */
  status: string;
  /** The rest of its Status line, such as when and by whom it was decided. */
  detail: string;
}

export interface RepoMapRow {
  /** Markdown, as written in the table. */
  path: string;
  kind: string;
  holds: string;
}

export interface GovernanceData {
  repoUrl: string;
  contributing: string;
  conduct: string;
  naming: Array<{ file: string; title: string; rules: string }>;
  repoMap: RepoMapRow[];
  decisions: Decision[];
  proposals: Proposal[];
}

const read = (root: string, rel: string): string | undefined => (existsSync(join(root, rel)) ? readFileSync(join(root, rel), 'utf8') : undefined);

/** The body of a `## heading` section, up to the next heading of that level or higher; undefined when absent. */
export function section(markdown: string, heading: string): string | undefined {
  const lines = markdown.split(/\r?\n/);
  const at = lines.findIndex((l) => l.trim() === `## ${heading}`);
  if (at < 0) return undefined;
  const end = lines.findIndex((l, i) => i > at && /^#{1,2} /.test(l));
  return lines.slice(at + 1, end < 0 ? undefined : end).join('\n').trim();
}

/** The rows of the first Markdown table in a block of text, each as its cells; none when there is no table. */
export function tableRows(markdown: string): string[][] {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((l) => l.trim().startsWith('|'));
  if (start < 0) return [];
  const rows: string[][] = [];
  for (let i = start; i < lines.length && lines[i]!.trim().startsWith('|'); i++) {
    const cells = lines[i]!.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim());
    if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
    rows.push(cells);
  }
  return rows.slice(1);
}

/** Markdown with its repository links pointing at the repository on main, for a page that is not in the repo. */
const relink = (content: string, from: string, repoUrl: string) => relinkForSite(content, from, new Set(), repoUrl, 'main');

export function readProposals(root: string): Proposal[] {
  const dir = join(root, PROPOSALS_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => {
      const lines = readFileSync(join(dir, f), 'utf8').split(/\r?\n/);
      const status = lines.find((l) => l.startsWith('- Status:'))?.slice('- Status:'.length).trim() ?? '';
      const word = /^[A-Za-z]+/.exec(status)?.[0] ?? '';
      return {
        file: `${PROPOSALS_DIR}/${f}`,
        title: (lines.find((l) => l.startsWith('# ')) ?? '').replace(/^# (Proposal: )?/, '').trim(),
        status: word,
        detail: status.slice(word.length).replace(/^[\s,.:;]+/, '').trim(),
      };
    });
}

/** The governance data, and an error for each file or section it needs that is missing. */
export function buildGovernance(root: string, repoUrl: string): { data: GovernanceData; issues: Issue[] } {
  const issues: Issue[] = [];
  const missing = (file: string, field: string, expected: string, fix: string) => issues.push({ severity: 'error', file, field, expected, fix });

  const contributing = read(root, CONTRIBUTING);
  if (contributing === undefined) missing(CONTRIBUTING, 'file', 'CONTRIBUTING.md', 'Restore CONTRIBUTING.md at the repo root (ADR 044).');
  const conduct = read(root, CONDUCT);
  if (conduct === undefined) missing(CONDUCT, 'file', 'CODE_OF_CONDUCT.md', 'Restore CODE_OF_CONDUCT.md at the repo root (ADR 044).');

  const naming = NAMING_FILES.flatMap(({ file, title }) => {
    const rules = section(read(root, file) ?? '', RULES_HEADING);
    if (rules === undefined) {
      missing(file, RULES_HEADING, `A "## ${RULES_HEADING}" section`, `Keep the naming and authoring rules under "## ${RULES_HEADING}" in ${file}; Governance / Naming shows that section.`);
      return [];
    }
    return [{ file, title, rules: relink(rules, file, repoUrl) }];
  });

  const map = section(read(root, REPO_MAP_FILE) ?? '', REPO_MAP_HEADING);
  const rows = map === undefined ? [] : tableRows(map);
  const repoMap = rows.filter((r) => r.length >= 3).map(([path, kind, holds]) => ({ path: path!, kind: kind!, holds: relink(holds!, REPO_MAP_FILE, repoUrl) }));
  if (repoMap.length === 0) {
    missing(REPO_MAP_FILE, REPO_MAP_HEADING, `A "## ${REPO_MAP_HEADING}" section with a Path | Kind | What it holds table`, `Keep the repo map as the table under "## ${REPO_MAP_HEADING}" in ${REPO_MAP_FILE}; Governance / Repo map shows it.`);
  }

  const decisions = readAdrs(root).map((a) => {
    const date = /^- Date:\s*(\S+)/m.exec(read(root, a.file) ?? '')?.[1] ?? '';
    return { number: a.number, title: a.title, status: a.status, date, file: a.file, components: a.components };
  });

  return {
    data: {
      repoUrl,
      contributing: relink(contributing ?? '', CONTRIBUTING, repoUrl),
      conduct: relink(conduct ?? '', CONDUCT, repoUrl),
      naming,
      repoMap,
      decisions,
      proposals: readProposals(root),
    },
    issues,
  };
}

/** The contribution files whose links are checked: the root docs and the GitHub templates. */
export function contributionFiles(root: string): string[] {
  const templates = existsSync(join(root, TEMPLATE_DIR)) ? readdirSync(join(root, TEMPLATE_DIR)).sort().map((f) => `${TEMPLATE_DIR}/${f}`) : [];
  return [CONTRIBUTING, CONDUCT, PR_TEMPLATE, ...templates].filter((f) => existsSync(join(root, f)));
}

/**
 * An error for each link in a contribution file to a repository path that does not exist: a relative Markdown
 * link, or a link to this repository's blob or tree on main.
 */
export function checkContributionLinks(root: string, repoUrl: string): Issue[] {
  const issues: Issue[] = [];
  for (const file of contributionFiles(root)) {
    const lines = readFileSync(join(root, file), 'utf8').split(/\r?\n/);
    lines.forEach((line, i) => {
      const targets: string[] = [];
      for (const m of line.matchAll(/\]\(([^)\s]+)\)/g)) {
        const t = m[1]!;
        if (!/^[a-z]+:/.test(t) && !t.startsWith('#')) targets.push(posix.normalize(posix.join(posix.dirname(file), t.split('#')[0]!)));
      }
      if (repoUrl) {
        const own = new RegExp(`${repoUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/(?:blob|tree)/main/([^)\\s#"'>]+)`, 'g');
        for (const m of line.matchAll(own)) targets.push(m[1]!);
      }
      for (const t of targets) {
        if (t && !existsSync(join(root, t))) {
          issues.push({ severity: 'error', file, line: i + 1, field: 'link', expected: `a link to a file that exists, not ${t}`, fix: `Point the link at a file that exists, or restore ${t}.` });
        }
      }
    });
  }
  return issues;
}
