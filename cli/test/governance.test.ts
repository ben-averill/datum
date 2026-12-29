// Governance (ADR 044): the Governance pages' data is read from the files that hold each rule, fails naming
// the file and heading when a section is missing, and the contribution files link only files that exist.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { buildGovernance, checkContributionLinks, section, tableRows } from '../src/lib/governance.ts';
import { REPO } from './helpers.ts';

const REPO_URL = 'https://github.com/example/sample';

function project(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'datum-governance-'));
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), content);
  }
  return dir;
}

const COMPLETE = {
  'CONTRIBUTING.md': '# Contributing\n\nRead [the rules](AGENTS.md).\n',
  'CODE_OF_CONDUCT.md': '# Code of conduct\n\nBe kind.\n',
  'AGENTS.md': '# AGENTS.md\n\n## Source of truth\n\n| Path | Kind | What it holds |\n| --- | --- | --- |\n| `specs/` | source | Specs; read `specs/AGENTS.md` |\n\n## Commands\n',
  'tokens/AGENTS.md': '# tokens\n\n## Rules\n\n- Token rule.\n\n## After an edit\n\nBuild.\n',
  'specs/AGENTS.md': '# specs\n\n## Rules\n\n- Spec rule.\n',
};

test('a section runs to the next heading of its level or higher', () => {
  const md = '# T\n\n## Rules\n\n- one\n\n### Detail\n\n- two\n\n## Next\n\n- three\n';
  assert.equal(section(md, 'Rules'), '- one\n\n### Detail\n\n- two');
  assert.equal(section(md, 'Missing'), undefined);
});

test('a table gives its body rows, skipping the header and the separator', () => {
  assert.deepEqual(tableRows('text\n\n| A | B |\n| --- | :-: |\n| `a` | b \\| c |\n| d | e |\n\nafter'), [['`a`', 'b \\| c'], ['d', 'e']]);
  assert.deepEqual(tableRows('no table'), []);
});

test('the governance data reads each rule from its file, with repository links pointing at main', () => {
  const { data, issues } = buildGovernance(project(COMPLETE), REPO_URL);
  assert.deepEqual(issues, []);
  assert.match(data.contributing, /\[the rules\]\(https:\/\/github\.com\/example\/sample\/blob\/main\/AGENTS\.md\)/);
  assert.deepEqual(data.naming.map((n) => [n.title, n.rules]), [['Tokens', '- Token rule.'], ['Specs', '- Spec rule.']]);
  assert.deepEqual(data.repoMap, [{ path: '`specs/`', kind: 'source', holds: 'Specs; read `specs/AGENTS.md`' }]);
});

test('a missing file, Rules section, or repo map is an error naming the file and heading', () => {
  const { issues } = buildGovernance(project({ 'specs/AGENTS.md': '# specs\n\nNo rules heading.\n' }), REPO_URL);
  assert.deepEqual(issues.map((i) => [i.file, i.field]), [
    ['CONTRIBUTING.md', 'file'],
    ['CODE_OF_CONDUCT.md', 'file'],
    ['tokens/AGENTS.md', 'Rules'],
    ['specs/AGENTS.md', 'Rules'],
    ['AGENTS.md', 'Source of truth'],
  ]);
  assert.ok(issues.every((i) => i.severity === 'error' && i.fix.length > 0));
});

test('a contribution file linking a file that does not exist is an error with its line', () => {
  const root = project({
    ...COMPLETE,
    'CONTRIBUTING.md': '# Contributing\n\nSee [the rules](AGENTS.md) and [the guide](docs/guide.md).\n',
    '.github/ISSUE_TEMPLATE/bug.yml': `body:\n  - value: Read [this](${REPO_URL}/blob/main/GONE.md) and [that](${REPO_URL}/blob/main/AGENTS.md#rules).\n`,
    '.github/pull_request_template.md': 'See [Contributing](../CONTRIBUTING.md).\n',
  });
  const issues = checkContributionLinks(root, REPO_URL);
  assert.deepEqual(issues.map((i) => `${i.file}:${i.line} ${i.expected}`), [
    'CONTRIBUTING.md:3 a link to a file that exists, not docs/guide.md',
    '.github/ISSUE_TEMPLATE/bug.yml:2 a link to a file that exists, not GONE.md',
  ]);
});

test("the repo's own contribution files link only files that exist", () => {
  assert.deepEqual(checkContributionLinks(REPO, 'https://github.com/ben-averill/datum'), []);
});
