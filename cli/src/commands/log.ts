// ds log import [transcript...]: reads Claude Code transcripts into the authoring log, one committed
// file per task in logs/authoring/ (docs/proposals/m6-analysis-and-authoring-log.md). With no
// transcript named, it reads every transcript Claude Code keeps for this repository. The handoff runs
// it, so the log is committed with the work it describes (ADR 045).

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'yaml';
import { groupByTask, logFile, mergeLog, readTranscript, renderLog } from '../lib/authoring.ts';
import type { TaskLog } from '../lib/authoring.ts';

/** Where Claude Code keeps this repository's transcripts: the path with every other character a dash. */
export function transcriptDir(root: string): string {
  return join(homedir(), '.claude', 'projects', root.replace(/[^a-zA-Z0-9]/g, '-'));
}

function taskIds(root: string): Set<string> {
  const ids = new Set<string>();
  try {
    const data = parse(readFileSync(join(root, 'progress.yaml'), 'utf8')) as { milestones?: Array<{ tasks?: Array<{ id?: string }> }> };
    for (const m of data.milestones ?? []) for (const t of m.tasks ?? []) if (t.id) ids.add(t.id);
  } catch { /* an invalid progress.yaml leaves every task unnamed; ds validate reports it */ }
  return ids;
}

export interface ImportResult {
  transcripts: number;
  tasks: string[];
  written: string[];
}

export function importTranscripts(root: string, paths: string[]): ImportResult {
  const topLevel = new Set(readdirSync(root).filter((n) => n !== 'node_modules' && n !== '.git'));
  const skillsDir = join(root, '.claude/skills');
  const projectSkills = new Set(existsSync(skillsDir) ? readdirSync(skillsDir) : []);
  const ids = taskIds(root);
  const fresh = new Map<string, TaskLog>();
  for (const path of paths) {
    const raws = readTranscript(readFileSync(path, 'utf8'), { root, topLevel, projectSkills });
    for (const [branch, log] of groupByTask(raws, ids)) fresh.set(branch, mergeLog(fresh.get(branch), log));
  }
  const written: string[] = [];
  for (const [branch, log] of [...fresh].sort(([a], [b]) => a.localeCompare(b))) {
    const rel = logFile(branch);
    const abs = join(root, rel);
    const before = existsSync(abs) ? readFileSync(abs, 'utf8') : null;
    const stored = before ? (JSON.parse(before) as TaskLog) : undefined;
    const after = renderLog(mergeLog(stored, log));
    if (after === before) continue;
    mkdirSync(join(root, 'logs/authoring'), { recursive: true });
    writeFileSync(abs, after);
    written.push(rel);
  }
  return { transcripts: paths.length, tasks: [...fresh.keys()].sort(), written };
}

export function runLogImport(root: string, paths: string[], opts: { json: boolean }): number {
  let files = paths;
  if (files.length === 0) {
    const dir = transcriptDir(root);
    files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.jsonl')).map((f) => join(dir, f)) : [];
    if (files.length === 0) {
      const message = `ds log import: no transcripts in ${dir}. Name one: ds log import <transcript.jsonl>`;
      if (opts.json) console.log(JSON.stringify({ ok: false, error: message }, null, 2));
      else console.error(message);
      return 1;
    }
  }
  const result = importTranscripts(root, files);
  if (opts.json) console.log(JSON.stringify({ ok: true, ...result }, null, 2));
  else console.log(`ds log import: read ${result.transcripts} transcript(s), ${result.tasks.length} task(s); wrote ${result.written.length} file(s)${result.written.length ? ': ' + result.written.join(', ') : ''}`);
  return 0;
}
