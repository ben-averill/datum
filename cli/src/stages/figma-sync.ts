// Stage figma-sync: runs the chunks of packages/figma/ in the Figma file, in the manifest's order, and reports
// what each changed (ADR 031). The chunks themselves are generate-figma's (ADR 030); this stage only picks
// which to run, sends each, and stops at the first that fails, so a broken run never writes further. With
// --check it runs nothing in Figma: it confirms the committed chunks match their sources and that each parses.

import type { Issue } from '../lib/issues.ts';
import { FIGMA_PACKAGE } from '../../../generators/figma/index.ts';
import { CODE_CONNECT_DIR, placeholdersIn } from '../../../generators/figma/code-connect.ts';

export interface ManifestChunk {
  file: string;
  chunk: string;
  bytes: number;
  writes: boolean;
}

export interface Manifest {
  version: 1;
  file: string;
  chunks: ManifestChunk[];
}

/** A problem a chunk found in Figma and its fix. */
export interface ChunkMessage {
  problem: string;
  fix: string;
}

/** What a chunk returns from Figma (see generators/figma/runtime.js). */
export interface ChunkReport {
  ok: boolean;
  chunk: string;
  created: number;
  updated: number;
  unchanged: number;
  stale: string[];
  warnings: ChunkMessage[];
  errors: ChunkMessage[];
  plan?: string;
}

export interface RunChunk extends ManifestChunk {
  code: string;
}

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (code: string) => unknown;
const PRUNE_OFF = 'const PRUNE = false;';
const FORCE_OFF = 'const FORCE = false;';

export function manifestOf(files: Map<string, string>): Manifest {
  return JSON.parse(files.get(`${FIGMA_PACKAGE}/manifest.json`)!) as Manifest;
}

/**
 * The chunks to run: all of them in order, or for one component the preflight and its own chunk.
 * @param prune whether each chunk removes what its data no longer lists
 * @param force whether each chunk rewrites what its hash mark says is current
 */
export function chunksToRun(files: Map<string, string>, component: string | undefined, prune: boolean, force = false): { chunks: RunChunk[]; issues: Issue[] } {
  const manifest = manifestOf(files);
  const issues: Issue[] = [];
  let picked = manifest.chunks;
  if (component) {
    const own = manifest.chunks.find((c) => c.chunk === component);
    if (!own) {
      const components = manifest.chunks.slice(4).map((c) => c.chunk);
      issues.push({ severity: 'error', file: `${FIGMA_PACKAGE}/manifest.json`, field: 'chunks', expected: `a chunk for ${component}`, fix: components.length ? `use one of: ${components.join(', ')}` : 'add a layout for its role in generators/figma/render.ts' });
      return { chunks: [], issues };
    }
    picked = [manifest.chunks.find((c) => c.chunk === 'preflight')!, own];
  }
  const chunks = picked.map((c) => {
    let code = files.get(`${FIGMA_PACKAGE}/${c.file}`)!;
    if (prune) code = code.replace(PRUNE_OFF, 'const PRUNE = true;');
    if (force) code = code.replace(FORCE_OFF, 'const FORCE = true;');
    return { ...c, code };
  });
  return { chunks, issues };
}

/** Each chunk must parse as the body of an async function, as the plugin runs it. */
export function parseChunks(chunks: RunChunk[]): Issue[] {
  const issues: Issue[] = [];
  for (const c of chunks) {
    try { new AsyncFunction(c.code); } catch (e) {
      issues.push({ severity: 'error', file: `${FIGMA_PACKAGE}/${c.file}`, field: '', expected: `Plugin API code that parses, but ${(e as Error).message}`, fix: 'fix generators/figma/runtime.js, then run npm run generate' });
    }
  }
  return issues;
}

/**
 * Runs the chunks one after another and stops at the first that fails or reports errors.
 * @param execute runs code in the Figma file and gives back what it returned
 */
