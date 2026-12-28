// Architecture / Pipeline: the living pipeline diagram (ADR 035). It draws storybook/.generated/analysis.json,
// which ds analyze builds from pipeline.yaml (the layout, each stage's ds sync step, the change scenarios), and
// joins storybook/.generated/state.json, which each ds sync run writes, for the state overlay. A picked source
// file runs through changeReport from cli/src/lib/affected.ts, the code ds sync runs, so the page and the CLI
// cannot disagree. Nothing here is a source of truth; to change the diagram, edit pipeline.yaml.

import { createElement, useMemo, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { changeReport } from '../../cli/src/lib/affected.ts';
import { blastOfPaths } from '../../cli/src/lib/dependencies.ts';
import type { Blast } from '../../cli/src/lib/dependencies.ts';
import type { ChangeReport } from '../../cli/src/lib/affected.ts';
import type { Pipeline } from '../../cli/src/lib/pipeline.ts';
import type { AnalysisData, AnalyzedStage, RunState, ScenarioResult } from '../../cli/src/lib/analysis.ts';
import raw from '../.generated/analysis.json';
import icons from '../../packages/icons/icons.json';
import './status.css';
import './pipeline.css';

const data = raw as unknown as AnalysisData;
// state.json exists only once ds sync has run here, so it is globbed: an absent file is an empty record.
const stateFiles = import.meta.glob<RunState>('../.generated/state.json', { eager: true, import: 'default' });
const run: RunState = Object.values(stateFiles)[0] ?? { steps: {}, sources: {} };

const { stages, edges, layout, milestone } = data.pipeline;
const commandOf = new Map(data.pipeline.steps.map((s) => [s.step, s.command]));
const byId = new Map(stages.map((s) => [s.id, s]));
const pipeline: Pipeline = { version: 1, stages, edges };

type State = 'source' | 'working' | 'failing' | 'stale' | 'in-progress' | 'not-started' | 'unchecked';

const STATES: Record<Exclude<State, 'source'>, { label: string; icon: string; note: string }> = {
  working: { label: 'Working', icon: 'circle-check', note: 'its step passed on its last run, and no source upstream changed since' },
  failing: { label: 'Failing', icon: 'circle-exclamation-point', note: 'its step failed on its last run' },
  stale: { label: 'Stale', icon: 'triangle-exclamation-point', note: 'a source upstream changed after its step last ran' },
  'in-progress': { label: 'In progress', icon: 'loader-circle', note: 'planned, in the current milestone' },
  'not-started': { label: 'Not started', icon: 'minus', note: 'planned, in a later milestone' },
  unchecked: { label: 'Not checked here', icon: 'info', note: 'runs outside ds sync (the tests and Storybook’s build run in CI), or ds sync has not run here yet' },
};

const KINDS: Record<AnalyzedStage['kind'], string> = { source: 'Source', validator: 'Validator', generator: 'Generator', output: 'Output' };

function stateOf(s: AnalyzedStage): State {
  if (s.kind === 'source') return 'source';
  if (s.status === 'planned') return s.milestone === milestone ? 'in-progress' : 'not-started';
  const last = s.step ? run.steps[s.step] : undefined;
  if (!last) return 'unchecked';
  if (!last.ok) return 'failing';
  const changed = s.sources.map((id) => run.sources[id] ?? '').sort().at(-1) ?? '';
  return changed > last.at ? 'stale' : 'working';
}

const stateById = new Map(stages.map((s) => [s.id, stateOf(s)]));
const when = (iso: string) => new Date(iso).toLocaleString();

const camel = (attrs: Record<string, string>) => Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()), v]));
const glyphs = new Map(icons.icons.map((g) => [g.name, g.nodes as Array<[string, Record<string, string>]>]));

