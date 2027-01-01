// Raw values in component CSS (ADR 025). Every styled value in a component comes from a token, so it follows
// brand, theme, and density; a recipe or override in generators/react/ writes only mechanics (display, position,
// alignment, a reset to 0). This finds each declaration that writes a color, a length, or a font by hand where
// Datum has tokens for it, and names the token that has the same value, when one does.
//
// Checked, because Datum has tokens for them:
// - colors: a hex value or a color function in any property, and a named color in a property that takes one;
// - lengths in spacing, size, radius, border and outline width, and type properties;
// - font families, font weights, line heights, and the font shorthand.
// Not raw: zero, percentages, viewport units, keywords (auto, none, inherit, currentColor, transparent), and
// numbers that are not lengths (opacity, a flex factor, a scale). Not checked, because Datum has no tokens for
// them yet: durations and easing, z-index, opacity, and shadow offsets. At-rule conditions are skipped: a
// container or media query cannot read a custom property, so its width is written in.

import Color from 'colorjs.io';

/** One resolved token, as the check compares it: its value in the first permutation (the default modes). */
export interface TokenValue {
  /** Dotted path, as a spec binds it: space.sm. */
  path: string;
  type: string;
  tier: string;
  /** Its value as a string, such as 8px or oklch(0.52 0.17 256). */
  value: string;
}

export interface RawValue {
  /** 1-based line in the stylesheet. */
  line: number;
  /** The declaration as written, such as padding-inline: 8px. */
  declaration: string;
  /** The raw part of the value, such as 8px. */
  raw: string;
  /** The token type that belongs there: color, dimension, fontFamily, fontWeight, number, or typography. */
  type: string;
  /** What to write instead, when the check was given tokens: 8px is space.sm (var(--space-sm)). */
  use?: string;
}

/** A group of properties, the token type their values come from, and the token paths that suit them best. */
interface Family {
  props: RegExp;
  type: string;
  paths: RegExp;
}

const BOX = /^(padding|margin|scroll-padding|scroll-margin|inset)(-.+)?$|^(row-|column-)?gap$|^(top|bottom|left|right)$/;
const SIZE = /^(min-|max-)?(width|height|inline-size|block-size)$|^flex-basis$/;
const BORDER = /^border(-(block|inline|top|bottom|left|right)(-(start|end))?)?$|^outline$/;

const LENGTHS: Family[] = [
  { props: BOX, type: 'dimension', paths: /^(space\.|control\..+\.(padding-inline|gap)$)/ },
  { props: SIZE, type: 'dimension', paths: /^(control\..+\.height|icon\.size\.|container\.|space\.)/ },
  { props: /radius$/, type: 'dimension', paths: /radius/ },
  { props: /^(border(-.+)?|outline|stroke)-width$/, type: 'dimension', paths: /^(border\.width\.|focus\.ring\.width|icon\.stroke-width)/ },
  { props: BORDER, type: 'dimension', paths: /^(border\.width\.|focus\.ring\.width)/ },
  { props: /^outline-offset$/, type: 'dimension', paths: /^focus\.ring\.offset/ },
  { props: /^font-size$/, type: 'dimension', paths: /font-size$/ },
  { props: /^letter-spacing$/, type: 'dimension', paths: /letter-spacing/ },
  { props: /^line-height$/, type: 'dimension', paths: /leading$/ },
];

const COLORS: Family[] = [
  { props: /^color$/, type: 'color', paths: /^color\.(text|icon|action\..+\.foreground)/ },
  { props: /^background(-color)?$/, type: 'color', paths: /^color\.(surface|action\..+\.background)/ },
  { props: /^(border|outline|column-rule)(-.+)?$/, type: 'color', paths: /^color\.(border|action\..+\.border|focus\.ring)/ },
  { props: /^(fill|stroke)$/, type: 'color', paths: /^color\.icon/ },
  { props: /./, type: 'color', paths: /^color\./ },
];

const FONTS: Record<string, Family> = {
  'font-family': { props: /^font-family$/, type: 'fontFamily', paths: /font\.family/ },
  'font-weight': { props: /^font-weight$/, type: 'fontWeight', paths: /weight/ },
  'line-height': { props: /^line-height$/, type: 'number', paths: /line-height$/ },
  font: { props: /^font$/, type: 'typography', paths: /^typography\./ },
};

