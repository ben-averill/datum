// Architecture / Releases (ADR 041): what is unreleased and the changelog. The Unreleased part is the release
// section of storybook/.generated/analysis.json, which ds analyze builds by comparing the API with the newest
// snapshot in releases/, the same code ds release runs. The changelog is CHANGELOG.md, which ds release writes.

import type { ReactNode } from 'react';
import { Markdown } from '@storybook/addon-docs/blocks';
import type { AnalysisData } from '../../cli/src/lib/analysis.ts';
import raw from '../.generated/analysis.json';
import './status.css';
import './analysis.css';
import './manifest.css';

const { release } = raw as unknown as AnalysisData;
const changelog = Object.values(import.meta.glob<string>('../../CHANGELOG.md', { eager: true, query: '?raw', import: 'default' }))[0];

const KINDS = [['breaking', 'Breaking'], ['removed', 'Removed'], ['deprecated', 'Deprecated'], ['added', 'Added'], ['changed', 'Changed']] as const;
const Code = ({ children }: { children: ReactNode }) => <code>{children}</code>;
/** Inline code in a change line, written with backticks. */
const line = (text: string) => text.split(/(`[^`]+`)/).map((part, i) => (part.startsWith('`') ? <Code key={i}>{part.slice(1, -1)}</Code> : part));
const Link = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;

export function Unreleased() {
  if (!release.released) {
    return <p>Not released yet: package.json is at <Code>{release.version}</Code>. The first <Code>ds release</Code> cuts <Code>{release.next}</Code>.</p>;
  }
  return (
    <div className="ds-status">
      <p>
        Released: <Code>{release.released}</Code>.{' '}
        {release.bump
          ? <>The API changes below need a <strong>{release.bump}</strong> release, <Code>{release.next}</Code>.</>
          : <>No API change since. Any other change to the outputs makes the next release a patch.</>}
      </p>
      {KINDS.map(([kind, title]) => {
        const items = release.changes.filter((c) => c.kind === kind);
        return items.length ? (
          <section key={kind} aria-labelledby={`unreleased-${kind}`}>
            <h3 id={`unreleased-${kind}`}>{title}</h3>
            <ul>{items.map((c) => <li key={c.text}>{line(c.text)}</li>)}</ul>
          </section>
        ) : null;
      })}
    </div>
  );
}

export function Changelog() {
  if (!changelog) return <p className="ds-muted">No CHANGELOG.md yet: ds release writes it with the first release.</p>;
  const body = changelog.replace(/^# Changelog\n[\s\S]*?(?=\n## )/, '');
  return (
    <div className="ds-status ds-dm-body">
      <Markdown options={{ overrides: { a: { component: Link }, h2: { component: 'h3' }, h3: { component: 'h4' } } }}>{body}</Markdown>
    </div>
  );
}
