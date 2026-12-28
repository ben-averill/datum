// Releases (ADR 041). Datum has one version, `version` in the root package.json. Each release commits a snapshot
// of the API, releases/<version>.json: each component's props, events, and states, each bindable token's type and
// value in every permutation, each icon and its mirror flag, and each skill. The next version is computed by
// comparing the current API, read from the generated packages, with the newest snapshot: anything removed or made
// incompatible is major, anything added is minor, anything else patch. Before 1.0 each level steps down one.

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Issue } from './issues.ts';

export const RELEASES_DIR = 'releases';
export const CHANGELOG = 'CHANGELOG.md';
export const releaseFile = (version: string) => `${RELEASES_DIR}/${version}.json`;
export const UNRELEASED = '0.0.0';

export type Level = 'major' | 'minor' | 'patch';
const ORDER: Level[] = ['patch', 'minor', 'major'];

export interface ApiProp { type: string; default?: string; required: boolean }
export interface Api {
  /** The release this snapshot records. */
  version: string;
  date: string;
  components: Record<string, { props: Record<string, ApiProp>; events: string[]; states: string[] }>;
  /** Each bindable token's type and value: one value when every permutation has it, else one per permutation key. */
  tokens: Record<string, { type: string; value: string | Record<string, string> }>;
  icons: Record<string, { mirror: boolean }>;
  skills: string[];
}

export interface Change { level: Level; kind: 'breaking' | 'added' | 'changed'; text: string }

/** The current API, from the generated manifest and token data. */
export function currentApi(root: string, version = UNRELEASED, date = ''): Api {
  const manifest = JSON.parse(readFileSync(join(root, 'packages/manifest/manifest.json'), 'utf8')) as {
    components: Array<{ name: string; props: Array<{ name: string; type: string; default?: string; required: boolean }>; events: Array<{ name: string }>; states: string[] }>;
    tokens: Array<{ path: string }>;
    icons: Array<{ name: string; mirror: boolean }>;
    skills?: Array<{ name: string }>;
  };
  const explorer = JSON.parse(readFileSync(join(root, 'packages/tokens/explorer.json'), 'utf8')) as {
    permutations: Array<{ key: string }>;
    tokens: Array<{ path: string; type: string; values: Array<{ value: string; hex?: string }> }>;
  };
  const byPath = new Map(explorer.tokens.map((t) => [t.path, t]));
  const tokens: Api['tokens'] = {};
  for (const { path } of [...manifest.tokens].sort((a, b) => a.path.localeCompare(b.path))) {
    const t = byPath.get(path);
    if (!t) continue;
    const values = t.values.map((v) => v.hex ?? v.value);
    tokens[path] = { type: t.type, value: values.length === 1 || values.every((v) => v === values[0]) ? values[0]! : Object.fromEntries(explorer.permutations.map((p, i) => [p.key, values[i]!])) };
  }
  return {
    version,
    date,
    components: Object.fromEntries([...manifest.components].sort((a, b) => a.name.localeCompare(b.name)).map((c) => [c.name, {
      props: Object.fromEntries(c.props.map((p) => [p.name, { type: p.type, ...(p.default === undefined ? {} : { default: p.default }), required: p.required }])),
      events: c.events.map((e) => e.name),
      states: [...c.states],
    }])),
    tokens,
    icons: Object.fromEntries([...manifest.icons].sort((a, b) => a.name.localeCompare(b.name)).map((i) => [i.name, { mirror: i.mirror }])),
    skills: (manifest.skills ?? []).map((s) => s.name).sort(),
  };
}

/** The literals of a union type such as 'primary' | 'secondary', or undefined for any other type. */
function literals(type: string): string[] | undefined {
  const parts = type.split('|').map((p) => p.trim());
  return parts.every((p) => /^'[^']*'$/.test(p)) ? parts.map((p) => p.slice(1, -1)) : undefined;
}

const valueText = (v: string | Record<string, string>, key?: string) => (typeof v === 'string' ? v : (key ? v[key] : Object.values(v)[0]) ?? '');

