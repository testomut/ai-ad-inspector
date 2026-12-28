import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const routes = new Map([
  ['/', ['web/index.html', 'text/html; charset=utf-8']],
  ['/style.css', ['web/style.css', 'text/css; charset=utf-8']],
  ['/app.mjs', ['web/app.mjs', 'text/javascript; charset=utf-8']],
  ['/src/inspect.mjs', ['src/inspect.mjs', 'text/javascript; charset=utf-8']],
  ['/fixtures/batch.json', ['fixtures/batch.json', 'application/json; charset=utf-8']]
]);
const port = Number(process.env.PORT ?? 4177);
const server = createServer(async (req,res) => {
  const key = req.url?.split('?')[0];
  const entry = routes.get(key);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' blob: data:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'");
  if (req.method !== 'GET' || !entry) { res.writeHead(404); res.end('Not found'); return; }
  try {
    res.writeHead(200, { 'content-type': entry[1] });
    res.end(await readFile(path.join(root,entry[0])));
  } catch { res.writeHead(500); res.end('Could not read demo file'); }
});
server.listen(port,'127.0.0.1',() => console.log('Ad Inspector: http://127.0.0.1:' + server.address().port));