export async function runChunks(chunks: RunChunk[], execute: (code: string) => Promise<unknown>, onReport: (c: RunChunk, r: ChunkReport) => void = () => {}): Promise<{ reports: ChunkReport[]; issues: Issue[] }> {
  const reports: ChunkReport[] = [];
  const issues: Issue[] = [];
  for (const c of chunks) {
    let report: ChunkReport;
    try {
      report = (await execute(c.code)) as ChunkReport;
    } catch (e) {
      issues.push({ severity: 'error', file: `${FIGMA_PACKAGE}/${c.file}`, field: '', expected: `the ${c.chunk} chunk to run in Figma, but ${(e as Error).message}`, fix: 'fix what the message names, then run ds figma sync again; every chunk is an upsert, so a rerun is safe' });
      break;
    }
    if (!report || typeof report !== 'object' || !('ok' in report)) {
      issues.push({ severity: 'error', file: `${FIGMA_PACKAGE}/${c.file}`, field: '', expected: `a report from the ${c.chunk} chunk, but got ${JSON.stringify(report)}`, fix: 'check that the chunk ends with return await main();' });
      break;
    }
    reports.push(report);
    onReport(c, report);
    for (const w of report.warnings) issues.push({ severity: 'warning', file: `${FIGMA_PACKAGE}/${c.file}`, field: c.chunk, expected: w.problem, fix: w.fix });
    if (!report.ok) {
      for (const e of report.errors) issues.push({ severity: 'error', file: `${FIGMA_PACKAGE}/${c.file}`, field: c.chunk, expected: e.problem, fix: `${e.fix}, then run ds figma sync again` });
      break;
    }
  }
  return { reports, issues };
}

/** Where the Code Connect CLI reads its settings, and where ds figma sync writes each node's URL (ADR 032). */
export const CODE_CONNECT_CONFIG = 'figma.config.json';

/** Plugin API code that lists the node id of every component set and glyph the chunks marked. */
export const LINKS_QUERY = `await figma.loadAllPagesAsync();
const links = {};
for (const n of figma.root.findAllWithCriteria({ types: ['COMPONENT_SET', 'COMPONENT'] })) {
  const component = n.type === 'COMPONENT_SET' && n.getSharedPluginData('datum', 'component');
  const glyph = n.type === 'COMPONENT' && n.getSharedPluginData('datum', 'glyph');
  if (component) links['component/' + component] = n.id;
  if (glyph) links['glyph/' + glyph] = n.id;
}
return { fileName: figma.root.name, fileKey: figma.fileKey || null, links };`;

export interface FileLinks {
  fileName: string;
  fileKey: string | null;
  links: Record<string, string>;
}

/** figma.config.json: the Code Connect files, and each placeholder they use mapped to its node's URL. */
export function codeConnectConfig(found: FileLinks): string {
  const base = `https://www.figma.com/design/${found.fileKey}/${encodeURIComponent(found.fileName)}?node-id=`;
  const substitutions = Object.fromEntries(Object.entries(found.links).sort(([a], [b]) => a.localeCompare(b)).map(([key, id]) => [`<figma:${key}>`, base + id.replace(':', '-')]));
  const config = {
    codeConnect: {
      include: [`${FIGMA_PACKAGE}/${CODE_CONNECT_DIR}/*.figma.ts`, `${FIGMA_PACKAGE}/${CODE_CONNECT_DIR}/*.figma.batch.json`],
      label: 'React',
      language: 'tsx',
      documentUrlSubstitutions: substitutions,
    },
  };
  return JSON.stringify(config, null, 2) + '\n';
}

/** A warning for each placeholder the Code Connect files use that figma.config.json does not resolve. */
export function unlinked(files: Map<string, string>, config: string | undefined): Issue[] {
  const known = new Set(Object.keys((config ? (JSON.parse(config) as { codeConnect?: { documentUrlSubstitutions?: Record<string, string> } }) : {}).codeConnect?.documentUrlSubstitutions ?? {}));
  const missing = new Set<string>();
  for (const [path, text] of files) if (path.startsWith(`${FIGMA_PACKAGE}/${CODE_CONNECT_DIR}/`)) for (const p of placeholdersIn(text)) if (!known.has(p)) missing.add(p);
  if (!missing.size) return [];
  return [{ severity: 'warning', file: CODE_CONNECT_CONFIG, field: 'codeConnect.documentUrlSubstitutions', expected: `a Figma URL for ${[...missing].join(', ')}`, fix: 'run npm run ds -- figma sync, which writes each node\'s URL, then commit figma.config.json' }];
}
