// Architecture / Migration (ADR 042): the generated migration guide, packages/docs/migration.md, shown as is.

import { Markdown } from '@storybook/addon-docs/blocks';
import './status.css';

const guide = Object.values(import.meta.glob<string>('../../packages/docs/migration.md', { eager: true, query: '?raw', import: 'default' }))[0] ?? '';

/** The guide without its generated-file comment and title, which the page already has. */
export function Migration() {
  const body = guide.replace(/^<!--[\s\S]*?-->\s*/, '').replace(/^# .*\n+/, '');
  return <div className="ds-status"><Markdown>{body}</Markdown></div>;
}
