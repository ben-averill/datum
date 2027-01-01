// Display-only blocks for the Start Here and Project Status pages.
// Data comes from storybook/.generated/status.json, which `ds progress` builds from progress.yaml,
// logs/sessions/, and pipeline.yaml. Nothing here is a source of truth; to change what shows, edit progress.yaml.

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { StatusData } from '../../generators/progress/index.ts';
import raw from '../.generated/status.json';
import './status.css';

const data = raw as unknown as StatusData;
type Status = 'todo' | 'in_progress' | 'done' | 'blocked';
const STATUS: Record<Status, string> = { todo: 'To do', in_progress: 'In progress', done: 'Done', blocked: 'Blocked' };
const upper = (id: string) => id.toUpperCase();

// Links work from the docs iframe: target the top window, which shares the iframe's folder.
const docsHref = (id: string) => `./?path=/docs/${id}--docs`;

function Pill({ status }: { status: Status }) {
  return <span className="ds-pill" data-status={status}>{STATUS[status]}</span>;
}

function Bar({ label, percent, status, current, detail }: { label: ReactNode; percent: number; status: Status; current?: boolean; detail?: string }) {
  return (
    <div className="ds-bar">
      <span className={current ? 'ds-current' : undefined}>{label}</span>
      <div className="ds-track" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={`${typeof label === 'string' ? label : 'Progress'}: ${percent}%`} title={detail}>
        <div className="ds-fill" data-status={status} style={{ width: `${percent}%` }} />
      </div>
      <span className="ds-muted">{percent}%</span>
    </div>
  );
}

