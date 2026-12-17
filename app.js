// First Choice Laptops website: a read-only copy of the laptops the shop switches on in the stock app.
// It reads only the two public views (public_site_laptops, public_site_shop) with the public key, and reloads when the
// shop changes something (site_ticks through Realtime; also on focus and every 5 minutes). No cart, no cookies, no tracking.
// Pages (hash): #home, #laptops, #laptop-<id> (one laptop), #about, #contact (the About page, at its contact part).
const C = window.FCL_SITE || {};
const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const CACHE = 'fcl_site_cache';

let L = [], shop = {}, CT = {}, failed = false, loaded = false;   // CT: page content by section {value, custom}
let fUse = null, fBrand = 'All', fSort = 'new', view = 'home', cur = null;

const $ = id => document.getElementById(id);
const rs = n => '₹' + Number(n).toLocaleString('en-IN');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cld = (u, w) => /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(u || '') ? u.replace('/image/upload/', `/image/upload/f_auto,q_auto,w_${w}/`) : u;
const img = (u, w, alt, lazy = true) => u ? `<img src="${esc(cld(u, w))}" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ''}>` : '';

// ---------- data ----------
async function load() {
  try {
    const [a, b, c] = await Promise.all([
      sb.from('public_site_laptops').select('*').order('web_updated_at', { ascending: false }),
      sb.from('public_site_shop').select('*').maybeSingle(),
      sb.from('public_site_content').select('key, value, custom')]);
    if (a.error || b.error || c.error) throw a.error || b.error || c.error;
    L = a.data || []; shop = b.data || {}; CT = Object.fromEntries((c.data || []).map(r => [r.key, r])); failed = false;
    try { localStorage.setItem(CACHE, JSON.stringify({ L, shop, CT })); } catch (e) { /* private mode: no copy kept */ }
  } catch (e) {
    failed = true;
    if (!loaded) { try { const c = JSON.parse(localStorage.getItem(CACHE)); if (c) { L = c.L || []; shop = c.shop || {}; CT = c.CT || {}; } } catch (x) { /* nothing saved */ } }
  }
  loaded = true;
  render();
}

// ---------- what it is for ----------
const P = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
// card: name / description on a computer; name2 / desc2 on a phone; chip: Laptops page; tag: on a laptop card; good: laptop page
const USES = [
  { k: 'student', ic: P('<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>'), name: 'Student', desc: 'Classes, assignments, online exams', name2: 'Student', desc2: 'Classes, assignments', chip: 'Student', tag: 'Student', good: 'Student' },
  { k: 'daily', ic: P('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2"/>'), name: 'Daily & office use', desc: 'Browsing, Office, YouTube, billing', name2: 'Daily & office', desc2: 'Browsing, Office, billing', chip: 'Daily & office', tag: 'Daily use', good: 'Daily & office' },
  { k: 'coding', ic: P('<path d="M9 8l-4 4 4 4M15 8l4 4-4 4"/>'), name: 'Coding', desc: 'Programming, many tabs, light virtual machines', name2: 'Coding', desc2: 'Programming, many tabs', chip: 'Coding', tag: 'Coding', good: 'Coding' },
  { k: 'editing', ic: P('<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>'), name: 'Photo & video editing', desc: 'Photoshop, Premiere, large files', name2: 'Editing', desc2: 'Photoshop, Premiere', chip: 'Photo & video editing', tag: 'Editing', good: 'Editing' },
  { k: 'gaming', ic: P('<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 11v3M5.5 12.5h3"/><circle cx="16" cy="12" r=".6" fill="currentColor"/><circle cx="18" cy="14" r=".6" fill="currentColor"/>'), name: 'Gaming', desc: 'Needs a graphics card. Ask us first', name2: 'Gaming', desc2: 'Ask us first', chip: 'Gaming', tag: 'Gaming', good: 'Gaming' },
  { k: 'rough', ic: P('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>'), name: 'Rough use & travel', desc: 'Strong body for field work and travel', name2: 'Rough use', desc2: 'Field work, travel', chip: 'Rough use & travel', tag: 'Rough use', good: 'Rough use' }];
