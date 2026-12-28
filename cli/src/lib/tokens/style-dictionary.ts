// Runs Style Dictionary for one permutation of the resolver and returns plain token records.
// Style Dictionary errors arrive as one message string; they are rewritten here as issues with
// file, field, expected, and fix, so an agent can act on them (ADR 001, smaller findings).

import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import StyleDictionary from 'style-dictionary';
import type { Issue } from '../issues.ts';
import type { Inputs, Resolver } from './resolver.ts';
import { sourcesFor } from './resolver.ts';
import { DEFINITIONS, expandSource } from './definitions.ts';

export interface TokenRecord {
  /** Dotted token path, for example color.action.primary.background. */
  path: string;
  /** Kebab-case name, as used in CSS custom properties. */
  name: string;
  type: string;
  /** Transformed value for CSS. */
  value: unknown;
  /** The authored $value, with references kept. */
  original: unknown;
  /** Repo-relative source file. */
  file: string;
  /** The token's $extensions, if any (for example org.datum.contrast). */
  extensions?: Record<string, unknown>;
  /** DTCG $deprecated: the reason it is deprecated (ADR 042). */
  deprecated?: unknown;
}

// Style Dictionary can report Windows paths with a long-path prefix (//?/C:/...); strip it first.
const rel = (root: string, abs: string) => relative(root, abs.replace(/^[\\/]{2}\?[\\/]/, '')).replaceAll('\\', '/');

let registered = false;
function register(): void {
  if (registered) return;
  registered = true;
  // Dimensions stay in their authored unit here; each output converts them (CSS to rem unless marked px, ADR 008).
  StyleDictionary.registerTransform({
    name: 'datum/dimension/css',
    type: 'value',
    filter: (t) => t.$type === 'dimension',
    transform: (t) => {
      const v = t.$value as { value: number; unit: string };
      return `${v.value}${v.unit}`;
    },
  });
  // Definition files (palette scales, the type scale) become ordinary DTCG tokens as Style Dictionary reads them.
  for (const kind of DEFINITIONS) {
    StyleDictionary.registerParser({
      name: kind.name,
      pattern: kind.pattern,
      parser: ({ contents }) => kind.expand(JSON.parse(contents)) as never,
    });
  }
  StyleDictionary.registerFormat({
    name: 'datum/records',
    format: ({ dictionary }) =>
      JSON.stringify(
        dictionary.allTokens.map((t) => ({
          path: t.path.join('.'),
          name: t.name,
          type: t.$type,
          value: t.$value,
          original: t.original.$value,
          file: t.filePath,
          extensions: t.$extensions,
          deprecated: t.$deprecated,
        })),
      ),
  });
}

/** Dotted path of every token defined in a DTCG file, for pointing errors at the right file. */
export function tokenPaths(file: string): string[] {
  const out: string[] = [];
  const walk = (node: unknown, path: string[]) => {
    if (!node || typeof node !== 'object') return;
    if ('$value' in node) out.push(path.join('.'));
    for (const [k, v] of Object.entries(node)) if (!k.startsWith('$')) walk(v, [...path, k]);
  };
  const doc = JSON.parse(readFileSync(file, 'utf8'));
  walk(expandSource(file, doc), []);
  return out;
}

function definedIn(files: string[]): Map<string, string> {
  const where = new Map<string, string>();
  for (const f of files) {
    try {
      for (const p of tokenPaths(f)) where.set(p, f);
    } catch {
      // A file that is not valid JSON is reported by the caller.
    }
  }
  return where;
}

/** Turns a Style Dictionary error into issues. */
export function issuesFromError(root: string, resolver: Resolver, files: string[], error: unknown, label: string): Issue[] {
  const message = error instanceof Error ? error.message : String(error);
  const where = definedIn(files);
  const broken = [...message.matchAll(/\{([^{}]+)\} tries to reference \{([^{}]+)\}, which is not defined/g)];
  if (broken.length) {
    return broken.map(([, from, to]) => ({
      severity: 'error' as const,
      file: where.has(from!) ? rel(root, where.get(from!)!) : resolver.file,
      field: from!,
      expected: `a reference to an existing token, but {${to}} is not defined in ${label}`,
      fix: `fix the reference, or define ${to} in every context that ${label} combines`,
    }));
  }
  const json = /Failed to load or parse JSON or JS Object:\s*(.+?)\s*$/m.exec(message) ?? /(\S+\.json)/.exec(message);
  return [{
    severity: 'error',
    file: json ? rel(root, resolve(json[1]!)) : resolver.file,
    field: '',
    expected: `Style Dictionary to build ${label}`,
    fix: message.trim().split('\n').filter(Boolean).slice(0, 4).join(' '),
  }];
}

// Style Dictionary only names broken references at verbose logging, which also prints progress lines.
// Mute the console while it runs, so ds output (and --json) stays clean; the error message keeps the detail.
async function quietly<T>(run: () => Promise<T>): Promise<T> {
  const saved = { log: console.log, info: console.info, warn: console.warn };
  console.log = console.info = console.warn = () => {};
  try {
    return await run();
  } finally {
    Object.assign(console, saved);
  }
}

/** Resolves one permutation. Never throws: failures come back as issues. Run permutations one at a time. */
export async function resolvePermutation(
  root: string,
  resolver: Resolver,
  inputs: Inputs,
  label: string,
): Promise<{ tokens: TokenRecord[]; issues: Issue[] }> {
  register();
  const files = sourcesFor(resolver, inputs);
  return quietly(async () => {
    try {
      const sd = new StyleDictionary({
        source: files.map((f) => f.replaceAll('\\', '/')),
        usesDtcg: true,
        parsers: DEFINITIONS.map((k) => k.name),
        log: { verbosity: 'verbose', warnings: 'error' },
        platforms: {
          records: {
            transforms: ['name/kebab', 'color/oklch', 'datum/dimension/css'],
            files: [{ destination: 'records.json', format: 'datum/records' }],
          },
        },
      });
      const [out] = await sd.formatPlatform('records');
      const tokens = (JSON.parse(String(out?.output ?? '[]')) as TokenRecord[]).map((t) => ({ ...t, file: rel(root, resolve(t.file)) }));
      return { tokens, issues: [] };
    } catch (e) {
      return { tokens: [], issues: issuesFromError(root, resolver, files, e, label) };
    }
  });
}
