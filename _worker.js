// Cloudflare Pages runs this only for /sitemap.xml (see _routes.json): the list for Google holds only what is published now.
// Reads the public view with the public key in config.js. If anything fails, the plain sitemap.xml is sent.
const SITE = 'https://firstchoicelaptops.com/';
export default {
  async fetch(request, env) {
    try {
      const cfg = await (await env.ASSETS.fetch(new URL('/config.js', request.url))).text();
      const of = k => cfg.match(new RegExp(k + ":\\s*'([^']+)'"))[1];
      const r = await fetch(of('SUPABASE_URL') + '/rest/v1/public_site_content?select=key,value', { headers: { apikey: of('SUPABASE_ANON_KEY') }, signal: AbortSignal.timeout(5000) });
      if (!r.ok) throw new Error('content ' + r.status);
      const C = Object.fromEntries((await r.json()).map(x => [x.key, x.value])), items = k => C[k]?.items || [];
      const pages = ['', 'laptops', 'repairs', 'about', 'contact', C.warranty && 'warranty', items('faq').length && 'faq', C.grades && 'grades', items('guides').length && 'guides',
        ...items('areas').map(a => 'area-' + a.slug), ...items('guides').map(g => 'guide-' + g.slug)].filter(p => p || p === '');
      return new Response('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + pages.map(p => `  <url><loc>${SITE}${p}</loc></url>\n`).join('') + '</urlset>\n',
        { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'no-cache' } });
    } catch (e) { return env.ASSETS.fetch(request); }
  }
};