// The shop's own names and texts (Website → Page content). Unchanged ones keep the shorter forms for phones, chips and tags.
const U = k => {
  const u = USES.find(x => x.k === k), c = CT.uses?.custom && CT.uses.value.items?.[k];
  if (!u || !c) return u;
  const n = c.name !== u.name, d = c.desc !== u.desc;
  return { ...u, on: c.on, ...(n ? { name: c.name, name2: c.name, chip: c.name, tag: c.name, good: c.name } : {}), ...(d ? { desc: c.desc, desc2: c.desc } : {}) };
};
const usesOn = () => USES.map(u => U(u.k)).filter(u => u.on !== false);
const todayIN = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const LABEL = { new_arrival: 'New arrival', best_seller: 'Best seller', price_drop: 'Price drop' };
function setUse(k) {
  fUse = fUse === k && view === 'laptops' ? null : k;
  fBrand = 'All'; fSort = fUse ? 'lo' : 'new';
  if (view !== 'laptops') location.hash = 'laptops'; else render();
}

// ---------- WhatsApp ----------
const title = i => [i.brand, i.model].filter(Boolean).join(' ') || [i.brand, i.cpu].filter(Boolean).join(' ') || 'Laptop';
function waText(i, kind) {
  if (i) return `Hi First Choice Laptops, I'm interested in the ${title(i)} (${[i.cpu, i.ram && (i.ram === 'NA' ? 'RAM NA' : i.ram), i.storage].filter(Boolean).join(', ')}) listed at ${rs(i.web_price)}.${fUse ? ` I need it for ${U(fUse).chip.toLowerCase()}.` : ''} Is it available? Ref: ${i.web_public_id}`;
  if (kind === 'gaming') return 'Hi First Choice Laptops, I\'m looking for a laptop for gaming. I play ____. What can you suggest?';
  if (fUse) return `Hi First Choice Laptops, I need a laptop for ${U(fUse).chip.toLowerCase()}. My budget is ₹____. What do you suggest?`;
  return 'Hi First Choice Laptops, I\'d like to know about the laptops you have in stock.';
}
function waLinks() {
  document.querySelectorAll('[data-wa]').forEach(a => {
    const k = a.dataset.wa, msg = waText(L.find(x => x.web_public_id === k), k);
    if (shop.wa_number) { a.href = `https://wa.me/${shop.wa_number}?text=${encodeURIComponent(msg)}`; a.target = '_blank'; a.rel = 'noopener'; }
    else { a.href = '#contact'; a.removeAttribute('target'); }
  });
}

// ---------- pieces ----------
const specs = i => `<div class="specs">${[i.cpu, i.ram && (i.ram === 'NA' ? 'RAM NA' : i.ram), i.storage && (i.storage === 'NA' ? 'Storage NA' : i.storage)].filter(Boolean).map(s => `<span>${esc(s)}</span>`).join('')}</div>`;
const tags = (i, f = 'tag') => { const k = (i.web_uses || []).filter(k => U(k) && U(k).on !== false); return k.length ? `<div class="good">${k.map(k => `<span>✓ ${esc(U(k)[f])}</span>`).join('')}</div>` : ''; };
const priceHTML = i => `<div class="price">${rs(i.web_price)}${i.web_old_price > i.web_price ? `<s>${rs(i.web_old_price)}</s>` : ''}</div>`;
const open = i => `location.hash='laptop-${i.web_public_id}'`;
function card(i, home) {
  const ph = i.photo_urls || [];
  return `<article class="card">
   <button class="ph" onclick="${open(i)}" aria-label="See ${esc(title(i))}">${img(ph[0], 600, title(i))}
     ${i.web_label ? `<span class="badge ${i.web_label === 'price_drop' ? 'g' : ''}">${LABEL[i.web_label]}</span>` : ''}
     ${ph.length > 1 ? `<span class="count">${ph.length} photos</span>` : ''}</button>
   <div class="bd">
     <div><div class="bn">${esc([i.brand, i.condition].filter(Boolean).join(' · '))}</div><h3>${esc(i.model || i.cpu || 'Laptop')}</h3></div>
     ${specs(i)}${tags(i)}
     <div class="ft">${priceHTML(i)}<a class="btn wa" href="#" data-wa="${i.web_public_id}">${home ? '<span class="lg">Enquire on WhatsApp</span><span class="sm">Enquire</span>' : 'Enquire on WhatsApp'}</a></div>
   </div></article>`;
}
function notice() {
  if (!failed) return '';
  if (L.length) return '<div class="note">We could not refresh the list just now, so it may be a little old. Message us to check a laptop.</div>';
  return `<div class="empty">We could not load the laptops right now. Please check your internet and <a href="#" onclick="location.reload();return false">try again</a>${shop.wa_number ? ', or <a href="#" data-wa="general">message us on WhatsApp</a>' : ''}.</div>`;
}
const waiting = () => !loaded ? '<div class="empty">Loading today\'s laptops…</div>' : '';
const EMPTY = '<div class="empty">New stock is coming soon. <a href="#" data-wa="general">Message us on WhatsApp</a> and we\'ll tell you what\'s coming in.</div>';

