// ds figma sync (ADR 031): the bridge speaks the Desktop Bridge plugin's protocol, checked here with a fake
// plugin on Node's own WebSocket client, and the stage picks chunks, flips PRUNE, and stops at the first failure.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { FigmaBridge, BRIDGE_VERSION, pluginVersionWarning } from '../src/lib/figma-bridge.ts';
import { chunksToRun, parseChunks, runChunks } from '../src/stages/figma-sync.ts';
import type { ChunkReport, RunChunk } from '../src/stages/figma-sync.ts';

const PORTS = [19323, 19324, 19325];

/** A stand-in for the plugin: reports its file, then runs each EXECUTE_CODE with the given handler. */
async function fakePlugin(port: number, fileName: string, handle: (code: string) => unknown): Promise<WebSocket> {
  const ws = new WebSocket(`ws://localhost:${port}`);
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data));
    if (m.type === 'SERVER_HELLO') { ws.send(JSON.stringify({ type: 'FILE_INFO', data: { fileName, fileKey: 'key', pluginVersion: '2.5.2' } })); return; }
    if (m.method !== 'EXECUTE_CODE') return;
    try { ws.send(JSON.stringify({ id: m.id, result: { success: true, result: handle(m.params.code) } })); }
    catch (err) { ws.send(JSON.stringify({ id: m.id, result: { success: false, error: (err as Error).message } })); }
  };
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  return ws;
}

test('the bridge answers the plugin health check and runs code in the file that connects', async () => {
  const bridge = await FigmaBridge.start(PORTS);
  try {
    const health = (await (await fetch(`http://localhost:${bridge.port}/health`)).json()) as { status: string; version: string; clients: number };
    assert.equal(health.status, 'ok');
    assert.equal(health.version, BRIDGE_VERSION);
    assert.equal(typeof health.clients, 'number');
    const plugin = await fakePlugin(bridge.port, 'Datum', (code) => ({ length: code.length }));
    const conn = await bridge.waitForFile('Datum', 2000);
    assert.equal(conn.file.fileKey, 'key');
    const big = `// ${'x'.repeat(200_000)}`;
    assert.deepEqual(await conn.execute(big, 1000), { length: big.length }, 'a chunk over 64 KB travels in one frame');
    plugin.close();
  } finally { await bridge.close(); }
});

test('an error in Figma rejects with its message', async () => {
  const bridge = await FigmaBridge.start(PORTS);
  try {
    const plugin = await fakePlugin(bridge.port, 'Datum', () => { throw new Error('Syntax error: unexpected token'); });
    const conn = await bridge.waitForFile('Datum', 2000);
    await assert.rejects(conn.execute('nope(', 1000), /Syntax error: unexpected token/);
    plugin.close();
  } finally { await bridge.close(); }
});

test('the plugin open in another file is named when the wanted file never connects', async () => {
  const bridge = await FigmaBridge.start(PORTS);
  try {
    const plugin = await fakePlugin(bridge.port, 'Scratch', () => null);
    await assert.rejects(bridge.waitForFile('Datum', 300), /the Figma plugin is open in Scratch, not Datum/);
    plugin.close();
  } finally { await bridge.close(); }
});

test('a plugin of another major version is warned about', () => {
  assert.equal(pluginVersionWarning('2.9.0'), undefined);
  assert.match(pluginVersionWarning('3.0.0')!, /plugin 3.0.0 connected, but ds figma sync was checked against 2.5.2/);
  assert.match(pluginVersionWarning(undefined)!, /of unknown version/);
});

test('a port another server holds is skipped', async () => {
  const taken = createServer();
  await new Promise<void>((r) => taken.listen(PORTS[0], '127.0.0.1', r));
  const bridge = await FigmaBridge.start(PORTS);
  try { assert.equal(bridge.port, PORTS[1]); } finally { await bridge.close(); await new Promise((r) => taken.close(r)); }
});

const files = (): Map<string, string> => {
  const chunk = (name: string) => `const DATA = {"chunk":"${name}"};\nconst PRUNE = false;\nconst FORCE = false;\nreturn await main();\nasync function main() { return { ok: true, chunk: DATA.chunk, prune: PRUNE, force: FORCE }; }`;
  const names = ['preflight', 'variables', 'text-styles', 'glyphs', 'icon', 'button'];
  const m = new Map<string, string>();
  const manifest = names.map((n, i) => ({ file: `0${i + 1}-${n}.js`, chunk: n, bytes: 1, writes: n !== 'preflight' }));
  for (const c of manifest) m.set(`packages/figma/${c.file}`, chunk(c.chunk));
  m.set('packages/figma/manifest.json', JSON.stringify({ version: 1, file: 'Datum', chunks: manifest }));
  return m;
};

test('one component runs after the preflight alone, --prune turns removal on, and --force rewriting', () => {
  const all = chunksToRun(files(), undefined, false).chunks;
  assert.deepEqual(all.map((c) => c.chunk), ['preflight', 'variables', 'text-styles', 'glyphs', 'icon', 'button']);
  const one = chunksToRun(files(), 'button', true).chunks;
  assert.deepEqual(one.map((c) => c.chunk), ['preflight', 'button']);
  assert.ok(one.every((c) => c.code.includes('const PRUNE = true;')));
  assert.ok(one.every((c) => c.code.includes('const FORCE = false;')));
  assert.ok(chunksToRun(files(), undefined, false, true).chunks.every((c) => c.code.includes('const FORCE = true;')));
  assert.deepEqual(parseChunks(one), []);
  const missing = chunksToRun(files(), 'card', false);
  assert.match(missing.issues[0]!.fix, /use one of: icon, button/);
});

test('a run stops at the first chunk that fails, and reports its problem and fix', async () => {
  const chunks = chunksToRun(files(), undefined, false).chunks;
  const report = (c: RunChunk, ok = true): ChunkReport => ({ ok, chunk: c.chunk, created: 0, updated: 0, unchanged: 0, stale: [], warnings: [], errors: ok ? [] : [{ problem: 'a plan that allows several modes', fix: 'move the file to a Professional plan' }] });
  const ran: string[] = [];
  const out = await runChunks(chunks, async (code) => {
    const c = chunks.find((x) => x.code === code)!;
    ran.push(c.chunk);
    return report(c, c.chunk !== 'variables');
  });
  assert.deepEqual(ran, ['preflight', 'variables']);
  assert.equal(out.issues[0]!.expected, 'a plan that allows several modes');
  assert.equal(out.issues[0]!.fix, 'move the file to a Professional plan, then run ds figma sync again');

  const thrown = await runChunks(chunks, async () => { throw new Error('the Figma plugin in Datum disconnected'); });
  assert.equal(thrown.reports.length, 0);
  assert.match(thrown.issues[0]!.expected, /the preflight chunk to run in Figma, but the Figma plugin in Datum disconnected/);
});
