// Fixed type scale (proposal decision 7). A type scale definition (type-scale.json, schema
// type-scale.schema.json) names each step's font size and leading in pixels. Expansion writes three
// DTCG primitives per step: font.size.<step> and font.leading.<step> as dimensions, and
// font.line-height.<step> as the number DTCG typography expects (leading divided by size). So the
// ratio is never typed by hand, and the pixel leading stays available for icon sizes.

export const TYPE_SCALE_FILE = /(^|[\\/])type-scale\.json$/;

export interface TypeScaleDefinition {
  version: 1;
  group: string;
  steps: Record<string, { size: number; leading: number }>;
}

const px = (value: number) => ({ $value: { value, unit: 'px' } });
const byStep = (a: string, b: string) => Number(a) - Number(b);
// The ratio rounds up, so size times ratio never falls below the leading: browsers lay text out in
// fractions of a pixel, and 1.3333 x 24px would come out just under 32px.
const ceil4 = (n: number) => Math.ceil(Number((n * 1e4).toFixed(6))) / 1e4;

/** Expands a definition into { <group>: { size, leading, line-height } }, each keyed by step. */
export function expandTypeScale(def: TypeScaleDefinition): Record<string, unknown> {
  const size: Record<string, unknown> = { $type: 'dimension' };
  const leading: Record<string, unknown> = { $type: 'dimension' };
  const lineHeight: Record<string, unknown> = { $type: 'number' };
  for (const step of Object.keys(def.steps).sort(byStep)) {
    const s = def.steps[step]!;
    size[step] = px(s.size);
    leading[step] = px(s.leading);
    lineHeight[step] = { $value: ceil4(s.leading / s.size) };
  }
  return { [def.group]: { size, leading, 'line-height': lineHeight } };
}

/** Problems a schema cannot express: leading covers the size, and sizes grow with the step. */
export function checkSteps(def: TypeScaleDefinition): { field: string; expected: string; fix: string }[] {
  const out: { field: string; expected: string; fix: string }[] = [];
  const steps = Object.keys(def.steps).sort(byStep);
  steps.forEach((step, i) => {
    const s = def.steps[step]!;
    if (s.leading < s.size) out.push({ field: `steps.${step}.leading`, expected: `a leading of at least the font size (${s.size}), but it is ${s.leading}`, fix: `raise steps.${step}.leading to ${s.size} or more` });
    const prev = steps[i - 1];
    if (prev !== undefined && s.size <= def.steps[prev]!.size) out.push({ field: `steps.${step}.size`, expected: `a size larger than step ${prev} (${def.steps[prev]!.size}), because sizes grow with the step number`, fix: `reorder the steps, or change steps.${step}.size` });
  });
  return out;
}