// ---------- pages ----------
function render() {
  // home
  $('st-count').textContent = loaded ? L.length : '–';
  $('st-label').textContent = L.length === 1 ? 'laptop in stock' : 'laptops in stock';
  $('st-from').textContent = L.length ? rs(Math.min(...L.map(i => i.web_price))) : '–';
  const h = L.find(i => i.web_public_id === CT.featured?.value?.id) || L[0];   // the featured laptop, else the newest
  $('hero-card').innerHTML = h ? `<div class="ticket"><button class="ph" onclick="${open(h)}" aria-label="See ${esc(title(h))}">${img(h.photo_urls?.[0], 700, title(h), false)}</button>
    <div class="just">${h === L[0] ? 'Just in' : 'Featured'}</div><h3>${esc(title(h))}</h3>${specs(h).replace('</div>', h.screen ? `<span>${esc(h.screen)}</span></div>` : '</div>')}<div class="row">${priceHTML(h)}<a class="btn wa" href="#" data-wa="${h.web_public_id}">Enquire</a></div></div>` : '';
  $('uses-home').innerHTML = usesOn().map(u => `<button class="use" onclick="setUse('${u.k}')"><span class="ic">${u.ic}</span><span><b><span class="lg">${u.name}</span><span class="sm">${u.name2}</span></b><span class="d lg">${u.desc}</span><span class="d sm">${u.desc2}</span></span></button>`).join('');
  $('home-grid').innerHTML = notice() + (L.slice(0, 4).map(i => card(i, true)).join('') || waiting() || (failed ? '' : EMPTY));
  // laptops
  $('uses-lap').innerHTML = usesOn().map(u => `<button class="chip ${fUse === u.k ? 'on' : ''}" aria-pressed="${fUse === u.k}" onclick="setUse('${u.k}')">${u.chip}</button>`).join('');
  const brands = ['All', ...new Set(L.map(i => i.brand).filter(Boolean))];
  if (!brands.includes(fBrand)) fBrand = 'All';
  $('filters').innerHTML = brands.map(b => `<button class="chip ${b === fBrand ? 'on' : ''}" aria-pressed="${b === fBrand}" onclick="setBrand('${esc(b)}')">${b === 'All' ? 'All brands' : esc(b)}</button>`).join('') +
    `<label class="sort">Sort <select onchange="setSort(this.value)"><option value="new" ${fSort === 'new' ? 'selected' : ''}>Newest first</option><option value="lo" ${fSort === 'lo' ? 'selected' : ''}>Price: low to high</option><option value="hi" ${fSort === 'hi' ? 'selected' : ''}>Price: high to low</option></select></label>`;
  const A = L.filter(i => (fBrand === 'All' || i.brand === fBrand) && (!fUse || (i.web_uses || []).includes(fUse)));
  if (fSort === 'lo') A.sort((a, b) => a.web_price - b.web_price);
  if (fSort === 'hi') A.sort((a, b) => b.web_price - a.web_price);
  const n = L.filter(i => (i.web_uses || []).includes(fUse)).length;
  $('best').innerHTML = fUse && fUse !== 'gaming' ? `<div class="best"><div><b>Best for ${U(fUse).chip.toLowerCase()}</b><p>${n ? `${n} laptop${n === 1 ? ' suits' : 's suit'} this, cheapest first.` : 'Nothing in stock suits this right now.'} Not sure? Send us your budget.</p></div>
    <div class="btns"><a class="btn wa" href="#" data-wa="general">Ask with my budget</a><button class="btn line" onclick="setUse('${fUse}')">Show all laptops</button></div></div>` : '';
  $('all-grid').innerHTML = notice() + (A.map(i => card(i)).join('') || waiting() || (failed && !L.length ? '' : fUse === 'gaming' ? ''
    : fUse ? `<div class="empty">No laptop in stock right now for ${esc(U(fUse).chip.toLowerCase())}. <a href="#" data-wa="general">Message us on WhatsApp</a> and we'll find one for you.</div>`
    : fBrand !== 'All' ? `<div class="empty">No ${esc(fBrand)} laptops right now. <a href="#" data-wa="general">Message us</a> and we'll tell you when one comes in.</div>` : EMPTY));
  $('gamebox').innerHTML = fUse === 'gaming' ? `<div class="gamebox"><b>Looking for a gaming laptop?</b><p>Most of our laptops are business laptops without a graphics card. Tell us which games you play and we'll tell you honestly what can run them.</p><a class="btn wa" href="#" data-wa="gaming">Ask about gaming on WhatsApp</a></div>` : '';
  // one laptop
  if (view === 'laptop') laptopPage();
  pageContent();
  // contact
  $('c-emailrow').hidden = !shop.email;
  if (shop.email) { $('c-email').textContent = shop.email; $('c-email').href = 'mailto:' + shop.email; }
  $('c-addr').textContent = shop.address || '–';
  $('c-time').textContent = shop.timings || '–';
  $('c-phone').textContent = shop.phone_display || (shop.wa_number ? '+' + shop.wa_number : '–');
  const q = shop.map_query || shop.address;
  $('c-mapbox').hidden = !q;
  if (q) {
    const src = 'https://maps.google.com/maps?q=' + encodeURIComponent(q) + '&output=embed';
    if ($('c-map').getAttribute('src') !== src) $('c-map').setAttribute('src', src);
    $('c-maplink').href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
  }
  jsonLd();
  waLinks();
}

