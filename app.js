// First Choice Laptops website: a read-only copy of the laptops the shop switches on in the stock app.
// It reads only the two public views (public_site_laptops, public_site_shop) with the public key, and reloads when the
// shop changes something (site_ticks through Realtime; also on focus and every 5 minutes). No cart, no cookies, no tracking.
// Pages (hash): #home, #laptops, #laptop-<id> (one laptop), #repairs, #about, #contact (the About page, at its contact part),
// #warranty, #faq, #grades, #area-<name>, #guides, #guide-<name>. The same names work as addresses (/repairs, /area-kg-halli)
// for Google and shared links: Cloudflare Pages serves index.html for them, and route() reads the address.
const C = window.FCL_SITE || {};
const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const CACHE = 'fcl_site_cache';

let L = [], shop = {}, CT = {}, failed = false, loaded = false;   // CT: page content by section {value, custom}
let fUse = null, fBrand = 'All', fSort = 'new', fPrice = 0, view = 'home', cur = null;

const $ = id => document.getElementById(id);
const rs = n => '₹' + Number(n).toLocaleString('en-IN');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cld = (u, w) => /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(u || '') ? u.replace('/image/upload/', `/image/upload/f_auto,q_auto,w_${w}/`) : u;
const img = (u, w, alt, lazy = true) => u ? `<img src="${esc(cld(u, w))}" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ''}>` : '';

// Redraw only what changed: a reload must not close an open question or lose the place on the page
const setHTML = (id, h) => { const e = typeof id === 'string' ? $(id) : id; if (e._h !== h) { e._h = h; e.innerHTML = h; } };
const months = n => n % 12 === 0 && n ? (n === 12 ? '1 year' : n / 12 + ' years') : n + (n === 1 ? ' month' : ' months');
const facts = () => CT.facts?.value || {};
const val = k => CT[k]?.value;
const place = () => [facts().area, 'Bengaluru'].filter(Boolean).join(', ');
// "We accept UPI and cash" → "UPI and cash", for short lines
const payShort = () => { const p = (facts().pay || '').replace(/^we accept\s+/i, ''); return p && p[0].toUpperCase() + p.slice(1); };
// {area}, {timings}, {pay} and {warranty} in the shop's texts are always the current shop details
const fill = t => String(t || '').replace(/\{area\}, Bengaluru/g, place()).replace(/\{area\}/g, facts().area || 'Bengaluru').replace(/\{timings\}/g, shop.timings || '')
  .replace(/\{pay\}/g, facts().pay || '').replace(/\{warranty\}/g, months(shop.warranty_months ?? 6));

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
// on: false = off for now; the owner can switch it on in the app (Website → Page content → What will you use it for?)
// card: name / description on a computer; name2 / desc2 on a phone; chip: Laptops page; tag: on a laptop card; good: laptop page
const USES = [
  { k: 'student', ic: P('<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>'), name: 'Student', desc: 'Classes, assignments, online exams', name2: 'Student', desc2: 'Classes, assignments', chip: 'Student', tag: 'Student', good: 'Student' },
  { k: 'daily', ic: P('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2"/>'), name: 'Daily & office use', desc: 'Browsing, Office, YouTube, billing', name2: 'Daily & office', desc2: 'Browsing, Office, billing', chip: 'Daily & office', tag: 'Daily use', good: 'Daily & office' },
  { k: 'coding', ic: P('<path d="M9 8l-4 4 4 4M15 8l4 4-4 4"/>'), name: 'Coding', desc: 'Programming, many tabs, light virtual machines', name2: 'Coding', desc2: 'Programming, many tabs', chip: 'Coding', tag: 'Coding', good: 'Coding' },
  { k: 'editing', ic: P('<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>'), name: 'Photo & video editing', desc: 'Photoshop, Premiere, large files', name2: 'Editing', desc2: 'Photoshop, Premiere', chip: 'Photo & video editing', tag: 'Editing', good: 'Editing' },
  { k: 'gaming', on: false, ic: P('<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 11v3M5.5 12.5h3"/><circle cx="16" cy="12" r=".6" fill="currentColor"/><circle cx="18" cy="14" r=".6" fill="currentColor"/>'), name: 'Gaming', desc: 'Needs a graphics card. Ask us first', name2: 'Gaming', desc2: 'Ask us first', chip: 'Gaming', tag: 'Gaming', good: 'Gaming' },
  { k: 'rough', on: false, ic: P('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>'), name: 'Rough use & travel', desc: 'Strong body for field work and travel', name2: 'Rough use', desc2: 'Field work, travel', chip: 'Rough use & travel', tag: 'Rough use', good: 'Rough use' }];
