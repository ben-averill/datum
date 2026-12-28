// ds icon add <name...> [--mirror | --no-mirror]: adds Lucide glyphs to icons/icons.yaml and rebuilds
// packages/icons/. Each name must be a current Lucide name. The mirror flag is judged from the name
// (arrow-right mirrors, arrow-up does not) unless --mirror or --no-mirror says otherwise. Nothing is
// written when any name fails.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMap, isScalar, parseDocument } from 'yaml';
import type { Issue } from '../lib/issues.ts';
import { formatIssue, hasErrors, summarize } from '../lib/issues.ts';
import { ICONS_FILE, suggestMirror } from '../lib/icons.ts';
import { glyphIssue, validateIcons } from '../stages/validate-icons.ts';
import { buildIcons, writeIcons } from '../stages/build-icons.ts';
import { packageVersion } from '../lib/release.ts';

interface Added {
  name: string;
  mirror: boolean;
  reason: string;
}

export function runIconAdd(root: string, names: string[], opts: { json: boolean; mirror?: boolean }): number {
  const issues: Issue[] = [];
  const added: Added[] = [];
  const unchanged: string[] = [];
  let files: string[] = [];
  const before = validateIcons(root);
  if (names.length === 0) {
    issues.push({ severity: 'error', file: ICONS_FILE, field: '', expected: 'at least one glyph name', fix: 'run ds icon add <name>, with a name from https://lucide.dev/icons' });
  } else if (!before.present) {
    issues.push({ severity: 'error', file: ICONS_FILE, field: '', expected: `${ICONS_FILE} to exist`, fix: 'create it with "version: 1" and "icons: {}" (schema/icons.schema.json)' });
  } else if (hasErrors(before.issues)) {
    issues.push(...before.issues);
  } else {
    const current = before.set!.icons;
    for (const name of [...new Set(names)]) {
      const issue = glyphIssue(name);
      if (issue) issues.push(issue);
      else if (name in current) unchanged.push(name);
      else {
        const suggested = suggestMirror(name);
        added.push(opts.mirror === undefined ? { name, ...suggested } : { name, mirror: opts.mirror, reason: `--${opts.mirror ? '' : 'no-'}mirror was passed` });
      }
    }
    if (!hasErrors(issues) && added.length) {
      writeFileSync(join(root, ICONS_FILE), insert(readFileSync(join(root, ICONS_FILE), 'utf8'), added));
      const after = validateIcons(root);
      issues.push(...after.issues);
      if (after.set && !hasErrors(after.issues)) files = writeIcons(root, buildIcons(after.set, packageVersion(root)));
    }
  }
  const ok = !hasErrors(issues);
  if (opts.json) {
    console.log(JSON.stringify({ ok, summary: summarize(issues), added, unchanged, files, issues }, null, 2));
  } else {
    for (const i of issues) console.log(formatIssue(i));
    if (ok) {
      for (const a of added) {
        const flip = opts.mirror === undefined ? `; pass --${a.mirror ? 'no-' : ''}mirror to change it` : '';
        console.log(`  added ${a.name}, mirror: ${a.mirror} (${a.reason}${flip})`);
      }
      for (const n of unchanged) console.log(`  ${n} is already in the set; change its mirror flag in ${ICONS_FILE}, then run npm run build`);
      for (const f of files) console.log(`  ${f}`);
    }
    console.log(ok ? `ds icon add: added ${added.length}, unchanged ${unchanged.length} (${summarize(issues)})` : `ds icon add: failed, nothing written (${summarize(issues)})`);
  }
  return ok ? 0 : 1;
}

/** The icons.yaml text with the new glyphs added, one per line in flow style, and the list sorted by name. Comments are kept. */
function insert(text: string, added: Added[]): string {
  const doc = parseDocument(text);
  const icons = doc.get('icons');
  if (!isMap(icons)) throw new Error(`${ICONS_FILE}: icons is not a map`);
  icons.flow = false;
  for (const a of added) {
    const node = doc.createNode({ mirror: a.mirror });
    node.flow = true;
    icons.set(a.name, node);
  }
  const key = (k: unknown) => String(isScalar(k) ? k.value : k);
  icons.items.sort((a, b) => key(a.key).localeCompare(key(b.key)));
  return doc.toString();
}
