// The Figma bridge for ds figma sync (ADR 031): a small stand-in for the Figma Console MCP's own server, so
// the CLI reaches the Desktop Bridge plugin without an agent in between. The plugin looks for servers on
// localhost ports 9223 to 9232: it polls GET /health for { status: 'ok', version, clients }, opens a WebSocket
// to each it finds, and reports its file in a FILE_INFO message. It answers each { id, method: 'EXECUTE_CODE',
// params: { code, timeout } } with { id, result: { success, result, error } }. This module speaks exactly that,
// with a minimal WebSocket server (RFC 6455: text frames, fragments, ping, close), since Node has a WebSocket
// client but no server, and a dependency for one server is more than this needs.

import { createServer } from 'node:http';
import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';

/** The ports the Desktop Bridge plugin scans, as the Figma Console MCP's own servers use. */
export const BRIDGE_PORTS = [9223, 9224, 9225, 9226, 9227, 9228, 9229, 9230, 9231, 9232];
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
/** Origins the plugin's iframe sends: none for a local process, null for the sandboxed plugin UI, or Figma's. */
const ORIGINS = new Set([undefined, 'null', 'https://www.figma.com', 'https://figma.com']);
export const BRIDGE_VERSION = 'ds-figma-sync';
/** The Desktop Bridge plugin release this protocol was written and checked against. */
export const PLUGIN_TESTED = '2.5.2';

/** A warning when the plugin's major version differs from the tested one, since its protocol is not a public API. */
export function pluginVersionWarning(version: string | undefined): string | undefined {
  const major = (v: string) => v.split('.')[0];
  if (version && major(version) === major(PLUGIN_TESTED)) return undefined;
  return `the Desktop Bridge plugin ${version ?? 'of unknown version'} connected, but ds figma sync was checked against ${PLUGIN_TESTED}`;
}

export interface BridgeFile {
  fileName: string;
  fileKey: string | null;
  pluginVersion?: string;
  editorType?: string;
}

/** One WebSocket connection: frames in, text messages out (RFC 6455, server side). */
class Socket extends EventEmitter {
  private buf = Buffer.alloc(0);
  private parts: Buffer[] = [];
  closed = false;

  private readonly raw: Duplex;

  constructor(raw: Duplex) {
    super();
    this.raw = raw;
    raw.on('data', (chunk: Buffer) => this.feed(chunk));
    raw.on('close', () => this.end());
    raw.on('error', () => this.end());
  }

  feed(chunk: Buffer): void {
    this.buf = Buffer.concat([this.buf, chunk]);
    for (;;) {
      if (this.buf.length < 2) return;
      const fin = (this.buf[0]! & 0x80) !== 0;
      const op = this.buf[0]! & 0x0f;
      const masked = (this.buf[1]! & 0x80) !== 0;
      let len = this.buf[1]! & 0x7f;
      let off = 2;
      if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (this.buf.length < 10) return; len = Number(this.buf.readBigUInt64BE(2)); off = 10; }
      const maskAt = off;
      if (masked) off += 4;
      if (this.buf.length < off + len) return;
      const payload = Buffer.from(this.buf.subarray(off, off + len));
      if (masked) for (let i = 0; i < payload.length; i++) payload[i]! ^= this.buf[maskAt + (i % 4)]!;
      this.buf = this.buf.subarray(off + len);
      if (op === 0x8) { this.frame(0x8, Buffer.alloc(0)); this.raw.end(); this.end(); return; }
      if (op === 0x9) { this.frame(0xa, payload); continue; }
      if (op === 0xa) continue;
      if (op === 0x1 || op === 0x2) this.parts = [payload];
      else if (op === 0x0) this.parts.push(payload);
      if (fin && (op === 0x0 || op === 0x1 || op === 0x2)) this.emit('message', Buffer.concat(this.parts).toString('utf8'));
    }
  }

  private frame(op: number, payload: Buffer): void {
    if (this.closed) return;
    const n = payload.length;
    const head = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.alloc(4) : Buffer.alloc(10);
    if (n >= 126 && n < 65536) { head[0] = 0x80 | op; head[1] = 126; head.writeUInt16BE(n, 2); }
    if (n >= 65536) { head[0] = 0x80 | op; head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); }
    this.raw.write(Buffer.concat([head, payload]));
  }

  send(text: string): void { this.frame(0x1, Buffer.from(text, 'utf8')); }

  close(): void {
    if (this.closed) return;
    this.frame(0x8, Buffer.alloc(0));
    this.raw.end();
    this.end();
  }

  private end(): void {
    if (this.closed) return;
    this.closed = true;
    this.emit('close');
  }
}

