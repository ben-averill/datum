// Display-only index of components by category, for the Components/Overview page.
// Data comes from storybook/.generated/navigation.json, which `ds progress` builds from specs/categories.yaml
// and each spec's category. To move a component, change its spec's category; to add or reorder
// categories, edit specs/categories.yaml.

import type { Navigation, NavComponent } from '../../generators/navigation/index.ts';
import raw from '../.generated/navigation.json';
import './status.css';

const nav = raw as unknown as Navigation;

// Spec status shown with the project status pill colors: stable reads as done, beta as in progress.
const PILL: Record<NavComponent['status'], { status: string; label: string }> = {
  draft: { status: 'todo', label: 'Draft' },
  beta: { status: 'in_progress', label: 'Beta' },
  stable: { status: 'done', label: 'Stable' },
};

export function ComponentIndex() {
  const total = nav.categories.reduce((n, c) => n + c.components.length, 0);
  const used = nav.categories.filter((c) => c.components.length).length;
  return (
    <div className="sb-unstyled ds-status">
      <p className="ds-muted">
        {total === 0 ? 'No component specs yet. Icon and Button are next.' : `${total} component${total === 1 ? '' : 's'} in ${used} ${used === 1 ? 'category' : 'categories'}.`}
      </p>
      <div className="ds-grid">
        {nav.categories.map((c) => (
          <section key={c.id} className="ds-card" aria-labelledby={`ds-cat-${c.id}`}>
            <h3 id={`ds-cat-${c.id}`}>{c.title}</h3>
            <p className="ds-muted">{c.description}</p>
            {c.components.length === 0 ? <p className="ds-muted">None yet.</p> : (
              <ul className="ds-list">
                {c.components.map((s) => (
                  <li key={s.name}>
                    <strong>{s.title}</strong> <span className="ds-pill" data-status={PILL[s.status].status}>{PILL[s.status].label}</span>
                    <div className="ds-muted">{s.description}</div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
