// Published agent skills (ADR 040): skills/<name>/SKILL.md, written by hand in the Agent Skills format, for people
// building with Datum. ds validate checks the front matter against the format's rules, and every name a skill
// writes in code against the system: components and their props and values, glyphs, bindable tokens, links, and
// commands. ds generate writes the references a skill links (skills/<name>/references/), copied from the generated
// docs, so an installed skill carries the facts it looks up.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { parse } from 'yaml';
import type { Issue } from './issues.ts';
import type { Spec } from './specs.ts';
import { commandProblem } from './commands.ts';
import type { Deprecation } from './tokens/deprecation.ts';

export const SKILLS_DIR = 'skills';
export const REFERENCES = 'references';
export const skillFile = (name: string) => `${SKILLS_DIR}/${name}/SKILL.md`;

/** The Agent Skills front matter fields (agentskills.io/specification). */
const FIELDS = ['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools'];
const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Token groups a component may bind; a code span starting with one is read as a token path. */
const TOKEN = /^(color|space|radius|typography|type|control|icon|border|focus|container)\.[a-z0-9.-]+$/;
/** Props React gives every component, beyond the spec's own. */
const COMMON_PROPS = new Set(['ref', 'key', 'className', 'children', 'id']);

export interface Skill {
  name: string;
  file: string;
  description: string;
  body: string;
  /** The reference files the skill links, such as button.md, by their name in references/. */
  references: string[];
}

/** What ds validate checks a skill against. */
export interface SkillSystem {
  specs: Spec[];
  /** Each bindable (semantic or shared) token path; undefined when the tokens did not resolve. */
  tokens?: Set<string>;
  glyphs?: string[];
  scripts: Record<string, string>;
  /** ADR 042: deprecated tokens and glyphs, which a skill may not name (components, props, and values come from the specs). */
  deprecated?: { tokens: Map<string, Deprecation>; icons: Map<string, Deprecation> };
}

/** The error's fix for a deprecated item: its replacement, or to write the example without it. */
const insteadOf = (d: Deprecation, what: string) => (d.replacement ? `use ${what.replace('%', d.replacement)} instead (${d.reason})` : `write the example without it (${d.reason})`);

/** The references ds generate can write: a component's docs page, the default DESIGN.md, and the manifest. */
export function referenceNames(specs: Array<{ name: string }>): string[] {
  return [...specs.map((s) => `${s.name}.md`), 'DESIGN.md', 'manifest.json'];
}

export const componentOf = (spec: { name: string }) => spec.name.replace(/(^|-)([a-z])/g, (_, __, c: string) => c.toUpperCase());