// "i5 8th Gen" → "Intel Core i5, 8th Gen"; "Ryzen 5 3rd Gen" → "AMD Ryzen 5, 3rd Gen"
const longCpu = c => (c || '').replace(/^(i[3579])\s+(.+)$/i, 'Intel Core $1, $2').replace(/^(Ryzen \d)\s+(.+)$/i, 'AMD $1, $2');
function laptopPage() {
  const i = L.find(x => x.web_public_id === cur);
  if (!i) {
    $('lp').innerHTML = loaded ? `<div class="empty" style="background:#fff">This laptop is not on the website any more. It may be sold. <a href="#laptops">See the laptops in stock</a> or <a href="#" data-wa="general">message us</a>.</div>` : waiting();
    return;
  }
  const ph = i.photo_urls || [];
  $('lp').innerHTML = `<div class="lpbox">
    <div><div class="cover" id="cover">${img(ph[0], 1200, title(i), false)}</div>
      ${ph.length > 1 ? `<div class="thumbs">${ph.map((p, k) => `<button class="${k ? '' : 'on'}" onclick="showPhoto(${k}, this)" aria-label="Photo ${k + 1}">${img(p, 200, '')}</button>`).join('')}</div>` : ''}</div>
    <div class="info">
      ${i.web_label ? `<span class="tag ${i.web_label === 'price_drop' ? 'g' : ''}">${LABEL[i.web_label]}</span>` : ''}
      <div><div class="bn">${esc([i.brand, i.condition && i.condition + ' condition'].filter(Boolean).join(' · '))}</div><h1>${esc(i.model || title(i))}</h1></div>
      ${priceHTML(i)}
      <dl class="dl">${i.cpu ? `<dt>Processor</dt><dd>${esc(longCpu(i.cpu))}</dd>` : ''}${i.ram ? `<dt>RAM</dt><dd>${esc(i.ram)}</dd>` : ''}${i.storage ? `<dt>Storage</dt><dd>${esc(i.storage)}</dd>` : ''}${i.screen ? `<dt>Screen</dt><dd>${esc(i.screen)}</dd>` : ''}${i.condition ? `<dt>Condition</dt><dd>${esc(i.condition)}, tested</dd>` : ''}</dl>
      ${(i.web_uses || []).length ? `<div><div class="gf">Good for</div>${tags(i, 'good')}</div>` : ''}
      <p style="color:#36415A">${i.web_note ? esc(i.web_note.replace(/\.?\s*$/, '.')) + ' ' : ''}Comes with a bill and shop warranty.</p>
      <a class="btn wa" href="#" data-wa="${i.web_public_id}">Enquire on WhatsApp</a>
      <div class="msg"><b>Message that opens in WhatsApp:</b>"${esc(waText(i))}"</div>
    </div></div>`;
  document.title = `${title(i)}, ${rs(i.web_price)} | First Choice Laptops`;
}
function showPhoto(k, b) {
  const i = L.find(x => x.web_public_id === cur), p = i?.photo_urls?.[k]; if (!p) return;
  $('cover').innerHTML = img(p, 1200, title(i), false);
  b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
}
let from = '#laptops';
function goBack() { location.hash = from; return false; }