/** A Lucide glyph from the icon set, at x, y inside the diagram, or inline in text when x and y are left out. */
function Glyph({ name, x, y, size = 16 }: { name: string; x?: number; y?: number; size?: number }) {
  return (
    <svg x={x} y={y} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className="ds-pl-glyph">
      {(glyphs.get(name) ?? []).map(([tag, attrs], i) => createElement(tag, { key: i, ...camel(attrs) }))}
    </svg>
  );
}

function StateTag({ state }: { state: State }) {
  if (state === 'source') return <span className="ds-pl-tag">Source</span>;
  const s = STATES[state];
  return <span className="ds-pl-tag" data-state={state}><Glyph name={s.icon} size={14} />{s.label}</span>;
}

type Pick = { kind: 'none' } | { kind: 'scenario'; id: string } | { kind: 'file'; path: string };

const NODE = layout.node;
const at = new Map(layout.nodes.map((n) => [n.id, n]));

function edgePath(from: string, to: string) {
  const a = at.get(from)!, b = at.get(to)!;
  const x1 = a.x + NODE.width / 2, y1 = a.y + NODE.height, x2 = b.x + NODE.width / 2, y2 = b.y;
  const my = (y1 + y2) / 2;
  return `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2 - 6}`;
}

function Diagram({ lit, selected, onSelect }: { lit: Set<string> | null; selected: string | null; onSelect: (id: string) => void }) {
  const key = (id: string) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(id); }
  };
  return (
    <svg className="ds-pl-svg" viewBox={`0 0 ${layout.width} ${layout.height}`} width={layout.width} role="group" aria-label={`Pipeline diagram: ${stages.length} stages from top (sources) to bottom (outputs). Each stage is a button that shows its details below.`}>
      <defs>
        <marker id="ds-pl-arrow" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M0,0 L8,4 L0,8 z" className="ds-pl-arrowhead" />
        </marker>
        <marker id="ds-pl-arrow-lit" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M0,0 L8,4 L0,8 z" className="ds-pl-arrowhead" data-lit="true" />
        </marker>
      </defs>
      <g aria-hidden="true">
        {edges.map((e) => {
          const on = !lit || (lit.has(e.from) && lit.has(e.to));
          const hot = !!lit && on;
          return <path key={`${e.from}>${e.to}`} d={edgePath(e.from, e.to)} className="ds-pl-edge" data-dim={!on || undefined} data-lit={hot || undefined} markerEnd={`url(#ds-pl-arrow${hot ? '-lit' : ''})`} />;
        })}
      </g>
      {layout.nodes.map((n) => {
        const s = byId.get(n.id)!;
        const state = stateById.get(n.id)!;
        const dim = !!lit && !lit.has(n.id);
        const sub = s.status === 'planned' ? `planned · ${s.milestone}` : s.command ?? KINDS[s.kind].toLowerCase();
        const shown = n.lines.join(' ');
        // The name starts with the text on screen (WCAG 2.5.3), then the full title if it is cut, the kind, and the state.
        const label = `${shown} ${sub}.${shown !== s.title ? ` ${s.title}.` : ''} ${KINDS[s.kind]}. ${state === 'source' ? '' : `${STATES[state].label}. `}${lit ? (dim ? 'Not affected.' : 'Affected.') : ''}`.trim();
        return (
          <g key={n.id} role="button" tabIndex={0} aria-label={label} aria-pressed={selected === n.id} className="ds-pl-node" data-kind={s.kind} data-state={state} data-planned={s.status === 'planned' || undefined} data-dim={dim || undefined} data-lit={(!!lit && !dim) || undefined} data-selected={selected === n.id || undefined} onClick={() => onSelect(n.id)} onKeyDown={key(n.id)}>
            <rect x={n.x} y={n.y} width={NODE.width} height={NODE.height} rx={s.kind === 'source' ? NODE.height / 2 : s.kind === 'output' ? 2 : 8} className="ds-pl-box" />
            {/* One text element, its lines spaced apart, so the text reads as words (and matches the name). */}
            <text className="ds-pl-text">
              {n.lines.map((l, i) => (
                <tspan key={i} x={n.x + (s.kind === 'source' ? 18 : 10)} y={n.y + 20 + i * 16} className="ds-pl-title">{l}{' '}</tspan>
              ))}
              <tspan x={n.x + (s.kind === 'source' ? 18 : 10)} y={n.y + NODE.height - 8} className="ds-pl-sub">{sub}</tspan>
            </text>
            {state !== 'source' && <g className="ds-pl-state" data-state={state}><Glyph name={STATES[state].icon} x={n.x + NODE.width - 22} y={n.y + 6} /></g>}
          </g>
        );
      })}
    </svg>
  );
}

