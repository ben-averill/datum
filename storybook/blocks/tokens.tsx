// Display-only token explorer for the Foundations/Tokens page.
// Data comes from packages/tokens/explorer.json, and previews use packages/tokens/css/datum.css, both
// written by `ds build` from tokens/. Nothing here is a source of truth; to change what shows, edit the
// token source and run npm run build.

import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { ExplorerData, ExplorerToken, Tier } from '../../cli/src/lib/tokens/explorer-types.ts';
import raw from '../../packages/tokens/explorer.json';
import './status.css';
import './tokens.css';

const data = raw as unknown as ExplorerData;
const STORAGE = 'datum.tokens.axes';
const byPath = new Map(data.tokens.map((t) => [t.path, t]));
const TIERS: { tier: Tier; title: string; about: string; open: boolean }[] = [
  { tier: 'semantic', title: 'Semantic', about: 'What components use: color roles, typography, spacing, icons, and focus. Most change with the theme or density.', open: true },
  { tier: 'shared', title: 'Shared control tier', about: 'Sizes several controls share (control.sm, md, lg). Admitted once two component specs use it.', open: true },
  { tier: 'brand', title: 'Brand slots', about: 'What a brand maps to primitives. Semantic tokens reach primitives through these, never directly per brand.', open: false },
  { tier: 'primitive', title: 'Primitives', about: 'Raw palette, dimension, and font values. Components never use these directly.', open: false },
];

type Choice = Record<string, string>;
const defaults: Choice = Object.fromEntries(data.axes.map((a) => [a.name, a.default]));

function useChoice(): [Choice, (axis: string, context: string) => void] {
  const [choice, setChoice] = useState<Choice>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE) ?? '{}') as Choice;
      return Object.fromEntries(data.axes.map((a) => [a.name, a.contexts.includes(saved[a.name] ?? '') ? saved[a.name]! : a.default]));
    } catch {
      return defaults;
    }
  });
  useEffect(() => localStorage.setItem(STORAGE, JSON.stringify(choice)), [choice]);
  return [choice, (axis, context) => setChoice((c) => ({ ...c, [axis]: context }))];
}

/** The data attributes that apply a choice of axes to the live CSS. */
const attrs = (choice: Choice) => Object.fromEntries(Object.entries(choice).map(([k, v]) => [`data-${k}`, v]));
const v = (t: ExplorerToken | undefined) => (t ? `var(${t.cssVar})` : undefined);

function Toolbar({ choice, set, query, setQuery }: { choice: Choice; set: (a: string, c: string) => void; query: string; setQuery: (q: string) => void }) {
  return (
    <div className="ds-tk-toolbar" role="toolbar" aria-label="Token axes">
      {data.axes.map((a) => (
        <fieldset key={a.name} className="ds-tk-axis">
          <legend>{a.name}</legend>
          {a.contexts.map((c) => (
            <label key={c} className={choice[a.name] === c ? 'ds-tk-on' : undefined}>
              <input type="radio" name={`ds-tk-${a.name}`} value={c} checked={choice[a.name] === c} onChange={() => set(a.name, c)} />
              {c}
            </label>
          ))}
        </fieldset>
      ))}
      <input className="ds-tk-search" type="search" placeholder="Filter by name or value" aria-label="Filter tokens" value={query} onChange={(e) => setQuery(e.target.value)} />
    </div>
  );
}

