// Display-only docs page for a component (ADR 033). Each generated story file sets its Docs page to this block
// with the component's packages/docs/<name>.json, which ds generate writes from the spec, its resolved table,
// the token values, and the decision log. Nothing here is a source of truth: to change what shows, change the
// spec (or a token, or an ADR's Components line) and run npm run generate.

import { useMemo, useState } from 'react';
import { Controls, Primary, Stories } from '@storybook/addon-docs/blocks';
import type { DocsData, DocsToken, DocsDeprecation } from '../../generators/docs/types.ts';
import figmaConfig from '../../figma.config.json';
import './status.css';
import './tokens.css';
import './docs.css';

const PILL: Record<string, string> = { draft: 'todo', beta: 'in_progress', stable: 'done' };
const STATUS: Record<string, string> = { Accepted: 'done', Proposed: 'in_progress', Superseded: 'todo', Deprecated: 'todo' };
const links = (figmaConfig as { codeConnect?: { documentUrlSubstitutions?: Record<string, string> } }).codeConnect?.documentUrlSubstitutions ?? {};

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`ds-doc-${id}`}>
      <h2 id={`ds-doc-${id}`}>{title}</h2>
      {children}
    </section>
  );
}

const Code = ({ children }: { children: React.ReactNode }) => <code className="ds-mono">{children}</code>;

