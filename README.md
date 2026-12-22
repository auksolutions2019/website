# First Choice Laptops: the website (firstchoicelaptops.com)

**This repo is the website, and the only copy of it.** The stock app (app.firstchoicelaptops.com), the database and the
Website tab where the shop changes the website live in the other repo, `auksolutions2019/application`.

A public catalogue for customers: they pick what the laptop is for, see matching laptops, and enquire on WhatsApp.
No cart, no payments, no customer accounts, no cookies or tracking. Plain HTML and JavaScript, nothing is compiled.

## What is where

| File | What it does |
|---|---|
| `index.html` | the whole page (all views, styles) |
| `app.js` | reads the shop's data and draws the pages |
| `config.js` | the Supabase project URL and the **public (publishable) key**. Never the service_role / secret key. |
| `lib/supabase.js` | the Supabase library (a copy of the app repo's `lib/supabase.js`) |
| `_worker.js`, `_routes.json` | Cloudflare runs `_worker.js` only for `/sitemap.xml`: the list for Google of what is published now |
| `sitemap.xml` | the plain sitemap, used when the database does not answer |
| `_redirects` | `/repairs/` → `/repairs` |
| `_headers`, `robots.txt`, `favicon.png`, `og.png`, `assets/` | headers, Google, icons, the picture for shared links, logos |
| `tools/build.sh` | the build step: copies only the files above into `dist/` |
| `wrangler.jsonc` | the Cloudflare Worker settings (build, `dist/`, every page address gets `index.html`) |
| `tests/` | the website tests (not published) |
| `docs/TODO.md` | what is done and what is pending |

## Where the data comes from

The website reads only three views with the public key: `public_site_laptops`, `public_site_shop` and
`public_site_content`. They are made in the app repo (`supabase/migrations/0008j_website_v2.sql`, setup part 5), and
the shop fills them from the app (**Website** tab, and More → Settings for phone, address and email). The public key
cannot read anything else: no costs, suppliers, sticker codes, customers or users. The app repo's tests check that.

Every page has a real address (`/repairs`, `/faq`, `/area-kg-halli`, `/laptop-…` works with `#`). Cloudflare Pages
serves `index.html` for addresses without a file, so do not add a `404.html`.

## Tests

```
node tests/check.mjs
PUPPETEER_DIR=<folder with node_modules/puppeteer-core> BROWSER=<path to chrome.exe or msedge.exe> node tests/site.mjs
```

- `check.mjs`: the key in `config.js` is the public one, every file `index.html` loads is here, the build copies them,
  redirects, robots and the sitemap worker.
- `site.mjs`: opens every page in Chrome at 1440 px and 390 px against `tests/standin.mjs`, a small stand-in for
  Supabase that serves the three views from `tests/fixture.json` (the app's test shop, no real data). Screenshots go to
  `tests/screenshots/`.

When the views change in the app repo, update `tests/fixture.json` to match.

## On Cloudflare

**Now (23 Dec): a Worker** named **first-choice-website**, built from this repo on every push to `main`:
https://first-choice-website.auksolutions2019.workers.dev. Its settings come from `wrangler.jsonc`, so in the
dashboard (Worker → **Settings → Build**) keep: Git repository **auksolutions2019/website**, branch **main**, build
command **empty**, deploy command **`npx wrangler deploy`**, root directory **empty** (`/`). `npx wrangler deploy`
runs `tools/build.sh` and publishes only `dist/`.

**Or a Pages project** instead (the same website; delete the Worker first so there is only one):
1. dash.cloudflare.com → **Workers & Pages** → **Create application**. At the bottom of that page, the link for **Pages** (**Get started** or **Continue to Pages**) → **Import an existing Git repository**. (Not a Worker.)
2. GitHub → account **auksolutions2019** → repo **website** → **Begin setup**.
3. Project name **first-choice-website**. Production branch **main**.
4. Framework preset **None**. Build command **`bash tools/build.sh`**. Build output directory **`dist`**. Root directory: empty.
5. Environment variables: **none**. **Save and Deploy**, then open the `….pages.dev` address it shows.

Either way, check `/`, `/laptops`, `/repairs`, `/area-kg-halli` and `/sitemap.xml`, and that `/README.md` is **not** there.

## The domain firstchoicelaptops.com (and www)

A Pages project can serve the bare domain only when the domain's DNS is on Cloudflare. The app keeps working at
app.firstchoicelaptops.com as long as its `app` record is copied across (step 3).

1. **Back up the current Hostinger website** (its files and anything you want to keep). It stops being shown at the end.
2. Cloudflare → **Add a domain** → `firstchoicelaptops.com` → **Free** plan → let it scan the DNS records.
3. **Check the list against Hostinger's DNS page** (Hostinger → Domains → firstchoicelaptops.com → DNS / Nameservers):
   - `app` CNAME → the app's `….pages.dev` address (as in Hostinger). Must be there, or the app stops opening.
   - every **MX** and **TXT** record (email, Google verification). Add any that are missing, exactly as in Hostinger.
   - leave the old `@` and `www` records for now (they still point to Hostinger until step 6).
4. Hostinger → **Domains → firstchoicelaptops.com → DNS / Nameservers → Change nameservers** → the two Cloudflare
   nameservers from step 2. Wait until Cloudflare shows the domain as **Active** (minutes to a few hours).
5. Check app.firstchoicelaptops.com still opens and logs in.
6. Cloudflare → **Workers & Pages** → **first-choice-website** → the Worker: **Settings → Domains & Routes → Add →
   Custom domain** (a Pages project: **Custom domains → Set up a custom domain**) → `firstchoicelaptops.com`. If
   Cloudflare says a DNS record already exists, delete the old `@` record (Hostinger's) in DNS and add it again.
   Then the same for `www.firstchoicelaptops.com`.
7. Check: https://firstchoicelaptops.com and https://www.firstchoicelaptops.com show the new website, the app still
   works, and email still arrives.

The website calls no Edge Functions, so the app's `APP_ORIGIN` secret does not change.
