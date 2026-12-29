// Display-only blocks for Governance / Contributing, Code of conduct, Naming, and Repo map, and for Decisions
// (ADR 044). Data comes from storybook/.generated/governance.json, written by ds progress from CONTRIBUTING.md,
// CODE_OF_CONDUCT.md, the Rules sections of tokens/AGENTS.md and specs/AGENTS.md, AGENTS.md's Source of truth
// table, docs/decisions/, and docs/proposals/. Each rule has one home; these pages only show it.

import { useMemo, useState } from 'react';
import { Markdown } from '@storybook/addon-docs/blocks';
import type { GovernanceData, RepoMapRow } from '../../cli/src/lib/governance.ts';
import raw from '../.generated/governance.json';
import nav from '../.generated/navigation.json';
import './status.css';
import './analysis.css';
import './manifest.css';

const data = raw as unknown as GovernanceData;

/** A file in the repository on main. */
const repoHref = (file: string) => `${data.repoUrl}/blob/main/${file}`;

/** Each component's docs page id, from the Storybook navigation data. */
const docsIds = new Map(nav.categories.flatMap((c) => c.components.map((s) => [s.name, `${s.storyTitle.toLowerCase().replace(/\//g, '-')}`] as const)));
// Links work from the docs iframe: target the top window, which shares the iframe's folder.
const docsHref = (id: string) => `./?path=/docs/${id}--docs`;

/** A Markdown file without its title, which the page already has. */
const body = (markdown: string) => markdown.replace(/^# .*\n+/, '');

function Source({ file }: { file: string }) {
  return <p className="ds-muted">Shown from <a href={repoHref(file)} target="_top"><code>{file}</code></a>; edit it there.</p>;
}

export function Contributing() {
  return (
    <div className="ds-status ds-dm-body">
      <Source file="CONTRIBUTING.md" />
      <Markdown>{body(data.contributing)}</Markdown>
    </div>
  );
}

export function CodeOfConduct() {
  return (
    <div className="ds-status ds-dm-body">
      <Source file="CODE_OF_CONDUCT.md" />
      <Markdown>{body(data.conduct)}</Markdown>
    </div>
  );
}

export function Naming() {
  return (
    <div className="ds-status ds-dm-body">
      {data.naming.map((n) => (
        <section key={n.file}>
          <h2>{n.title}</h2>
          <Source file={n.file} />
          <Markdown>{n.rules}</Markdown>
        </section>
      ))}
    </div>
  );
}

const KIND_ORDER = ['source', 'generated', 'tooling'];
const kindOf = (r: RepoMapRow) => (KIND_ORDER.includes(r.kind) ? r.kind : r.kind.startsWith('source') ? 'source' : 'written by a command');
const KIND_TITLE: Record<string, string> = {
  source: 'Sources: where changes are authored',
  generated: 'Generated: rebuilt by ds, never edited by hand',
  tooling: 'Tooling: the CLI, generators, hooks, and apps that build the rest',
  'written by a command': 'Written by a command or a workflow',
};

export function RepoMap() {
  const groups = [...KIND_ORDER, 'written by a command'].map((k) => ({ kind: k, rows: data.repoMap.filter((r) => kindOf(r) === k) })).filter((g) => g.rows.length);
  return (
    <div className="ds-status ds-an">
      <Source file="AGENTS.md" />
      {groups.map((g) => (
        <section key={g.kind}>
          <h2>{KIND_TITLE[g.kind]} ({g.rows.length})</h2>
          <div className="ds-an-scroll" tabIndex={0} role="region" aria-label={KIND_TITLE[g.kind]}>
            <table className="ds-an-table">
              <thead><tr><th scope="col">Path</th><th scope="col">Kind</th><th scope="col">What it holds</th></tr></thead>
              <tbody>
                {g.rows.map((r) => (
                  <tr key={r.path}>
                    <th scope="row"><Markdown>{r.path}</Markdown></th>
                    <td><Markdown>{r.kind}</Markdown></td>
                    <td><Markdown>{r.holds}</Markdown></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}

export function Decisions() {
  const statuses = useMemo(() => [...new Set(data.decisions.map((d) => d.status))].sort(), []);
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const rows = data.decisions.filter((d) => (status === 'all' || d.status === status) && `${d.number} ${d.title}`.toLowerCase().includes(query.trim().toLowerCase())).reverse();
  return (
    <div className="ds-status ds-an">
      <div className="ds-an-controls">
        <label><span>Search</span><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="tokens" /></label>
        <label>
          <span>Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All</option>
            {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <p className="ds-muted" aria-live="polite">{rows.length} of {data.decisions.length}</p>
      </div>
      <div className="ds-an-scroll" tabIndex={0} role="region" aria-label="Decisions">
        <table className="ds-an-table">
          <thead><tr><th scope="col">ADR</th><th scope="col">Decision</th><th scope="col">Status</th><th scope="col">Date</th><th scope="col">Components</th></tr></thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.number}>
                <td>{d.number}</td>
                <th scope="row"><a href={repoHref(d.file)} target="_top">{d.title}</a></th>
                <td>{d.status}</td>
                <td>{d.date}</td>
                <td>
                  {d.components.length
                    ? d.components.map((c, i) => <span key={c}>{i > 0 && ', '}{docsIds.has(c) ? <a href={docsHref(docsIds.get(c)!)} target="_top">{c}</a> : c}</span>)
                    : <span className="ds-muted">none</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>Proposals</h2>
      <p>A change of shape starts as a proposal in <code>docs/proposals/</code>, which the owner decides; an accepted one is built with an ADR (Governance / Contributing).</p>
      <div className="ds-an-scroll" tabIndex={0} role="region" aria-label="Proposals">
        <table className="ds-an-table">
          <thead><tr><th scope="col">Proposal</th><th scope="col">Status</th><th scope="col">Decided</th></tr></thead>
          <tbody>
            {[...data.proposals].reverse().map((p) => (
              <tr key={p.file}>
                <th scope="row"><a href={repoHref(p.file)} target="_top">{p.title}</a></th>
                <td>{p.status}</td>
                <td>{p.detail || <span className="ds-muted">not yet</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
