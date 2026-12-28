// Architecture / Dependencies and Architecture / Styling (m7-analysis, ADR 036). Both draw the dependencies
// section of storybook/.generated/analysis.json, which ds analyze builds from the specs, their resolved tables,
// the token data, and the references in tokens/. A blast radius runs blastRadius from cli/src/lib/dependencies.ts
// in the browser, the code the CLI tests. Nothing here is a source of truth; to change what these pages show,
// change a spec or a token.

import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { blastRadius } from '../../cli/src/lib/dependencies.ts';
import type { Blast, BlastPick, ComponentEntry, TokenEntry } from '../../cli/src/lib/dependencies.ts';
import type { AnalysisData } from '../../cli/src/lib/analysis.ts';
import raw from '../.generated/analysis.json';
import './status.css';
import './analysis.css';

const data = raw as unknown as AnalysisData;
const { components, tokens } = data.dependencies;
const byName = new Map(components.map((c) => [c.name, c]));
const byPath = new Map(tokens.map((t) => [t.path, t]));
const titleOf = (name: string) => byName.get(name)?.title ?? name;

const TIERS: Record<TokenEntry['tier'], string> = { primitive: 'Primitive', brand: 'Brand slot', semantic: 'Semantic', shared: 'Shared' };
const BINDABLE = new Set<TokenEntry['tier']>(['semantic', 'shared']);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const Code = ({ children }: { children: ReactNode }) => <code className="ds-mono">{children}</code>;

function Tier({ t }: { t: TokenEntry | undefined }) {
  if (!t) return <span className="ds-pill">Unknown</span>;
  return <span className="ds-pill" data-tier={t.tier}>{TIERS[t.tier]}{t.provisional ? ', provisional' : ''}</span>;
}

/** A token and what it references, down to literals, as nested lists. Depth is small: binding, semantic, brand, primitive. */
function RefTree({ path, seen = new Set<string>() }: { path: string; seen?: Set<string> }) {
  const t = byPath.get(path);
  if (!t?.refs.length || seen.has(path)) return null;
  const next = new Set([...seen, path]);
  return (
    <ul className="ds-an-tree">
      {t.refs.map((r) => (
        <li key={r}><Code>{r}</Code> <span className="ds-muted">{TIERS[byPath.get(r)?.tier ?? 'primitive']}</span><RefTree path={r} seen={next} /></li>
      ))}
    </ul>
  );
}

function Scroll({ label, children }: { label: string; children: ReactNode }) {
  return <div className="ds-an-scroll" role="region" aria-label={label} tabIndex={0}>{children}</div>;
}

// ---------------------------------------------------------------------------------------------------------
// Dependencies

function Side({ title, empty, children }: { title: string; empty: string; children: ReactNode[] }) {
  return (
    <section className="ds-card ds-an-side" aria-label={title}>
      <h3>{title}</h3>
      {children.length ? <ul className="ds-list">{children}</ul> : <p className="ds-muted">{empty}</p>}
    </section>
  );
}

function ComponentMap({ c }: { c: ComponentEntry }) {
  const tokenCount = new Set(c.bindings.flatMap((b) => b.tokens.map((t) => t.token))).size;
  return (
    <div className="ds-an-map">
      <Side title="Depends on" empty="Nothing but tokens.">
        {[
          ...c.places.map((p) => <li key={`c-${p.component}`}><strong>{titleOf(p.component)}</strong> <span className="ds-muted">placed as {p.parts.join(', ')}</span></li>),
          ...c.glyphs.map((g) => <li key={`g-${g}`}>Glyph <Code>{g}</Code> <span className="ds-muted">always passed</span></li>),
          ...c.iconProps.map((p) => <li key={`p-${p}`}>Any glyph <span className="ds-muted">through its {p} prop</span></li>),
          <li key="tokens">{plural(tokenCount, 'token')} <span className="ds-muted">bound in {plural(c.rowTokens.length, 'resolved row')}, listed below</span></li>,
        ]}
      </Side>
      <section className="ds-card ds-an-center" aria-label={`${c.title}, the component shown`}>
        <p className="ds-kicker">{c.category} · {c.status}</p>
        <h3 className="ds-big">{c.title}</h3>
        <p className="ds-muted"><Code>{c.spec}</Code></p>
      </section>
      <Side title="Depended on by" empty="No component places it yet.">
        {c.placedBy.map((p) => <li key={p.component}><strong>{titleOf(p.component)}</strong> <span className="ds-muted">as {p.parts.join(', ')}</span></li>)}
      </Side>
    </div>
  );
}