const names = (ids: string[]) => ids.map((id) => byId.get(id)!.title);

const componentTitle = new Map(data.dependencies.components.map((c) => [c.name, c.title]));

/** The components and tokens a change reaches (Architecture / Dependencies has the same, per token or component). */
function Reach({ blast }: { blast: Blast | null }) {
  if (!blast) return <p className="ds-muted">None: it names no token file or spec.</p>;
  return (
    <>
      {blast.components.length ? (
        <ul className="ds-list">
          {blast.components.map((c) => <li key={c.name}>{componentTitle.get(c.name) ?? c.name} <span className="ds-muted">{c.via === 'places' ? `through the ${componentTitle.get(c.through!) ?? c.through} it places` : c.via === 'picked' ? 'its spec' : `${c.rows} of ${c.total} rows`}</span></li>)}
        </ul>
      ) : <p className="ds-muted">No component.</p>}
      {blast.tokens.length > 0 && <p className="ds-muted">{blast.tokens.length} token{blast.tokens.length === 1 ? '' : 's'} defined or reached.</p>}
    </>
  );
}

function Report({ report, head, blast }: { report: ChangeReport; head: ReactNode; blast: Blast | null }) {
  return (
    <section className="ds-card ds-pl-report" aria-live="polite">
      {head}
      <div className="ds-pl-cols">
        <div>
          <h3>Runs on your machine</h3>
          {report.local.length ? (
            <ol className="ds-pl-steps">
              {report.local.map((l) => <li key={l.step}><code>{l.command}</code> <span className="ds-muted">for {l.because}</span></li>)}
            </ol>
          ) : <p className="ds-muted">Nothing: no ds sync step reads this path.</p>}
          <p className="ds-muted">ds sync runs these, in this order, after each save (npm run dev), each agent edit, and as the pre-commit check.</p>
        </div>
        <div>
          <h3>Runs in CI</h3>
          {report.ci.length ? <ul className="ds-list">{names(report.ci).map((t) => <li key={t}>{t}</li>)}</ul> : <p className="ds-muted">Nothing beyond the drift checks.</p>}
          {report.planned.length > 0 && (
            <>
              <h3>Once built</h3>
              <ul className="ds-list">{report.planned.map((id) => <li key={id}>{byId.get(id)!.title} <span className="ds-muted">({byId.get(id)!.milestone})</span></li>)}</ul>
            </>
          )}
        </div>
        <div>
          <h3>Files that change</h3>
          {report.files.length ? <ul className="ds-list">{report.files.map((f) => <li key={f}><code>{f}</code></li>)}</ul> : <p className="ds-muted">None.</p>}
        </div>
        <div>
          <h3>Components it changes</h3>
          <Reach blast={blast} />
        </div>
      </div>
    </section>
  );
}

