// Stage generate-skills: writes each published skill's references (ADR 040). A skill links the files it looks
// facts up in, such as references/button.md; this copies each from the generated docs (a component's page, the
// default DESIGN.md, the manifest) into skills/<name>/references/, so a skill installed in another project carries
// them. Links between copied files stay local; any other link in them points at the file in the repository.

import type { Issue } from '../lib/issues.ts';
import type { Skill } from '../lib/skills.ts';
import { REFERENCES, relink, repoUrlOf, skillDir } from '../lib/skills.ts';
import { checkPackage, writePackage } from '../lib/outputs.ts';
import { DOCS_PACKAGE } from './generate-docs.ts';
import { MANIFEST_FILE } from '../../../generators/manifest/index.ts';
import { ROOT_DESIGN_FILE } from '../../../generators/design-md/index.ts';

const COMMAND = 'npm run generate';
const referencesOf = (skill: Skill) => `${skillDir(skill.name)}/${REFERENCES}`;

/** Where each reference name comes from, as a path from the repo root. */
function sourceOf(ref: string): string {
  if (ref === 'DESIGN.md') return ROOT_DESIGN_FILE;
  if (ref === 'manifest.json') return MANIFEST_FILE;
  return `${DOCS_PACKAGE}/${ref}`;
}

const generatedMd = (skill: Skill) => `# Generated: do not edit

Every file here is copied by \`ds generate\` from Datum's generated docs, for the \`${skill.name}\` skill that links
it (ADR 040). Links to the other files here stay local; any other link points at the file in the repository.
Change the source, the spec, the tokens, or the generator, then run \`${COMMAND}\`; never edit these by hand.

${skill.references.map((r) => `- \`${r}\`: from \`${sourceOf(r)}\``).join('\n')}
`;

/** Each skill's references folder, keyed by package path, from the generated files in memory. */
export function buildSkillFiles(root: string, skills: Skill[], generated: Map<string, string>): Map<string, Map<string, string>> {
  const repoUrl = repoUrlOf(root);
  const out = new Map<string, Map<string, string>>();
  for (const skill of skills) {
    const pkg = referencesOf(skill);
    const files = new Map<string, string>();
    const copied = new Map(skill.references.map((r) => [sourceOf(r), r]));
    for (const ref of skill.references) {
      const from = sourceOf(ref);
      const content = generated.get(from);
      if (content === undefined) continue;
      files.set(`${pkg}/${ref}`, ref.endsWith('.md') ? relink(content, from, copied, repoUrl) : content);
    }
    if (files.size) files.set(`${pkg}/GENERATED.md`, generatedMd(skill));
    out.set(pkg, files);
  }
  return out;
}

export function writeSkills(root: string, files: Map<string, Map<string, string>>): string[] {
  return [...files].flatMap(([pkg, f]) => writePackage(root, pkg, f));
}

export function checkSkills(root: string, files: Map<string, Map<string, string>>): Issue[] {
  return [...files].flatMap(([pkg, f]) => checkPackage(root, pkg, f, 'the generated docs, DESIGN.md, and the manifest', COMMAND));
}
