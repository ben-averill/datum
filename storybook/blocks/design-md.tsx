// Agents / DESIGN.md (ADR 039): each brand's generated DESIGN.md, as an agent reads it. Display only: the files are
// written by ds generate. The front matter (the brand's values and component recipes) shows as YAML, and the body is
// rendered with Storybook's Markdown block; its links are repository paths, so they show as paths here.

import { useState } from 'react';
import type { ReactNode } from 'react';
import { Markdown } from '@storybook/addon-docs/blocks';
import './status.css';
import './analysis.css';
import './manifest.css';

const files = import.meta.glob<string>('../../packages/design/*/DESIGN.md', { eager: true, query: '?raw', import: 'default' });
const brands = Object.keys(files).map((path) => ({ brand: path.split('/').at(-2)!, text: files[path]! })).sort((a, b) => a.brand.localeCompare(b.brand));

function split(text: string) {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  return m ? { front: m[1]!, body: m[2]! } : { front: '', body: text };
}

const RepoLink = ({ href, children }: { href: string; children: ReactNode }) => <span>{children} <code className="ds-muted">{href.replace(/^(\.\.\/)+/, '')}</code></span>;

export function DesignMd() {
  const [brand, setBrand] = useState(brands[0]?.brand ?? '');
  const file = brands.find((b) => b.brand === brand);
  if (!file) return <p className="ds-muted">No DESIGN.md has been generated yet; run npm run generate.</p>;
  const { front, body } = split(file.text);
  return (
    <div className="ds-status ds-an">
      <div className="ds-an-controls">
        <label>
          <span>Brand</span>
          <select value={brand} onChange={(e) => setBrand(e.target.value)}>
            {brands.map((b) => <option key={b.brand} value={b.brand}>Brand {b.brand}{b.brand === brands[0]!.brand ? ' (the root DESIGN.md)' : ''}</option>)}
          </select>
        </label>
        <p className="ds-muted"><code>packages/design/{brand}/DESIGN.md</code>, {(new Blob([file.text]).size / 1024).toFixed(1)} KB</p>
      </div>
      <details className="ds-details ds-mf-raw">
        <summary><span>Front matter: the brand's values and component recipes</span><span className="ds-muted">YAML</span></summary>
        <div><pre tabIndex={0} aria-label={`Brand ${brand} front matter`}><code>{front}</code></pre></div>
      </details>
      <div className="ds-dm-body">
        <Markdown options={{ overrides: { a: { component: RepoLink }, h1: { component: 'h2' }, h2: { component: 'h3' }, h3: { component: 'h4' } } }}>{body}</Markdown>
      </div>
      <details className="ds-details ds-mf-raw">
        <summary><span>The whole file, as an agent reads it</span><span className="ds-muted">Markdown</span></summary>
        <div><pre tabIndex={0} aria-label={`Brand ${brand} DESIGN.md`}><code>{file.text}</code></pre></div>
      </details>
    </div>
  );
}