// The shop's own names and texts (Website → Page content). Unchanged ones keep the shorter forms for phones, chips and tags.
const RANGES = [['Any price', 0, Infinity], ['Under ₹15k', 0, 14999], ['₹15–20k', 15000, 20000], ['₹20–30k', 20001, 30000], ['Above ₹30k', 30001, Infinity]];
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
  fBrand = 'All'; if (!fUse) fPrice = 0; fSort = fUse ? 'lo' : 'new';   // a budget picked first stays with the use
  if (view !== 'laptops') location.hash = 'laptops'; else render();
}

// ---------- WhatsApp ----------
const title = i => [i.brand, i.model].filter(Boolean).join(' ') || [i.brand, i.cpu].filter(Boolean).join(' ') || 'Laptop';
function waText(i, kind) {
  if (i) return `Hi First Choice Laptops, I'm interested in the ${title(i)} (${[i.cpu, i.ram && (i.ram === 'NA' ? 'RAM NA' : i.ram), i.storage].filter(Boolean).join(', ')}) listed at ${rs(i.web_price)}.${fUse ? ` I need it for ${U(fUse).chip.toLowerCase()}.` : ''} Is it available? Ref: ${i.web_public_id}`;
  if (kind === 'upgrade') return 'Hi First Choice Laptops, I want to upgrade my laptop\'s RAM/SSD. Model: ___';
  if (kind === 'repair') return 'Hi First Choice Laptops, I need a laptop repair. Laptop: ___. Problem: ___.';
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

// Forms: nothing is stored or sent by the website; they only open WhatsApp with the message written
function openWa(form, text) {
  if (!shop.wa_number) { form.querySelector('.err').textContent = 'We could not load our WhatsApp number. Please try again.'; return; }
  form.querySelector('.err').textContent = '';
  window.open(`https://wa.me/${shop.wa_number}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}
function sendRequest(e) {
  e.preventDefault();
  const f = e.target, v = k => f.elements[k].value.trim(), need = v('need'), use = v('use'), bd = v('budget');
  if (!need && !use) { f.querySelector('.err').textContent = 'Write what you need, or choose what it is for.'; f.elements.need.focus(); return false; }
  openWa(f, ['Hi First Choice Laptops, I\'m looking for a laptop.', need && `I need: ${need}.`, use && `Use: ${U(use).chip}.`, bd && `Budget: ${/^[\d,\s]+$/.test(bd) ? rs(bd.replace(/\D/g, '')) : bd}.`, 'Do you have one, or can you get one?'].filter(Boolean).join(' '));
  return false;
}
function sendRepair(e) {
  e.preventDefault();
  const f = e.target, v = k => f.elements[k].value.trim();
  const miss = !v('model') ? 'model' : v('problem') === 'Something else' && !v('details') ? 'details' : '';
  if (miss) { f.querySelector('.err').textContent = miss === 'model' ? 'Write your laptop\'s brand and model.' : 'Write what the problem is.'; f.elements[miss].focus(); return false; }
  openWa(f, ['Hi First Choice Laptops, I want to book a laptop repair.', `Laptop: ${v('model')}.`, `Problem: ${v('problem')}.`, v('details') && `Details: ${v('details').replace(/\.?\s*$/, '')}.`, v('when') && `I can come: ${v('when')}.`, 'I understand the final price is confirmed after you check it.'].filter(Boolean).join(' '));
  return false;
}
function bookRepair(n) {
  const x = val('repairs')?.items?.[n]; if (x) $('bk-problem').value = x.t;
  $('book').scrollIntoView({ behavior: 'smooth' }); $('book').elements.model.focus({ preventScroll: true });
}

// ---------- pieces ----------
const specs = i => `<div class="specs">${[i.cpu, i.ram && (i.ram === 'NA' ? 'RAM NA' : i.ram), i.storage && (i.storage === 'NA' ? 'Storage NA' : i.storage)].filter(Boolean).map(s => `<span>${esc(s)}</span>`).join('')}</div>`;
const tags = (i, f = 'tag') => { const k = (i.web_uses || []).filter(k => U(k) && U(k).on !== false); return k.length ? `<div class="good">${k.map(k => `<span>✓ ${esc(U(k)[f])}</span>`).join('')}</div>` : ''; };
const priceHTML = i => `<div class="price">${rs(i.web_price)}${i.web_old_price > i.web_price ? `<s>${rs(i.web_old_price)}</s>` : ''}</div>`;
const open = i => `location.hash='laptop-${i.web_public_id}'`;
const wty = i => i.warranty_months ? months(i.warranty_months) + ' warranty' : '';
const factLine = i => { const t = [i.battery && `Battery ${i.battery}%`, wty(i)].filter(Boolean); return t.length ? `<div class="fx">${t.map(x => `<span>${x}</span>`).join('')}</div>` : ''; };
function card(i, home) {
  const ph = i.photo_urls || [];
  return `<article class="card">
   <button class="ph" onclick="${open(i)}" aria-label="See ${esc(title(i))}">${img(ph[0], 600, title(i))}
     ${i.web_label ? `<span class="badge ${i.web_label === 'price_drop' ? 'g' : ''}">${LABEL[i.web_label]}</span>` : ''}
     ${ph.length > 1 ? `<span class="count">${ph.length} photos</span>` : ''}</button>
   <div class="bd">
     <div><div class="bn">${esc([i.brand, i.condition].filter(Boolean).join(' · '))}</div><h3>${esc(i.model || i.cpu || 'Laptop')}</h3></div>
     ${specs(i)}${tags(i)}${factLine(i)}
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
  $('uses-home').innerHTML = usesOn().map(u => `<button class="use" onclick="setUse('${u.k}')"><span class="ic">${u.ic}</span><span><b><span class="lg">${esc(u.name)}</span><span class="sm">${esc(u.name2)}</span></b><span class="d lg">${esc(u.desc)}</span><span class="d sm">${esc(u.desc2)}</span></span></button>`).join('');
  $('home-grid').innerHTML = notice() + (L.slice(0, 4).map(i => card(i, true)).join('') || waiting() || (failed ? '' : EMPTY));
  // laptops
  $('uses-lap').innerHTML = usesOn().map(u => `<button class="chip ${fUse === u.k ? 'on' : ''}" aria-pressed="${fUse === u.k}" onclick="setUse('${u.k}')">${esc(u.chip)}</button>`).join('');
  setHTML('rq-use', '<option value="">Choose (optional)</option>' + usesOn().map(u => `<option value="${u.k}">${esc(u.chip)}</option>`).join(''));
  const brands = ['All', ...new Set(L.map(i => i.brand).filter(Boolean))];
  if (!brands.includes(fBrand)) fBrand = 'All';
  $('filters').innerHTML = brands.map(b => `<button class="chip ${b === fBrand ? 'on' : ''}" aria-pressed="${b === fBrand}" onclick="setBrand('${esc(b)}')">${b === 'All' ? 'All brands' : esc(b)}</button>`).join('') +
    `<label class="sort">Sort <select onchange="setSort(this.value)"><option value="new" ${fSort === 'new' ? 'selected' : ''}>Newest first</option><option value="lo" ${fSort === 'lo' ? 'selected' : ''}>Price: low to high</option><option value="hi" ${fSort === 'hi' ? 'selected' : ''}>Price: high to low</option></select></label>`;
  // a second tap on the chosen budget clears it
  $('prices').innerHTML = RANGES.slice(1).map((r, j) => `<button class="chip ${j + 1 === fPrice ? 'on' : ''}" aria-pressed="${j + 1 === fPrice}" onclick="setPrice(${j + 1 === fPrice ? 0 : j + 1})">${r[0]}</button>`).join('');
  $('gradelink').hidden = !val('grades');
  const A = L.filter(i => i.web_price >= RANGES[fPrice][1] && i.web_price <= RANGES[fPrice][2] && (fBrand === 'All' || i.brand === fBrand) && (!fUse || (i.web_uses || []).includes(fUse)));
  if (fSort === 'lo') A.sort((a, b) => a.web_price - b.web_price);
  if (fSort === 'hi') A.sort((a, b) => b.web_price - a.web_price);
  const n = A.length;
  $('best').innerHTML = fUse && fUse !== 'gaming' ? `<div class="best"><div><b>Best for ${esc(U(fUse).chip.toLowerCase())}${fPrice ? ', ' + RANGES[fPrice][0] : ''}</b><p>${n ? `${n} laptop${n === 1 ? ' suits' : 's suit'} this, cheapest first.` : 'Nothing in stock suits this right now.'} Not sure? Send us your budget.</p></div>
    <div class="btns"><a class="btn wa" href="#" data-wa="general">Ask with my budget</a><button class="btn line" onclick="setUse('${fUse}')">Show all laptops</button></div></div>` : '';
  $('all-grid').innerHTML = notice() + (A.map(i => card(i)).join('') || waiting() || (failed && !L.length ? '' : fPrice && L.length ? `<div class="empty">No laptop in this price range right now. <button class="btn line" onclick="setPrice(0)">Show any price</button></div>` : fUse === 'gaming' ? ''
    : fUse ? `<div class="empty">No laptop in stock right now for ${esc(U(fUse).chip.toLowerCase())}. <a href="#" data-wa="general">Message us on WhatsApp</a> and we'll find one for you.</div>`
    : fBrand !== 'All' ? `<div class="empty">No ${esc(fBrand)} laptops right now. <a href="#" data-wa="general">Message us</a> and we'll tell you when one comes in.</div>` : EMPTY));
  $('gamebox').innerHTML = fUse === 'gaming' ? `<div class="gamebox"><b>Looking for a gaming laptop?</b><p>Most of our laptops are business laptops without a graphics card. Tell us which games you play and we'll tell you honestly what can run them.</p><a class="btn wa" href="#" data-wa="gaming">Ask about gaming on WhatsApp</a></div>` : '';
  // one laptop
  if (view === 'laptop') laptopPage();
  pageContent();
  repairsPage();
  if (view === 'page') textPage();
  shared();
  // contact
  $('c-emailrow').hidden = !shop.email;
  if (shop.email) { $('c-email').textContent = shop.email; $('c-email').href = 'mailto:' + shop.email; }
  $('c-addr').textContent = shop.address || (loaded && CT.facts ? place() : '–');
  $('c-time').textContent = shop.timings || '–';
  const same = shop.wa_number && shop.phone_display && shop.wa_number.endsWith(shop.phone_display.replace(/\D/g, '').slice(-10));
  $('c-phone').textContent = (shop.phone_display || (shop.wa_number ? '+' + shop.wa_number : '–')) + (same ? ' (same number for WhatsApp)' : '');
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
      <dl class="dl">${i.cpu ? `<dt>Processor</dt><dd>${esc(longCpu(i.cpu))}</dd>` : ''}${i.ram ? `<dt>RAM</dt><dd>${esc(i.ram)}</dd>` : ''}${i.storage ? `<dt>Storage</dt><dd>${esc(i.storage)}</dd>` : ''}${i.screen ? `<dt>Screen</dt><dd>${esc(i.screen)}</dd>` : ''}${i.battery ? `<dt>Battery health</dt><dd>${i.battery}%</dd>` : ''}${i.condition ? `<dt>Condition</dt><dd>${esc(i.condition)}, tested${val('grades') ? ' (<a href="#grades">what this means</a>)' : ''}</dd>` : ''}${wty(i) ? `<dt>Warranty</dt><dd>${months(i.warranty_months)}</dd>` : ''}</dl>
      ${(i.web_uses || []).length ? `<div><div class="gf">Good for</div>${tags(i, 'good')}</div>` : ''}
      <p style="color:#36415A">${i.web_note ? esc(i.web_note.replace(/\.?\s*$/, '.')) + ' ' : ''}Comes with a bill${i.warranty_months === 0 ? '' : ' and shop warranty'}.</p>
      ${val('tests')?.items?.length ? `<p class="tl"><b>Tested:</b> ${esc(val('tests').items.join(', '))}</p>` : ''}
      <a class="btn wa" href="#" data-wa="${i.web_public_id}">Enquire on WhatsApp</a>
      ${CT.facts ? `<p class="facts" style="font-size:14px;text-align:center">${[`Visit our shop in ${esc(facts().area || 'Bengaluru')} to see it`, facts().pay && esc(facts().pay)].filter(Boolean).join(' · ')}</p>` : ''}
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
  // 3 lines on a computer, 2 on a phone
  if (home) { $('t-h1').innerHTML = `${esc(home.h1[0])}<br>${esc(home.h1[1])} <br class="lg">${esc(home.h1[2])}`; two('t-sub', home.sub, home.sub_phone); $('t-b1').textContent = home.btn1; $('t-b2').textContent = home.btn2; }
  if (uses) { $('t-ut').textContent = uses.title; two('t-us', uses.sub, uses.sub); }
  // Why and About always come from the app (default or changed), so {warranty}, {pay} and {area} are the shop's own
  const whyV = val('why'), aboutV = val('about');
  if (why) two('t-wt', why.title, why.title);
  if (whyV) $('t-why').innerHTML = whyV.items.map(x => `<div class="it"><b>${esc(fill(x.t))}</b><p>${esc(fill(x.p))}${/repair/i.test(x.t) ? ' <a class="ilink" href="#repairs">See repair prices</a>' : ''}</p></div>`).join('');
  if (how) { $('t-ht').textContent = how.title; $('t-how').innerHTML = how.steps.map(x => `<div><b>${esc(x.t)}</b><p>${esc(x.p)}</p></div>`).join(''); }
  if (aboutV) { $('t-at').textContent = aboutV.title; $('t-about').innerHTML = aboutV.paras.map(p => `<p>${esc(fill(p))}</p>`).join(''); }
  const showAn = !!(an?.on && an.text && (!an.until || an.until >= todayIN()));
  $('announce').hidden = !showAn; if (showAn) $('announce').textContent = an.text;
}

// ---------- repairs ----------
const fromPrice = p => p ? `Starts from ${rs(p)}` : 'Ask us for the price';
function repairsPage() {
  const r = val('repairs');
  if (!r) { setHTML('rp-list', failed ? '<div class="empty">We could not load the repair list right now. Please try again, or message us.</div>' : waiting()); return; }
  $('rp-title').textContent = fill(r.title); $('rp-intro').textContent = fill(r.intro);
  setHTML('bk-problem', [...r.items.map(x => x.t), 'Something else'].map(t => `<option>${esc(t)}</option>`).join(''));
  $('bk-note').textContent = [shop.timings && 'Open ' + shop.timings, place(), payShort()].filter(Boolean).join(' · ');
  setHTML('rp-list', r.items.length ? `<div class="plist">${r.items.map((x, n) => `<div><b>${esc(x.t)}</b><span class="from">${x.price ? `<small>Starts from</small> ${rs(x.price)}` : 'Ask us for the price'}</span><button class="btn line" onclick="bookRepair(${n})" aria-label="Book: ${esc(x.t)}">Book</button></div>`).join('')}</div><p class="warnnote">${esc(fill(r.note))}</p>` : '');
  setHTML('rp-up', `<div class="boxed"><h2>${esc(r.up_t)}</h2><p>${esc(fill(r.up_p))}${r.up_price ? ` <b>${fromPrice(r.up_price)}.</b>` : ''}</p><a class="btn wa" href="#" data-wa="upgrade">Ask the upgrade price</a></div>`);
}

// ---------- warranty, questions, grades, areas, guides ----------
const areaTitle = a => `Laptop shop in ${a.name}, Bengaluru`;
const paras = t => fill(t).split(/\n\s*\n/).map(p => `<p>${esc(p.trim())}</p>`).join('');
// the condition grades: on their own page and under the questions
const gradesHTML = (g, h) => `<${h} class="pgh">${esc(g.title)}</${h}><p class="mutep" style="margin-top:6px">${esc(fill(g.intro))}</p><div class="gr">${[['A', 'Excellent'], ['B', 'Very good'], ['C', 'Good']].map(([k, n]) => `<div>${g.items[k].photo ? img(g.items[k].photo, 600, n + ' condition, example') : ''}<div class="p"><span class="gp ${k}">${n}</span><p>${esc(fill(g.items[k].p))}</p></div></div>`).join('')}</div>`;
const GONE = '<div class="empty">This page is not on the website. <a href="#laptops">See the laptops in stock</a>.</div>';
// What the page is: [title, description, body]; null when there is nothing to show
function pageOf(h) {
  const w = val('warranty'), q = val('faq'), g = val('grades'), a = (val('areas')?.items || []), gd = (val('guides')?.items || []);
  const wrap = (t, b) => `<div class="txt"><h1 class="pgh">${esc(t)}</h1>${b}</div>`;
  if (h === 'warranty' && w) return [w.title, fill(w.paras[0]), wrap(w.title, w.paras.map(p => `<p>${esc(fill(p))}</p>`).join('')) + '<a class="btn wa" style="margin-top:20px" href="#" data-wa="general">Ask us on WhatsApp</a>'];
  if (h === 'faq' && q?.items.length) return [q.title, q.items.map(x => x.q).join(' ').slice(0, 155), wrap(q.title, '<p class="mutep">Can\'t find your answer? <a class="ilink" href="#" data-wa="general">Ask us on WhatsApp</a></p>' + q.items.map(x => `<details><summary>${esc(fill(x.q))}</summary><p>${esc(fill(x.a))}</p></details>`).join('')) + (g ? `<div class="gband">${gradesHTML(g, 'h2')}</div>` : '')];
  if (h === 'grades' && g) return [g.title, fill(g.intro), `${gradesHTML(g, 'h1')}${testsHTML()}<a class="btn pri" style="margin-top:22px" href="#laptops">See laptops</a>`];
  if (h.startsWith('area-')) { const x = a.find(x => 'area-' + x.slug === h); return x ? [areaTitle(x), fill(x.p).split('\n')[0].slice(0, 155), wrap(areaTitle(x), paras(x.p) + '<div class="btns" style="margin-top:20px"><a class="btn pri" href="#laptops">See laptops</a><a class="btn line" href="#repairs">Repairs</a><a class="btn wa" href="#" data-wa="general">WhatsApp us</a></div>')] : null; }
  if (h === 'guides' && gd.length) return ['Guides', 'Simple guides to choosing a used laptop.', `<h1 class="pgh">Guides</h1><div class="grid" style="margin-top:18px">${gd.map(x => `<a class="boxed" style="margin:0;text-decoration:none" href="#guide-${x.slug}"><b>${esc(x.t)}</b></a>`).join('')}</div>`];
  if (h.startsWith('guide-')) { const x = gd.find(x => 'guide-' + x.slug === h); if (!x) return null;
    const fit = x.use ? L.filter(i => (i.web_uses || []).includes(x.use)).slice(0, 4) : [];
    return [x.t, fill(x.p).split('\n')[0].slice(0, 155), wrap(x.t, paras(x.p)) + (fit.length ? `<h2 class="sub">Laptops that suit this</h2><div class="grid box">${fit.map(i => card(i)).join('')}</div>` : '')]; }
  return null;
}
function textPage() {
  const p = pageOf(cur);
  setHTML('pg', p ? p[2] : !loaded ? waiting() : failed && !Object.keys(CT).length ? notice() || GONE : GONE);
  if (p) meta(p[0] + (cur.startsWith('area-') ? ' | First Choice Laptops' : ` | First Choice Laptops, ${place()}`), p[1]);
}
const testsHTML = () => { const t = val('tests'); return t?.items?.length ? `<h2 class="sub">${esc(t.title)}</h2><ul class="ticks">${t.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''; };

// ---------- shown in several places: what we test, Google reviews, social links, payment, footer ----------
const SOC = { instagram: ['Instagram', '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/>'],
  youtube: ['YouTube', '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9.2v5.6l5-2.8z" fill="currentColor"/>'], facebook: ['Facebook', '<path d="M14 21v-8h3l.5-3.5H14V7.4c0-1 .4-1.9 1.9-1.9H18V2.3C17.6 2.2 16.600 2 15.500 2 12.800 2 11 3.700 11 6.800v2.700H8V13h3v8z"/>'] };
const web = u => /^https:\/\//.test(u || '') ? u : '';
function shared() {
  const f = facts();
  const t = val('tests');
  setHTML('h-tests', t?.items?.length ? `<h2>${esc(t.title)}</h2><ul class="ticks">${t.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
  document.querySelectorAll('[data-social]').forEach(e => setHTML(e, Object.keys(SOC).filter(k => web(f[k])).map(k => `<a href="${esc(f[k])}" target="_blank" rel="noopener" aria-label="${SOC[k][0]}">${P(SOC[k][1])}</a>`).join('')));
  // the rating and the count are typed in by the owner, and shown only with the link to the real reviews
  document.querySelectorAll('[data-google]').forEach(e => setHTML(e, !web(f.google) ? '' : e.dataset.google === 'card'
    ? `<div class="gcard"><small>Google reviews</small>${f.rating ? `<b>${f.rating} ★</b>` : ''}${f.reviews ? `<p>${f.reviews} reviews from real customers</p>` : ''}<a class="btn line" href="${esc(f.google)}" target="_blank" rel="noopener">See our Google reviews</a></div>`
    : `<div class="rev">${f.rating ? `<b>★ ${f.rating}${f.reviews ? ` from ${f.reviews} Google reviews` : ' on Google'}</b>` : ''}<a class="btn line" href="${esc(f.google)}" target="_blank" rel="noopener">See our Google reviews</a></div>`));
  $('band').hidden = !$('h-tests').innerHTML && !$('band').querySelector('[data-google]').innerHTML;
  $('c-payrow').hidden = !f.pay; $('c-pay').textContent = payShort();
  $('f-line').textContent = [`Laptop shop and repairs in ${place()}`, shop.timings, payShort()].filter(Boolean).join(' · ');
  $('nav-faq').hidden = !val('faq')?.items.length;
  // real addresses (not #) so Google can find these pages; from a folder on a computer only # works
  const to = p => (location.protocol === 'file:' ? '#' : '') + p;
  const more = [val('warranty') && ['warranty', 'Warranty'], val('grades') && ['grades', 'Condition grades'], val('guides')?.items.length && ['guides', 'Guides'],
    ...(val('areas')?.items || []).map(a => ['area-' + a.slug, areaTitle(a)])].filter(Boolean);
  setHTML('f-nav', [['laptops', 'Laptops'], ['repairs', 'Repairs'], val('faq')?.items.length && ['faq', 'Questions'], ['about', 'About'], ['contact', 'Contact'], ...more].filter(Boolean).map(([p, t]) => `<a href="${to(p)}" onclick="location.hash='${p}';return false">${esc(t)}</a>`).join(''));
}

// Google: the shop as a local business, from the shop details. No rating here: Google does not allow a shop's own rating.
function jsonLd() {
  if (!shop.address && !shop.phone_display) return;
  const f = facts(), soc = ['instagram', 'youtube', 'facebook', 'google'].map(k => web(f[k])).filter(Boolean);
  $('ld').textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'ComputerStore', name: 'First Choice Laptops', url: 'https://firstchoicelaptops.com/',
    image: 'https://firstchoicelaptops.com/og.png', description: CT.about?.value?.paras?.[0] || undefined, telephone: shop.phone_display || undefined, email: shop.email || undefined,
    address: { '@type': 'PostalAddress', streetAddress: shop.address || f.area || undefined, addressLocality: 'Bengaluru', addressRegion: 'Karnataka', addressCountry: 'IN' },
    areaServed: (val('areas')?.items || []).map(a => a.name + ', Bengaluru'), paymentAccepted: f.pay ? f.pay.replace(/^we accept /i, '') : undefined, sameAs: soc.length ? soc : undefined });
}

const META = {
  home: ['First Choice Laptops | Tested used laptops in {place}', 'Tested, quality used laptops at fair prices. Tell us what you need it for, see today\'s stock and enquire on WhatsApp.'],
  laptops: ['Laptops in stock | First Choice Laptops', 'Today\'s used laptops from HP, Dell, Lenovo and more, tested, with a bill and shop warranty.'],
  laptop: ['Laptop | First Choice Laptops', 'A tested used laptop with a bill and shop warranty. Enquire on WhatsApp.'],
  about: ['About us | First Choice Laptops', 'A Bengaluru laptop dealer that tests every laptop and sells it with a bill and shop warranty.'],
  repairs: ['Laptop repairs in {place} | First Choice Laptops', 'Screen, keyboard, battery, hinge and motherboard repairs. See the starting prices and book on WhatsApp.'],
  page: ['First Choice Laptops', 'Tested used laptops with a bill and shop warranty.'],
  contact: ['Contact | First Choice Laptops', 'Shop address, timings, phone and WhatsApp for First Choice Laptops.']};
function meta(t, d) { document.title = t.replace('{place}', place()); document.querySelector('meta[name=description]').content = d; }
const PAGES = ['home', 'laptops', 'repairs', 'about', 'contact'], TEXT = /^(warranty|faq|grades|guides|area-[a-z0-9-]+|guide-[a-z0-9-]+)$/;
// the page from the #, else from the address (/repairs)
const here = () => location.hash.slice(1) || (location.protocol === 'file:' ? '' : location.pathname.split('/').pop().replace(/\.html$/, '')) || 'home';
function route() {
  const h = here(), m = h.match(/^laptop-([a-z0-9]{10})$/);
  if (['finder', 'request', 'book'].includes(h)) return;
  const prev = view;
  view = m ? 'laptop' : TEXT.test(h) ? 'page' : PAGES.includes(h) ? h : 'home';
  if (view === 'page') cur = h;
  if (m) { cur = m[1]; if (prev !== 'laptop') from = prev === 'home' ? '#home' : '#laptops'; }
  if (view !== 'laptops' && view !== 'laptop') fUse = null;
  const page = view === 'contact' ? 'about' : view;
  document.querySelectorAll('.view').forEach(e => e.classList.toggle('on', e.id === 'v-' + page));
  const here2 = view === 'page' ? cur : view;
  document.querySelectorAll('.links a[data-v]').forEach(a => { a.classList.toggle('on', a.dataset.v === here2); a.toggleAttribute('aria-current', a.dataset.v === here2); });
  document.querySelector('.links').classList.remove('open');
  document.body.classList.toggle('detail', view === 'laptop');
  document.querySelector('.back').textContent = from === '#home' ? '← Back to home' : '← Back to laptops';
  meta(...META[view]);
  document.querySelector('link[rel=canonical]').href = 'https://firstchoicelaptops.com/' + (view === 'home' ? '' : h);
  render();
  if (view === 'contact') $('contact').scrollIntoView(); else window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

Object.assign(window, { setUse, showPhoto, goBack, sendRequest, sendRepair, bookRepair, setPrice: k => { fPrice = k; render(); }, setBrand: b => { fBrand = b; render(); }, setSort: s => { fSort = s; render(); } });
$('yr').textContent = new Date().getFullYear();
route();
load();
// live: reload when the shop changes something; also when the page comes back into view, and every 5 minutes
sb.channel('site').on('postgres_changes', { event: '*', schema: 'public', table: 'site_ticks' }, () => load()).subscribe();
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
setInterval(() => { if (!document.hidden) load(); }, 5 * 60e3);