function BindingTable({ c }: { c: ComponentEntry }) {
  return (
    <Scroll label={`Tokens ${c.title} binds`}>
      <table className="ds-an-table">
        <thead><tr><th scope="col">Part</th><th scope="col">Property</th><th scope="col">Token</th><th scope="col">Tier</th><th scope="col">Rows</th><th scope="col">References</th></tr></thead>
        <tbody>
          {c.bindings.flatMap((b) => b.tokens.map((t, i) => (
            <tr key={`${b.part}.${b.property}.${t.token}`}>
              {i === 0 ? <th scope="row" rowSpan={b.tokens.length}>{b.part}</th> : null}
              {i === 0 ? <td rowSpan={b.tokens.length}>{b.property}</td> : null}
              <td><Code>{t.token}</Code>{t.inherited ? <span className="ds-muted"> from {t.inherited}</span> : null}</td>
              <td><Tier t={byPath.get(t.token)} /></td>
              <td className="ds-an-num">{t.rows} of {c.rowTokens.length}</td>
              <td>{byPath.get(t.token)?.refs.length ? <details><summary>{plural(byPath.get(t.token)!.refs.length, 'reference')}</summary><RefTree path={t.token} /></details> : <span className="ds-muted">A literal</span>}</td>
            </tr>
          )))}
        </tbody>
      </table>
    </Scroll>
  );
}

