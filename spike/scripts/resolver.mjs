// Minimal adapter for the DTCG Resolver Module 2025.10.
// Style Dictionary 5.8 does not read resolver documents yet (style-dictionary issue #1590),
// so this turns a resolver document plus a set of inputs into an ordered list of source
// files that Style Dictionary can merge.
//
// Spike limitations, by design:
// - sources must be file references ({ "$ref": "path.json" }); inline tokens are rejected
// - resolutionOrder items must be "#/sets/<name>" or "#/modifiers/<name>" pointers
// - sibling override keys next to "$ref" are not supported

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export class ResolverError extends Error {}

function fail(file, field, expected, fix) {
  throw new ResolverError(`${file} ${field}: expected ${expected}. Fix: ${fix}`);
}

export function loadResolver(path) {
  const file = resolve(path);
  const doc = JSON.parse(readFileSync(file, 'utf8'));
  const base = dirname(file);

  if (doc.version !== '2025.10') fail(path, 'version', '"2025.10"', 'set "version": "2025.10"');
  if (!Array.isArray(doc.resolutionOrder)) fail(path, 'resolutionOrder', 'an array', 'add a resolutionOrder array');

  const sets = doc.sets ?? {};
  const modifiers = doc.modifiers ?? {};

  const toFiles = (sources, where) =>
    sources.map((s, i) => {
      if (typeof s?.$ref !== 'string' || s.$ref.startsWith('#')) {
        fail(path, `${where}[${i}]`, 'a file reference like { "$ref": "brand/a.json" }', 'move inline tokens into a file');
      }
      return resolve(base, s.$ref);
    });

  for (const [name, mod] of Object.entries(modifiers)) {
    const keys = Object.keys(mod.contexts ?? {});
    if (keys.length === 0) fail(path, `modifiers.${name}.contexts`, 'at least 2 contexts', 'add contexts');
    if (keys.length === 1) fail(path, `modifiers.${name}.contexts`, 'at least 2 contexts', 'use a set instead of a one-context modifier');
    if (mod.default !== undefined && !keys.includes(mod.default)) {
      fail(path, `modifiers.${name}.default`, `one of ${keys.join(', ')}`, `set default to an existing context`);
    }
  }

  const order = doc.resolutionOrder.map((item, i) => {
    const m = /^#\/(sets|modifiers)\/(.+)$/.exec(item?.$ref ?? '');
    if (!m) fail(path, `resolutionOrder[${i}]`, '{ "$ref": "#/sets/<name>" } or "#/modifiers/<name>"', 'use a JSON pointer to a set or modifier');
    const [, kind, name] = m;
    const target = (kind === 'sets' ? sets : modifiers)[name];
    if (!target) fail(path, `resolutionOrder[${i}]`, `an existing ${kind.slice(0, -1)} "${name}"`, `declare ${kind}.${name}`);
    if (kind === 'sets') {
      return { kind: 'set', name, files: toFiles(target.sources ?? [], `sets.${name}.sources`) };
    }
    const contexts = Object.fromEntries(
      Object.entries(target.contexts).map(([ctx, src]) => [ctx, toFiles(src, `modifiers.${name}.contexts.${ctx}`)]),
    );
    return { kind: 'modifier', name, default: target.default, contexts };
  });

  return { path: file, doc, order };
}

export function modifierNames(r) {
  return r.order.filter((o) => o.kind === 'modifier').map((o) => o.name);
}

export function defaults(r) {
  return Object.fromEntries(r.order.filter((o) => o.kind === 'modifier').map((o) => [o.name, o.default]));
}

// Every combination of modifier contexts. The spec counts resolutions as the product of context counts.
export function permutations(r) {
  return r.order
    .filter((o) => o.kind === 'modifier')
    .reduce((acc, mod) => acc.flatMap((p) => Object.keys(mod.contexts).map((c) => ({ ...p, [mod.name]: c }))), [{}]);
}

export function permutationKey(inputs) {
  return Object.entries(inputs).map(([k, v]) => `${k}-${v}`).join('.');
}

// Ordered source files for one set of inputs. Later files win, as the spec requires.
export function sourcesFor(r, inputs) {
  const normalized = Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k.toLowerCase(), String(v)]));
  return r.order.flatMap((o) => {
    if (o.kind === 'set') return o.files;
    const chosen = normalized[o.name.toLowerCase()] ?? o.default;
    if (chosen === undefined) throw new ResolverError(`input for modifier "${o.name}" is missing and it has no default`);
    const files = o.contexts[chosen];
    if (!files) throw new ResolverError(`modifier "${o.name}" has no context "${chosen}". Expected one of ${Object.keys(o.contexts).join(', ')}`);
    return files;
  });
}

// Which layer (set, or modifier plus context) a source file belongs to.
export function layerIndex(r) {
  const index = new Map();
  for (const o of r.order) {
    if (o.kind === 'set') o.files.forEach((f) => index.set(f, { kind: 'set', name: o.name }));
    else for (const [ctx, files] of Object.entries(o.contexts)) files.forEach((f) => index.set(f, { kind: 'modifier', name: o.name, context: ctx }));
  }
  return index;
}
