// ds generate [component]: validates the tokens, the icon set, and the specs, then writes packages/react/,
// stories/ (ADR 021), packages/docs/ (ADR 033), and packages/figma/ (ADR 030). With a component name it writes only that component's folder and story and leaves
// the rest alone. With --check it writes nothing and fails when the committed package does not
// match its sources.

import { join } from 'node:path';
import { validateTokens } from '../stages/validate-tokens.ts';
import { deprecatedGlyphsOf, glyphsOf, validateIcons } from '../stages/validate-icons.ts';
import { buildIcons } from '../stages/build-icons.ts';
import { tokensFor, validateSpecs } from '../stages/validate-specs.ts';
import { buildReact, checkReact, filesOf, tokenValues, writeReact } from '../stages/generate-react.ts';
import { checkPackage, takeChanged, writeOutput } from '../lib/outputs.ts';
import { REACT_PACKAGE } from '../stages/generate-react.ts';
import { buildStories, checkStories, storyOf, writeStories } from '../stages/generate-stories.ts';
import { STORIES_DIR } from '../../../generators/stories/index.ts';
import { FIGMA_PACKAGE, buildFigmaChunks, checkFigma, writeFigma } from '../stages/generate-figma.ts';
import { DOCS_PACKAGE, buildDocs, checkDocs, docsOf, writeDocs } from '../stages/generate-docs.ts';
import { LLMS_FILE, MANIFEST_PACKAGE, buildManifestFiles, checkManifest, writeManifest } from '../stages/generate-manifest.ts';
import { validateSkills } from '../stages/validate-skills.ts';
import { buildSkillFiles, checkSkills, writeSkills } from '../stages/generate-skills.ts';
import { DESIGN_PACKAGE, ROOT_DESIGN_FILE, buildDesignMdFiles, checkDesignMd, lintDesignMd, writeDesignMd } from '../stages/generate-design-md.ts';
import type { Issue } from '../lib/issues.ts';
import { formatIssue, hasErrors, summarize } from '../lib/issues.ts';
import { packageVersion } from '../lib/release.ts';
import { removalIssuesFor } from '../lib/release.ts';

