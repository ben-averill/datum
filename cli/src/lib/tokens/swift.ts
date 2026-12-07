// Swift output: the native format (proposal decision 6). Every token resolved for each combination of
// the resolver's modifiers, as one DatumTokens value per permutation, picked with
// DatumTokens.resolve(brand:theme:density:).
//
// - Plain Swift with no imports, so it typechecks on any platform (CI runs swiftc -typecheck on Linux).
//   A SwiftUI Color accessor is added only where SwiftUI exists.
// - Names are the token path in lower camel case: color.action.primary.background becomes
//   colorActionPrimaryBackground. Two paths that land on one name fail the build.
// - Values are resolved, so no alias survives: dimensions in points (1px is 1pt, 1rem is 16pt), colors
//   as sRGB 0 to 1 (mapped into sRGB where needed), a font family as its whole stack, and typography as
//   a DatumTypography whose lineHeight stays a ratio of the font size, as in DTCG.

import type { Issue } from '../issues.ts';
import type { Resolver } from './resolver.ts';
import { modifiers } from './resolver.ts';
import type { TokenRecord } from './style-dictionary.ts';
import { figmaColor } from './figma.ts';

interface PermutationTokens {
  key: string;
  tokens: TokenRecord[];
}

const REF = /^\{([^{}]+)\}$/;
const IDENTIFIER = /^[a-z_][A-Za-z0-9_]*$/;
const SWIFT_TYPES: Record<string, string> = {
  color: 'DatumColor',
  dimension: 'Double',
  number: 'Double',
  fontWeight: 'Double',
  fontFamily: '[String]',
  typography: 'DatumTypography',
};
// Words that would need backticks as a property or case name.
const KEYWORDS = new Set(['associatedtype', 'class', 'default', 'deinit', 'enum', 'extension', 'func', 'import', 'init', 'inout', 'internal', 'let', 'operator', 'private', 'protocol', 'public', 'rethrows', 'static', 'struct', 'subscript', 'typealias', 'var', 'break', 'case', 'continue', 'defer', 'do', 'else', 'fallthrough', 'for', 'guard', 'if', 'in', 'repeat', 'return', 'switch', 'where', 'while', 'as', 'catch', 'false', 'is', 'nil', 'self', 'super', 'throw', 'throws', 'true', 'try', 'Self', 'Type', 'Protocol']);

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A token path, context, or permutation key in lower camel case: words split on dots and hyphens. */
export function swiftName(path: string): string {
  return path
    .split(/[.-]/)
    .filter(Boolean)
    .map((w, i) => (i === 0 ? w : upper(w)))
    .join('');
}

const ident = (name: string) => (KEYWORDS.has(name) ? `\`${name}\`` : name);

