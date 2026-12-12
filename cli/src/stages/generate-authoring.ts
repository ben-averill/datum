// Stage generate-authoring: the Storybook data for Agents / Authoring log, from the committed task logs
// in logs/authoring/ (written by ds log import) and the task titles in progress.yaml. Each task gets its
// measures and its events placed in active time, with idle gaps over ten minutes cut out.

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CATEGORIES, IDLE_MS, activeOffsets, measure } from '../lib/authoring.ts';
import type { AuthoringData, Category, TaskLog, TaskTimeline, TimelineEvent } from '../lib/authoring.ts';
import type { ProjectFiles } from './validate-project.ts';

export const AUTHORING_DIR = 'logs/authoring';
export const AUTHORING_DATA = 'storybook/.generated/authoring.json';

const LABELS: Record<Category, string> = {
  rules: 'Rules and skills',
  references: 'References',
  project: 'Progress and pipeline',
  schema: 'Schemas',
  tokens: 'Tokens and icons',
  specs: 'Specs',
  code: 'Code',
  web: 'Web',
  outside: 'Outside the repo',
};

export function readLogs(root: string): TaskLog[] {
  const dir = join(root, AUTHORING_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as TaskLog);
}

function titles(files: ProjectFiles): Map<string, string> {
  const out = new Map<string, string>();
  const progress = files.progress as { milestones?: Array<{ tasks?: Array<{ id: string; title: string }> }> } | undefined;
  for (const m of progress?.milestones ?? []) for (const t of m.tasks ?? []) out.set(t.id, t.title);
  return out;
}

export function buildAuthoring(logs: TaskLog[], files: ProjectFiles): AuthoringData {
  const names = titles(files);
  const tasks = logs
    .filter((l) => l.events.length > 0)
    .map((log): TaskTimeline => {
      const offsets = activeOffsets(log.events);
      const { corrected, ...m } = measure(log);
      const events = log.events.map(({ at: _at, ...e }, i): TimelineEvent => ({ t: offsets[i] ?? 0, ...e, ...(corrected[i] ? { correction: true as const } : {}) }));
      return { branch: log.branch, task: log.task, title: log.task ? names.get(log.task) ?? null : null, milestone: log.milestone, start: log.events[0]!.at, ...m, events };
    })
    .sort((a, b) => (a.start < b.start ? -1 : 1));
  return { idleMs: IDLE_MS, categories: CATEGORIES.map((id) => ({ id, label: LABELS[id] })), tasks };
}

/** The file this stage writes. */
export function authoringFiles(logs: TaskLog[], files: ProjectFiles): Map<string, string> {
  const data = buildAuthoring(logs, files);
  // One event per line, so a snapshot diff shows the events that changed.
  const tasks = data.tasks.map(({ events, ...t }) => {
    const head = JSON.stringify(t, null, 2).replace(/\n}$/, '').replace(/\n/g, '\n  ');
    return `  ${head},\n    "events": [\n${events.map((e) => '      ' + JSON.stringify(e)).join(',\n')}\n    ]\n  }`;
  });
  const text = `{\n"idleMs": ${data.idleMs},\n"categories": ${JSON.stringify(data.categories)},\n"tasks": [\n${tasks.join(',\n')}\n]\n}\n`;
  return new Map([[AUTHORING_DATA, text]]);
}

export function generateAuthoring(root: string, files: ProjectFiles): { written: string[] } {
  mkdirSync(join(root, 'storybook/.generated'), { recursive: true });
  const out = authoringFiles(readLogs(root), files);
  for (const [rel, content] of out) writeFileSync(join(root, rel), content);
  return { written: [...out.keys()] };
}
