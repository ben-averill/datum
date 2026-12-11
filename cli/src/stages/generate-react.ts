// Stage generate-react: writes packages/react/, the React components, from the valid specs, the icon set,
// and the templates in generators/react/ (ADR 017). Committed like the other packages, so a pull request shows
// what a spec change does to the code, and ds generate --check fails on drift.

import type { Issue } from '../lib/issues.ts';
import { checkPackage, writePackage } from '../lib/outputs.ts';
import { generateReact } from '../../../generators/react/index.ts';
import type { ReactOutput } from '../../../generators/react/index.ts';
import type { IconPackage } from '../lib/icon-package-types.ts';
import type { Spec } from '../lib/specs.ts';
import { ICONS_PACKAGE } from '../lib/icons.ts';

export const REACT_PACKAGE = 'packages/react';
const COMMAND = 'npm run generate';

/**
 * The package's files keyed by their path from the repo root, from the icon package build-icons produces
 * and the container steps' widths (container.<step> in CSS, from the tokens).
 */
export function buildReact(specs: Spec[], iconFiles: Map<string, string>, containers: Map<string, string>): ReactOutput {
  const icons = JSON.parse(iconFiles.get(`${ICONS_PACKAGE}/icons.json`)!) as IconPackage;
  const out = generateReact(specs, { icons, lucideLicense: iconFiles.get(`${ICONS_PACKAGE}/LICENSE`)!, containers });
  return { ...out, files: new Map([...out.files].map(([path, content]) => [`${REACT_PACKAGE}/${path}`, content])) };
}

/** Only the files of one component, for ds generate <component>. */
export const filesOf = (files: Map<string, string>, component: string) =>
  new Map([...files].filter(([path]) => path.startsWith(`${REACT_PACKAGE}/src/${component}/`)));

export const writeReact = (root: string, files: Map<string, string>): string[] => writePackage(root, REACT_PACKAGE, files);
export const checkReact = (root: string, files: Map<string, string>): Issue[] => checkPackage(root, REACT_PACKAGE, files, 'the specs, the icon set, and generators/react/', COMMAND);
