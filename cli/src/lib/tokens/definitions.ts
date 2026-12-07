// Definition files: token source authored as a compact definition and expanded into ordinary DTCG
// tokens as it is read (the OKLCH palette and the type scale). Each kind has a file pattern, a JSON
// Schema, an expansion, and checks the schema cannot express. Everything that reads token source
// goes through expandSource, so a definition behaves like any other token file.

import type { ScaleDefinition } from './scales.ts';
import { SCALE_FILE, checkCurves, expandScales } from './scales.ts';
import type { TypeScaleDefinition } from './type-scale.ts';
import { TYPE_SCALE_FILE, checkSteps, expandTypeScale } from './type-scale.ts';

export interface DefinitionKind {
  name: string;
  pattern: RegExp;
  /** File name in schema/. */
  schema: string;
  expand(doc: unknown): Record<string, unknown>;
  check(doc: unknown): { field: string; expected: string; fix: string }[];
}

export const DEFINITIONS: DefinitionKind[] = [
  {
    name: 'datum/scales',
    pattern: SCALE_FILE,
    schema: 'scale.schema.json',
    expand: (doc) => expandScales(doc as ScaleDefinition),
    check: (doc) => checkCurves(doc as ScaleDefinition).map((field) => ({
      field,
      expected: 'the lightness and chroma curves to name the same steps',
      fix: `add ${field}, or remove that step from the other curve`,
    })),
  },
  {
    name: 'datum/type-scale',
    pattern: TYPE_SCALE_FILE,
    schema: 'type-scale.schema.json',
    expand: (doc) => expandTypeScale(doc as TypeScaleDefinition),
    check: (doc) => checkSteps(doc as TypeScaleDefinition),
  },
];

export const definitionOf = (file: string): DefinitionKind | undefined => DEFINITIONS.find((k) => k.pattern.test(file));

/** The DTCG token tree a source file stands for: expanded for a definition, as written otherwise. */
export function expandSource(file: string, doc: unknown): unknown {
  return definitionOf(file)?.expand(doc) ?? doc;
}
