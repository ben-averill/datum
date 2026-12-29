// Releases (ADR 041). Datum has one version, `version` in the root package.json. Each release commits a snapshot
// of the API, releases/<version>.json: each component's props, events, and states, each bindable token's type and
// value in every permutation, each icon and its mirror flag, and each skill. The next version is computed by
// comparing the current API, read from the generated packages, with the newest snapshot: anything removed or made
// incompatible is major, anything added is minor, anything else patch. Before 1.0 each level steps down one.
//
// Deprecations (ADR 042): each snapshot also records what is deprecated, with its reason and replacement, and each
// component's status. A deprecation is minor. Removing anything the newest snapshot ships live fails, unless it
// was deprecated there or its component was draft; a draft component's breaking changes count as minor.

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Issue } from './issues.ts';
import { hasErrors } from './issues.ts';

export const RELEASES_DIR = 'releases';
export const CHANGELOG = 'CHANGELOG.md';
export const releaseFile = (version: string) => `${RELEASES_DIR}/${version}.json`;
export const UNRELEASED = '0.0.0';

export type Level = 'major' | 'minor' | 'patch';
const ORDER: Level[] = ['patch', 'minor', 'major'];

export interface ApiDeprecation { reason: string; replacement?: string; migration?: string }
export interface ApiProp { type: string; default?: string; required: boolean; deprecated?: ApiDeprecation; deprecatedValues?: Record<string, ApiDeprecation> }
export interface ApiComponent { status?: string; deprecated?: ApiDeprecation; props: Record<string, ApiProp>; events: string[]; states: string[] }
export interface Api {
  /** The release this snapshot records. */
  version: string;
  date: string;
  components: Record<string, ApiComponent>;
  /** Each bindable token's type and value: one value when every permutation has it, else one per permutation key. */
  tokens: Record<string, { type: string; value: string | Record<string, string>; deprecated?: ApiDeprecation }>;
  icons: Record<string, { mirror: boolean; deprecated?: ApiDeprecation }>;
  skills: string[];
}

export interface Change { level: Level; kind: 'breaking' | 'removed' | 'deprecated' | 'added' | 'changed'; text: string }

/** A deprecation as the snapshot keeps it: the manifest's, without since. */
const keep = (d: (ApiDeprecation & { since?: string }) | undefined): { deprecated?: ApiDeprecation } =>
  d ? { deprecated: { reason: d.reason, ...(d.replacement ? { replacement: d.replacement } : {}), ...(d.migration ? { migration: d.migration } : {}) } } : {};

/** The current API, from the generated manifest and token data. */
export function currentApi(root: string, version = UNRELEASED, date = ''): Api {
  return apiOf(readFileSync(join(root, 'packages/manifest/manifest.json'), 'utf8'), readFileSync(join(root, 'packages/tokens/explorer.json'), 'utf8'), version, date);
}

/** The removal rule against a manifest ds generate has just built, so a removal fails ds sync at once. */
export function removalIssuesFor(root: string, manifestJson: string): Issue[] {
  const latest = releasedVersions(root).at(-1);
  if (!latest) return [];
  let api: Api;
  try { api = apiOf(manifestJson, readFileSync(join(root, 'packages/tokens/explorer.json'), 'utf8')); } catch { return []; }
  return removalIssues(readSnapshot(root, latest), api, Object.fromEntries(Object.entries(api.components).map(([n, c]) => [n, c.status])));
}