function ScenarioHead({ s }: { s: ScenarioResult }) {
  return (
    <>
      <h2>{s.title}</h2>
      <p>{s.description}</p>
      <p><strong>Version bump:</strong> {s.bump} <span className="ds-muted">(a guide for this kind of change; ds release computes it for the changes made, ADR 041)</span></p>
      <p className="ds-muted">Example paths: {s.paths.map((p, i) => <span key={p}>{i ? ', ' : ''}<code>{p}</code></span>)}</p>
      {s.needs.length > 0 && (
        <p className="ds-pl-needs">Not built yet: {s.needs.map((n, i) => <span key={n.id}>{i ? '; ' : ''}{n.title} <span className="ds-muted">({n.id}, {n.status.replace('_', ' ')})</span></span>)}. Until then, the diagram shows what this change runs today.</p>
      )}
      {s.steps && s.steps.length > 0 && (
        <details className="ds-pl-playbook" open>
          <summary>Playbook: {s.steps.length} steps</summary>
          <ol className="ds-pl-steps">
            {s.steps.map((step, i) => {
              const task = step.needs ? s.needs.find((n) => n.id === step.needs) : undefined;
              return (
                <li key={i}>
                  {step.do}
                  {step.run && <> <code>{step.run}</code></>}
                  {step.note && <span className="ds-muted"> {step.note}</span>}
                  {step.needs && <span className="ds-pl-needs"> Not built yet: waits for {task?.title ?? step.needs} ({step.needs}).</span>}
                </li>
              );
            })}
          </ol>
          <p className="ds-muted">The same steps, for agents: <code>packages/docs/playbooks.md</code>.</p>
        </details>
      )}
    </>
  );
}

function StagePanel({ s }: { s: AnalyzedStage }) {
  const state = stateById.get(s.id)!;
  const last = s.step ? run.steps[s.step] : undefined;
  const from = edges.filter((e) => e.to === s.id).map((e) => byId.get(e.from)!.title);
  const to = edges.filter((e) => e.from === s.id).map((e) => byId.get(e.to)!.title);
  return (
    <section className="ds-card ds-pl-stage" aria-live="polite">
      <p className="ds-kicker">{KINDS[s.kind]} · {s.milestone} · {s.status}</p>
      <h2>{s.title} <StateTag state={state} /></h2>
      {s.description && <p>{s.description}</p>}
      <dl className="ds-pl-facts">
        {s.command && <><dt>Command</dt><dd><code>{s.command}</code></dd></>}
        {s.paths?.length ? <><dt>Paths</dt><dd>{s.paths.map((p, i) => <span key={p}>{i ? ', ' : ''}<code>{p}</code></span>)}</dd></> : null}
        <dt>State</dt>
        <dd>{state === 'source' ? 'A source: edit it, and ds sync runs what reads it.' : state === 'unchecked' && s.step ? `Not checked here: ${commandOf.get(s.step)} has not run on this machine since ds sync began recording.` : state === 'unchecked' ? 'Not checked here: it runs outside ds sync, in CI (npm run test-storybook, npm run build-storybook).' : `${STATES[state].label}: ${STATES[state].note}.`}{last && ` Last ${commandOf.get(s.step!)} run: ${last.ok ? 'passed' : 'failed'} at ${when(last.at)}.`}</dd>
        {from.length > 0 && <><dt>Reads from</dt><dd>{from.join(', ')}</dd></>}
        {to.length > 0 && <><dt>Feeds</dt><dd>{to.join(', ')}</dd></>}
      </dl>
    </section>
  );
}

function Legend() {
  return (
    <div className="ds-pl-legend">
      <ul className="ds-list" aria-label="States">
        {(Object.keys(STATES) as Array<keyof typeof STATES>).map((k) => <li key={k}><StateTag state={k} /></li>)}
      </ul>
      <p className="ds-muted">Shape shows the kind: sources are pills, validators and generators rounded boxes, outputs square boxes. A dashed outline is planned.</p>
    </div>
  );
}