/** Every difference between two APIs, each with the bump it needs and a changelog line. */
export function compareApis(before: Api, after: Api, defaultKey?: string): Change[] {
  const out: Change[] = [];
  const major = (text: string) => out.push({ level: 'major', kind: 'breaking', text });
  const minor = (text: string) => out.push({ level: 'minor', kind: 'added', text });
  const patch = (text: string) => out.push({ level: 'patch', kind: 'changed', text });
  for (const [name, b] of Object.entries(before.components)) {
    const a = after.components[name];
    if (!a) { major(`Component \`${name}\` removed.`); continue; }
    for (const [prop, bp] of Object.entries(b.props)) {
      const ap = a.props[prop];
      if (!ap) { major(`${name}: prop \`${prop}\` removed.`); continue; }
      const bl = literals(bp.type);
      const al = literals(ap.type);
      if (bl && al) {
        for (const v of bl.filter((x) => !al.includes(x))) major(`${name}: prop \`${prop}\` value \`${v}\` removed.`);
        for (const v of al.filter((x) => !bl.includes(x))) minor(`${name}: prop \`${prop}\` value \`${v}\` added.`);
      } else if (bp.type !== ap.type) major(`${name}: prop \`${prop}\` type changed from \`${bp.type}\` to \`${ap.type}\`.`);
      if (!bp.required && ap.required) major(`${name}: prop \`${prop}\` is now required.`);
      if (bp.required && !ap.required) minor(`${name}: prop \`${prop}\` is now optional.`);
      if (bp.default !== ap.default) major(`${name}: prop \`${prop}\` default changed from \`${bp.default ?? 'none'}\` to \`${ap.default ?? 'none'}\`.`);
    }
    for (const prop of Object.keys(a.props).filter((p) => !(p in b.props))) (a.props[prop]!.required ? major : minor)(`${name}: prop \`${prop}\` added${a.props[prop]!.required ? ', and required' : ''}.`);
    for (const e of b.events.filter((x) => !a.events.includes(x))) major(`${name}: event \`${e}\` removed.`);
    for (const e of a.events.filter((x) => !b.events.includes(x))) minor(`${name}: event \`${e}\` added.`);
    for (const s of b.states.filter((x) => !a.states.includes(x))) major(`${name}: state \`${s}\` removed.`);
    for (const s of a.states.filter((x) => !b.states.includes(x))) minor(`${name}: state \`${s}\` added.`);
  }
  for (const name of Object.keys(after.components).filter((n) => !(n in before.components))) minor(`Component \`${name}\` added.`);
  for (const [path, b] of Object.entries(before.tokens)) {
    const a = after.tokens[path];
    if (!a) major(`Token \`${path}\` removed.`);
    else if (a.type !== b.type) major(`Token \`${path}\` type changed from ${b.type} to ${a.type}.`);
    else if (JSON.stringify(a.value) !== JSON.stringify(b.value)) patch(`Token \`${path}\` value changed${defaultKey || typeof a.value === 'string' ? `, from \`${valueText(b.value, defaultKey)}\` to \`${valueText(a.value, defaultKey)}\`` : ''}.`);
  }
  for (const path of Object.keys(after.tokens).filter((p) => !(p in before.tokens))) minor(`Token \`${path}\` added.`);
  for (const [name, b] of Object.entries(before.icons)) {
    const a = after.icons[name];
    if (!a) major(`Icon \`${name}\` removed.`);
    else if (a.mirror !== b.mirror) patch(`Icon \`${name}\` ${a.mirror ? 'now mirrors' : 'no longer mirrors'} in right-to-left layouts.`);
  }
  for (const name of Object.keys(after.icons).filter((n) => !(n in before.icons))) minor(`Icon \`${name}\` added.`);
  for (const s of before.skills.filter((x) => !after.skills.includes(x))) major(`Skill \`${s}\` removed.`);
  for (const s of after.skills.filter((x) => !before.skills.includes(x))) minor(`Skill \`${s}\` added.`);
  return out;
}