/** The API in a manifest and token data. */
export function apiOf(manifestJson: string, explorerJson: string, version = UNRELEASED, date = ''): Api {
  const manifest = JSON.parse(manifestJson) as {
    components: Array<{ name: string; status?: string; deprecated?: ApiDeprecation; props: Array<{ name: string; type: string; default?: string; required: boolean; deprecated?: ApiDeprecation; deprecatedValues?: Record<string, ApiDeprecation> }>; events: Array<{ name: string }>; states: string[] }>;
    tokens: Array<{ path: string; deprecated?: ApiDeprecation }>;
    icons: Array<{ name: string; mirror: boolean; deprecated?: ApiDeprecation }>;
    skills?: Array<{ name: string }>;
  };
  const explorer = JSON.parse(explorerJson) as {
    permutations: Array<{ key: string }>;
    tokens: Array<{ path: string; type: string; values: Array<{ value: string; hex?: string }> }>;
  };
  const byPath = new Map(explorer.tokens.map((t) => [t.path, t]));
  const tokens: Api['tokens'] = {};
  for (const { path, deprecated } of [...manifest.tokens].sort((a, b) => a.path.localeCompare(b.path))) {
    const t = byPath.get(path);
    if (!t) continue;
    const values = t.values.map((v) => v.hex ?? v.value);
    tokens[path] = { type: t.type, value: values.length === 1 || values.every((v) => v === values[0]) ? values[0]! : Object.fromEntries(explorer.permutations.map((p, i) => [p.key, values[i]!])), ...keep(deprecated) };
  }
  return {
    version,
    date,
    components: Object.fromEntries([...manifest.components].sort((a, b) => a.name.localeCompare(b.name)).map((c) => [c.name, {
      ...(c.status ? { status: c.status } : {}),
      ...keep(c.deprecated),
      props: Object.fromEntries(c.props.map((p) => [p.name, {
        type: p.type, ...(p.default === undefined ? {} : { default: p.default }), required: p.required, ...keep(p.deprecated),
        ...(p.deprecatedValues ? { deprecatedValues: Object.fromEntries(Object.entries(p.deprecatedValues).map(([v, d]) => [v, keep(d).deprecated!])) } : {}),
      }])),
      events: c.events.map((e) => e.name),
      states: [...c.states],
    }])),
    tokens,
    icons: Object.fromEntries([...manifest.icons].sort((a, b) => a.name.localeCompare(b.name)).map((i) => [i.name, { mirror: i.mirror, ...keep(i.deprecated) }])),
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
  const minor = (text: string) => out.push({ level: 'minor', kind: 'added', text });
  const patch = (text: string) => out.push({ level: 'patch', kind: 'changed', text });
  const deprecated = (text: string, d: ApiDeprecation) => out.push({ level: 'minor', kind: 'deprecated', text: `${text} deprecated${d.replacement ? `, use \`${d.replacement}\` instead` : ''}: ${d.reason}` });
  const undeprecated = (text: string) => out.push({ level: 'minor', kind: 'changed', text: `${text} is no longer deprecated.` });
  const compareDeprecation = (text: string, b: ApiDeprecation | undefined, a: ApiDeprecation | undefined) => {
    if (a && !b) deprecated(text, a);
    else if (b && !a) undeprecated(text);
  };
  // Tokens, icons, and skills have no status, so their breaking changes are always major.
  let draft = false;
  const major = (text: string) => out.push(draft ? { level: 'minor', kind: 'changed', text: `${text} (draft)` } : { level: 'major', kind: 'breaking', text });
  const removed = (text: string) => out.push({ level: draft ? 'minor' : 'major', kind: 'removed', text: draft ? `${text} (draft)` : text });
  for (const [name, b] of Object.entries(before.components)) {
    const a = after.components[name];
    draft = (b.status ?? a?.status) === 'draft';
    if (!a) { removed(`Component \`${name}\` removed.`); draft = false; continue; }
    compareDeprecation(`Component \`${name}\``, b.deprecated, a.deprecated);
    for (const [prop, bp] of Object.entries(b.props)) {
      const ap = a.props[prop];
      if (!ap) { removed(`${name}: prop \`${prop}\` removed.`); continue; }
      compareDeprecation(`${name}: prop \`${prop}\``, bp.deprecated, ap.deprecated);
      for (const v of new Set([...Object.keys(bp.deprecatedValues ?? {}), ...Object.keys(ap.deprecatedValues ?? {})])) {
        if (ap.deprecatedValues?.[v] || literals(ap.type)?.includes(v)) compareDeprecation(`${name}: prop \`${prop}\` value \`${v}\``, bp.deprecatedValues?.[v], ap.deprecatedValues?.[v]);
      }
      const bl = literals(bp.type);
      const al = literals(ap.type);
      if (bl && al) {
        for (const v of bl.filter((x) => !al.includes(x))) removed(`${name}: prop \`${prop}\` value \`${v}\` removed.`);
        for (const v of al.filter((x) => !bl.includes(x))) minor(`${name}: prop \`${prop}\` value \`${v}\` added.`);
      } else if (bp.type !== ap.type) major(`${name}: prop \`${prop}\` type changed from \`${bp.type}\` to \`${ap.type}\`.`);
      if (!bp.required && ap.required) major(`${name}: prop \`${prop}\` is now required.`);
      if (bp.required && !ap.required) minor(`${name}: prop \`${prop}\` is now optional.`);
      if (bp.default !== ap.default) major(`${name}: prop \`${prop}\` default changed from \`${bp.default ?? 'none'}\` to \`${ap.default ?? 'none'}\`.`);
    }
    for (const prop of Object.keys(a.props).filter((p) => !(p in b.props))) (a.props[prop]!.required ? major : minor)(`${name}: prop \`${prop}\` added${a.props[prop]!.required ? ', and required' : ''}.`);
    for (const e of b.events.filter((x) => !a.events.includes(x))) removed(`${name}: event \`${e}\` removed.`);
    for (const e of a.events.filter((x) => !b.events.includes(x))) minor(`${name}: event \`${e}\` added.`);
    for (const s of b.states.filter((x) => !a.states.includes(x))) removed(`${name}: state \`${s}\` removed.`);
    for (const s of a.states.filter((x) => !b.states.includes(x))) minor(`${name}: state \`${s}\` added.`);
    draft = false;
  }
  for (const name of Object.keys(after.components).filter((n) => !(n in before.components))) minor(`Component \`${name}\` added.`);
  for (const [path, b] of Object.entries(before.tokens)) {
    const a = after.tokens[path];
    if (!a) { removed(`Token \`${path}\` removed.`); continue; }
    compareDeprecation(`Token \`${path}\``, b.deprecated, a.deprecated);
    if (a.type !== b.type) major(`Token \`${path}\` type changed from ${b.type} to ${a.type}.`);
    else if (JSON.stringify(a.value) !== JSON.stringify(b.value)) patch(`Token \`${path}\` value changed${defaultKey || typeof a.value === 'string' ? `, from \`${valueText(b.value, defaultKey)}\` to \`${valueText(a.value, defaultKey)}\`` : ''}.`);
  }
  for (const path of Object.keys(after.tokens).filter((p) => !(p in before.tokens))) minor(`Token \`${path}\` added.`);
  for (const [name, b] of Object.entries(before.icons)) {
    const a = after.icons[name];
    if (!a) { removed(`Icon \`${name}\` removed.`); continue; }
    compareDeprecation(`Icon \`${name}\``, b.deprecated, a.deprecated);
    if (a.mirror !== b.mirror) patch(`Icon \`${name}\` ${a.mirror ? 'now mirrors' : 'no longer mirrors'} in right-to-left layouts.`);
  }
  for (const name of Object.keys(after.icons).filter((n) => !(n in before.icons))) minor(`Icon \`${name}\` added.`);
  for (const s of before.skills.filter((x) => !after.skills.includes(x))) removed(`Skill \`${s}\` removed.`);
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
export const compareVersions = (a: string, b: string) => {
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

/** The release each deprecation first shipped in, by key: component:<name>, prop:<component>.<prop>,
 *  value:<component>.<prop>.<value>, token:<path>, icon:<name>. A key with no release is unreleased. */
export function deprecationReleases(root: string): (key: string) => string {
  const first = new Map<string, string>();
  for (const v of releasedVersions(root)) {
    let snap: Api;
    try { snap = readSnapshot(root, v); } catch { continue; }
    const mark = (key: string, d: unknown) => { if (d && !first.has(key)) first.set(key, v); };
    for (const [name, c] of Object.entries(snap.components)) {
      mark(`component:${name}`, c.deprecated);
      for (const [prop, p] of Object.entries(c.props)) {
        mark(`prop:${name}.${prop}`, p.deprecated);
        for (const [value, d] of Object.entries(p.deprecatedValues ?? {})) mark(`value:${name}.${prop}.${value}`, d);
      }
    }
    for (const [path, t] of Object.entries(snap.tokens)) mark(`token:${path}`, t.deprecated);
    for (const [name, i] of Object.entries(snap.icons)) mark(`icon:${name}`, i.deprecated);
  }
  return (key) => first.get(key) ?? 'unreleased';
}

/** The removal rule (ADR 042): what `before` ships live may be removed only if it was deprecated there, or its component was draft. */
export function removalIssues(before: Api, after: Api, current: Record<string, string | undefined> = {}): Issue[] {
  const issues: Issue[] = [];
  const fail = (file: string, field: string, what: string, d?: string) => issues.push({
    severity: 'error', file, field,
    expected: `${what} to be deprecated in a release before it is removed, but ${before.version} ships it live`,
    fix: `restore it and deprecate it${d ? ` (${d})` : ''}; remove it in a release after one that ships the deprecation`,
  });
  const specFile = (name: string) => `specs/${name}/${name}.spec.yaml`;
  for (const [name, b] of Object.entries(before.components)) {
    if ((b.status ?? current[name]) === 'draft') continue;
    const a = after.components[name];
    if (!a) { if (!b.deprecated) fail(specFile(name), 'name', `component ${name}`, 'deprecated: { reason, replacement }'); continue; }
    for (const [prop, bp] of Object.entries(b.props)) {
      const ap = a.props[prop];
      if (!ap) { if (!bp.deprecated) fail(specFile(name), `props.${prop}`, `${name}'s ${prop} prop`, 'its deprecated block'); continue; }
      const al = literals(ap.type);
      for (const v of literals(bp.type)?.filter((x) => al && !al.includes(x)) ?? []) {
        if (!bp.deprecatedValues?.[v]) fail(specFile(name), `props.${prop}.values`, `${prop}="${v}" on ${name}`, `deprecated-values.${v}`);
      }
    }
  }
  for (const [path, t] of Object.entries(before.tokens)) if (!after.tokens[path] && !t.deprecated) fail('tokens/', path, `token ${path}`, '$deprecated and org.datum.replaced-by');
  for (const [name, i] of Object.entries(before.icons)) if (!after.icons[name] && !i.deprecated) fail('icons/icons.yaml', `icons.${name}`, `glyph ${name}`, 'deprecated: { reason, replacement }');
  return issues;
}

/** The migration guide's section for a release, as a link from its changelog section. */
const migrationLink = (version: string, repoUrl: string) => `${repoUrl ? `${repoUrl}/blob/v${version}/` : ''}packages/docs/migration.md#v${version}`;

/** The docs site's address, package.json's homepage, ending in a slash; empty when there is none (ADR 043). */
export function siteUrlOf(root: string): string {
  const file = join(root, 'package.json');
  if (!existsSync(file)) return '';
  const home = (JSON.parse(readFileSync(file, 'utf8')) as { homepage?: string }).homepage ?? '';
  return home && !home.endsWith('/') ? `${home}/` : home;
}

/** A changelog section for a release. */
export function changelogSection(o: { version: string; date: string; bump?: Level; reason?: string; changes: Change[]; first?: Api; pulls: Array<{ number: number; title: string }>; repoUrl: string; siteUrl?: string; outputsChanged?: number }): string {
  const lines = [`## ${o.version} (${o.date})`, ''];
  if (o.siteUrl) lines.push(`Docs for this release: [${o.siteUrl}v${o.version}/](${o.siteUrl}v${o.version}/).`, '');
  if (o.first) {
    lines.push('First release.', '');
    lines.push(`- Components: ${Object.keys(o.first.components).map((c) => `\`${c}\``).join(', ')}.`);
    lines.push(`- ${Object.keys(o.first.tokens).length} bindable tokens, ${Object.keys(o.first.icons).length} icons, and ${o.first.skills.length} skills.`, '');
  } else {
    const why = o.reason ? `, raised by the owner: ${o.reason}` : o.changes.length ? ', from the API changes below' : `, for changes to the outputs (${o.outputsChanged ?? 0} files) with no API change`;
    lines.push(`A ${o.bump} release${why}.`, '');
    for (const [kind, title] of [['breaking', 'Breaking'], ['removed', 'Removed'], ['deprecated', 'Deprecated'], ['added', 'Added'], ['changed', 'Changed']] as const) {
      const items = o.changes.filter((c) => c.kind === kind);
      if (!items.length) continue;
      lines.push(`### ${title}`, '', ...items.map((c) => `- ${c.text}`), '');
      if (kind === 'deprecated' || kind === 'removed') lines.push(`How to migrate: [the migration guide](${migrationLink(o.version, o.repoUrl)}).`, '');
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
  if (versions.length && !hasErrors(issues)) {
    let api: Api | undefined;
    try { api = currentApi(root); } catch { /* no generated packages yet */ }
    if (api) issues.push(...removalIssues(readSnapshot(root, latest), api, Object.fromEntries(Object.entries(api.components).map(([n, c]) => [n, c.status]))));
  }
  return issues;
}
