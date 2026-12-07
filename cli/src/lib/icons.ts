// The icon set: icons/icons.yaml names Lucide glyphs, and this module reads them from lucide-static.
// Lucide's canonical names are the keys of icon-nodes.json. Its icons/ folder also holds old names kept as
// aliases (alert-circle), each an exact copy of a canonical glyph, so an alias is resolved by content.

import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

export const ICONS_FILE = 'icons/icons.yaml';
export const ICONS_SCHEMA = 'icons.schema.json';
export const ICONS_PACKAGE = 'packages/icons';

export interface IconEntry {
  mirror: boolean;
}

export interface IconSet {
  version: 1;
  icons: Record<string, IconEntry>;
}

/** One SVG element of a glyph: its tag and attributes, as Lucide's icon-nodes.json gives them. */
export type GlyphNode = [tag: string, attrs: Record<string, string>];

export interface Lucide {
  version: string;
  license: string;
  /** The attributes every glyph's root svg element carries (viewBox, stroke, and so on). */
  svg: Record<string, string>;
  nodes: Record<string, GlyphNode[]>;
  tags: Record<string, string[]>;
  licenseText: string;
}

let cached: Lucide | undefined;

function lucideDir(): string {
  return dirname(createRequire(import.meta.url).resolve('lucide-static/package.json'));
}

export function lucide(): Lucide {
  if (cached) return cached;
  const dir = lucideDir();
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { version: string; license: string };
  const nodes = JSON.parse(readFileSync(join(dir, 'icon-nodes.json'), 'utf8')) as Record<string, GlyphNode[]>;
  const tags = JSON.parse(readFileSync(join(dir, 'tags.json'), 'utf8')) as Record<string, string[]>;
  const first = Object.keys(nodes).sort()[0]!;
  cached = { version: pkg.version, license: pkg.license, svg: rootAttributes(svgFile(dir, first)), nodes, tags, licenseText: readFileSync(join(dir, 'LICENSE'), 'utf8').replace(/\r\n/g, '\n') };
  return cached;
}

function svgFile(dir: string, name: string): string {
  return readFileSync(join(dir, 'icons', `${name}.svg`), 'utf8').replace(/\r\n/g, '\n');
}

/** The root svg attributes that style a glyph; size and class are left to the consumer. */
function rootAttributes(svg: string): Record<string, string> {
  const open = /<svg([\s\S]*?)>/.exec(svg)?.[1] ?? '';
  const attrs: Record<string, string> = {};
  for (const [, k, v] of open.matchAll(/([\w:-]+)="([^"]*)"/g)) if (!['class', 'xmlns', 'width', 'height'].includes(k!)) attrs[k!] = v!;
  return attrs;
}

/** For an old Lucide name kept as an alias, the canonical name it copies. */
export function aliasOf(name: string): string | undefined {
  const { nodes } = lucide();
  if (name in nodes) return undefined;
  const dir = lucideDir();
  if (!readdirSync(join(dir, 'icons')).includes(`${name}.svg`)) return undefined;
  const body = (n: string) => svgFile(dir, n).replace(/^<!--.*-->\n/, '').replace(/class="[^"]*"/, '');
  const target = body(name);
  return Object.keys(nodes).find((n) => body(n) === target);
}

/** Up to five canonical names close to a name that is not one: sharing a word, a tag, or close in spelling. */
export function closestNames(name: string): string[] {
  const { nodes, tags } = lucide();
  const words = name.split('-').filter((w) => w.length > 1 && !/^\d+$/.test(w));
  const score = (n: string) => {
    const shared = words.filter((w) => n.split('-').includes(w) || (tags[n] ?? []).includes(w)).length;
    return shared * 100 - distance(name, n);
  };
  return Object.keys(nodes).map((n) => [n, score(n)] as const).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([n]) => n);
}

function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length]!;
}

// Words in a Lucide name that point along the reading direction. A glyph named with one mirrors in
// right-to-left layouts; up, down, and symmetric glyphs do not. Media transport controls (fast-forward,
// rewind, skip-forward) keep their direction in every language, as a tape does, so they never mirror.
const DIRECTIONAL = ['left', 'right', 'first', 'last', 'undo', 'redo', 'reply', 'forward', 'indent', 'outdent'];
const DIRECTIONAL_NAMES = ['log-in', 'log-out', 'send', 'send-horizontal'];
const MEDIA_TRANSPORT = /^(fast-forward|rewind|skip-.+|step-.+)$/;

/** Whether a glyph should mirror in right-to-left layouts, judged from its name, with the reason. */
export function suggestMirror(name: string): { mirror: boolean; reason: string } {
  if (MEDIA_TRANSPORT.test(name)) return { mirror: false, reason: 'it is a media transport control, which keeps its direction in every language' };
  const word = name.split('-').find((w) => DIRECTIONAL.includes(w)) ?? DIRECTIONAL_NAMES.find((n) => name === n);
  return word
    ? { mirror: true, reason: `its name has "${word}", a direction along the line of text` }
    : { mirror: false, reason: 'its name has no direction along the line of text, such as left, right, undo, or redo' };
}
