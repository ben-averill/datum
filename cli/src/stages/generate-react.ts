// Stage generate-react: writes packages/react/, the React components, from the valid specs, the icon set,
// and the recipes in generators/react/ (ADRs 017 and 046). Committed like the other packages, so a pull request shows
// what a spec change does to the code, and ds generate --check fails on drift.

import type { Issue } from '../lib/issues.ts';
import { checkPackage, writePackage } from '../lib/outputs.ts';
import { generateReact } from '../../../generators/react/index.ts';
import type { ReactOutput } from '../../../generators/react/index.ts';
import type { IconPackage } from '../lib/icon-package-types.ts';
import type { Spec } from '../lib/specs.ts';
import { ICONS_PACKAGE } from '../lib/icons.ts';
import type { TokenValue } from '../lib/raw-values.ts';
import { displayValue } from '../lib/tokens/explorer.ts';
import type { SpecTokens } from './validate-specs.ts';
import { UNRELEASED } from '../lib/release.ts';

export const REACT_PACKAGE = 'packages/react';
const COMMAND = 'npm run generate';

/**
 * The package's files keyed by their path from the repo root, from the icon package build-icons produces
 * the container steps' widths (container.<step> in CSS, from the tokens), and every token's value, which a raw
 * value's error names (ADR 025).
 */
export function buildReact(specs: Spec[], iconFiles: Map<string, string>, containers: Map<string, string>, tokens?: TokenValue[], version = UNRELEASED): ReactOutput {
  const icons = JSON.parse(iconFiles.get(`${ICONS_PACKAGE}/icons.json`)!) as IconPackage;
  const out = generateReact(specs, { icons, lucideLicense: iconFiles.get(`${ICONS_PACKAGE}/LICENSE`)!, containers, tokens });
  // Datum's one version, from the root package.json (ADR 041).
  const withVersion = (path: string, content: string) => (path === 'package.json' ? content.replace(/"version": "[^"]*"/, `"version": "${version}"`) : content);
  return { ...out, files: new Map([...out.files].map(([path, content]) => [`${REACT_PACKAGE}/${path}`, withVersion(path, content)])) };
}

/** Only the files of one component, for ds generate <component>. */
export const filesOf = (files: Map<string, string>, component: string) =>
  new Map([...files].filter(([path]) => path.startsWith(`${REACT_PACKAGE}/src/${component}/`)));

export const writeReact = (root: string, files: Map<string, string>): string[] => writePackage(root, REACT_PACKAGE, files);
export const checkReact = (root: string, files: Map<string, string>): Issue[] => checkPackage(root, REACT_PACKAGE, files, 'the specs, the icon set, and generators/react/', COMMAND);

/** Each token's value in the first permutation (the default brand, theme, and density), with its tier. */
export function tokenValues(tokens: SpecTokens | undefined): TokenValue[] | undefined {
  const first = tokens?.permutations[0];
  if (!tokens || !first) return undefined;
  return first.tokens.map((t) => ({ path: t.path, type: t.type, tier: tokens.info.get(t.path)?.tier ?? 'primitive', value: displayValue(t.type, t.value) }));
}