export async function runGenerate(root: string, component: string | undefined, opts: { json: boolean; check?: boolean }): Promise<number> {
  const tokens = await validateTokens(root);
  const icons = validateIcons(root);
  const specTokens = tokensFor(root, tokens);
  const specs = validateSpecs(root, specTokens, glyphsOf(icons));
  const skills = validateSkills(root, specs.specs.map((s) => s.data), specTokens, glyphsOf(icons), deprecatedGlyphsOf(icons));
  const issues: Issue[] = [...tokens.issues, ...icons.issues, ...specs.issues, ...skills.issues];
  let generated: string[] = [];
  let skipped: string[] = [];
  let files: string[] = [];

  if (!hasErrors(issues) && icons.set) {
    const steps = specTokens?.steps ?? new Map<string, string>();
    const iconFiles = buildIcons(icons.set, packageVersion(root));
    const out = buildReact(specs.specs.map((s) => s.data), iconFiles, steps, tokenValues(specTokens), packageVersion(root));
    const figma = buildFigmaChunks(root, tokens, specs.tables, specs.specs.map((s) => s.data), specs.categories ?? [], iconFiles);
    issues.push(...figma.issues);
    generated = out.generated;
    skipped = out.skipped;
    const stories = buildStories(specs.specs.map((s) => s.data).filter((s) => generated.includes(s.name)), specs.categories ?? [], steps);
    const docs = buildDocs(root, tokens, specs.tables, specs.specs.map((s) => s.data).filter((s) => generated.includes(s.name)), specs.categories ?? [], JSON.parse(iconFiles.get('packages/icons/icons.json') ?? '{"icons":[]}').icons);
    const manifest = buildManifestFiles(root, tokens, docs, iconFiles);
    // The removal rule (ADR 042), on the API just built, so deleting something live fails here.
    issues.push(...removalIssuesFor(root, manifest.get(`${MANIFEST_PACKAGE}/manifest.json`)!));
    const design = buildDesignMdFiles(root, tokens, docs, manifest);
    if (!component) issues.push(...lintDesignMd(root, design));
    const skillFiles = buildSkillFiles(root, skills.skills, new Map([...docs, ...manifest, ...design]));
    let react = out.files;
    let story = stories;
    let doc = docs;
    if (component) {
      if (!specs.specs.some((s) => s.data.name === component)) {
        issues.push({ severity: 'error', file: 'specs/', field: '', expected: `a spec named ${component}`, fix: `use one of: ${specs.specs.map((s) => s.data.name).join(', ')}` });
      } else if (!generated.includes(component)) {
        issues.push({ severity: 'error', file: `specs/${component}/${component}.spec.yaml`, field: '', expected: `a role with a recipe, to generate ${component}`, fix: 'add a recipe for its accessibility.role in generators/react/recipes.ts' });
      }
      react = filesOf(out.files, component);
      story = storyOf(stories, component);
      doc = docsOf(docs, component);
    }
    if (!hasErrors(issues)) {
      if (opts.check) {
        if (component) {
          const selected = new Map([...react, ...story, ...doc]);
          issues.push(...checkPackage(root, REACT_PACKAGE, react, 'the specs', 'npm run generate').filter((i) => selected.has(i.file)));
          issues.push(...checkPackage(root, STORIES_DIR, story, 'the specs', 'npm run generate').filter((i) => selected.has(i.file)));
          issues.push(...checkDocs(root, doc).filter((i) => selected.has(i.file)));
        } else issues.push(...checkReact(root, react), ...checkStories(root, story), ...checkDocs(root, doc), ...checkFigma(root, figma.files), ...checkManifest(root, manifest), ...checkDesignMd(root, design), ...checkSkills(root, skillFiles));
      } else if (component) {
        for (const [rel, content] of [...react, ...story, ...doc]) writeOutput(join(root, rel), content);
        files = [...react.keys(), ...story.keys(), ...doc.keys()];
      } else files = [...writeReact(root, react), ...writeStories(root, story), ...writeDocs(root, doc), ...writeFigma(root, figma.files), ...writeManifest(root, manifest), ...writeDesignMd(root, design), ...writeSkills(root, skillFiles)];
    }
  } else if (!icons.set) {
    issues.push({ severity: 'error', file: 'icons/icons.yaml', field: '', expected: 'the icon set, which the Icon component draws from', fix: 'restore icons/icons.yaml, then run npm run validate' });
  }

  const ok = !hasErrors(issues);
  const verb = opts.check ? 'checked' : 'wrote';
  if (opts.json) {
    console.log(JSON.stringify({ ok, summary: summarize(issues), generated, skipped, files, issues }, null, 2));
  } else {
    for (const i of issues) console.log(formatIssue(i));
    const touched = takeChanged(root);
    if (ok) for (const f of touched) console.log(`  ${f}`);
    const count = opts.check ? '' : `; ${touched.length || 'no'} file${touched.length === 1 ? '' : 's'} changed`;
    const skip = skipped.length ? `; no React recipe yet for the role of ${skipped.join(', ')}` : '';
    console.log(ok ? `ds generate: ${verb} ${(component ? [REACT_PACKAGE, STORIES_DIR, DOCS_PACKAGE] : [REACT_PACKAGE, STORIES_DIR, DOCS_PACKAGE, FIGMA_PACKAGE, MANIFEST_PACKAGE, DESIGN_PACKAGE]).map((p) => `${p}/`).join(', ')}${component ? '' : `, ${LLMS_FILE}, ${ROOT_DESIGN_FILE}, skills/*/references/`} (${(component ? [component] : generated).join(', ') || 'no components'})${component ? '' : skip}${count} (${summarize(issues)})` : `ds generate: failed (${summarize(issues)})`);
  }
  return ok ? 0 : 1;
}
