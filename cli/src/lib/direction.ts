// Reading direction in CSS. A component follows a right-to-left layout with no extra code when its CSS names
// sides by where the line starts and ends (inline-start, inline-end), never by left and right (ADR 019). This
// finds every declaration that names a left or right side, in its property or its value, and the logical
// replacement. Top and bottom are left alone: they only change in vertical writing modes, which Datum does
// not support. Transforms and background positions are not checked; the Icon's mirror is a transform on
// purpose, under :dir(rtl).

export interface PhysicalDeclaration {
  /** 1-based line in the stylesheet. */
  line: number;
  /** The declaration as written, such as margin-left: 0. */
  declaration: string;
  /** What to write instead. */
  use: string;
}

const SIDE: Record<string, string> = { left: 'start', right: 'end' };
const BLOCK: Record<string, string> = { top: 'start', bottom: 'end' };

/** A shorthand's values, splitting on spaces outside parentheses: calc(-1 * var(--x)) is one value. */
function valuesOf(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let current = '';
  for (const c of value.trim()) {
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (/\s/.test(c) && depth === 0) {
      if (current) out.push(current);
      current = '';
    } else current += c;
  }
  if (current) out.push(current);
  return out;
}

// Shorthands whose third and fourth values set the right and left sides.
const BOX_SHORTHANDS = new Set(['margin', 'padding', 'inset', 'border-width', 'border-style', 'border-color', 'scroll-margin', 'scroll-padding']);
// Properties whose left and right keywords have start and end equivalents.
const KEYWORDS: Record<string, Record<string, string>> = {
  'text-align': { left: 'start', right: 'end' },
  float: { left: 'inline-start', right: 'inline-end' },
  clear: { left: 'inline-start', right: 'inline-end' },
};

/** The logical replacement for one declaration, or undefined when it already follows the reading direction. */
function logical(property: string, value: string): string | undefined {
  let m = /^(margin|padding|inset|border|scroll-margin|scroll-padding)-(left|right)(-[a-z-]+)?$/.exec(property);
  if (m) return `${m[1]}-inline-${SIDE[m[2]!]}${m[3] ?? ''}`;
  m = /^border-(top|bottom)-(left|right)-radius$/.exec(property);
  if (m) return `border-${BLOCK[m[1]!]}-${SIDE[m[2]!]}-radius`;
  if (property === 'left' || property === 'right') return `inset-inline-${SIDE[property]}`;
  const keyword = KEYWORDS[property]?.[value.trim()];
  if (keyword) return `${property}: ${keyword}`;
  // A shorthand names sides only when its right and left values differ: margin: 0 8px 4px is symmetric.
  const v = valuesOf(value);
  if (BOX_SHORTHANDS.has(property) && v.length === 4 && v[1] !== v[3]) return `${property}-block and ${property}-inline`;
  if (property === 'border-radius' && !v.includes('/')) {
    // The corners top-left, top-right, bottom-right, bottom-left, as the shorthand expands them.
    const [tl, tr, br, bl] = [v[0], v[1] ?? v[0], v[2] ?? v[0], v[3] ?? v[1] ?? v[0]];
    if (tl !== tr || br !== bl) return 'border-start-start-radius, border-start-end-radius, border-end-end-radius, and border-end-start-radius';
  }
  return undefined;
}

/** Every declaration in a stylesheet that names a left or right side, with its logical replacement. */
export function physicalDeclarations(css: string): PhysicalDeclaration[] {
  // Blank out comments, keeping their newlines so line numbers hold.
  const source = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
  const found: PhysicalDeclaration[] = [];
  source.split('\n').forEach((text, i) => {
    for (const d of text.matchAll(/(?<![\w-])([a-z-]+)\s*:\s*([^;{}]+)/g)) {
      const use = logical(d[1]!, d[2]!);
      if (use) found.push({ line: i + 1, declaration: `${d[1]}: ${d[2]!.trim()}`, use });
    }
  });
  return found;
}