/** A plugin connected from one Figma file. */
export class BridgeConnection {
  private next = 0;
  private readonly pending = new Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: NodeJS.Timeout }>();

  private readonly socket: Socket;
  readonly file: BridgeFile;

  constructor(socket: Socket, file: BridgeFile) {
    this.socket = socket;
    this.file = file;
    socket.on('close', () => {
      for (const p of this.pending.values()) { clearTimeout(p.timer); p.reject(new Error(`the Figma plugin in ${file.fileName} disconnected`)); }
      this.pending.clear();
    });
  }

  /** @internal Routes a reply from the plugin to its request. */
  reply(message: { id?: string; result?: unknown; error?: string }): void {
    const p = message.id ? this.pending.get(message.id) : undefined;
    if (!p) return;
    this.pending.delete(message.id!);
    clearTimeout(p.timer);
    if (message.error) p.reject(new Error(message.error));
    else p.resolve(message.result);
  }

  /**
   * Runs Plugin API code in the file and gives back what it returned.
   * @param timeoutMs how long the code may run in Figma
   */
  async execute(code: string, timeoutMs: number): Promise<unknown> {
    if (this.socket.closed) throw new Error(`the Figma plugin in ${this.file.fileName} is not connected`);
    const id = `ds_${++this.next}_${Date.now()}`;
    const reply = await new Promise<unknown>((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error(`Figma did not answer within ${Math.round((timeoutMs + 5000) / 1000)}s`)); }, timeoutMs + 5000);
      this.pending.set(id, { resolve, reject, timer });
      this.socket.send(JSON.stringify({ id, method: 'EXECUTE_CODE', params: { code, timeout: timeoutMs } }));
    });
    const r = reply as { success?: boolean; result?: unknown; error?: string } | null;
    if (!r || r.success === false) throw new Error(r?.error ?? 'the plugin returned no result');
    return r.result;
  }

  close(): void { this.socket.close(); }
}

export class FigmaBridge extends EventEmitter {
  readonly connections: BridgeConnection[] = [];
  private readonly started = Date.now();

  readonly port: number;
  private readonly servers: Server[];

  private constructor(port: number, servers: Server[]) {
    super();
    this.port = port;
    this.servers = servers;
  }

  /** Listens on the first port of the range free on both loopback addresses, as the plugin dials localhost. */
  static async start(ports: number[] = BRIDGE_PORTS): Promise<FigmaBridge> {
    for (const port of ports) {
      const servers: Server[] = [];
      try { servers.push(await listen(port, '127.0.0.1')); } catch { continue; }
      try { servers.push(await listen(port, '::1')); } catch (e) {
        // Taken on IPv6 means another server owns the port; no IPv6 loopback at all means IPv4 is enough.
        if ((e as NodeJS.ErrnoException).code === 'EADDRINUSE') { await new Promise((r) => servers[0]!.close(r)); continue; }
      }
      const bridge = new FigmaBridge(port, servers);
      for (const s of servers) {
        s.removeAllListeners('request');
        s.on('request', (req, res) => bridge.health(req, res));
        s.on('upgrade', (req, socket, head) => bridge.upgrade(req, socket, head));
      }
      return bridge;
    }
    throw new Error(`no free port in ${ports[0]} to ${ports.at(-1)}, the range the Figma plugin scans: close a Figma Console MCP instance you are not using`);
  }

  private health(req: IncomingMessage, res: import('node:http').ServerResponse): void {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    if (req.url === '/health' || req.url === '/') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      const n = this.connections.length;
      res.end(JSON.stringify({ status: 'ok', version: BRIDGE_VERSION, clients: n, connectedClients: n, uptime: Math.floor((Date.now() - this.started) / 1000) }));
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
  }

  private upgrade(req: IncomingMessage, raw: Duplex, head: Buffer): void {
    const key = req.headers['sec-websocket-key'];
    if (!key || !ORIGINS.has(req.headers.origin)) { raw.end('HTTP/1.1 403 Forbidden\r\n\r\n'); return; }
    const accept = createHash('sha1').update(key + GUID).digest('base64');
    raw.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    const socket = new Socket(raw);
    let conn: BridgeConnection | undefined;
    socket.on('message', (text: string) => {
      let message: { type?: string; data?: BridgeFile; id?: string; result?: unknown; error?: string };
      try { message = JSON.parse(text); } catch { return; }
      if (message.type === 'FILE_INFO' && message.data && !conn) {
        conn = new BridgeConnection(socket, message.data);
        this.connections.push(conn);
        this.emit('file', conn);
      } else if (message.id && conn) conn.reply(message);
    });
    socket.on('close', () => {
      const i = conn ? this.connections.indexOf(conn) : -1;
      if (i >= 0) this.connections.splice(i, 1);
    });
    socket.send(JSON.stringify({ type: 'SERVER_HELLO', data: { port: this.port, pid: process.pid, serverVersion: BRIDGE_VERSION, startedAt: this.started } }));
    if (head.length) socket.feed(head);
  }

  /** Waits for the plugin to connect from the file with this name. */
  waitForFile(fileName: string, timeoutMs: number): Promise<BridgeConnection> {
    const found = this.connections.find((c) => c.file.fileName === fileName);
    if (found) return Promise.resolve(found);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.off('file', onFile);
        const seen = this.connections.map((c) => c.file.fileName);
        reject(new Error(seen.length ? `the Figma plugin is open in ${seen.join(', ')}, not ${fileName}` : `the Figma Desktop Bridge plugin did not connect within ${Math.round(timeoutMs / 1000)}s`));
      }, timeoutMs);
      const onFile = (c: BridgeConnection) => {
        if (c.file.fileName !== fileName) return;
        clearTimeout(timer);
        this.off('file', onFile);
        resolve(c);
      };
      this.on('file', onFile);
    });
  }

  async close(): Promise<void> {
    for (const c of [...this.connections]) c.close();
    await Promise.all(this.servers.map((s) => new Promise((r) => { s.close(r); s.closeAllConnections?.(); })));
  }
}

function listen(port: number, host: string): Promise<Server> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(port, host, () => { server.off('error', reject); resolve(server); });
  });
}
