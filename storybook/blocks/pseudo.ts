// The pseudo-locale (ADR 021): English text made to look and measure like a translation, so a story shows
// where text clips, truncates, or wraps before any real translation exists. Three changes, each a check:
// - Letters take accents (Save becomes Šåṽé), so text that skipped the pseudo-locale stands out as plain.
// - Text grows by the expansion W3C's "Text size in translation" gives from IBM's guidelines, the lower
//   bound of each range: twice as long up to 10 characters, down to 130% over 50. The table's 51 to 70 row
//   (151 to 170%) is out of sequence with its neighbors, so 130% applies from 51.
// - Brackets mark both ends, so a clipped start or end is visible.

const ACCENTS: Record<string, string> = {
  a: 'å', b: 'ƀ', c: 'ç', d: 'ð', e: 'é', f: 'ƒ', g: 'ĝ', h: 'ĥ', i: 'î', j: 'ĵ', k: 'ķ', l: 'ļ', m: 'ɱ',
  n: 'ñ', o: 'ö', p: 'þ', q: 'ǫ', r: 'ŕ', s: 'š', t: 'ţ', u: 'û', v: 'ṽ', w: 'ŵ', x: 'ẋ', y: 'ý', z: 'ž',
  A: 'Å', B: 'Ɓ', C: 'Ç', D: 'Ð', E: 'É', F: 'Ƒ', G: 'Ĝ', H: 'Ĥ', I: 'Î', J: 'Ĵ', K: 'Ķ', L: 'Ļ', M: 'Ṁ',
  N: 'Ñ', O: 'Ö', P: 'Þ', Q: 'Ǫ', R: 'Ŕ', S: 'Š', T: 'Ţ', U: 'Û', V: 'Ṽ', W: 'Ŵ', X: 'Ẋ', Y: 'Ý', Z: 'Ž',
};

/** How much longer a translation of English text of this length runs, as a factor. */
export function expansion(length: number): number {
  if (length <= 10) return 2;
  if (length <= 20) return 1.8;
  if (length <= 30) return 1.6;
  if (length <= 50) return 1.4;
  return 1.3;
}

// Words to grow the text by, accented like the rest; spaces let the longer text wrap.
const FILLER = 'ļöŕéɱ îþšûɱ ðöļöŕ šîţ åɱéţ çöñšéçţéţûŕ åðîþîšçîñĝ éļîţ';

export function pseudoLocalize(text: string): string {
  const accented = [...text].map((c) => ACCENTS[c] ?? c).join('');
  const length = [...text].length;
  const extra = Math.round(length * expansion(length)) - length;
  let pad = '';
  while ([...pad].length < extra) pad += (pad ? ' ' : '') + FILLER;
  const grown = extra > 0 ? `${accented} ${[...pad].slice(0, Math.max(extra - 1, 1)).join('').trimEnd()}` : accented;
  return `[${grown}]`;
}