// Page content from the app. Sections still at the default keep the page's built-in text (with its phone versions).
const two = (id, lg, sm) => { const e = $(id); if (!e) return; const a = e.querySelector('.lg'), b = e.querySelector('.sm'); if (a && b) { a.textContent = lg; b.textContent = sm || lg; } else e.textContent = lg; };
function pageContent() {
  const c = k => CT[k]?.custom ? CT[k].value : null;
  const home = c('home'), uses = c('uses'), why = c('why'), how = c('how'), about = c('about'), an = CT.announcement?.value;
  if (home) { $('t-h1').innerHTML = home.h1.map(esc).join('<br>'); two('t-sub', home.sub, home.sub_phone); $('t-b1').textContent = home.btn1; $('t-b2').textContent = home.btn2; }
  if (uses) { $('t-ut').textContent = uses.title; two('t-us', uses.sub, uses.sub); }
  if (why) { two('t-wt', why.title, why.title); $('t-why').classList.add('custom'); $('t-why').innerHTML = why.items.map(x => `<div class="it"><b>${esc(x.t)}</b><p>${esc(x.p)}</p></div>`).join(''); }
  if (how) { $('t-ht').textContent = how.title; $('t-how').innerHTML = how.steps.map(x => `<div><b>${esc(x.t)}</b><p>${esc(x.p)}</p></div>`).join(''); }
  if (about) { $('t-at').textContent = about.title; $('t-about').innerHTML = about.paras.map(p => `<p>${esc(p)}</p>`).join(''); }
  const showAn = !!(an?.on && an.text && (!an.until || an.until >= todayIN()));
  $('announce').hidden = !showAn; if (showAn) $('announce').textContent = an.text;
}

// Google: the shop as a local business, from the shop details
function jsonLd() {
  if (!shop.address && !shop.phone_display) return;
  $('ld').textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'ComputerStore', name: 'First Choice Laptops', url: 'https://firstchoicelaptops.com/',
    image: 'https://firstchoicelaptops.com/og.png', description: CT.about?.value?.paras?.[0] || undefined, telephone: shop.phone_display || undefined, email: shop.email || undefined,
    address: shop.address ? { '@type': 'PostalAddress', streetAddress: shop.address, addressCountry: 'IN' } : undefined });
}

const META = {
  home: ['First Choice Laptops | Tested used laptops in Bengaluru', 'Tested, quality used laptops at fair prices. Tell us what you need it for, see today\'s stock and enquire on WhatsApp.'],
  laptops: ['Laptops in stock | First Choice Laptops', 'Today\'s used laptops from HP, Dell, Lenovo and more, tested, with a bill and shop warranty.'],
  laptop: ['Laptop | First Choice Laptops', 'A tested used laptop with a bill and shop warranty. Enquire on WhatsApp.'],
  about: ['About us | First Choice Laptops', 'A Bengaluru laptop dealer that tests every laptop and sells it with a bill and shop warranty.'],
  contact: ['Contact | First Choice Laptops', 'Shop address, timings, phone and WhatsApp for First Choice Laptops.']};
function route() {
  const h = (location.hash || '#home').slice(1), m = h.match(/^laptop-([a-z0-9]{10})$/);
  const prev = view;
  view = m ? 'laptop' : ['home', 'laptops', 'about', 'contact'].includes(h) ? h : 'home';
  if (m) { cur = m[1]; if (prev !== 'laptop') from = prev === 'home' ? '#home' : '#laptops'; }
  if (view === 'home' || view === 'about' || view === 'contact') fUse = null;
  const page = view === 'contact' ? 'about' : view;
  document.querySelectorAll('.view').forEach(e => e.classList.toggle('on', e.id === 'v-' + page));
  document.querySelectorAll('.links a[data-v]').forEach(a => { a.classList.toggle('on', a.dataset.v === view); a.toggleAttribute('aria-current', a.dataset.v === view); });
  document.querySelector('.links').classList.remove('open');
  document.body.classList.toggle('detail', view === 'laptop');
  document.querySelector('.back').textContent = from === '#home' ? '← Back to home' : '← Back to laptops';
  document.title = META[view][0]; document.querySelector('meta[name=description]').content = META[view][1];
  render();
  if (view === 'contact') $('contact').scrollIntoView(); else window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

Object.assign(window, { setUse, showPhoto, goBack, setBrand: b => { fBrand = b; render(); }, setSort: s => { fSort = s; render(); } });
$('yr').textContent = new Date().getFullYear();
route();
load();
// live: reload when the shop changes something; also when the page comes back into view, and every 5 minutes
sb.channel('site').on('postgres_changes', { event: '*', schema: 'public', table: 'site_ticks' }, () => load()).subscribe();
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
setInterval(() => { if (!document.hidden) load(); }, 5 * 60e3);