export function skillNames(root: string): string[] {
  const dir = join(root, SKILLS_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((d) => statSync(join(dir, d)).isDirectory()).sort();
}

function lineAt(text: string, index: number): number {
  return text.slice(0, index).split('\n').length;
}

/** Code in a skill: inline code spans and fenced blocks, each with the line it starts on. */
function codeOf(text: string): Array<{ code: string; line: number; block: boolean }> {
  const out: Array<{ code: string; line: number; block: boolean }> = [];
  const fences = /^```[^\n]*\n([\s\S]*?)^```/gm;
  let rest = text;
  for (const m of text.matchAll(fences)) {
    out.push({ code: m[1]!, line: lineAt(text, m.index!) + 1, block: true });
    rest = rest.replace(m[0], (s) => s.replace(/[^\n]/g, ' '));
  }
  for (const m of rest.matchAll(/`([^`\n]+)`/g)) out.push({ code: m[1]!, line: lineAt(rest, m.index!), block: false });
  return out;
}

export function readSkill(root: string, name: string, issues: Issue[]): Skill | undefined {
  const file = skillFile(name);
  const err = (field: string, expected: string, fix: string, line?: number) => issues.push({ severity: 'error', file, line, field, expected, fix });
  if (!existsSync(join(root, file))) {
    err('', `a SKILL.md in ${SKILLS_DIR}/${name}/`, `write ${file}, or remove the folder`);
    return undefined;
  }
  const text = readFileSync(join(root, file), 'utf8').replace(/\r\n/g, '\n');
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!m) {
    err('', 'YAML front matter between --- lines, with name and description', 'start the file with ---, name: and description: lines, and ---');
    return undefined;
  }
  let front: Record<string, unknown>;
  try {
    front = (parse(m[1]!) ?? {}) as Record<string, unknown>;
  } catch (e) {
    err('', `front matter that parses as YAML (${(e as Error).message.split('\n')[0]})`, 'fix the YAML between the --- lines');
    return undefined;
  }
  for (const key of Object.keys(front)) {
    if (!FIELDS.includes(key)) err(key, `only the Agent Skills fields (${FIELDS.join(', ')})`, `remove ${key}, or move it under metadata`, lineAt(text, text.indexOf(`\n${key}:`) + 1));
  }
  const fname = front.name;
  if (typeof fname !== 'string' || !NAME.test(fname) || fname.length > 64) err('name', 'a name of 1 to 64 lowercase letters, digits, and single hyphens', `set name: ${name}`, 2);
  else if (fname !== name) err('name', `the folder's name, "${name}", but it is "${fname}"`, `set name: ${name}, or rename the folder to ${fname}`, 2);
  const description = front.description;
  if (typeof description !== 'string' || !description.trim() || description.length > 1024) {
    err('description', 'a description of 1 to 1,024 characters saying what the skill does and when to use it', 'write a description: what the skill does, then "Use when ..."');
  }
  const body = m[2]!;
  const references = [...new Set([...body.matchAll(/\]\(references\/([^)#\s]+)\)/g)].map((r) => r[1]!))];
  return { name, file, description: typeof description === 'string' ? description : '', body: text, references };
}

/** Every name a skill writes in code or links, checked against the system. */
export function checkSkill(root: string, skill: Skill, system: SkillSystem): Issue[] {
  const issues: Issue[] = [];
  const err = (line: number, field: string, expected: string, fix: string) => issues.push({ severity: 'error', file: skill.file, line, field, expected, fix });
  const components = new Map(system.specs.map((s) => [componentOf(s), s]));
  const allowed = referenceNames(system.specs);
  for (const { code, line, block } of codeOf(skill.body)) {
    for (const tag of code.matchAll(/<([A-Z][A-Za-z0-9]*)\b([^>]*)\/?>/g)) {
      const spec = components.get(tag[1]!);
      if (!spec) {
        err(line, tag[1]!, `a Datum component (${[...components.keys()].join(', ')})`, `name a component that exists, or write the example without it`);
        continue;
      }
      if (spec.deprecated) err(line, tag[1]!, 'a component that is not deprecated', insteadOf(spec.deprecated, `<${componentOf({ name: spec.deprecated.replacement ?? '' })} />`));
      const events = Object.keys(spec.behavior.events ?? {}).map((e) => `on${e[0]!.toUpperCase()}${e.slice(1)}`);
      for (const attr of tag[2]!.matchAll(/([A-Za-z][\w-]*)(?:=(?:"([^"]*)"|'([^']*)'|\{[^}]*\}))?/g)) {
        const prop = attr[1]!;
        const value = attr[2] ?? attr[3];
        if (prop.startsWith('aria-') || prop.startsWith('data-') || COMMON_PROPS.has(prop) || events.includes(prop)) continue;
        const def = spec.props?.[kebab(prop)];
        if (!def || prop.includes('-')) {
          err(line, `${tag[1]}.${prop}`, `a prop of ${tag[1]} (${[...Object.keys(spec.props ?? {}).map(camel), ...events].join(', ')})`, `use a prop ${specPath(spec)} declares, or change the spec first`);
          continue;
        }
        if (def.deprecated) err(line, `${tag[1]}.${prop}`, 'a prop that is not deprecated', insteadOf(def.deprecated, `the ${camel(def.deprecated.replacement ?? '')} prop`));
        if (value === undefined) continue;
        const deprecatedValue = def['deprecated-values']?.[value];
        if (deprecatedValue) err(line, `${tag[1]}.${prop}`, `a value that is not deprecated, but "${value}" is`, insteadOf(deprecatedValue, `${prop}="%"`));
        const deprecatedGlyph = def.type === 'icon' ? system.deprecated?.icons.get(value) : undefined;
        if (deprecatedGlyph) err(line, `${tag[1]}.${prop}`, `a glyph that is not deprecated, but "${value}" is`, insteadOf(deprecatedGlyph, '"%"'));
        if (def.type === 'enum' && !def.values?.includes(value)) err(line, `${tag[1]}.${prop}`, `one of ${def.values?.join(', ')}, but it is "${value}"`, `use a value ${specPath(spec)} lists for ${prop}`);
        if (def.type === 'icon' && system.glyphs && !system.glyphs.includes(value)) err(line, `${tag[1]}.${prop}`, `a glyph in icons/icons.yaml, but "${value}" is not one`, 'use a glyph from the set, or add it with npm run ds -- icon add');
        if (def.type === 'boolean' && value !== undefined) err(line, `${tag[1]}.${prop}`, `a boolean written as ${prop} or ${prop}={false}, not a string`, `write ${prop} on its own`);
      }
    }
    const deprecatedVars = new Map([...(system.deprecated?.tokens ?? [])].map(([p, d]) => [`--${p.replace(/\./g, '-')}`, d]));
    if (system.tokens) {
      const css = new Set([...system.tokens].flatMap((t) => { const v = `--${t.replace(/\./g, '-')}`; return t.startsWith('typography.') ? [v, `${v}-letter-spacing`] : [v]; }));
      for (const v of code.matchAll(/--((?:color|space|radius|typography|type|control|icon|border|focus|container)-[a-z0-9-]+)/g)) {
        if (!css.has(`--${v[1]}`)) err(line, `--${v[1]}`, 'the CSS variable of a bindable token (semantic or shared tier)', 'use a variable from the manifest\'s tokens, written as -- and the path with dots as hyphens');
        const old = deprecatedVars.get(`--${v[1]}`);
        if (old) err(line, `--${v[1]}`, 'the CSS variable of a token that is not deprecated', insteadOf(old, `--${(old.replacement ?? '').replace(/\./g, '-')}`));
      }
    }
    if (!block) {
      const span = code.trim();
      if (TOKEN.test(span) && system.tokens && !system.tokens.has(span)) err(line, span, 'a bindable token (semantic or shared tier) that exists', 'name a token from the manifest, or write the role in words');
      const old = system.deprecated?.tokens.get(span);
      if (old) err(line, span, 'a token that is not deprecated', insteadOf(old, '`%`'));
      if (/^npm (run|test|install)\b/.test(span)) {
        const problem = commandProblem(span, system.scripts);
        if (problem) err(line, span, problem, 'write a command that runs in this repository, or leave it out');
      }
    }
  }
  const text = skill.body;
  for (const link of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    const target = link[1]!.split('#')[0]!;
    if (!target || /^[a-z]+:/.test(target)) continue;
    const line = lineAt(text, link.index!);
    if (target.startsWith(`${REFERENCES}/`)) {
      const ref = target.slice(REFERENCES.length + 1);
      if (!allowed.includes(ref)) err(line, target, `a reference ds generate writes (${allowed.map((a) => `${REFERENCES}/${a}`).join(', ')})`, 'link one of those, or add the file next to SKILL.md outside references/');
      continue;
    }
    const path = posix.join(SKILLS_DIR, skill.name, target);
    if (path.startsWith('..') || !path.startsWith(`${SKILLS_DIR}/${skill.name}/`)) err(line, target, 'a link inside the skill folder, since an installed skill has nothing else', 'link a reference, or a full https URL');
    else if (!existsSync(join(root, path))) err(line, target, `a file at ${path}`, 'fix the link, or add the file');
  }
  return issues;
}

const kebab = (prop: string) => prop.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const camel = (prop: string) => prop.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
const specPath = (spec: Spec) => `specs/${spec.name}/${spec.name}.spec.yaml`;

/**
 * Links in a copied Markdown file: to another copied file, local; to anything else in the repo, the repository URL,
 * or with none in package.json, a path from the references folder (skills/<name>/references/).
 */
export function relink(content: string, from: string, copied: Map<string, string>, repoUrl: string): string {
  return content.replace(/\]\(([^)\s]+)\)/g, (whole, target: string) => {
    if (/^[a-z]+:/.test(target) || target.startsWith('#')) return whole;
    const [path, hash] = target.split('#');
    const resolved = posix.normalize(posix.join(posix.dirname(from), path!));
    const local = copied.get(resolved);
    const out = local ?? (repoUrl ? `${repoUrl}/blob/main/${resolved}` : `../../../${resolved}`);
    return `](${out}${hash ? `#${hash}` : ''})`;
  });
}

export function repoUrlOf(root: string): string {
  const file = join(root, 'package.json');
  if (!existsSync(file)) return '';
  const pkg = JSON.parse(readFileSync(file, 'utf8')) as { repository?: { url?: string } };
  return (pkg.repository?.url ?? '').replace(/^git\+/, '').replace(/\.git$/, '');
}

export const skillDir = (name: string) => dirname(skillFile(name));
