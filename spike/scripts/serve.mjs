// Tiny static server for the spike demo. No dependencies. node scripts/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const root = resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json' };
const port = Number(process.argv[2] ?? 4610);
createServer(async (req, res) => {
  const path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!path.startsWith(root + sep) && path !== root) return res.writeHead(403).end();
  try { const body = await readFile(path); res.writeHead(200, { 'content-type': types[extname(path)] ?? 'text/plain' }).end(body); }
  catch { res.writeHead(404).end('not found'); }
}).listen(port, '127.0.0.1', () => console.log(`spike demo on http://localhost:${port}/demo/`));
