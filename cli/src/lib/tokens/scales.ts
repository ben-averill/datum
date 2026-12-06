// OKLCH scale expansion (proposal decision 2). A scale definition file (*.scales.json, schema
// scale.schema.json) names a lightness curve, a chroma curve, and a hue plus peak chroma per color.
// Expansion turns it into ordinary DTCG color tokens, so Style Dictionary and every output treat the
// palette like any other primitive set. The expanded steps are never written to a source file.

import { readFileSync } from 'node:fs';
import Color from 'colorjs.io';

export const SCALE_FILE = /\.scales\.json$/;

export interface ScaleDefinition {
  version: 1;
  group: string;
  lightness: Record<string, number>;
  chroma: Record<string, number>;
  hues: Record<string, { hue: number; chroma: number }>;
  fixed?: Record<string, [number, number, number]>;
}

interface DtcgColor {
  $value: { colorSpace: 'oklch'; components: [number, number, number] };
  $extensions?: Record<string, unknown>;
}

const round = (n: number, digits: number) => Number(n.toFixed(digits));
// Chroma rounds down, so a color fitted to the sRGB edge stays inside it.
const floor4 = (n: number) => Math.floor(n * 1e4) / 1e4;

/** The largest chroma, up to the requested one, at which the color still fits in sRGB. Keeps lightness and hue. */
export function fitChroma(l: number, c: number, h: number): number {
  if (new Color('oklch', [l, c, h]).inGamut('srgb')) return c;
  let lo = 0;
  let hi = c;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (new Color('oklch', [l, mid, h]).inGamut('srgb')) lo = mid;
    else hi = mid;
  }
  return lo;
}

const byStep = (a: string, b: string) => Number(a) - Number(b);

/** Expands a definition into a DTCG token tree: { <group>: { $type: color, <hue>: { <step>: token } } }. */
export function expandScales(def: ScaleDefinition): Record<string, unknown> {
  const steps = Object.keys(def.lightness).sort(byStep);
  const group: Record<string, unknown> = { $type: 'color' };
  for (const [name, { hue, chroma }] of Object.entries(def.hues)) {
    const scale: Record<string, DtcgColor> = {};
    for (const step of steps) {
      const l = def.lightness[step]!;
      const wanted = chroma * (def.chroma[step] ?? 0);
      const c = fitChroma(l, wanted, hue);
      const token: DtcgColor = { $value: { colorSpace: 'oklch', components: [round(l, 4), floor4(c), round(hue, 2)] } };
      // Record gamut mapping, so the explorer can show where a step was held back.
      if (wanted - c > 0.0005) token.$extensions = { 'org.datum.scale': { requestedChroma: round(wanted, 4) } };
      scale[step] = token;
    }
    group[name] = scale;
  }
  for (const [name, [l, c, h]] of Object.entries(def.fixed ?? {})) {
    group[name] = { $value: { colorSpace: 'oklch', components: [l, floor4(fitChroma(l, c, h)), h] } };
  }
  return { [def.group]: group };
}

/** Problems a schema cannot express: the two curves must name the same steps. */
export function checkCurves(def: ScaleDefinition): string[] {
  const l = Object.keys(def.lightness).sort(byStep);
  const c = Object.keys(def.chroma).sort(byStep);
  const missing = l.filter((s) => !c.includes(s));
  const extra = c.filter((s) => !l.includes(s));
  return [
    ...missing.map((s) => `chroma.${s}`),
    ...extra.map((s) => `lightness.${s}`),
  ];
}

export function readScales(file: string): ScaleDefinition {
  return JSON.parse(readFileSync(file, 'utf8')) as ScaleDefinition;
}
