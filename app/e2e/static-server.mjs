// Sert le build de production sous /Darts-Scoring/, comme GitHub Pages.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const BASE = '/Darts-Scoring/';
const PORT = Number(process.env.PORT ?? 4310);
const root = process.env.ROOT ?? new URL('../dist/flechettes/browser/', import.meta.url).pathname;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  if (!path.startsWith(BASE)) {
    response.writeHead(404).end();
    return;
  }
  const wanted = join(root, normalize('/' + path.slice(BASE.length)));
  const isFile = existsSync(wanted) && statSync(wanted).isFile();
  const isRoot = path === BASE;
  const file = isFile ? wanted : join(root, isRoot ? 'index.html' : '404.html');
  response.writeHead(isFile || isRoot ? 200 : 404, {
    'Content-Type': types[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': 'no-cache',
  });
  createReadStream(file).pipe(response);
}).listen(PORT, () => console.log(`http://localhost:${PORT}${BASE}`));