function Scales({ choice }: { choice: Choice }) {
  const hues = new Map<string, ExplorerToken[]>();
  for (const t of data.tokens) {
    const m = /^palette\.([^.]+)\.[^.]+$/.exec(t.path);
    if (m && t.type === 'color') hues.set(m[1]!, [...(hues.get(m[1]!) ?? []), t]);
  }
  return (
    <div className="ds-tk-scales" {...attrs(choice)}>
      {[...hues].map(([hue, steps]) => (
        <div key={hue} className="ds-tk-scale">
          <span className="ds-tk-hue">{hue}</span>
          {steps.map((t) => (
            <div key={t.path} className="ds-tk-step" title={`${t.path}\n${t.values[0]!.value}`}>
              <div className="ds-tk-chip" style={{ background: v(t) }} />
              <span>{t.path.split('.').pop()}</span>
              <span className="ds-muted ds-mono">{t.values[0]!.hex}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function Preview({ t }: { t: ExplorerToken }) {
  const surface = byPath.get(t.contrast?.[0]?.against ?? '');
  switch (t.type) {
    case 'color':
      return surface
        ? <span className="ds-tk-text" style={{ color: v(t), background: v(surface) }}>Aa</span>
        : <span className="ds-tk-chip" style={{ background: v(t) }} />;
    case 'dimension':
      if (/letter-spacing|tracking/.test(t.path)) return <span style={{ letterSpacing: v(t) }}>Letter spacing</span>;
      return /radius/.test(t.path)
        ? <span className="ds-tk-radius" style={{ borderRadius: v(t) }} />
        : <span className="ds-tk-bar" style={{ width: v(t) }} />;
    case 'typography':
      return <span style={{ font: v(t), letterSpacing: `var(${t.cssVar}-letter-spacing)` }}>Ag Datum</span>;
    case 'fontFamily':
      return <span style={{ fontFamily: v(t) }}>Ag Datum</span>;
    case 'fontWeight':
      return <span style={{ fontWeight: v(t) as CSSProperties['fontWeight'] }}>Ag Datum</span>;
    default:
      return null;
  }
}

const describe = (t: ExplorerToken, inputs: Choice) => t.dependsOn.map((a) => `${a} ${inputs[a]}`).join(', ');

function Value({ t, at }: { t: ExplorerToken; at: number }) {
  const value = t.values[t.values.length === 1 ? 0 : at]!;
  const main = (
    <>
      <span className="ds-mono">{value.value}</span>
      {value.hex && <span className="ds-muted ds-mono"> {value.hex}</span>}
    </>
  );
  if (t.values.length === 1) return main;
  const groups = new Map<string, Set<string>>();
  t.values.forEach((val, i) => {
    const key = `${val.value}${val.chain.length ? ` (${val.chain[0]})` : ''}`;
    groups.set(key, (groups.get(key) ?? new Set()).add(describe(t, data.permutations[i]!.inputs)));
  });
  return (
    <details className="ds-tk-all">
      <summary>{main}</summary>
      <ul>
        {[...groups].map(([val, where]) => (
          <li key={val}><span className="ds-muted">{[...where].join('; ')}:</span> <span className="ds-mono">{val}</span></li>
        ))}
      </ul>
    </details>
  );
}

function Contrast({ t, at }: { t: ExplorerToken; at: number }) {
  if (!t.contrast) return null;
  return (
    <ul className="ds-tk-contrast">
      {t.contrast.map((c) => {
        const ratio = c.ratio[at]!;
        const worst = Math.min(...c.ratio);
        const ok = ratio + 1e-9 >= c.min;
        return (
          <li key={c.against} className={ok ? 'ds-ok' : 'ds-bad'} title={`Lowest in any permutation: ${worst}:1. APCA is shown for information only; the gate is WCAG 2.2.`}>
            {ok ? 'Pass' : 'Fail'} {ratio}:1 <span className="ds-muted">(min {c.min}) on {c.against}, APCA Lc {c.apca[at]}</span>
          </li>
        );
      })}
    </ul>
  );
}

function TierTable({ tier, title, about, open, tokens, choice, at }: { tier: Tier; title: string; about: string; open: boolean; tokens: ExplorerToken[]; choice: Choice; at: number }) {
  if (tokens.length === 0) return null;
  const provisional = tokens.some((t) => t.provisional);
  return (
    <details className="ds-tk-tier" open={open}>
      <summary>
        <h3>{title}</h3> <span className="ds-muted">{tokens.length} tokens</span>
        {provisional && <span className="ds-pill" data-status="in_progress">Provisional</span>}
      </summary>
      <p className="ds-muted">{about}</p>
      <div className="ds-tk-scroll">
        <table className="ds-tk-table" data-tier={tier}>
          <thead>
            <tr><th>Token</th><th>Preview</th><th>Value</th><th>Alias chain</th><th>Varies by</th><th>Contrast</th></tr>
          </thead>
          <tbody>
            {tokens.map((t) => {
              const chain = t.values[t.values.length === 1 ? 0 : at]!.chain;
              return (
                <tr key={t.path}>
                  <td>
                    <div className="ds-mono ds-tk-path">{t.path}</div><div className="ds-muted ds-mono">{t.cssVar}</div>
                    {t.deprecated && <div className="ds-tk-deprecated"><span className="ds-pill" data-status="blocked">Deprecated</span> {t.deprecated.replacement ? <>use <span className="ds-mono">{t.deprecated.replacement}</span>: </> : ''}{t.deprecated.reason}</div>}
                  </td>
                  <td className="ds-tk-stage" {...attrs(choice)}><Preview t={t} /></td>
                  <td><Value t={t} at={at} /></td>
                  <td className="ds-mono ds-tk-chain">{chain.length ? chain.map((c) => <div key={c}>{'→'} {c}</div>) : <span className="ds-muted">literal</span>}</td>
                  <td>{t.dependsOn.length ? t.dependsOn.map((a) => <span key={a} className="ds-pill">{a}</span>) : <span className="ds-muted">none</span>}</td>
                  <td><Contrast t={t} at={at} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function TokenExplorer(): ReactNode {
  const [choice, set] = useChoice();
  const [query, setQuery] = useState('');
  const at = Math.max(0, data.permutations.findIndex((p) => Object.entries(choice).every(([k, c]) => p.inputs[k] === c)));
  const match = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return () => true;
    return (t: ExplorerToken) => t.path.includes(q) || t.cssVar.includes(q) || t.values.some((val) => val.value.toLowerCase().includes(q) || val.hex?.includes(q));
  }, [query]);
  return (
    <div className="sb-unstyled ds-status ds-tokens">
      <Toolbar choice={choice} set={set} query={query} setQuery={setQuery} />
      <h2>Color scales</h2>
      <p className="ds-muted">Generated from <span className="ds-mono">tokens/primitives/palette.scales.json</span>. Hex values are the sRGB fallback; the CSS uses OKLCH.</p>
      <Scales choice={choice} />
      <h2>Tokens by tier</h2>
      <p className="ds-muted">
        Previews render with the built CSS under the axes chosen above, so they show exactly what a component gets. Contrast is the WCAG 2.2 ratio the build enforces; APCA Lc is for information only.
      </p>
      {TIERS.map((t) => (
        <TierTable key={t.tier} {...t} tokens={data.tokens.filter((tok) => tok.tier === t.tier && match(tok))} choice={choice} at={at} />
      ))}
    </div>
  );
}
