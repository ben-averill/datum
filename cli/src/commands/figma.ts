// ds figma sync [component]: builds the Figma chunks from the sources, requires them to match the committed
// packages/figma/ (so the file never runs ahead of the repo), then waits for the Figma Desktop Bridge plugin
// in the file the manifest names and runs each chunk there (ADR 031). With --check it stops before Figma:
// the chunks match their sources and each parses, which CI runs. --prune removes what the data no longer
// lists; without it, stale items are only reported.

import { validateTokens } from '../stages/validate-tokens.ts';
import { glyphsOf, validateIcons } from '../stages/validate-icons.ts';
import { buildIcons } from '../stages/build-icons.ts';
import { tokensFor, validateSpecs } from '../stages/validate-specs.ts';
import { buildFigmaChunks, checkFigma } from '../stages/generate-figma.ts';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CODE_CONNECT_CONFIG, LINKS_QUERY, chunksToRun, codeConnectConfig, manifestOf, parseChunks, runChunks, unlinked } from '../stages/figma-sync.ts';
import type { FileLinks } from '../stages/figma-sync.ts';
import type { ChunkReport, RunChunk } from '../stages/figma-sync.ts';
import { FigmaBridge, pluginVersionWarning } from '../lib/figma-bridge.ts';
import type { Issue } from '../lib/issues.ts';
import { formatIssue, hasErrors, summarize } from '../lib/issues.ts';

export interface SyncOptions {
  json: boolean;
  check?: boolean;
  prune?: boolean;
  /** Rewrite what each chunk's hash mark says is current. */
  force?: boolean;
  /** Seconds to wait for the plugin to connect. */
  wait?: number;
  /** Seconds each chunk may run in Figma. */
  timeout?: number;
  /** A bridge that stays open across runs (ds dev); the run uses it and leaves it open. */
  bridge?: FigmaBridge;
  /** With a bridge: skip, and succeed, when the plugin is not open in the file. */
  figmaIfOpen?: boolean;
  /** Called when a figmaIfOpen run skips, so ds sync records no result for a step that ran nothing. */
  onSkipped?: () => void;
}

const line = (c: RunChunk, r: ChunkReport) => {
  const counts = `${r.created} created, ${r.updated} updated${r.unchanged ? `, ${r.unchanged} unchanged` : ''}${r.stale.length ? `, ${r.stale.length} stale` : ''}`;
  return `  ${c.file.padEnd(20)} ${r.ok ? 'ok    ' : 'failed'} ${r.plan ?? counts}`;
};

export async function runFigmaSync(root: string, component: string | undefined, opts: SyncOptions): Promise<number> {
  const tokens = await validateTokens(root);
  const icons = validateIcons(root);
  const specs = validateSpecs(root, tokensFor(root, tokens), glyphsOf(icons));
  const issues: Issue[] = [...tokens.issues, ...icons.issues, ...specs.issues];
  let reports: ChunkReport[] = [];
  let ran: RunChunk[] = [];
  let target = '';

  if (!hasErrors(issues) && icons.set && tokens.resolver) {
    const figma = buildFigmaChunks(root, tokens, specs.tables, specs.specs.map((s) => s.data), specs.categories ?? [], buildIcons(icons.set));
    issues.push(...figma.issues, ...checkFigma(root, figma.files));
    if (!hasErrors(issues)) {
      const picked = chunksToRun(figma.files, component, !!opts.prune, !!opts.force);
      issues.push(...picked.issues, ...parseChunks(picked.chunks));
      ran = picked.chunks;
      const configPath = join(root, CODE_CONNECT_CONFIG);
      if (opts.check) issues.push(...unlinked(figma.files, existsSync(configPath) ? readFileSync(configPath, 'utf8') : undefined));
      target = manifestOf(figma.files).file;
      if (!hasErrors(issues) && !opts.check && opts.bridge && opts.figmaIfOpen && !opts.bridge.connections.some((c) => c.file.fileName === target)) {
        if (!opts.json) console.log(`ds figma sync: skipped; the Figma Desktop Bridge plugin is not open in ${target}`);
        opts.onSkipped?.();
        return 0;
      }
      if (!hasErrors(issues) && !opts.check) {
        const bridge = opts.bridge ?? await FigmaBridge.start();
        try {
          if (!opts.json && !bridge.connections.some((c) => c.file.fileName === target)) console.log(`ds figma sync: waiting for the Figma Desktop Bridge plugin in ${target} (port ${bridge.port})`);
          const conn = await bridge.waitForFile(target, (opts.wait ?? 30) * 1000);
          const version = pluginVersionWarning(conn.file.pluginVersion);
          if (version) issues.push({ severity: 'warning', file: 'cli/src/lib/figma-bridge.ts', field: 'PLUGIN_TESTED', expected: version, fix: 'if a chunk fails to send or its report never arrives, compare the plugin protocol with this module and update it' });
          const run = await runChunks(ran, (code) => conn.execute(code, (opts.timeout ?? 300) * 1000), (c, r) => { if (!opts.json) console.log(line(c, r)); });
          reports = run.reports;
          issues.push(...run.issues);
          if (!hasErrors(run.issues)) {
            const config = codeConnectConfig((await conn.execute(LINKS_QUERY, 60_000)) as FileLinks);
            const path = join(root, CODE_CONNECT_CONFIG);
            if (!existsSync(path) || readFileSync(path, 'utf8') !== config) {
              writeFileSync(path, config);
              if (!opts.json) console.log(`  wrote ${CODE_CONNECT_CONFIG}: each component's and glyph's URL, for Code Connect; commit it`);
            }
          }
        } catch (e) {
          issues.push({ severity: 'error', file: 'packages/figma/manifest.json', field: 'file', expected: `the Figma Desktop Bridge plugin running in ${target}, but ${(e as Error).message}`, fix: `open ${target} in the Figma desktop app, run Plugins > Development > Figma Desktop Bridge, then run ds figma sync again` });
        } finally {
          if (!opts.bridge) await bridge.close();
        }
      }
    }
  }

  const ok = !hasErrors(issues);
  if (opts.json) {
    console.log(JSON.stringify({ ok, summary: summarize(issues), file: target, chunks: ran.map((c) => c.file), reports, issues }, null, 2));
  } else {
    for (const i of issues) console.log(formatIssue(i));
    const stale = reports.flatMap((r) => r.stale);
    if (stale.length && !opts.prune) console.log(`  stale in Figma (run with --prune to remove): ${stale.join('; ')}`);
    const what = opts.check ? `checked ${ran.length} chunk(s)` : `ran ${reports.length} of ${ran.length} chunk(s) in ${target}`;
    console.log(ok ? `ds figma sync: ${what} (${summarize(issues)})` : `ds figma sync: failed (${summarize(issues)})`);
  }
  return ok ? 0 : 1;
}