function BlastResult({ blast, what }: { blast: Blast; what: ReactNode }) {
  return (
    <section className="ds-card ds-an-blast" aria-live="polite">
      <h3>A change to {what}</h3>
      <div className="ds-an-cols">
        <div>
          <h4>Components</h4>
          {blast.components.length ? (
            <ul className="ds-list">
              {blast.components.map((c) => (
                <li key={c.name}>
                  <strong>{titleOf(c.name)}</strong>{' '}
                  <span className="ds-muted">
                    {c.via === 'places' ? `through the ${titleOf(c.through!)} it places` : c.via === 'picked' ? `every row (${c.total})` : `${c.rows} of ${c.total} rows`}
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="ds-muted">None: no component binds it, directly or through a token that references it.</p>}
        </div>
        <div>
          <h4>Tokens whose value changes</h4>
          {blast.tokens.length ? (
            <details><summary>{plural(blast.tokens.length, 'token')}</summary><ul className="ds-list ds-an-compact">{blast.tokens.map((t) => <li key={t}><Code>{t}</Code></li>)}</ul></details>
          ) : <p className="ds-muted">None.</p>}
        </div>
        <div>
          <h4>Generated files rewritten</h4>
          {blast.outputs.length ? (
            <details><summary>{plural(blast.outputs.length, 'file')}</summary><ul className="ds-list ds-an-compact">{blast.outputs.map((f) => <li key={f}><Code>{f}</Code></li>)}</ul></details>
          ) : <p className="ds-muted">None.</p>}
        </div>
      </div>
    </section>
  );
}

export function BlastPicker() {
  const [value, setValue] = useState('');
  const pick: BlastPick | null = value.startsWith('c:') ? { component: value.slice(2) } : value.startsWith('t:') ? { token: value.slice(2) } : null;
  const blast = useMemo(() => (pick ? blastRadius(data.dependencies, pick, data.outputs) : null), [value]);
  const groups = (['semantic', 'shared', 'brand', 'primitive'] as const).map((tier) => ({ tier, list: tokens.filter((t) => t.tier === tier) }));
  return (
    <div>
      <div className="ds-an-controls">
        <label>
          <span>Change</span>
          <select value={value} onChange={(e) => setValue(e.target.value)}>
            <option value="">Pick a component or a token</option>
            <optgroup label="Components">{components.map((c) => <option key={c.name} value={`c:${c.name}`}>{c.title}</option>)}</optgroup>
            {groups.map((g) => <optgroup key={g.tier} label={`${TIERS[g.tier]} tokens`}>{g.list.map((t) => <option key={t.path} value={`t:${t.path}`}>{t.path}</option>)}</optgroup>)}
          </select>
        </label>
      </div>
      {blast && pick && <BlastResult blast={blast} what={'component' in pick ? titleOf(pick.component) : <Code>{pick.token}</Code>} />}
    </div>
  );
}

export function Dependencies() {
  const [name, setName] = useState(components[0]?.name ?? '');
  const c = byName.get(name);
  if (!c) return <p>No component specs yet.</p>;
  return (
    <div className="ds-status ds-an">
      <div className="ds-an-controls">
        <label>
          <span>Component</span>
          <select value={name} onChange={(e) => setName(e.target.value)}>
            {components.map((x) => <option key={x.name} value={x.name}>{x.title}</option>)}
          </select>
        </label>
      </div>
      <h2>What {c.title} connects to</h2>
      <ComponentMap c={c} />
      <h2>Tokens it binds</h2>
      <p className="ds-muted">Each part property, the token its resolved rows bind there, and what that token references, down to a literal. A token that differs by brand, theme, or density lists the references of every context.</p>
      <BindingTable c={c} />
      <h2>Generated from it</h2>
      <ul className="ds-list ds-an-compact">{c.outputs.map((f) => <li key={f}><Code>{f}</Code></li>)}</ul>
      <h2>Blast radius</h2>
      <p className="ds-muted">Pick a component or a token to see every component, resolved row, and generated file a change to it reaches. A token reaches the tokens that reference it and the rows that bind any of them; a component reaches every component that places it.</p>
      <BlastPicker />
      <p className="ds-footnote">Built by ds analyze from the specs, packages/specs/, packages/tokens/explorer.json, and the references in tokens/. It rebuilds on each ds sync.</p>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Styling

function ComponentStyling({ c }: { c: ComponentEntry }) {
  return (
    <details className="ds-details" open>
      <summary><strong>{c.title}</strong><span className="ds-muted">{plural(c.bindings.length, 'part property', 'part properties')}</span></summary>
      <div>
        <Scroll label={`${c.title} bindings by property and tier`}>
          <table className="ds-an-table">
            <thead><tr><th scope="col">Part</th><th scope="col">Property</th><th scope="col">Token</th><th scope="col">Tier</th><th scope="col">Set in</th><th scope="col">Rows</th></tr></thead>
            <tbody>
              {c.bindings.flatMap((b) => b.tokens.map((t, i) => (
                <tr key={`${b.part}.${b.property}.${t.token}`}>
                  {i === 0 ? <th scope="row" rowSpan={b.tokens.length}>{b.part}</th> : null}
                  {i === 0 ? <td rowSpan={b.tokens.length}>{b.property}</td> : null}
                  <td><Code>{t.token}</Code></td>
                  <td><Tier t={byPath.get(t.token)} /></td>
                  <td>{t.inherited ? `inherited from ${t.inherited}` : t.layers.join(', ')}</td>
                  <td className="ds-an-num">{t.rows} of {c.rowTokens.length}</td>
                </tr>
              )))}
            </tbody>
          </table>
        </Scroll>
      </div>
    </details>
  );
}

type Filter = 'all' | 'bound' | 'unbound';

function TokenIndex() {
  const [filter, setFilter] = useState<Filter>('all');
  const bindable = tokens.filter((t) => BINDABLE.has(t.tier));
  const shown = bindable.filter((t) => (filter === 'all' ? true : filter === 'bound' ? t.usedBy.length > 0 : t.usedBy.length === 0));
  return (
    <>
      <div className="ds-an-controls">
        <label>
          <span>Show</span>
          <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
            <option value="all">Every semantic and shared token ({bindable.length})</option>
            <option value="bound">Bound by a component ({bindable.filter((t) => t.usedBy.length).length})</option>
            <option value="unbound">Bound by no component ({bindable.filter((t) => !t.usedBy.length).length})</option>
          </select>
        </label>
      </div>
      <Scroll label="Each token and the components that bind it">
        <table className="ds-an-table">
          <thead><tr><th scope="col">Token</th><th scope="col">Tier</th><th scope="col">Bound by</th><th scope="col">Referenced by</th></tr></thead>
          <tbody>
            {shown.map((t) => (
              <tr key={t.path}>
                <th scope="row"><Code>{t.path}</Code></th>
                <td><Tier t={t} /></td>
                <td>{t.usedBy.length ? <ul className="ds-list ds-an-compact">{t.usedBy.map((u) => <li key={`${u.component}.${u.part}.${u.property}`}>{titleOf(u.component)} <span className="ds-muted">{u.part} {u.property}, {plural(u.rows, 'row')}</span></li>)}</ul> : <span className="ds-muted">No component</span>}</td>
                <td>{t.referencedBy.length ? t.referencedBy.map((r, i) => <span key={r}>{i ? ', ' : ''}<Code>{r}</Code></span>) : <span className="ds-muted">None</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
    </>
  );
}

export function Styling() {
  const bindable = tokens.filter((t) => BINDABLE.has(t.tier));
  const bound = bindable.filter((t) => t.usedBy.length);
  const loose = bindable.filter((t) => !t.usedBy.length && !t.referencedBy.length);
  const shared = [...new Set(tokens.filter((t) => t.tier === 'shared').map((t) => t.path.split('.')[0]!))].map((group) => {
    const members = tokens.filter((t) => t.tier === 'shared' && t.path.startsWith(`${group}.`));
    const users = new Set(members.flatMap((t) => t.usedBy.map((u) => u.component)));
    return { group, provisional: members.some((t) => t.provisional), users: [...users].sort() };
  });
  return (
    <div className="ds-status ds-an">
      <div className="ds-grid ds-an-stats">
        <div className="ds-card"><p className="ds-kicker">Semantic and shared tokens</p><p className="ds-big">{bindable.length}</p><p className="ds-muted">The tiers a component may bind.</p></div>
        <div className="ds-card"><p className="ds-kicker">Bound by a component</p><p className="ds-big">{bound.length}</p><p className="ds-muted">Across {plural(components.length, 'component')}.</p></div>
        <div className="ds-card"><p className="ds-kicker">Bound by nothing</p><p className="ds-big">{loose.length}</p><p className="ds-muted">No component binds them and no token references them. Storybook’s own pages may still use them.</p></div>
        {shared.map((s) => (
          <div className="ds-card" key={s.group}><p className="ds-kicker">Shared tier: {s.group}.*</p><p className="ds-big">{plural(s.users.length, 'component')}</p><p className="ds-muted">{s.users.map(titleOf).join(', ') || 'None'}{s.provisional ? '. Provisional until a second component binds it.' : '.'}</p></div>
        ))}
      </div>
      <h2>By component</h2>
      <p className="ds-muted">Each component’s bindings by part and property, the tier of each token, and the spec layer that sets it in its resolved rows.</p>
      {components.map((c) => <ComponentStyling key={c.name} c={c} />)}
      <h2>By token</h2>
      <p className="ds-muted">Every token a component may bind, the component parts that bind it, and the tokens that reference it. A token bound by no component may still be referenced by one that is.</p>
      <TokenIndex />
      <p className="ds-footnote">Built by ds analyze from the resolved tables in packages/specs/ and the token data in packages/tokens/. It rebuilds on each ds sync.</p>
    </div>
  );
}