export const highest = (levels: Level[]): Level | undefined => levels.length ? levels.reduce((a, b) => (ORDER.indexOf(b) > ORDER.indexOf(a) ? b : a)) : undefined;

/** The bump a level of change needs at this version: before 1.0, each level steps down one (npm's caret on 0.x). */
export function bumpFor(version: string, level: Level): Level {
  if (!version.startsWith('0.')) return level;
  return level === 'major' ? 'minor' : 'patch';
}

export function nextVersion(version: string, bump: Level): string {
  const [maj, min, pat] = version.split('.').map(Number) as [number, number, number];
  if (bump === 'major') return `${maj + 1}.0.0`;
  if (bump === 'minor') return `${maj}.${min + 1}.0`;
  return `${maj}.${min}.${pat + 1}`;
}

const SEMVER = /^\d+\.\d+\.\d+$/;
const compareVersions = (a: string, b: string) => {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i]! - pb[i]!;
  return 0;
};

/** Every released version with a snapshot, oldest first. */
export function releasedVersions(root: string): string[] {
  const dir = join(root, RELEASES_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((v) => SEMVER.test(v)).sort(compareVersions);
}

export function readSnapshot(root: string, version: string): Api {
  return JSON.parse(readFileSync(join(root, releaseFile(version)), 'utf8')) as Api;
}

/** The default brand, theme, and density's permutation key, such as brand-a.theme-light.density-comfortable. */
export function defaultPermutation(root: string): string | undefined {
  try {
    const e = JSON.parse(readFileSync(join(root, 'packages/tokens/explorer.json'), 'utf8')) as { axes: Array<{ name: string; default: string }>; permutations: Array<{ key: string; inputs: Record<string, string> }> };
    return e.permutations.find((p) => e.axes.every((a) => p.inputs[a.name] === a.default))?.key;
  } catch {
    return undefined;
  }
}

export function packageVersion(root: string): string {
  const file = join(root, 'package.json');
  if (!existsSync(file)) return UNRELEASED;
  return (JSON.parse(readFileSync(file, 'utf8')) as { version?: string }).version ?? UNRELEASED;
}

/** The unreleased changes: against the newest snapshot, or, before the first release, none to compare. */
export function unreleased(root: string, defaultKey?: string): { released?: string; changes: Change[]; level?: Level } {
  const versions = releasedVersions(root);
  const released = versions.at(-1);
  if (!released) return { changes: [] };
  const changes = compareApis(readSnapshot(root, released), currentApi(root), defaultKey);
  return { released, changes, level: highest(changes.map((c) => c.level)) };
}

const LOCKFILE = 'package-lock.json';

/** The root version package-lock.json records, or undefined without a lockfile. */
function lockVersion(root: string): string | undefined {
  try { return (JSON.parse(readFileSync(join(root, LOCKFILE), 'utf8')) as { version?: string }).version ?? ''; } catch { return undefined; }
}

/** Writes the version into package-lock.json's two root entries, as npm install would, so a release leaves it current. */
export function writeLockVersion(root: string, version: string): void {
  const file = join(root, LOCKFILE);
  let lock: { name?: string; version?: string; packages?: Record<string, { version?: string }> };
  try { lock = JSON.parse(readFileSync(file, 'utf8')); } catch { return; }
  const { name, version: _old, ...rest } = lock;
  lock = { name, version, ...rest };
  if (lock.packages?.['']) lock.packages[''] = { ...lock.packages[''], version };
  writeFileSync(file, JSON.stringify(lock, null, 2) + '\n');
}

/** What Architecture / Releases shows: the version, the newest release, and the API changes since, with their bump. */
export function releaseData(root: string): { version: string; released?: string; changes: Change[]; bump?: Level; next?: string } {
  const version = packageVersion(root);
  const { released, changes, level } = unreleased(root, defaultPermutation(root));
  if (!released) return { version, changes: [], next: '0.1.0' };
  const bump = level ? bumpFor(released, level) : undefined;
  return { version, released, changes, ...(bump ? { bump, next: nextVersion(released, bump) } : {}) };
}

/** A changelog section for a release. */
export function changelogSection(o: { version: string; date: string; bump?: Level; reason?: string; changes: Change[]; first?: Api; pulls: Array<{ number: number; title: string }>; repoUrl: string; outputsChanged?: number }): string {
  const lines = [`## ${o.version} (${o.date})`, ''];
  if (o.first) {
    lines.push('First release.', '');
    lines.push(`- Components: ${Object.keys(o.first.components).map((c) => `\`${c}\``).join(', ')}.`);
    lines.push(`- ${Object.keys(o.first.tokens).length} bindable tokens, ${Object.keys(o.first.icons).length} icons, and ${o.first.skills.length} skills.`, '');
  } else {
    const why = o.reason ? `, raised by the owner: ${o.reason}` : o.changes.length ? ', from the API changes below' : `, for changes to the outputs (${o.outputsChanged ?? 0} files) with no API change`;
    lines.push(`A ${o.bump} release${why}.`, '');
    for (const [kind, title] of [['breaking', 'Breaking'], ['added', 'Added'], ['changed', 'Changed']] as const) {
      const items = o.changes.filter((c) => c.kind === kind);
      if (items.length) lines.push(`### ${title}`, '', ...items.map((c) => `- ${c.text}`), '');
    }
  }
  if (o.pulls.length) lines.push('### Pull requests', '', ...o.pulls.map((p) => `- ${p.title} ([#${p.number}](${o.repoUrl}/pull/${p.number}))`), '');
  return lines.join('\n');
}

