// A small local stand-in for Supabase, for the website tests: it serves the three public views from tests/fixture.json
// (what the real views return, made by the stock app's test data) and the website files as Cloudflare Pages does.
// The real database and its rules are tested in the application repo.
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.xml': 'application/xml', '.txt': 'text/plain' };
export const VIEWS = ['public_site_laptops', 'public_site_shop', 'public_site_content'];

export async function startStandin({ port = 8790 } = {}) {
  const data = JSON.parse(readFileSync(join(root, 'tests', 'fixture.json'), 'utf8'));   // the tests may change it (a laptop sold)
  const asked = [];
  const send = (res, status, body, type = 'application/json') => { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(type === 'application/json' ? JSON.stringify(body) : body); };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${port}`), p = url.pathname;
    try {
      if (p === '/config.js') return send(res, 200, `window.FCL_SITE={SUPABASE_URL:'http://localhost:${port}',SUPABASE_ANON_KEY:'sb_publishable_test'};`, 'text/javascript');
      if (p.startsWith('/rest/v1/')) {
        const v = p.slice(9); asked.push(v);
        if (!VIEWS.includes(v) || req.method !== 'GET') return send(res, 401, { code: '42501', message: 'permission denied' });   // like the real key: only the public views
        return send(res, 200, /object/.test(req.headers.accept || '') ? data[v][0] ?? null : data[v]);
      }
      if (p.startsWith('/realtime/')) return send(res, 404, { message: 'Realtime is not part of the stand-in' });
      let f = normalize(join(root, decodeURIComponent(p.endsWith('/') ? p + 'index.html' : p)));
      if (/^\/[a-z0-9-]+$/.test(p) && !existsSync(f)) f = join(root, 'index.html');   // /repairs: index.html, as Cloudflare Pages does
      if (!f.startsWith(root) || !existsSync(f) || statSync(f).isDirectory()) return send(res, 404, 'Not found', 'text/plain');
      res.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(readFileSync(f));
    } catch (e) { send(res, 500, { message: e.message }); }
  });
  await new Promise(r => server.listen(port, r));
  return { data, asked, url: `http://localhost:${port}/`, close: () => new Promise(r => server.close(r)) };
}
