// The shared tier and its admission rule (product brief, Shared Control Tier).
//
// A group enters the shared tier only when at least two component specs use it. A group is marked as
// shared with "$extensions": { "org.datum.shared": {} } on the group itself. A provisional group,
// { "provisional": true }, gets a warning instead of an error while fewer than two specs use it, and a
// warning once two do, so the flag is removed then.
//
// Until the spec format lands in M3, a spec uses a group when its text names a token under it (for
// example control.md). M3 replaces this with the parsed size bindings.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Issue } from '../issues.ts';
import type { Resolver } from './resolver.ts';
import { definitionOf } from './definitions.ts';
import { SPECS_DIR } from '../specs.ts';

export const SHARED_KEY = 'org.datum.shared';
const MIN_USERS = 2;

interface Marker {
  file: string;
  provisional: boolean;
}

const rel = (root: string, abs: string) => relative(root, abs).replaceAll('\\', '/');

/** Group paths in a token file, each with its shared-tier marker if it has one (null when it has none). */
function groupsIn(doc: unknown): Map<string, unknown> {
  const out = new Map<string, unknown>();
  const walk = (node: unknown, path: string[]) => {
    if (!node || typeof node !== 'object' || '$value' in (node as object)) return;
    const n = node as Record<string, unknown>;
    if (path.length) out.set(path.join('.'), (n.$extensions as Record<string, unknown> | undefined)?.[SHARED_KEY] ?? null);
    for (const [k, v] of Object.entries(n)) if (!k.startsWith('$')) walk(v, [...path, k]);
  };
  walk(doc, []);
  return out;
}

/** Spec files that name a token under the group, for example control.md (or control.{size}) for the group control. */
export function specsUsing(root: string, group: string): string[] {
  const dir = join(root, SPECS_DIR);
  if (!existsSync(dir)) return [];
  const name = new RegExp(`(^|[^\\w.-])${group.replaceAll('.', '\\.')}\\.([a-z0-9]|\\{)`, 'm');
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.ya?ml$/.test(f))
    .map((f) => join(dir, f))
    .filter((f) => name.test(readFileSync(f, 'utf8')))
    .map((f) => rel(root, f))
    .sort();
}

/** Every group path in the token source, with its marker in each file that defines it. */
function groupsOf(root: string, resolver: Resolver): Map<string, { file: string; marker: unknown }[]> {
  const files = [...new Set(resolver.order.flatMap((o) => (o.kind === 'set' ? o.files : Object.values(o.contexts).flat())))];
  const groups = new Map<string, { file: string; marker: unknown }[]>();
  for (const abs of files) {
    if (definitionOf(abs)) continue;
    for (const [path, marker] of groupsIn(JSON.parse(readFileSync(abs, 'utf8')))) {
      const list = groups.get(path) ?? (groups.set(path, []), groups.get(path)!);
      list.push({ file: rel(root, abs), marker });
    }
  }
  return groups;
}

/** Shared-tier groups, each with whether it is still provisional. Assumes checkSharedTier passed. */
export function sharedGroups(root: string, resolver: Resolver): Map<string, { provisional: boolean }> {
  const out = new Map<string, { provisional: boolean }>();
  for (const [group, defs] of groupsOf(root, resolver)) {
    const marker = defs.find((d) => d.marker !== null)?.marker as { provisional?: boolean } | undefined;
    if (marker && typeof marker === 'object') out.set(group, { provisional: marker.provisional === true });
  }
  return out;
}

export function checkSharedTier(root: string, resolver: Resolver): Issue[] {
  const issues: Issue[] = [];
  const groups = groupsOf(root, resolver);

  for (const [group, defs] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
    const marked = defs.filter((d) => d.marker !== null);
    if (marked.length === 0) continue;
    const field = `${group}.$extensions.${SHARED_KEY}`;

    const bad = marked.find((d) => typeof d.marker !== 'object' || Array.isArray(d.marker) || Object.entries(d.marker as object).some(([k, v]) => k !== 'provisional' || typeof v !== 'boolean'));
    if (bad) {
      issues.push({ severity: 'error', file: bad.file, field, expected: 'an object with an optional boolean "provisional"', fix: `write { "provisional": true } for a provisional group, or {} once it is admitted` });
      continue;
    }
    const markers: Marker[] = marked.map((d) => ({ file: d.file, provisional: (d.marker as { provisional?: boolean }).provisional === true }));
    const unmarked = defs.find((d) => d.marker === null);
    const mixed = markers.find((m) => m.provisional !== markers[0]!.provisional);
    if (unmarked || mixed) {
      const odd = unmarked?.file ?? mixed!.file;
      issues.push({ severity: 'error', file: odd, field, expected: `the same shared-tier marker in every file that defines ${group}, as in ${markers[0]!.file}`, fix: `copy the ${SHARED_KEY} marker from ${markers[0]!.file} to ${odd}` });
      continue;
    }

    const { file, provisional } = markers[0]!;
    const users = specsUsing(root, group);
    const used = users.length === 0
      ? `no spec uses ${group} yet${existsSync(join(root, SPECS_DIR)) ? '' : ' (there is no specs/ folder; specs arrive in M3)'}`
      : `only ${users.join(', ')} use${users.length === 1 ? 's' : ''} ${group}`;
    if (users.length < MIN_USERS) {
      issues.push(provisional
        ? { severity: 'warning', file, field, expected: `a shared-tier group used by at least ${MIN_USERS} component specs, but ${used}. It is provisional, so this is a warning`, fix: `reference ${group}.* from a second component spec (for example Input), then remove "provisional" from ${SHARED_KEY} in every file that marks it` }
        : { severity: 'error', file, field, expected: `a shared-tier group used by at least ${MIN_USERS} component specs, but ${used}`, fix: `reference ${group} from a second component spec, or move its tokens into the spec that uses them and remove the group` });
    } else if (provisional) {
      issues.push({ severity: 'warning', file, field, expected: `no "provisional" flag, because ${users.length} specs use ${group} now (${users.join(', ')})`, fix: `set ${SHARED_KEY} to {} in every file that marks ${group}` });
    }
  }
  return issues;
}