/** Properties where a bare word can be a named color (red, white). */
const TAKES_COLOR = /color$|^background$|^(border|outline|column-rule)(-(block|inline|top|bottom|left|right)(-(start|end))?)?$|^(fill|stroke)$|shadow$|^text-decoration$/;
/** Words that are never a raw value. */
const KEYWORDS = new Set(['inherit', 'initial', 'unset', 'revert', 'revert-layer', 'currentcolor', 'transparent', 'none', 'auto', 'normal']);
const LENGTH = /(?<![\w#.-])(-?(?:\d+\.?\d*|\.\d+))(px|rem|em|pt|pc|cm|mm|in|q|ch|ex|cap|ic|lh|rlh)\b/gi;
const HEX = /#[0-9a-f]{3,8}\b/gi;
const COLOR_FUNCTION = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)/gi;

/** A value with every var() reference taken out. A fallback stays, so var(--x, 8px) still shows 8px. */
const withoutVars = (value: string) =>
  value.replace(/var\(\s*--[\w-]+\s*\)/g, ' ').replace(/var\(\s*--[\w-]+\s*,/g, '(').replace(/url\([^)]*\)/g, ' ');

/** A length in px, when its unit has a fixed size: rem counts as 16px, as Datum's tokens do. */
function pixels(length: string): number | undefined {
  const m = /^(-?[\d.]+)(px|rem)$/i.exec(length.trim());
  if (!m) return undefined;
  return Number(m[1]) * (m[2]!.toLowerCase() === 'rem' ? 16 : 1);
}

function hex(color: string): string | undefined {
  try {
    return new Color(color).toGamut({ space: 'srgb' }).to('srgb').toString({ format: 'hex' });
  } catch {
    return undefined;
  }
}

const isColor = (word: string) => !KEYWORDS.has(word.toLowerCase()) && /^[a-z]+$/i.test(word) && hex(word) !== undefined;

/** The raw parts of one declaration's value, each with the family its token would come from. */
function rawParts(property: string, value: string): { raw: string; family: Family }[] {
  const v = withoutVars(value);
  const found: { raw: string; family: Family }[] = [];
  const colorFamily = COLORS.find((f) => f.props.test(property))!;
  for (const m of v.matchAll(HEX)) found.push({ raw: m[0], family: colorFamily });
  for (const m of v.matchAll(COLOR_FUNCTION)) found.push({ raw: m[0], family: colorFamily });
  if (TAKES_COLOR.test(property)) {
    for (const word of v.replace(COLOR_FUNCTION, ' ').match(/(?<![\w#-])[a-z]+(?![\w(-])/gi) ?? []) if (isColor(word)) found.push({ raw: word, family: colorFamily });
  }

  const font = FONTS[property];
  if (font) {
    const rest = v.replace(/[(),\s]+/g, ' ').trim();
    if (rest && !KEYWORDS.has(rest.toLowerCase())) found.push({ raw: rest, family: font });
    if (property !== 'line-height') return found;
    if (/^-?[\d.]+$/.test(rest)) return found;
  }

  const lengths = LENGTHS.find((f) => f.props.test(property));
  if (lengths) {
    for (const m of v.replace(COLOR_FUNCTION, ' ').matchAll(LENGTH)) if (Number(m[1]) !== 0) found.push({ raw: m[0], family: lengths });
  }
  return found;
}

const TIER_ORDER = ['semantic', 'shared', 'brand', 'primitive'];
const BINDABLE = new Set(['semantic', 'shared']);
const cssVar = (path: string) => `var(--${path.replaceAll('.', '-')})`;
const normal = (s: string) => s.replace(/['"]/g, '').replace(/\s*,\s*/g, ',').trim().toLowerCase();

/** The token to use for a raw value: one with the same value, or the nearest that suits the property. */
function suggest(raw: string, family: Family, tokens: TokenValue[]): string {
  const ofType = tokens.filter((t) => t.type === family.type);
  const bindable = ofType.filter((t) => BINDABLE.has(t.tier));
  const pool = bindable.length ? bindable : ofType;
  const rank = (t: TokenValue) => (family.paths.test(t.path) ? 0 : 10) + TIER_ORDER.indexOf(t.tier);
  const sorted = [...pool].sort((a, b) => rank(a) - rank(b) || a.path.localeCompare(b.path));
  const name = (t: TokenValue) => `${t.path} (${cssVar(t.path)})`;

  let same: (t: TokenValue) => boolean;
  let distance: ((t: TokenValue) => number) | undefined;
  if (family.type === 'color') {
    const h = hex(raw);
    same = (t) => h !== undefined && hex(t.value) === h;
    distance = h ? (t) => new Color(raw).deltaE2000(new Color(t.value)) : undefined;
  } else if (family.type === 'dimension') {
    const px = pixels(raw);
    same = (t) => px !== undefined && pixels(t.value) === px;
    distance = px === undefined ? undefined : (t) => Math.abs((pixels(t.value) ?? Infinity) - px);
  } else if (family.type === 'number' || family.type === 'fontWeight') {
    same = (t) => Number(t.value) === Number(raw);
    distance = Number.isNaN(Number(raw)) ? undefined : (t) => Math.abs(Number(t.value) - Number(raw));
  } else {
    same = (t) => normal(t.value) === normal(raw);
  }

  const matches = sorted.filter(same);
  if (matches.length) {
    const best = matches.filter((t) => rank(t) === rank(matches[0]!)).slice(0, 3);
    return `${raw} is ${best.map(name).join(' or ')}`;
  }
  const suited = sorted.filter((t) => family.paths.test(t.path));
  if (distance && suited.length) {
    const nearest = [...suited].sort((a, b) => distance!(a) - distance!(b))[0]!;
    return `no token is ${raw}; the nearest that suits it is ${name(nearest)}, ${nearest.value}`;
  }
  const names = (suited.length ? suited : sorted).slice(0, 4).map((t) => t.path);
  return names.length ? `${raw} is raw; use a token, such as ${names.join(', ')}` : `no token is ${raw}; add one`;
}

/**
 * Every raw value in a stylesheet. With tokens (their values in the default modes), each one names the token
 * to use instead.
 */
export function rawValues(css: string, tokens?: TokenValue[]): RawValue[] {
  // Blank out comments, keeping their newlines so line numbers hold.
  const source = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
  const found: RawValue[] = [];
  source.split('\n').forEach((text, i) => {
    // An at-rule's condition is not a declaration: @container card (min-width: 32rem) cannot read a token.
    const body = text.trimStart().startsWith('@') ? text.slice(text.indexOf('{') + 1 || text.length) : text;
    for (const d of body.matchAll(/(?<![\w-])(-{0,2}[a-z][a-z-]*)\s*:\s*([^;{}]+?)\s*(?:;|(?=}))/g)) {
      const property = d[1]!.toLowerCase();
      for (const { raw, family } of rawParts(property, d[2]!)) {
        found.push({ line: i + 1, declaration: `${d[1]}: ${d[2]}`, raw, type: family.type, ...(tokens ? { use: suggest(raw, family, tokens) } : {}) });
      }
    }
  });
  return found;
}
