// Agents / Skills (ADR 040): each published skill, as an agent installs it. Display only: SKILL.md is written by
// hand in skills/, its references by ds generate. Shows the description an agent matches on, the references it
// ships, and the rendered instructions; links are repository paths, so they show as paths here.

import type { ReactNode } from 'react';
import { Markdown } from '@storybook/addon-docs/blocks';
import './status.css';
import './analysis.css';
import './manifest.css';

const files = import.meta.glob<string>('../../skills/*/SKILL.md', { eager: true, query: '?raw', import: 'default' });
const references = import.meta.glob<string>('../../skills/*/references/*', { eager: true, query: '?raw', import: 'default' });

const skills = Object.keys(files).sort().map((path) => {
  const name = path.split('/').at(-2)!;
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(files[path]!.replace(/\r\n/g, '\n'));
  const description = /^description: (.*)$/m.exec(m?.[1] ?? '')?.[1] ?? '';
  const refs = Object.keys(references).filter((r) => r.includes(`/skills/${name}/references/`) && !r.endsWith('GENERATED.md')).map((r) => ({ file: r.split('/').at(-1)!, size: new Blob([references[r]!]).size }));
  return { name, description, body: m?.[2] ?? files[path]!, refs };
});

const text = (n: ReactNode): string => (Array.isArray(n) ? n.map(text).join('') : typeof n === 'string' ? n : '');
const RepoLink = ({ href, children }: { href: string; children: ReactNode }) => (text(children) === href ? <code>{href}</code> : <span>{children} <code className="ds-muted">{href}</code></span>);
const Pre = ({ children }: { children: ReactNode }) => <pre tabIndex={0}>{children}</pre>;
const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;

export function SkillsSummary() {
  return (
    <ul className="ds-mf-summary">
      {skills.map((s) => <li key={s.name}><a href={`#${s.name}`}><code>{s.name}</code></a>: {s.description}</li>)}
    </ul>
  );
}

export function Skills() {
  if (!skills.length) return <p className="ds-muted">No skills yet: add skills/&lt;name&gt;/SKILL.md.</p>;
  return (
    <div className="ds-status ds-an">
      {skills.map((s) => (
        <section key={s.name} id={s.name} aria-labelledby={`${s.name}-title`}>
          <h2 id={`${s.name}-title`}><code>{s.name}</code></h2>
          <p>{s.description}</p>
          <p className="ds-muted">
            <code>skills/{s.name}/SKILL.md</code>, {kb(new Blob([s.body]).size)}. References ({kb(s.refs.reduce((n, r) => n + r.size, 0))}): {s.refs.map((r, i) => <span key={r.file}>{i ? ', ' : ''}<code>{r.file}</code></span>)}
          </p>
          <details className="ds-details ds-mf-raw">
            <summary><span>Instructions</span><span className="ds-muted">SKILL.md</span></summary>
            <div className="ds-dm-body">
              <Markdown options={{ overrides: { a: { component: RepoLink }, pre: { component: Pre }, h1: { component: 'h3' }, h2: { component: 'h4' }, h3: { component: 'h5' } } }}>{s.body}</Markdown>
            </div>
          </details>
        </section>
      ))}
    </div>
  );
}
