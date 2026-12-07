// DTCG 2025.10 composite values. A typography token names all five of its properties, so every output
// (the CSS font shorthand, Figma text styles, Swift) gets a complete value. A reference to another
// typography token is also allowed.

import type { Issue } from '../issues.ts';
import type { Resolver } from './resolver.ts';
import { readSourceTokens } from './axes.ts';

const TYPOGRAPHY = ['fontFamily', 'fontSize', 'fontWeight', 'letterSpacing', 'lineHeight'];

export function checkComposites(root: string, resolver: Resolver): Issue[] {
  const issues: Issue[] = [];
  const files = [...new Set(resolver.order.flatMap((o) => (o.kind === 'set' ? o.files : Object.values(o.contexts).flat())))];
  for (const f of files) {
    for (const [path, t] of readSourceTokens(root, f)) {
      if (t.type !== 'typography' || typeof t.value === 'string') continue;
      const keys = t.value && typeof t.value === 'object' && !Array.isArray(t.value) ? Object.keys(t.value) : [];
      const missing = TYPOGRAPHY.filter((k) => !keys.includes(k));
      const extra = keys.filter((k) => !TYPOGRAPHY.includes(k));
      if (!missing.length && !extra.length) continue;
      issues.push({
        severity: 'error',
        file: t.file,
        field: path,
        expected: `a typography value with ${TYPOGRAPHY.join(', ')}${missing.length ? `, but ${missing.join(', ')} ${missing.length === 1 ? 'is' : 'are'} missing` : ''}${extra.length ? `${missing.length ? ', and' : ', but'} ${extra.join(', ')} ${extra.length === 1 ? 'is' : 'are'} not one of them` : ''}`,
        fix: missing.length ? `add ${missing.join(', ')}, for example "lineHeight": "{type.md.line-height}"` : `remove ${extra.join(', ')}`,
      });
    }
  }
  return issues;
}