function StageTable() {
  return (
    <details className="ds-pl-table">
      <summary>Every stage as a table</summary>
      <div className="ds-pl-scroll" role="region" aria-label="Every stage as a table" tabIndex={0}>
        <table>
          <thead><tr><th scope="col">Stage</th><th scope="col">Kind</th><th scope="col">State</th><th scope="col">Command</th><th scope="col">Reads from</th><th scope="col">Feeds</th></tr></thead>
          <tbody>
            {layout.nodes.map((n) => {
              const s = byId.get(n.id)!;
              return (
                <tr key={s.id}>
                  <th scope="row">{s.title}</th>
                  <td>{KINDS[s.kind]}{s.status === 'planned' ? ` (planned, ${s.milestone})` : ''}</td>
                  <td><StateTag state={stateById.get(s.id)!} /></td>
                  <td>{s.command ? <code>{s.command}</code> : null}</td>
                  <td>{edges.filter((e) => e.to === s.id).map((e) => byId.get(e.from)!.title).join(', ')}</td>
                  <td>{edges.filter((e) => e.from === s.id).map((e) => byId.get(e.to)!.title).join(', ')}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function PipelineDiagram() {
  const [pick, setPick] = useState<Pick>({ kind: 'none' });
  const [selected, setSelected] = useState<string | null>(null);
  const scenario = pick.kind === 'scenario' ? data.scenarios.find((s) => s.id === pick.id) ?? null : null;
  const fileReport = useMemo(() => (pick.kind === 'file' && pick.path ? changeReport(pipeline, [pick.path]) : null), [pick]);
  const report: ChangeReport | null = scenario ?? fileReport;
  const fileBlast = useMemo(() => (pick.kind === 'file' && pick.path ? blastOfPaths(data.dependencies, [pick.path], data.outputs) : null), [pick]);
  const lit = report ? new Set(report.stages) : null;
  const lastRun = Object.values(run.steps).map((r) => r!.at).sort().at(-1);
  const counts = stages.reduce<Record<string, number>>((m, s) => ({ ...m, [stateById.get(s.id)!]: (m[stateById.get(s.id)!] ?? 0) + 1 }), {});

  return (
    <div className="ds-status ds-pl">
      <div className="ds-pl-controls">
        <label>
          <span>Change scenario</span>
          <select value={pick.kind === 'scenario' ? pick.id : pick.kind} onChange={(e) => {
            const v = e.target.value;
            setPick(v === 'none' ? { kind: 'none' } : v === 'file' ? { kind: 'file', path: '' } : { kind: 'scenario', id: v });
          }}>
            <option value="none">None: show every stage</option>
            <optgroup label="From the change lifecycle playbook">
              {data.scenarios.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </optgroup>
            <option value="file">A source file you pick…</option>
          </select>
        </label>
        {pick.kind === 'file' && (
          <label>
            <span>Source file</span>
            <select value={pick.path} onChange={(e) => setPick({ kind: 'file', path: e.target.value })}>
              <option value="">Pick a file</option>
              {data.files.map((g) => (
                <optgroup key={g.group} label={g.group}>
                  {g.paths.map((p) => <option key={p} value={p}>{p}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
        )}
        <p className="ds-muted ds-pl-summary">
          {(['working', 'failing', 'stale', 'unchecked', 'in-progress', 'not-started'] as const).filter((k) => counts[k]).map((k) => `${counts[k]} ${STATES[k].label.toLowerCase()}`).join(', ')}.{' '}
          {lastRun ? `State as of the last ds sync here, ${when(lastRun)}.` : 'No ds sync has run here yet, so implemented stages show as not checked. Run npm run sync.'}
        </p>
      </div>
      <Legend />
      <div className="ds-pl-canvas">
        <Diagram lit={lit} selected={selected} onSelect={(id) => setSelected((cur) => (cur === id ? null : id))} />
      </div>
      {selected && <StagePanel s={byId.get(selected)!} />}
      {scenario && <Report report={scenario} blast={scenario.blast} head={<ScenarioHead s={scenario} />} />}
      {fileReport && pick.kind === 'file' && <Report report={fileReport} blast={fileBlast} head={<h2>A change to <code>{pick.path}</code></h2>} />}
      <StageTable />
      <p className="ds-footnote">Drawn from pipeline.yaml by ds analyze, with each stage’s state from the last ds sync run on this machine. To change the diagram, edit pipeline.yaml; it redraws on the next ds sync.</p>
    </div>
  );
}