function Checks() {
  const c = data.checks;
  return (
    <div className="ds-card">
      <p className="ds-kicker">Checks</p>
      <p className={`ds-big ${c.ok ? 'ds-ok' : 'ds-bad'}`}>{c.ok ? 'Passing' : `${c.errors} failing`}</p>
      <p className="ds-muted">{c.errors} error(s), {c.warnings} warning(s) from {c.source}.</p>
      {c.issues.length > 0 && (
        <ul className="ds-list">
          {c.issues.slice(0, 8).map((i, n) => (
            <li key={n} className="ds-issue" data-severity={i.severity}>
              <span className="ds-mono">{i.file}{i.line ? `:${i.line}` : ''}</span> {i.field}: expected {i.expected}. Fix: {i.fix}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Sessions({ sessions, empty }: { sessions: StatusData['sessions']; empty: string }) {
  if (sessions.length === 0) return <p className="ds-muted">{empty}</p>;
  return (
    <ul className="ds-list">
      {sessions.map((s, i) => (
        <li key={`${s.date}-${i}`}>
          <strong>{s.date}</strong> <span className="ds-muted">{s.by}, {upper(s.milestone)}</span>
          <div>{s.summary}</div>
          {s.files && s.files.length > 0 && <div className="ds-muted ds-mono">{s.files.join(', ')}</div>}
        </li>
      ))}
    </ul>
  );
}

function Blockers() {
  if (data.blockers.length === 0) return <p className="ds-muted">No blockers.</p>;
  return (
    <ul className="ds-list">
      {data.blockers.map((b) => (
        <li key={b.id} className="ds-bad">{b.title} <span className="ds-muted">since {b.since}{b.owner ? `, owner ${b.owner}` : ''}</span></li>
      ))}
    </ul>
  );
}

const SECTIONS: Array<{ title: string; id?: string; when: string }> = [
  { title: 'Start Here', id: 'start-here', when: 'M1' },
  { title: 'Project Status', id: 'project-status', when: 'M1' },
  { title: 'Foundations', id: 'foundations-tokens', when: 'M2' },
  { title: 'Components', id: 'components-overview', when: 'M3' },
  { title: 'Architecture', when: 'M7' },
  { title: 'Decisions', when: 'M7' },
  { title: 'Releases', when: 'M7' },
  { title: 'Agents', when: 'M7' },
  { title: 'Governance', when: 'M7' },
  { title: 'Patterns', when: 'after Button and Icon' },
];

export function StartHere() {
  const { current, next } = data;
  const m = current.milestone;
  return (
    <div className="sb-unstyled ds-status">
      <div className="ds-grid">
        <div className="ds-card">
          <p className="ds-kicker">Phase</p>
          <p className="ds-big">{current.phase?.title ?? 'Unknown'}</p>
          {current.phase && <Pill status={current.phase.status} />}
        </div>
        <div className="ds-card">
          <p className="ds-kicker">Milestone</p>
          <p className="ds-big">{m ? `${upper(m.id)} ${m.title}` : 'Unknown'}</p>
          {m && <p className="ds-muted">{m.done} of {m.total} tasks done</p>}
        </div>
        <div className="ds-card">
          <p className="ds-kicker">Next task</p>
          {next ? (
            <>
              <p className="ds-big">{next.title}</p>
              <p className="ds-muted ds-mono">{next.id}{next.assignee ? `, assigned to ${next.assignee}` : ''}</p>
            </>
          ) : <p className="ds-muted">None set in progress.yaml.</p>}
        </div>
        <Checks />
      </div>

      <h2>Milestones</h2>
      {data.milestones.map((x) => (
        <Bar key={x.id} label={`${upper(x.id)} ${x.title}`} percent={x.percent} status={x.status} current={x.id === m?.id} detail={`${x.done} of ${x.total} tasks`} />
      ))}

      <h2>Blockers</h2>
      <Blockers />

      <h2>Recent agent activity</h2>
      <Sessions sessions={data.sessions.slice(0, 5)} empty="No sessions logged yet." />

      <h2>Sections</h2>
      <nav className="ds-sections" aria-label="Storybook sections">
        {SECTIONS.map((s) => (s.id
          ? <a key={s.title} href={docsHref(s.id)} target="_top">{s.title}</a>
          : <span key={s.title}>{s.title} <small>(arrives {s.when})</small></span>))}
      </nav>

      <p className="ds-footnote">Generated from progress.yaml, logs/sessions/, and pipeline.yaml at {new Date(data.generatedAt).toLocaleString()}. To change anything here, edit those files and run ds progress.</p>
    </div>
  );
}

const LAST_VISIT_KEY = 'datum:last-visit';

function SinceLastVisit() {
  const [since, setSince] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const previous = window.localStorage.getItem(LAST_VISIT_KEY);
    setSince(previous);
    window.localStorage.setItem(LAST_VISIT_KEY, new Date().toISOString().slice(0, 10));
  }, []);
  if (since === undefined) return null;
  const sessions = since ? data.sessions.filter((s) => s.date >= since) : data.sessions.slice(0, 3);
  const tasks = since ? data.timeline.filter((t) => (t.completed ?? '') >= since) : [];
  return (
    <div className="ds-card">
      <p className="ds-kicker">{since ? `Since your last visit (${since})` : 'First visit on this browser: latest sessions'}</p>
      {tasks.length > 0 && <p>{tasks.length} task(s) completed.</p>}
      <Sessions sessions={sessions} empty="Nothing new." />
      <p className="ds-muted">Next: {data.next ? `${data.next.title} (${data.next.id})` : 'not set'}. Checks: {data.checks.ok ? 'passing' : `${data.checks.errors} failing`}.</p>
    </div>
  );
}

export function ProjectStatus() {
  return (
    <div className="sb-unstyled ds-status">
      <SinceLastVisit />

      <h2>Phases</h2>
      {data.phases.map((p) => (
        <Bar key={p.id} label={p.title} percent={p.percent} status={p.status} current={p.id === data.current.phase?.id} detail={p.description} />
      ))}

      <h2>Milestones</h2>
      {data.milestones.map((m) => (
        <details key={m.id} className="ds-details" open={m.id === data.current.milestone?.id}>
          <summary>
            <span><strong>{upper(m.id)} {m.title}</strong> <span className="ds-muted">{m.done} of {m.total} tasks, {m.percent}%</span></span>
            <Pill status={m.status} />
          </summary>
          <div>
            {m.summary && <p>{m.summary}</p>}
            <ul className="ds-list">
              {m.tasks.map((t) => (
                <li key={t.id} className="ds-task">
                  <code>{t.id}</code>
                  <span>{t.title}{t.notes ? <span className="ds-muted"> ({t.notes})</span> : null}</span>
                  <span>
                    {t.status === 'done' ? <span className="ds-muted">{t.completed}, {t.by} </span> : t.assignee ? <span className="ds-muted">{t.assignee} </span> : null}
                    <Pill status={t.status} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </details>
      ))}

      <h2>Blockers</h2>
      <Blockers />

      <h2>Timeline</h2>
      {data.timeline.length === 0 ? <p className="ds-muted">Nothing completed yet.</p> : (
        <ul className="ds-list">
          {data.timeline.map((t) => (
            <li key={t.id} className="ds-task"><span>{t.completed}</span><span>{t.title}</span><span className="ds-muted">{t.by}</span></li>
          ))}
        </ul>
      )}

      <h2>All sessions</h2>
      <Sessions sessions={data.sessions} empty="No sessions logged yet." />
    </div>
  );
}