function swiftString(s: string): string {
  if (/[\u0000-\u001f]/.test(s)) throw new Error(`${JSON.stringify(s)} has a control character`);
  return `"${s.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
}

function swiftNumber(n: unknown): string {
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new Error(`${JSON.stringify(n)} is not a finite number`);
  return String(Number(n.toFixed(6)));
}

function points(v: unknown): number {
  const d = v as { value?: number; unit?: string };
  if (d && typeof d === 'object' && typeof d.value === 'number') {
    if (d.unit === 'px') return d.value;
    if (d.unit === 'rem') return d.value * 16;
  }
  throw new Error(`cannot write ${JSON.stringify(v)} in points; use a px or rem dimension`);
}

export function buildSwift(resolver: Resolver, perms: PermutationTokens[]): { swift: string; issues: Issue[] } {
  const issues: Issue[] = [];
  const reported = new Set<string>();
  const fail = (t: TokenRecord, fix: string) => {
    if (reported.has(t.path)) return;
    reported.add(t.path);
    issues.push({ severity: 'error', file: t.file, field: t.path, expected: 'a value the Swift build can write', fix });
  };
  const mods = modifiers(resolver);
  for (const m of mods) {
    for (const name of [m.name, ...Object.keys(m.contexts)]) {
      if (!IDENTIFIER.test(swiftName(name))) {
        issues.push({ severity: 'error', file: resolver.file, field: m.name, expected: `a modifier or context name that starts with a letter, but ${name} does not`, fix: `rename ${name} in ${resolver.file}` });
      }
    }
  }

  // Properties, in the order of the first permutation (every permutation has the same names).
  const first = perms[0]?.tokens ?? [];
  const props: { path: string; name: string; type: string; token: TokenRecord }[] = [];
  const byName = new Map<string, string>();
  for (const t of first) {
    const type = SWIFT_TYPES[t.type];
    if (!type) {
      fail(t, `Swift has no type for $type ${t.type}; use color, dimension, number, fontWeight, fontFamily, or typography`);
      continue;
    }
    const name = swiftName(t.path);
    const taken = byName.get(name);
    if (!IDENTIFIER.test(name) || taken) {
      fail(t, taken ? `rename ${t.path} or ${taken}: both become the Swift name ${name}` : `rename ${t.path}: the Swift name ${name} must start with a letter`);
      continue;
    }
    byName.set(name, t.path);
    props.push({ path: t.path, name, type, token: t });
  }

  const blocks = perms.map((p) => {
    const byPath = new Map(p.tokens.map((t) => [t.path, t]));
    // The literal a reference chain ends at.
    const literal = (original: unknown): unknown => {
      let o = original;
      for (let i = 0; i < 64; i++) {
        const m = typeof o === 'string' ? REF.exec(o) : null;
        if (!m) return o;
        const target = byPath.get(m[1]!);
        if (!target) throw new Error(`{${m[1]}} does not resolve in ${p.key}`);
        o = target.original;
      }
      throw new Error('the reference chain is longer than 64 steps');
    };
    const value = (type: string, original: unknown): string => {
      const v = literal(original);
      switch (type) {
        case 'color': {
          const c = figmaColor(v);
          return `DatumColor(red: ${swiftNumber(c.r)}, green: ${swiftNumber(c.g)}, blue: ${swiftNumber(c.b)}, alpha: ${swiftNumber(c.a)})`;
        }
        case 'dimension':
          return swiftNumber(points(v));
        case 'fontFamily':
          return `[${(Array.isArray(v) ? v : [v]).map((f) => swiftString(String(f))).join(', ')}]`;
        case 'fontWeight':
          if (typeof v !== 'number') throw new Error(`write fontWeight ${JSON.stringify(v)} as a number from 1 to 1000`);
          return swiftNumber(v);
        case 'number':
          return swiftNumber(v);
        case 'typography': {
          const o = v as Record<string, unknown>;
          if (!o || typeof o !== 'object') throw new Error(`cannot write ${JSON.stringify(v)} as typography`);
          const size = points(literal(o.fontSize));
          const lh = literal(o.lineHeight);
          // DTCG lineHeight is a ratio; a dimension is turned into one so the field means one thing.
          const ratio = typeof lh === 'number' ? lh : points(lh) / size;
          return `DatumTypography(fontFamily: ${value('fontFamily', o.fontFamily)}, fontSize: ${swiftNumber(size)}, fontWeight: ${value('fontWeight', o.fontWeight)}, letterSpacing: ${value('dimension', o.letterSpacing)}, lineHeight: ${swiftNumber(ratio)})`;
        }
        default:
          throw new Error(`no Swift value for $type ${type}`);
      }
    };
    const args = props.map((prop) => {
      const t = byPath.get(prop.path);
      if (!t) {
        fail(prop.token, `${prop.path} is missing from ${p.key}; define it in every context`);
        return '';
      }
      try {
        return `        ${ident(prop.name)}: ${value(t.type, t.original)}`;
      } catch (e) {
        fail(t, e instanceof Error ? e.message : String(e));
        return '';
      }
    });
    return `    static let ${ident(swiftName(p.key) || 'values')} = DatumTokens(\n${args.join(',\n')}\n    )`;
  });

  const enumName = (m: { name: string }) => `Datum${upper(swiftName(m.name))}`;
  const enums = mods.map((m) => [
    `public enum ${enumName(m)}: String, CaseIterable, Sendable {`,
    ...Object.keys(m.contexts).map((c) => (swiftName(c) === c ? `    case ${ident(c)}` : `    case ${ident(swiftName(c))} = ${swiftString(c)}`)),
    '}',
    '',
  ]);
  const param = (m: (typeof mods)[number]) => `${ident(swiftName(m.name))}: ${enumName(m)} = .${swiftName(m.default ?? Object.keys(m.contexts)[0]!)}`;
  const choices = (key: string) => {
    const contexts = new Map(key.split('.').map((part) => {
      const m = mods.find((mod) => part.startsWith(`${mod.name}-`))!;
      return [m.name, part.slice(m.name.length + 1)] as const;
    }));
    return mods.map((m) => `.${swiftName(contexts.get(m.name)!)}`).join(', ');
  };
  const resolve = mods.length === 0
    ? [`    public static func resolve() -> DatumTokens { ${ident(swiftName(perms[0]?.key ?? '') || 'values')} }`]
    : [
        '    /// The tokens for one choice of axes; an axis left out takes its default.',
        `    public static func resolve(${mods.map(param).join(', ')}) -> DatumTokens {`,
        `        switch (${mods.map((m) => ident(swiftName(m.name))).join(', ')}) {`,
        ...perms.map((p) => `        case (${choices(p.key)}): return ${ident(swiftName(p.key))}`),
        '        }',
        '    }',
      ];

  const lines = [
    '// Generated by ds build from tokens/. Do not edit: change the token source and run ds build.',
    '//',
    '// Every token resolved for each combination of the axes. Dimensions are points (1px in the source is',
    '// 1pt), colors are sRGB 0 to 1, and a font family is its whole CSS stack in order: "system-ui" and',
    '// "-apple-system" stand for the system font.',
    '',
    '#if canImport(SwiftUI)',
    'import SwiftUI',
    '#endif',
    '',
    ...enums.flat(),
    '/// A color in sRGB, each channel from 0 to 1.',
    'public struct DatumColor: Equatable, Sendable {',
    '    public let red: Double',
    '    public let green: Double',
    '    public let blue: Double',
    '    public let alpha: Double',
    '}',
    '',
    '/// A DTCG typography token. Sizes are points; lineHeight is a multiple of fontSize.',
    'public struct DatumTypography: Equatable, Sendable {',
    '    public let fontFamily: [String]',
    '    public let fontSize: Double',
    '    public let fontWeight: Double',
    '    public let letterSpacing: Double',
    '    public let lineHeight: Double',
    '',
    '    /// The line height in points.',
    '    public var lineHeightPoints: Double { fontSize * lineHeight }',
    '}',
    '',
    'public struct DatumTokens: Equatable, Sendable {',
    ...props.flatMap((p) => [`    /// ${p.path}`, `    public let ${ident(p.name)}: ${p.type}`]),
    '',
    ...resolve,
    '',
    blocks.join('\n\n'),
    '}',
    '',
    '#if canImport(SwiftUI)',
    'extension DatumColor {',
    '    /// The color for SwiftUI views.',
    '    public var color: Color { Color(.sRGB, red: red, green: green, blue: blue, opacity: alpha) }',
    '}',
    '#endif',
    '',
  ];
  return { swift: lines.join('\n'), issues };
}
