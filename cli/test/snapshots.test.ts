// Generator snapshot tests (ADR 024): every implemented generator stage runs against one frozen sample
// project, cli/test/fixtures/project/ (tokens, icon set, specs, categories, two decisions, one proposal, progress, pipeline
// with one change scenario, one task's authoring log, and the contribution docs and AGENTS.md files), and
// its whole output is compared with
// cli/test/fixtures/snapshots/<stage>/. A change to a generator, a template, a schema, or a pinned
// dependency shows as exactly the outputs it changes. The token outputs have their own snapshots from a
// smaller token set (expected.* in cli/test/fixtures/outputs/).

import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { cpSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'yaml';
import { REPO } from './helpers.ts';
import { matchSnapshot, snapshotStages } from './snapshot.ts';
import { validateTokens } from '../src/stages/validate-tokens.ts';
import { deprecatedGlyphsOf, glyphsOf, validateIcons } from '../src/stages/validate-icons.ts';
import { tokensFor, validateSpecs } from '../src/stages/validate-specs.ts';
import { validateProject } from '../src/stages/validate-project.ts';
import { buildIcons } from '../src/stages/build-icons.ts';
import { buildSpecTables } from '../src/stages/expand-specs.ts';
import { buildReact, tokenValues } from '../src/stages/generate-react.ts';
import { buildStories } from '../src/stages/generate-stories.ts';
import { buildFigmaChunks } from '../src/stages/generate-figma.ts';
import { buildDocs } from '../src/stages/generate-docs.ts';
import { buildManifestFiles } from '../src/stages/generate-manifest.ts';
import { buildDesignMdFiles } from '../src/stages/generate-design-md.ts';
import { validateSkills } from '../src/stages/validate-skills.ts';
import { buildSkillFiles } from '../src/stages/generate-skills.ts';
import { navigationFiles } from '../src/stages/generate-navigation.ts';
import { progressFiles } from '../src/stages/generate-progress.ts';
import { authoringFiles, readLogs } from '../src/stages/generate-authoring.ts';
import { governanceFiles } from '../src/stages/generate-governance.ts';
import { analysisFiles, tokenReferences } from '../src/stages/analyze.ts';
import { buildTokens } from '../src/stages/build-tokens.ts';

/** Stages whose output is snapshotted elsewhere, and where. */
const ELSEWHERE: Record<string, string> = {
  'build-tokens': 'cli/test/fixtures/outputs/expected.*',
  // Writes to the Figma file, not the repo; it runs generate-figma's chunks, whose snapshot is above.
  'figma-sync': 'cli/test/figma-sync.test.ts',
  // Run by the owner to cut a release, not by ds sync; its snapshot, changelog, and bump rules are tested there.
  release: 'cli/test/release.test.ts',
};

/** A fixed time for the Storybook status data, which otherwise stamps the time it was generated. */
const GENERATED_AT = '2026-01-05T12:00:00.000Z';

/** The sample project, assembled in a throwaway folder with the repo's own schemas. */
function sampleProject(): string {
  const dir = mkdtempSync(join(tmpdir(), 'datum-snapshots-'));
  cpSync(join(REPO, 'cli/test/fixtures/project'), dir, { recursive: true });
  cpSync(join(REPO, 'schema'), join(dir, 'schema'), { recursive: true });
  mkdirSync(join(dir, 'docs/decisions'), { recursive: true });
  return dir;
}

const outputs = new Map<string, Map<string, string>>();

before(async () => {
  const root = sampleProject();
  const tokens = await validateTokens(root);
  assert.deepEqual(tokens.issues.filter((i) => i.severity === 'error'), [], 'the sample tokens must be valid');
  const icons = validateIcons(root);
  assert.deepEqual(icons.issues, [], 'the sample icon set must be valid');
  const specTokens = tokensFor(root, tokens);
  const specs = validateSpecs(root, specTokens, glyphsOf(icons));
  assert.deepEqual(specs.issues.filter((i) => i.severity === 'error'), [], 'the sample specs must be valid');
  const project = validateProject(root);
  assert.ok(project.progress && project.pipeline, 'the sample progress.yaml and pipeline.yaml must match their schemas');

  const steps = specTokens?.steps ?? new Map<string, string>();
  const data = specs.specs.map((s) => s.data);
  const iconFiles = buildIcons(icons.set!);
  const react = buildReact(data, iconFiles, steps, tokenValues(specTokens));

  outputs.set('build-icons', iconFiles);
  outputs.set('expand-specs', buildSpecTables(specs.tables));
  outputs.set('generate-react', react.files);
  outputs.set('generate-stories', buildStories(data.filter((s) => react.generated.includes(s.name)), specs.categories ?? [], steps));
  const figma = buildFigmaChunks(root, tokens, specs.tables, data, specs.categories ?? [], iconFiles);
  assert.deepEqual(figma.issues, [], 'the sample project must generate Figma chunks');
  outputs.set('generate-figma', figma.files);
  outputs.set('generate-docs', buildDocs(root, tokens, specs.tables, data.filter((s) => react.generated.includes(s.name)), specs.categories ?? [], JSON.parse(iconFiles.get('packages/icons/icons.json')!).icons));
  outputs.set('generate-manifest', buildManifestFiles(root, tokens, outputs.get('generate-docs')!, iconFiles));
  outputs.set('generate-design-md', buildDesignMdFiles(root, tokens, outputs.get('generate-docs')!, outputs.get('generate-manifest')!));
  const skills = validateSkills(root, data, specTokens, glyphsOf(icons), deprecatedGlyphsOf(icons));
  assert.deepEqual(skills.issues, [], 'the sample skill must be valid');
  const generated = new Map([...outputs.get('generate-docs')!, ...outputs.get('generate-manifest')!, ...outputs.get('generate-design-md')!]);
  outputs.set('generate-skills', new Map([...buildSkillFiles(root, skills.skills, generated).values()].flatMap((f) => [...f])));
  outputs.set('generate-navigation', navigationFiles(specs));
  // The sample pipeline declares only a few stages, so the stage registry check's issues are left out.
  outputs.set('generate-authoring', authoringFiles(readLogs(root), project));
  const governance = governanceFiles(root, 'https://github.com/example/sample');
  assert.deepEqual(governance.issues, [], 'the sample contribution docs must have every section the Governance pages show');
  outputs.set('generate-governance', governance.files);
  // analyze reads what build and generate wrote; here those are the other stages' outputs, never on disk.
  const tokenFiles = buildTokens(root, tokens).files;
  outputs.set('analyze', analysisFiles(root, project.pipeline, project.progress, {
    specs: data,
    tables: [...specs.tables.values()],
    tokens: JSON.parse(tokenFiles.get('packages/tokens/explorer.json')!).tokens,
    refs: tokenReferences(root),
    outputs: [...tokenFiles.keys(), ...[...outputs.values()].flatMap((m) => [...m.keys()])].filter((p) => !p.endsWith('GENERATED.md')).sort(),
  }));
  outputs.set('generate-progress', progressFiles({ progress: project.progress, pipeline: project.pipeline, issues: [] }, GENERATED_AT));
});

for (const stage of ['analyze', 'build-icons', 'expand-specs', 'generate-react', 'generate-stories', 'generate-figma', 'generate-docs', 'generate-manifest', 'generate-design-md', 'generate-skills', 'generate-navigation', 'generate-authoring', 'generate-governance', 'generate-progress']) {
  test(`${stage} output matches its snapshot`, () => matchSnapshot(stage, outputs.get(stage)!));
}

test('every implemented generator stage has a snapshot', () => {
  const pipeline = parse(readFileSync(join(REPO, 'pipeline.yaml'), 'utf8')) as { stages: Array<{ id: string; kind: string; status: string; command?: string }> };
  const generators = pipeline.stages
    .filter((s) => s.kind === 'generator' && s.status === 'implemented' && s.command?.startsWith('ds '))
    .map((s) => s.id)
    .sort();
  const covered = [...new Set([...snapshotStages(), ...Object.keys(ELSEWHERE)])].sort();
  assert.deepEqual(covered, generators, 'each ds generator stage in pipeline.yaml needs a snapshot test in cli/test/snapshots.test.ts, and each snapshot folder a stage');
});
