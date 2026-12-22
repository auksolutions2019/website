// Website browser test: every page at 1440 px and 390 px against tests/standin.mjs (tests/fixture.json), not logged in.
//   PUPPETEER_DIR=<folder with node_modules/puppeteer-core> BROWSER=<path to chrome.exe or msedge.exe> node tests/site.mjs
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { startStandin, VIEWS } from './standin.mjs';

const here = dirname(fileURLToPath(import.meta.url)), shots = join(here, 'screenshots'); mkdirSync(shots, { recursive: true });
const puppeteer = createRequire(join(process.env.PUPPETEER_DIR || here, 'package.json'))('puppeteer-core');
let pass = 0, fail = 0; const errors = [];
const ok = (c, n, x = '') => { if (c) { pass++; console.log('  PASS', n); } else { fail++; console.log('  FAIL', n, x); } };
const wait = ms => new Promise(r => setTimeout(r, ms));
const S = await startStandin();
const w0 = S.data.public_site_laptops.find(l => l.battery === 88).web_public_id;   // the laptop with its own details
const browser = await puppeteer.launch({ executablePath: process.env.BROWSER, headless: true, protocolTimeout: 30000, args: ['--no-sandbox'] });

console.log('The website (public, not logged in)');
const sp = await browser.newPage(); await sp.setViewport({ width: 1440, height: 900 });
sp.on('pageerror', e => errors.push('site pageerror: ' + e.message));
sp.on('console', m => { if (m.type() === 'error' && !/realtime|websocket|WebSocket|Failed to load resource|res\.cloudinary|maps\.google|fonts\./i.test(m.text())) errors.push('site console: ' + m.text()); });
await sp.goto(S.url, { waitUntil: 'networkidle0' }); await wait(1200);
const txt = () => sp.$eval('main', e => e.innerText);
ok(/2\s*laptops in stock/.test(await txt()) && /₹15,000\s*starting price/.test(await txt()), 'home: 2 laptops in stock, from ₹15,000');
ok(await sp.$$eval('#home-grid .card', c => c.length) === 2, 'home: the 2 laptops switched on, nothing else');
ok(/Big Diwali sale\./.test(await sp.$eval('#t-h1', e => e.innerText)) && /Your best\s*choice ever\./.test(await sp.$eval('#t-h1', e => e.innerText)), 'the headline from Page content (line 1 saved, lines 2 and 3 the default)');
ok(await sp.$eval('#announce', e => !e.hidden && /Diwali offer: ₹1,000 off on i7 laptops/.test(e.innerText)), 'the announcement bar');
ok(await sp.$$eval('#uses-home .use .ic svg', e => e.length) === 4, 'home: 4 use cards with icons');
ok(/Why buy from First Choice/.test(await txt()) && /Clear prices/.test(await txt()) && /How buying works/.test(await txt()) && !/Exchange/i.test(await txt()), 'home: why buy (no exchange) and how buying works');
ok(/We repair laptops too/.test(await txt()) && /24\/7 support on WhatsApp/.test(await txt()) && await sp.$$eval('#t-why .it', e => e.length) === 5 && await sp.$$eval('#uses-home .use', u => u.length) === 4 && !/gaming|rough/i.test(await sp.evaluate(() => document.body.innerText + document.getElementById('rq-use').textContent + document.getElementById('uses-lap').textContent)), 'home: 5 why cards (repairs, 24/7 WhatsApp); no gaming or rough use');
const band = await sp.$eval('#band', e => e.hidden ? '' : e.innerText);
ok(/What we test on every laptop/.test(band) && /Webcam/.test(band) && /4\.6 ★/.test(band) && /120 reviews/.test(band) && /See our Google reviews/.test(band), 'home: the dark band with what we test and the Google rating', band || await sp.$eval('#band', e => e.outerHTML.slice(0, 400)));
ok(/Laptop shop and repairs in KG Halli, Bengaluru · .+ · UPI and cash/.test(await sp.$eval('#f-line', e => e.innerText)), 'footer line: shop, area, timings, payment', await sp.$eval('#f-line', e => e.innerText));
ok(await sp.$eval('a.cta', e => /WhatsApp us/.test(e.innerText)).catch(() => false), 'menu: the green "WhatsApp us" button');
ok(await sp.$$eval('.links [data-social] a', a => a.map(x => x.getAttribute('aria-label')).join()) === 'Instagram', 'social: only the filled link shows');
ok(await sp.$$eval('.links a[data-v]', a => a.map(x => x.textContent).join(' · ')) === 'Home · Laptops · Repairs · About · Contact · Questions', 'menu: Home · Laptops · Repairs · About · Contact · Questions');
ok(!/sticker/i.test(await sp.content()) && S.data.public_site_laptops.every(l => !('code' in l)), 'no sticker code anywhere on the website');
const wa = await sp.$eval('#home-grid .card a[data-wa]', a => decodeURIComponent(a.href));
ok(/^https:\/\/wa\.me\/919876543210\?text=Hi First Choice Laptops, I'm interested in the .+ listed at ₹1[58],[05]00\. Is it available\? Ref: [a-z0-9]{10}$/.test(wa), 'WhatsApp: the shop number, laptop, price and Ref', wa);
await sp.screenshot({ path: join(shots, '15-site-desktop.png'), fullPage: true });
// one laptop: its own page
await sp.click('#home-grid .card button.ph'); await wait(500);
ok(await sp.$eval('#v-laptop', e => e.classList.contains('on')) && /^#laptop-[a-z0-9]{10}$/.test(await sp.evaluate(() => location.hash)), 'tap a laptop: its own page, with its own link');
const lpt = await sp.$eval('#lp', e => e.innerText);
ok(/Processor\s*Intel Core i5, 8th Gen/.test(lpt) && /RAM\s*16 GB/.test(lpt), 'laptop page: full specs ("Intel Core i5, 8th Gen")', lpt.slice(0, 200));
await sp.evaluate(id => { location.hash = 'laptop-' + id; }, w0); await wait(500);
const lp0 = await sp.$eval('#lp', e => e.innerText);
ok(/Screen\s*14" Full HD/.test(lp0) && /Excellent, tested/.test(lp0) && /Excellent condition/.test(lp0), 'laptop page: screen and condition from the app', lp0.slice(0, 300));
ok(/Battery health\s*88%/.test(lp0) && /Warranty\s*3 months/.test(lp0) && /Tested: Battery, Keyboard/.test(lp0) && /Visit our shop in KG Halli.* to see it · We accept UPI and cash/.test(lp0) && /Excellent, tested/.test(lp0) && !/what this means/.test(lp0), 'laptop page: battery, warranty, tests, payment and where to visit', lp0.slice(0, 600));
ok(/Message that opens in WhatsApp:/.test(lpt) && /Comes with a bill and shop warranty\./.test(lpt), 'laptop page: the WhatsApp message shown, bill and warranty line');
ok(await sp.$eval('.back', e => getComputedStyle(e).display !== 'none') && await sp.$eval('.links', e => getComputedStyle(e).display === 'none'), 'laptop page: "Back" instead of the menu');
await sp.screenshot({ path: join(shots, '13-site-laptop.png'), fullPage: true });
const deep = await sp.evaluate(() => location.href);
await sp.click('.back'); await wait(400);
ok(await sp.evaluate(() => location.hash) === '#home', 'Back goes to where you came from');
await sp.goto('about:blank'); await sp.goto(deep, { waitUntil: 'networkidle0' }); await wait(1200);
ok(await sp.$eval('#v-laptop', e => e.classList.contains('on')) && /Enquire on WhatsApp/.test(await sp.$eval('#lp', e => e.innerText)), 'the laptop link opens that laptop directly');
// laptops page
await sp.evaluate(() => { location.hash = 'laptops'; }); await wait(400);
ok(/Laptops in stock/.test(await txt()) && /All brands/.test(await txt()), 'laptops page: title, uses and brands as chips');
await sp.evaluate(() => setUse('editing')); await wait(300);
ok(/Best for photo & video editing/.test(await txt()) && /Ask with my budget/.test(await txt()) && /Show all laptops/.test(await txt()), 'pick a use: "Best for …", "Ask with my budget", "Show all laptops"');
ok(decodeURIComponent(await sp.$eval('#best a[data-wa]', a => a.href)).includes('I need a laptop for photo & video editing. My budget is ₹____'), 'budget message names the use');
await sp.evaluate(() => setUse('coding')); await wait(300);
await sp.screenshot({ path: join(shots, '16-site-laptops.png'), fullPage: true });
await sp.evaluate(() => setUse('gaming')); await wait(300);
ok(/business laptops without a graphics card/.test(await txt()) && /Ask about gaming on WhatsApp/.test(await txt()), 'gaming: the honest note and its own WhatsApp button');
ok(decodeURIComponent(await sp.$eval('#gamebox a[data-wa]', a => a.href)).includes('for gaming. I play ____'), 'gaming message asks which games');
// price range, with use and brand
await sp.evaluate(() => { setUse('gaming'); }); await sp.evaluate(() => { document.querySelectorAll('#prices .chip')[1].click(); }); await wait(200);
ok(await sp.$$eval('#all-grid .card', c => c.length) === 2, 'price ₹15–20k: both laptops (₹15,000 and ₹18,500)');
await sp.evaluate(() => setUse('coding')); await wait(200);
ok(/Best for coding, ₹15–20k/.test(await sp.$eval('#best', e => e.innerText)), 'the banner names the use and the budget', await sp.$eval('#best', e => e.innerText));
await sp.evaluate(() => setPrice(1)); await wait(200);
ok(await sp.$$eval('#all-grid .card', c => c.length) === 0 && /No laptop in this price range/.test(await txt()), 'under ₹15k: none, with a way back');
await sp.evaluate(() => { setPrice(0); setUse('coding'); }); await wait(200);   // tapping the use again shows all
ok(/Battery 88%\s*3 months warranty/.test(await txt()) && /6 months warranty/.test(await txt()), 'cards: battery health and warranty (its own, or the usual 6 months)', await sp.$eval('#all-grid', e => e.innerText.slice(0, 400)));
// the two forms open WhatsApp with the message, and store nothing
await sp.evaluate(() => { window._wa = []; window.open = u => { window._wa.push(decodeURIComponent(u)); }; });
const wa1 = () => sp.evaluate(() => window._wa.at(-1) || '');
await sp.click('#request button.wa'); await wait(100);
ok(!(await wa1()) && /Write what you need/.test(await sp.$eval('#request .err', e => e.innerText)), 'request a laptop: empty form is not sent');
await sp.type('#request [name=need]', 'Dell, 16 GB'); await sp.select('#request [name=use]', 'coding'); await sp.type('#request [name=budget]', '15000');
await sp.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await wait(700);
await sp.click('#request button.wa'); await wait(100);
ok(/^https:\/\/wa\.me\/919876543210\?text=.*I need: Dell, 16 GB\. Use: Coding\. Budget: ₹15,000\./.test(await wa1()), 'request a laptop: the message is ready, and a reload did not clear the form', await wa1());
// repairs
await sp.evaluate(() => { location.hash = 'repairs'; }); await wait(400);
ok(/Keyboard replacement\s*Starts from ₹1,450/.test(await txt()) && /Port repair\s*Ask us for the price/.test(await txt()) && !/Cleaning/.test(await txt()) && /These are starting prices, not fixed/.test(await txt()), 'repairs: "Starts from ₹…", the note, hidden ones left out', (await txt()).slice(0, 900));
ok(/depends on today's RAM and SSD rates/.test(await txt()) && decodeURIComponent(await sp.$eval('#rp-up a', a => a.href)).includes("upgrade my laptop's RAM/SSD. Model: ___"), 'upgrades: no price, ask on WhatsApp');
await sp.screenshot({ path: join(shots, '18-site-repairs.png'), fullPage: true });
await sp.click('#rp-list button'); await wait(200);
ok(await sp.$eval('#bk-problem', e => e.value) === 'Keyboard replacement', 'Book on a repair fills in the problem');
await sp.type('#book [name=model]', 'HP 15s'); await sp.click('#book button.wa'); await wait(100);
ok(/book a laptop repair\. Laptop: HP 15s\. Problem: Keyboard replacement\./.test(await wa1()) && !/₹/.test(await wa1()), 'book a repair: the message is ready, with no price promised', await wa1());
// text pages, by # and by address
for (const [p, re] of [['faq', /How can I pay\?[\s\S]*What are your shop timings\?/], ['area-kg-halli', /Laptop shop in KG Halli, Bengaluru[\s\S]*We are open 10 AM – 9 PM, every day including Sunday/], ['area-frazer-town', /Laptop shop in Frazer Town, Bengaluru/], ['guides', /Laptops for students/], ['guide-laptops-for-students', /First\.[\s\S]*Second\.[\s\S]*Laptops that suit this/]]) {
  await sp.evaluate(p => { location.hash = p; }, p); await wait(250);
  const t = await sp.$eval('#pg', e => e.innerText);
  ok(re.test(t) && !/[{}]/.test(t) && !/Draft/.test(t), `page ${p}`, t.slice(0, 200));
}
await sp.evaluate(() => { location.hash = 'faq'; }); await wait(300);
const faqT = await sp.$eval('#pg', e => e.textContent);
ok(faqT.includes('10 AM – 9 PM, every day including Sunday.') && !/Very good|condition grades/i.test(faqT), 'Questions: the shop hours; no condition grades', faqT.slice(0, 400));
await sp.screenshot({ path: join(shots, '19-site-guide.png'), fullPage: true });
await sp.goto(S.url + 'area-kg-halli', { waitUntil: 'networkidle0' }); await wait(800);
ok(/Laptop shop in KG Halli, Bengaluru/.test(await sp.title()) && await sp.$eval('link[rel=canonical]', e => e.href) === 'https://firstchoicelaptops.com/area-kg-halli', 'the area page has its own address, title and canonical link', await sp.title());
ok(await sp.$$eval('#f-nav a', a => a.map(x => x.getAttribute('href')).join()) === 'laptops,repairs,faq,about,contact,guides,area-kg-halli,area-frazer-town', 'footer: real addresses for every page, no warranty or grades');
ok(/R\.T Nagar/.test(await sp.$eval('#f-addr', e => e.hidden ? '' : e.innerText)) && /10 AM – 9 PM, every day including Sunday/.test(await sp.$eval('#f-line', e => e.innerText)), 'footer: the Settings address and the shop hours');
// things the shop does not offer are nowhere on the website
let bad = [];
for (const p of ['home', 'laptops', 'repairs', 'about', 'warranty', 'faq', 'grades', 'area-kg-halli', 'laptop-' + w0]) { await sp.evaluate(p => { location.hash = p; }, p); await wait(200); const m = (await sp.$eval('body', e => e.textContent)).match(/\b(EMI|GST|courier|delivery|delivered|refunds?|returns?|exchange|credit card|debit card|bulk)\b/i); if (m && !/script/.test(m[0])) bad.push(p + ': ' + m[0]); }
ok(!bad.length, 'no EMI, GST, delivery, returns, refunds, exchange, cards or bulk anywhere', bad.join(', '));
// about + contact
await sp.evaluate(() => { location.hash = 'contact'; }); await wait(500);
ok(/About First Choice Laptops/.test(await txt()) && /R\.T Nagar/.test(await sp.$eval('#c-addr', e => e.innerText)) && /10 AM – 9 PM, every day including Sunday/.test(await sp.$eval('#c-time', e => e.innerText)) && /24\/7/.test(await txt()) && /\+91 98765 43210/.test(await txt()), 'about and contact on one page: address, timings and phone from the app');
ok(/shop@example\.com/.test(await txt()), 'contact: the email');
ok(!(await sp.$('iframe')) && !/google\.com\/maps|maps\.google/.test(await sp.content()) && !/Google Maps/.test(await sp.$eval('body', e => e.innerText)), 'no Google Maps anywhere on the website');
ok(/"@type":"ComputerStore"/.test(await sp.$eval('#ld', e => e.textContent)) && /Contact \| First Choice Laptops/.test(await sp.title()), 'Google: shop details and a title per page');
await sp.evaluate(() => { location.hash = 'about'; }); await wait(400);
await sp.screenshot({ path: join(shots, '14-site-about.png'), fullPage: true });
// phone
const pages = ['home', 'laptops', 'repairs', 'about', 'contact', 'faq', 'warranty', 'grades', 'guides', 'area-kg-halli', 'laptop-' + w0];
const wide = [];
for (const p of pages) { await sp.evaluate(p => { location.hash = p; }, p); await wait(250); if (!await sp.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) wide.push(p); }
ok(!wide.length, 'desktop (1440): no page scrolls sideways', wide.join());
await sp.setViewport({ width: 390, height: 844 }); await sp.goto('about:blank'); await sp.goto(S.url, { waitUntil: 'networkidle0' }); await wait(1000);
ok(await sp.$eval('#finder h2', e => e.getBoundingClientRect().top < innerHeight - 30), 'phone (390×844): "What will you use…" shows on the first screen', await sp.$eval('#finder h2', e => Math.round(e.getBoundingClientRect().top)));
ok(await sp.$eval('#t-h1', e => getComputedStyle(e).fontSize) === '30px' && await sp.$$eval('.hero .btns .btn', b => b.length === 2 && b.every(x => x.offsetHeight >= 46 && Math.abs(x.offsetWidth - b[0].offsetWidth) < 2)), 'phone: 30px headline, two full-width buttons of the same size');
await sp.screenshot({ path: join(shots, '21-site-phone-first-screen.png') });
ok(/2\s*in stock/.test(await txt()) && /Why First Choice/.test(await txt()) && !(await sp.$eval('.how', e => e.offsetHeight)), 'phone: short texts, no "How buying works"');
for (const p of pages) { await sp.evaluate(p => { location.hash = p; }, p); await wait(250); ok(await sp.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `phone: ${p} has no sideways scrolling`); if (p === 'repairs') await sp.screenshot({ path: join(shots, '20-site-phone-repairs.png'), fullPage: true }); }
await sp.evaluate(() => { location.hash = 'home'; }); await wait(300);
ok(await sp.$$eval('#home-grid .card', c => c.filter(x => x.offsetHeight).length) === 2 && await sp.$eval('.more', e => e.offsetHeight > 0), 'phone: 2 laptops, then "View all laptops"');
await sp.screenshot({ path: join(shots, '17-site-phone.png'), fullPage: true });
ok(await sp.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'phone: no sideways scrolling');
// sold in the app → gone from the website
const sold = S.data.public_site_laptops.splice(1, 1);   // the shop sells one: the view leaves it out
await sp.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await wait(1200);
ok(await sp.$$eval('#home-grid .card', c => c.length) === 1 && /1\s*in stock/.test(await txt()), 'a sold laptop is gone after the next reload');
ok(!S.asked.some(v => !VIEWS.includes(v)), 'the website asks only for the three public views', [...new Set(S.asked)].join());
S.data.public_site_laptops.push(...sold);
await sp.close();

// the Warranty and Condition grades pages are gone: no page, no text, no link
{
  const dp = await browser.newPage(), seen = [];
  for (const p of ['', 'laptops', 'repairs', 'about', 'faq', 'area-kg-halli', 'warranty', 'grades']) {
    await dp.goto(S.url + p, { waitUntil: 'networkidle0' }); await wait(300);
    const t = await dp.evaluate(() => document.querySelector('main').textContent + ' ' + [...document.querySelectorAll('a:not([hidden])')].map(a => a.getAttribute('href')).join(' '));
    const m = t.match(/Our warranty|What is covered|How does the warranty work|condition grades|what this means|#warranty|#grades|"warranty"|"grades"/);
    if (m) seen.push((p || 'home') + ': ' + m[0]);
  }
  ok(!seen.length, 'no Warranty or Condition grades page, text or link anywhere', seen.join(' | '));
  await dp.close();
}
await browser.close(); await S.close();
console.log('\nErrors in the page:', errors.length ? '\n - ' + [...new Set(errors)].join('\n - ') : 'none');
ok(!errors.length, 'no JavaScript errors');
console.log(`\n${pass} passed, ${fail} failed. Screenshots in tests/screenshots`);
process.exit(fail ? 1 : 0);