export const CHANGELOG_HEADER = `# Changelog

Written by \`ds release\` (ADR 041): each release's API changes, compared with the snapshot of the release before it
in \`releases/\`, and the pull requests merged since. Do not edit; what is not yet released is on Storybook's
Architecture / Releases page.
`;

/** The changelog section for a version, or undefined. */
export function sectionOf(changelog: string, version: string): string | undefined {
  const start = changelog.indexOf(`\n## ${version} (`);
  if (start < 0) return undefined;
  const next = changelog.indexOf('\n## ', start + 1);
  return changelog.slice(start + 1, next < 0 ? undefined : next).trim() + '\n';
}

/** What ds validate and ds release --check hold the releases to. */
export function releaseIssues(root: string): Issue[] {
  const issues: Issue[] = [];
  const versions = releasedVersions(root);
  const version = packageVersion(root);
  const err = (file: string, field: string, expected: string, fix: string) => issues.push({ severity: 'error', file, field, expected, fix });
  if (!SEMVER.test(version)) err('package.json', 'version', `a version such as 0.1.0, but it is "${version}"`, 'set it with npm run ds -- release, never by hand');
  const locked = lockVersion(root);
  if (locked !== undefined && locked !== version) err(LOCKFILE, 'version', `package.json's version, ${version}, but it is "${locked}"`, 'run npm install, then commit package-lock.json');
  for (const v of versions) {
    let snap: Api;
    try { snap = readSnapshot(root, v); } catch { err(releaseFile(v), '', 'JSON', 'restore the file from git; snapshots are never edited'); continue; }
    if (snap.version !== v || typeof snap.components !== 'object' || typeof snap.tokens !== 'object' || typeof snap.icons !== 'object' || !Array.isArray(snap.skills)) {
      err(releaseFile(v), 'version', `a snapshot of ${v} with components, tokens, icons, and skills`, 'restore the file from git; snapshots are never edited');
    }
  }
  const latest = versions.at(-1) ?? UNRELEASED;
  if (version !== latest) err('package.json', 'version', `the newest release, ${latest}, since releases/${version}.json does not exist`, 'cut a release with npm run ds -- release, which writes the version, the snapshot, and the changelog together');
  const changelog = existsSync(join(root, CHANGELOG)) ? readFileSync(join(root, CHANGELOG), 'utf8') : '';
  for (const v of versions) if (!sectionOf(changelog, v)) err(CHANGELOG, v, `a section for ${v}`, 'restore CHANGELOG.md from git; ds release writes it');
  return issues;
}
