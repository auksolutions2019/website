// Website checks without a browser: the key in config.js, the files the page needs, and the sitemap (_worker.js).
//   node tests/check.mjs
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './standin.mjs';

let pass = 0, fail = 0;
const ok = (c, n, x = '') => { if (c) { pass++; console.log('  PASS', n); } else { fail++; console.log('  FAIL', n, x); } };
const file = n => readFileSync(join(root, n), 'utf8');
const fixture = JSON.parse(file('tests/fixture.json'));

console.log('Supabase connection');
const cfg = file('config.js'), key = (cfg.match(/SUPABASE_ANON_KEY:\s*'([^']+)'/) || [])[1] || '', url = (cfg.match(/SUPABASE_URL:\s*'([^']+)'/) || [])[1] || '';
const jwtRole = k => { try { return JSON.parse(Buffer.from(k.split('.')[1], 'base64url').toString()).role; } catch { return null; } };
ok(/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url), 'config.js: the Supabase project URL');
ok(key.startsWith('sb_publishable_') || jwtRole(key) === 'anon', 'config.js: the public (publishable) key');
ok(!/service_role|sb_secret_/.test(cfg.replace(/\/\/.*/g, '')) && jwtRole(key) !== 'service_role', 'config.js: never the service_role / secret key');

console.log('Files');
const html = file('index.html');
const refs = [...html.matchAll(/(?:src|href)="(?!https?:|#|mailto:|data:)\/?([^"?#]+)"/g)].map(m => m[1]).filter(r => r && !/^[a-z0-9-]+$/.test(r));
ok(refs.length > 0 && refs.every(r => existsSync(join(root, r))), 'every file index.html loads is here', refs.filter(r => !existsSync(join(root, r))).join());
const build = file('tools/build.sh');
ok(['index.html', 'app.js', 'config.js', '_redirects', '_routes.json', '_worker.js', 'robots.txt', 'sitemap.xml', 'lib', 'assets'].every(f => build.includes(f)), 'tools/build.sh publishes the website files');
ok(/\/:page\/ \/:page 301/.test(file('_redirects')) && JSON.parse(file('_routes.json')).include.join() === '/sitemap.xml', '_redirects drops the last slash; only /sitemap.xml runs the worker');
ok(/Sitemap: https:\/\/firstchoicelaptops\.com\/sitemap\.xml/.test(file('robots.txt')), 'robots.txt points to the sitemap');
const wr = JSON.parse(file('wrangler.jsonc').replace(/^\s*\/\/.*$/gm, ''));
ok(wr.name === 'first-choice-website' && wr.build.command === 'bash tools/build.sh' && wr.assets.directory === './dist' && wr.assets.not_found_handling === 'single-page-application' && wr.main === '_worker.js' && wr.assets.run_worker_first.join() === '/sitemap.xml',
   'wrangler.jsonc (Worker): builds dist/, every page address gets index.html, only /sitemap.xml runs the worker');
ok(!/warranty|grades/.test(file('sitemap.xml')) && !/warranty|grades/.test(file('_worker.js')), 'no warranty or grades page in the sitemap');

console.log('Sitemap (_worker.js)');
const worker = (await import('../_worker.js')).default;
const env = { ASSETS: { fetch: async u => new Response(file(new URL(u.url || u).pathname.slice(1))) } };
let asked = '', down = false;
globalThis.fetch = async (u, o) => { asked = u + ' ' + Object.keys(o.headers); if (down) throw new Error('down'); return new Response(JSON.stringify(fixture.public_site_content.map(r => ({ key: r.key, value: r.value })))); };
const map = async () => [...(await (await worker.fetch(new Request('https://x.pages.dev/sitemap.xml'), env)).text()).matchAll(/<loc>https:\/\/firstchoicelaptops\.com\/(.*?)<\/loc>/g)].map(m => m[1]).join();
ok(await map() === ',laptops,repairs,about,contact,faq,guides,area-kg-halli,area-frazer-town,guide-laptops-for-students', 'sitemap: the pages, areas and guides that are published', await map());
ok(/\/rest\/v1\/public_site_content\?select=key,value apikey$/.test(asked), 'sitemap: reads only the public view, with the public key', asked);
down = true;
ok(await map() === ',laptops,repairs,about,contact,faq,area-kg-halli', 'sitemap: the plain sitemap.xml when the database does not answer', await map());

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
