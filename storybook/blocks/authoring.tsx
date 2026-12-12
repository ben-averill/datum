// Display-only block for Agents / Authoring log. Data comes from storybook/.generated/authoring.json,
// which `ds progress` builds from logs/authoring/ (written by `ds log import` from Claude Code
// transcripts). Nothing here is a source of truth.
//
// Each task is a timeline in active time (idle gaps over ten minutes cut out). Position carries the
// meaning: a lane per category of read, then writes, checks, reviews and agents, and the owner's
// messages. Color only repeats it, and a check's result also shows as a mark and a word.

import { useMemo, useState } from 'react';
import type { AuthoringData, TaskTimeline, TimelineEvent } from '../../cli/src/lib/authoring.ts';
import raw from '../.generated/authoring.json';
import './authoring.css';
import './status.css';

const data = raw as unknown as AuthoringData;

const clock = (ms: number | null) => {
  if (ms === null) return 'none';
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const minutes = (ms: number) => (ms < 60_000 ? `${Math.round(ms / 1000)} s` : `${Math.round(ms / 60_000)} min`);
const day = (iso: string) => iso.slice(0, 10);

interface Lane { id: string; label: string; match: (e: TimelineEvent) => boolean }

function lanesFor(task: TaskTimeline): Lane[] {
  const lanes: Lane[] = data.categories
    .filter((c) => task.events.some((e) => e.kind === 'read' && e.category === c.id))
    .map((c) => ({ id: `read-${c.id}`, label: c.label, match: (e) => e.kind === 'read' && e.category === c.id }));
  lanes.push({ id: 'write', label: 'Writes', match: (e) => e.kind === 'write' });
  lanes.push({ id: 'check', label: 'Checks', match: (e) => e.kind === 'check' });
  if (task.events.some((e) => e.kind === 'review' || e.kind === 'agent' || e.kind === 'figma')) {
    lanes.push({ id: 'agent', label: 'Reviews, agents, Figma', match: (e) => e.kind === 'review' || e.kind === 'agent' || e.kind === 'figma' });
  }
  lanes.push({ id: 'owner', label: 'Owner', match: (e) => e.kind === 'owner' });
  return lanes;
}

function describe(e: TimelineEvent): string {
  const at = clock(e.t);
  switch (e.kind) {
    case 'read': return `${at} read ${e.path ?? (e.category === 'web' ? 'the web' : e.category === 'outside' ? 'outside the repo' : 'the repo')}`;
    case 'write': return `${at} ${e.correction ? 'correction to' : 'wrote'} ${e.path}`;
    case 'check': return `${at} ${e.check} ${e.ok === true ? 'passed' : e.ok === false ? 'failed' : 'ran, result unknown'}`;
    case 'review': return `${at} review by ${e.check}`;
    case 'agent': return `${at} subagent`;
    case 'figma': return `${at} Figma call`;
    case 'owner': return `${at} owner message`;
  }
}

const W = 960;
const LABEL = 168;
const ROW = 22;
const TOP = 8;
const AXIS = 24;

function Mark({ e, x, y }: { e: TimelineEvent; x: number; y: number }) {
  const title = <title>{describe(e)}</title>;
  if (e.kind === 'read') return <circle className="ds-a-mark" data-kind="read" data-category={e.category} cx={x} cy={y} r={4}>{title}</circle>;
  if (e.kind === 'write') return <rect className="ds-a-mark" data-kind="write" data-correction={e.correction ? 'true' : undefined} x={x - 4} y={y - 4} width={8} height={8} rx={1}>{title}</rect>;
  if (e.kind === 'check') {
    const state = e.ok === true ? 'pass' : e.ok === false ? 'fail' : 'unknown';
    return (
      <g className="ds-a-mark" data-kind="check" data-state={state}>
        {title}
        <circle cx={x} cy={y} r={6} />
        {state === 'pass' && <path d={`M${x - 3} ${y} l2 2.5 l4 -5`} />}
        {state === 'fail' && <path d={`M${x - 2.5} ${y - 2.5} l5 5 M${x + 2.5} ${y - 2.5} l-5 5`} />}
      </g>
    );
  }
  if (e.kind === 'owner') return <path className="ds-a-mark" data-kind="owner" d={`M${x} ${y - 6} l6 6 l-6 6 l-6 -6 z`}>{title}</path>;
  return <path className="ds-a-mark" data-kind={e.kind} d={`M${x} ${y - 5} l5 9 h-10 z`}>{title}</path>;
}

function Timeline({ task }: { task: TaskTimeline }) {
  const lanes = lanesFor(task);
  const span = Math.max(task.activeMs, 60_000);
  const plot = W - LABEL - 16;
  const xOf = (t: number) => LABEL + (t / span) * plot;
  const height = TOP + lanes.length * ROW + AXIS;
  const step = [60_000, 120_000, 300_000, 600_000, 900_000, 1_800_000].find((s) => span / s <= 8) ?? 3_600_000;
  const ticks: number[] = [];
  for (let t = 0; t <= span; t += step) ticks.push(t);
  const summary = `${task.task ?? task.branch}: ${minutes(task.activeMs)} active, first write at ${clock(task.firstWriteMs)}, ${task.reads} reads, ${task.writes} writes, ${task.checks} checks with ${task.failedChecks} failed.`;
  return (
    <svg className="ds-a-timeline" viewBox={`0 0 ${W} ${height}`} role="img" aria-label={summary}>
      {lanes.map((lane, i) => {
        const y = TOP + i * ROW + ROW / 2;
        return (
          <g key={lane.id}>
            <line className="ds-a-lane" x1={LABEL} x2={W - 16} y1={y} y2={y} />
            <text className="ds-a-label" x={LABEL - 8} y={y} textAnchor="end" dominantBaseline="middle">{lane.label}</text>
            {task.events.filter(lane.match).map((e, j) => <Mark key={j} e={e} x={xOf(e.t)} y={y} />)}
          </g>
        );
      })}
      {task.firstWriteMs !== null && (
        <g>
          <line className="ds-a-first" x1={xOf(task.firstWriteMs)} x2={xOf(task.firstWriteMs)} y1={TOP} y2={TOP + lanes.length * ROW} />
        </g>
      )}
      {ticks.map((t) => (
        <text key={t} className="ds-a-tick" x={xOf(t)} y={height - 6} textAnchor="middle">{clock(t)}</text>
      ))}
    </svg>
  );
}

function Measures({ task }: { task: TaskTimeline }) {
  return (
    <p className="ds-muted">
      {day(task.start)} · {minutes(task.activeMs)} active · first write at {clock(task.firstWriteMs)} after {task.readsBeforeFirstWrite} reads ·{' '}
      {task.reads} reads ({task.repeatedReads} repeated) · {task.writes} writes ({task.corrections} corrections) · {task.checks} checks ({task.failedChecks} failed)
      {task.reviews > 0 ? ` · ${task.reviews} reviews` : ''}
    </p>
  );
}

function Legend() {
  const items: Array<[TimelineEvent, string]> = [
    [{ t: 0, kind: 'read', category: 'code' }, 'Read'],
    [{ t: 0, kind: 'write' }, 'Write'],
    [{ t: 0, kind: 'write', correction: true }, 'Correction'],
    [{ t: 0, kind: 'check', ok: true }, 'Check passed'],
    [{ t: 0, kind: 'check', ok: false }, 'Check failed'],
    [{ t: 0, kind: 'review' }, 'Review or agent'],
    [{ t: 0, kind: 'owner' }, 'Owner message'],
  ];
  return (
    <ul className="ds-a-legend" aria-label="Legend">
      {items.map(([e, label]) => (
        <li key={label}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><Mark e={e} x={8} y={8} /></svg>
          {label}
        </li>
      ))}
      <li><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><line className="ds-a-first" x1={8} x2={8} y1={0} y2={16} /></svg>First write</li>
    </ul>
  );
}

export function AuthoringLog() {
  const milestones = useMemo(() => [...new Set(data.tasks.map((t) => t.milestone ?? 'other'))], []);
  const [milestone, setMilestone] = useState(milestones.at(-1) ?? 'other');
  const tasks = data.tasks.filter((t) => (t.milestone ?? 'other') === milestone);
  if (data.tasks.length === 0) {
    return <div className="ds-status"><p className="ds-muted">No authoring log yet. Run <code>npm run ds -- log import</code>, then <code>npm run progress</code>.</p></div>;
  }
  return (
    <div className="ds-status ds-authoring">
      <div className="ds-a-filter" role="group" aria-label="Milestone">
        {milestones.map((m) => (
          <button key={m} type="button" aria-pressed={m === milestone} onClick={() => setMilestone(m)}>{m.toUpperCase()}</button>
        ))}
      </div>

      <h2>Tasks in {milestone.toUpperCase()}</h2>
      <div className="ds-a-scroll">
        <table className="ds-a-table">
          <thead>
            <tr>
              <th scope="col">Task</th>
              <th scope="col">Active</th>
              <th scope="col">First write</th>
              <th scope="col">Reads before it</th>
              <th scope="col">Reads (repeated)</th>
              <th scope="col">Writes (corrections)</th>
              <th scope="col">Checks (failed)</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((t) => (
              <tr key={t.branch}>
                <th scope="row"><a href={`#${t.branch.replace('/', '-')}`}>{t.task ?? t.branch}</a></th>
                <td>{minutes(t.activeMs)}</td>
                <td>{clock(t.firstWriteMs)}</td>
                <td>{t.readsBeforeFirstWrite}</td>
                <td>{t.reads} ({t.repeatedReads})</td>
                <td>{t.writes} ({t.corrections})</td>
                <td>{t.checks} ({t.failedChecks})</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Timelines</h2>
      <Legend />
      {tasks.map((t) => (
        <section key={t.branch} id={t.branch.replace('/', '-')} className="ds-a-task">
          <h3>{t.task ?? t.branch}{t.title ? `: ${t.title}` : ''}</h3>
          <Measures task={t} />
          <Timeline task={t} />
        </section>
      ))}
      <p className="ds-footnote">
        Active time leaves out gaps over {Math.round(data.idleMs / 60_000)} minutes, which are waits on the owner. A correction is a write to a file already
        written in the task after a check failed. Reads through the shell count. Hover a mark for what it was.
      </p>
    </div>
  );
}
