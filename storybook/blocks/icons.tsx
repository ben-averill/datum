// Display-only blocks for the Foundations/Iconography page.
// Glyphs come from packages/icons/icons.json, which `ds build` writes from icons/icons.yaml and the pinned
// Lucide release; sizes come from the icon.size tokens in packages/tokens/explorer.json. Nothing here is a
// source of truth: to add a glyph run `npm run ds -- icon add <name>`, and to change a size edit the token.

import { createElement, useMemo, useState } from 'react';
import type { SVGProps } from 'react';
import type { IconGlyph, IconPackage } from '../../cli/src/lib/icon-package-types.ts';
import type { ExplorerData, ExplorerToken } from '../../cli/src/lib/tokens/explorer-types.ts';
import iconsRaw from '../../packages/icons/icons.json';
import explorerRaw from '../../packages/tokens/explorer.json';
import './status.css';
import './tokens.css';
import './icons.css';

const pkg = iconsRaw as unknown as IconPackage;
const explorer = explorerRaw as unknown as ExplorerData;
const SIZE_PREFIX = 'icon.size.';
const sizes = explorer.tokens.filter((t) => t.path.startsWith(SIZE_PREFIX));
const sizeName = (t: ExplorerToken) => t.path.slice(SIZE_PREFIX.length);
const defaultSize = sizes.find((t) => sizeName(t) === 'md') ?? sizes[0];

// stroke-width in the package becomes strokeWidth for React; viewBox is already camel case.
const camel = (attrs: Record<string, string>) => Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()), v]));
const rootAttrs = camel(pkg.svg) as SVGProps<SVGSVGElement>;

/** One glyph, sized by an icon.size token and mirrored by CSS in a right-to-left context when its flag says so. */
export function Glyph({ glyph, size = defaultSize }: { glyph: IconGlyph; size?: ExplorerToken }) {
  const dimension = size ? `var(${size.cssVar})` : undefined;
  return (
    <svg {...rootAttrs} className="ds-ic-glyph" data-mirror={glyph.mirror} style={{ width: dimension, height: dimension }} aria-hidden="true" focusable="false">
      {glyph.nodes.map(([tag, attrs], i) => createElement(tag, { key: i, ...camel(attrs) }))}
    </svg>
  );
}

export function IconSource() {
  return (
    <p className="ds-muted">
      {pkg.icons.length} glyphs from {pkg.source.package} {pkg.source.version} ({pkg.source.license} license), {pkg.icons.filter((g) => g.mirror).length} of them mirrored in right-to-left layouts.
    </p>
  );
}

export function IconBrowser() {
  const [query, setQuery] = useState('');
  const [size, setSize] = useState(defaultSize?.path ?? '');
  const [rtl, setRtl] = useState(false);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? pkg.icons.filter((g) => g.name.includes(q) || g.tags.some((t) => t.includes(q))) : pkg.icons;
  }, [query]);
  const token = sizes.find((t) => t.path === size);
  return (
    <div className="sb-unstyled ds-status ds-tokens">
      <div className="ds-tk-toolbar" role="toolbar" aria-label="Glyph preview">
        <fieldset className="ds-tk-axis">
          <legend>size</legend>
          {sizes.map((t) => (
            <label key={t.path} className={size === t.path ? 'ds-tk-on' : undefined}>
              <input type="radio" name="ds-ic-size" value={t.path} checked={size === t.path} onChange={() => setSize(t.path)} />
              {sizeName(t)}
            </label>
          ))}
        </fieldset>
        <fieldset className="ds-tk-axis">
          <legend>direction</legend>
          {(['ltr', 'rtl'] as const).map((d) => (
            <label key={d} className={(d === 'rtl') === rtl ? 'ds-tk-on' : undefined}>
              <input type="radio" name="ds-ic-dir" value={d} checked={(d === 'rtl') === rtl} onChange={() => setRtl(d === 'rtl')} />
              {d}
            </label>
          ))}
        </fieldset>
        <input className="ds-tk-search" type="search" placeholder="Search by name or tag" aria-label="Search glyphs" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <p className="ds-muted" aria-live="polite">{shown.length === pkg.icons.length ? `${shown.length} glyphs` : `${shown.length} of ${pkg.icons.length} glyphs match "${query.trim()}"`}</p>
      <ul className="ds-ic-grid" dir={rtl ? 'rtl' : 'ltr'}>
        {shown.map((g) => (
          <li key={g.name} className="ds-ic-cell" title={g.tags.join(', ')}>
            <Glyph glyph={g} size={token} />
            <span className="ds-mono">{g.name}</span>
            {g.mirror && <span className="ds-pill">mirrors</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The icon.size tokens: their value in each density, the type step they follow, and a glyph beside text of that step. */
export function IconSizes() {
  const density = explorer.axes.find((a) => a.name === 'density');
  const contexts = density?.contexts ?? [];
  const sample = pkg.icons.find((g) => g.name === 'check') ?? pkg.icons[0];
  const valueIn = (t: ExplorerToken, context: string) => {
    if (t.values.length === 1) return t.values[0];
    const i = explorer.permutations.findIndex((p) => explorer.axes.every((a) => p.inputs[a.name] === (a.name === 'density' ? context : a.default)));
    return t.values[i];
  };
  return (
    <div className="sb-unstyled ds-status ds-tokens ds-tk-scroll">
      <table className="ds-tk-table">
        <thead>
          <tr>
            <th>Token</th>
            {contexts.map((c) => <th key={c}>{c}</th>)}
            <th>Follows</th>
          </tr>
        </thead>
        <tbody>
          {sizes.map((t) => {
            const step = sizeName(t);
            const text = explorer.tokens.find((x) => x.path === `typography.body.${step}`);
            return (
              <tr key={t.path}>
                <td>
                  <div className="ds-tk-path ds-mono">{t.path}</div>
                  <div className="ds-muted ds-mono">{t.cssVar}</div>
                </td>
                {contexts.map((c) => (
                  <td key={c}>
                    <div className="ds-ic-sample" data-density={c} style={{ font: text ? `var(${text.cssVar})` : undefined }}>
                      {sample && <Glyph glyph={sample} size={t} />}
                      <span>Text at {step}</span>
                    </div>
                    <div className="ds-mono">{valueIn(t, c)?.value}</div>
                  </td>
                ))}
                <td className="ds-mono">{valueIn(t, contexts[0] ?? '')?.chain[0] ?? 'a literal'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Every glyph that mirrors, left to right and right to left. */
export function MirroredGlyphs() {
  const mirrored = pkg.icons.filter((g) => g.mirror);
  return (
    <div className="sb-unstyled ds-status ds-tokens">
      <table className="ds-tk-table">
        <thead>
          <tr><th>Glyph</th><th>Left to right</th><th>Right to left</th></tr>
        </thead>
        <tbody>
          {mirrored.map((g) => (
            <tr key={g.name}>
              <td className="ds-mono">{g.name}</td>
              <td dir="ltr"><Glyph glyph={g} /></td>
              <td dir="rtl"><Glyph glyph={g} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