function Usage({ data }: { data: DocsData }) {
  const { do: dos, dont } = data.usage;
  if (!dos.length && !dont.length) return <p className="ds-muted">No usage guidance yet. It goes in the spec's usage field.</p>;
  return (
    <div className="ds-doc-usage">
      {dos.length > 0 && (
        <div className="ds-card" data-kind="do">
          <h3>Do</h3>
          <ul>{dos.map((u) => <li key={u}>{u}</li>)}</ul>
        </div>
      )}
      {dont.length > 0 && (
        <div className="ds-card" data-kind="dont">
          <h3>Don't</h3>
          <ul>{dont.map((u) => <li key={u}>{u}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

/** A table that scrolls sideways when the page is narrow; the scroller is a labelled region, so keys reach it. */
function Table({ label, head, rows }: { label: string; head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="ds-tk-scroll" role="region" aria-label={label} tabIndex={0}>
      <table className="ds-tk-table">
        <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/** A radio group in the token explorer's style, for one axis or one prop. */
function Choice({ legend, values, value, onChange }: { legend: string; values: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset className="ds-tk-axis">
      <legend>{legend}</legend>
      {values.map((v) => (
        <label key={v} className={v === value ? 'ds-tk-on' : undefined}>
          <input type="radio" name={`ds-doc-${legend}`} value={v} checked={v === value} onChange={() => onChange(v)} />
          {v}
        </label>
      ))}
    </fieldset>
  );
}

/** Each part property's token and value, for one row of the resolved table in one permutation. */
function ResolvedTokens({ data }: { data: DocsData }) {
  const defaults = Object.fromEntries(data.props.filter((p) => p.default !== undefined).map((p) => [p.name, p.default!]));
  const [props, setProps] = useState<Record<string, string>>(() => Object.fromEntries(data.dimensions.map((d) => [d.prop, defaults[d.prop] ?? d.values[0]!])));
  const [state, setState] = useState('rest');
  const [axes, setAxes] = useState<Record<string, string>>(() => Object.fromEntries(data.axes.map((a) => [a.name, a.default])));
  const states = useMemo(() => [...new Set(data.rows.map((r) => r.state))], [data]);
  const row = data.rows.find((r) => r.state === state && !r.container && Object.entries(props).every(([k, v]) => r.props[k] === v));
  const at = data.permutations.findIndex((p) => Object.entries(axes).every(([k, v]) => p[k] === v));
  const valueOf = (t: DocsToken | undefined) => (t ? (t.values.length === 1 ? t.values[0]! : t.values[at]!) : undefined);
  return (
    <>
      <div className="ds-tk-toolbar">
        {data.dimensions.map((d) => <Choice key={d.prop} legend={d.prop} values={d.values} value={props[d.prop]!} onChange={(v) => setProps((p) => ({ ...p, [d.prop]: v }))} />)}
        <Choice legend="state" values={states} value={state} onChange={setState} />
        {data.axes.map((a) => <Choice key={a.name} legend={a.name} values={a.contexts} value={axes[a.name]!} onChange={(v) => setAxes((x) => ({ ...x, [a.name]: v }))} />)}
      </div>
      {row ? (
        <Table
          label="Resolved tokens" head={['Part', 'Property', 'Token', 'Set by', 'Value']}
          rows={row.bindings.map((b) => {
            const v = valueOf(data.tokens[b.token]);
            return [
              <Code>{b.part}</Code>,
              b.property,
              <Code>{b.token}</Code>,
              b.inherited ? `inherited from ${b.inherited}` : b.from,
              v ? <span className="ds-doc-value">{v.hex && <span className="ds-tk-chip ds-doc-chip" style={{ background: v.hex }} aria-hidden="true" />}<span>{v.value}{v.hex ? ` (${v.hex})` : ''}</span></span> : '',
            ];
          })}
        />
      ) : <p className="ds-muted">No row for that combination.</p>}
    </>
  );
}

/** When a deprecation shipped (ADR 042). */
const since = (d: DocsDeprecation) => (d.since === 'unreleased' ? '(not yet released)' : `since ${d.since}`);

export function ComponentDocs({ data }: { data: DocsData }) {
  const a = data.accessibility;
  const figma = links[`<figma:component/${data.name}>`];
  return (
    <div className="sb-unstyled ds-status ds-tokens ds-docs">
      <header>
        <p className="ds-kicker">Components / {data.category.title}</p>
        <h1>{data.title} <span className="ds-pill" data-status={PILL[data.status] ?? 'todo'}>{data.status}</span></h1>
        <p>{data.description}</p>
        {data.deprecated && (
          <p className="ds-doc-deprecated" role="note">
            <strong>Deprecated</strong> {since(data.deprecated)}: {data.deprecated.reason}
            {data.deprecated.replacement ? <> Use <Code>{data.deprecated.replacement}</Code> instead.</> : ''} See the migration guide (Architecture / Migration).
          </p>
        )}
        <pre className="ds-doc-code"><code>{`${data.import}\n\n${data.example}`}</code></pre>
      </header>

      <div className="ds-doc-live">
        <Primary />
        <Controls />
      </div>

      <Section id="usage" title="Usage"><Usage data={data} /></Section>

      <Section id="anatomy" title="Anatomy">
        <Table label="Anatomy" head={['Part', 'What it is', 'Component', 'Shown when']} rows={data.anatomy.map((p) => [<Code>{p.part}</Code>, p.description, p.component ?? '', p.when ? <Code>{p.when}</Code> : 'always'])} />
      </Section>

      <Section id="props" title="Props">
        <Table
          label="Props" head={['Prop', 'Type', 'Default', 'Required', 'Description']}
          rows={data.props.map((p) => [<Code>{p.name}</Code>, <Code>{p.type}</Code>, p.default !== undefined ? <Code>{p.default}</Code> : '', p.required ? 'yes' : p.requiredWith ? <>with <Code>{p.requiredWith}</Code></> : '', <>{p.deprecated && <><strong>Deprecated</strong> {since(p.deprecated)}{p.deprecated.replacement ? <>, use <Code>{p.deprecated.replacement}</Code></> : ''}: {p.deprecated.reason} </>}{p.description}</>])}
        />
        {data.props.some((p) => p.deprecatedValues) && (
          <>
            <h3>Deprecated values</h3>
            <ul>{data.props.flatMap((p) => Object.entries(p.deprecatedValues ?? {}).map(([v, d]) => (
              <li key={`${p.name}.${v}`}><Code>{`${p.name}="${v}"`}</Code> {since(d)}{d.replacement ? <>, use <Code>{`${p.name}="${d.replacement}"`}</Code></> : ''}: {d.reason}</li>
            )))}</ul>
          </>
        )}
        {data.events.length > 0 && (
          <>
            <h3>Events</h3>
            <Table label="Events" head={['Event', 'Description', 'Not fired while']} rows={data.events.map((e) => [<Code>{e.name}</Code>, e.description, e.blockedBy.join(', ')])} />
          </>
        )}
      </Section>

      <Section id="states" title="States">
        <p>{data.states.length ? <>Besides rest: {data.states.join(', ')}. Where several apply, a later one wins, property by property. The Combinations story below shows each.</> : 'Rest only.'}</p>
      </Section>

      <Section id="tokens" title="Tokens">
        <p>Each layer sets bindings over the ones before it; a placeholder such as <Code>{'{size}'}</Code> takes the prop's value.</p>
        <Table label="Token layers" head={['Layer', 'Part', 'Property', 'Token']} rows={data.layers.flatMap((l) => l.bindings.map((b) => [l.title, <Code>{b.part}</Code>, b.property, <Code>{b.token}</Code>]))} />
        <h3>Resolved</h3>
        <p className="ds-muted">Pick a combination, a state, and a brand, theme, and density to see what each part property resolves to.</p>
        <ResolvedTokens data={data} />
      </Section>

      <Section id="accessibility" title="Accessibility">
        <ul className="ds-doc-list">
          <li>Pattern: {a.patternUrl ? <a href={a.patternUrl}>{a.pattern}</a> : a.pattern}. Role: <Code>{a.role}</Code>.{a.name && <> Accessible name: the <Code>{a.name}</Code> prop.</>}</li>
          {a.keyboard.map((k) => <li key={k.keys.join()}>{k.keys.join(' or ')}: <Code>{k.fires}</Code>.</li>)}
          {a.focus && <li>Focus: {a.focus.tabStop ? 'a tab stop' : 'not a tab stop'}{a.focus.disabled ? `; ${a.focus.disabled} while disabled` : ''}.</li>}
          {a.announced.map((s) => <li key={s.state}>{s.state} is announced with <Code>{s.attribute}</Code>.</li>)}
          {(a.contrast.text || a.contrast.nonText) && <li>Contrast: {[a.contrast.text && `text ${a.contrast.text}:1`, a.contrast.nonText && `non-text ${a.contrast.nonText}:1`].filter(Boolean).join(', ')}, checked for every row in every permutation by ds validate.</li>}
        </ul>
        <h3>Tested</h3>
        <p>npm run test-storybook runs every story in each of: {a.tests.modes.join('; ')}. In each it checks:</p>
        <ul className="ds-doc-list">{a.tests.checks.map((c) => <li key={c}>{c}</li>)}</ul>
        {a.tests.ci && <p><a href={a.tests.ci}>Latest results: CI on main</a></p>}
      </Section>

      <Section id="figma" title="Figma">
        {figma ? <p><a href={figma}>{data.title} in the Datum Figma file</a>. Dev Mode shows the React code for each instance through Code Connect.</p> : <p className="ds-muted">Not linked yet: ds figma sync writes the link after it builds the component in Figma.</p>}
      </Section>

      <Section id="decisions" title="Decisions">
        {data.decisions.length ? (
          <ul className="ds-doc-list">
            {data.decisions.map((d) => <li key={d.number}><a href={d.href}>ADR {d.number}: {d.title}</a> <span className="ds-pill" data-status={STATUS[d.status] ?? 'todo'}>{d.status}</span></li>)}
          </ul>
        ) : <p className="ds-muted">No decision names this component yet.</p>}
      </Section>

      <Section id="source" title="Source">
        <ul className="ds-doc-list">{data.source.map((s) => <li key={s.path}><a href={s.href}>{s.label}</a>: <Code>{s.path}</Code></li>)}</ul>
      </Section>

      <div className="ds-doc-live">
        <Stories includePrimary={false} title="Examples" />
      </div>
    </div>
  );
}
