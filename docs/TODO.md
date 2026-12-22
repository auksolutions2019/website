# First Choice Laptops website: done and pending (updated 23 Dec 2026)

The website lives only in this repo. The app, the database and the Website tab are in `auksolutions2019/application`.

## Pending
1. Cloudflare: the Worker **first-choice-website** is live at first-choice-website.auksolutions2019.workers.dev (README, "On Cloudflare").
2. **Domain:** back up the Hostinger website, move DNS to Cloudflare, add firstchoicelaptops.com and www (README, "The domain").
3. **From the owner (in the app):**
   - The address in More → Settings is in R.T Nagar, while the website says KG Halli everywhere. Correct one of them.
   - The Lenovo X13 GEN 1 test laptop: wrong photo and price, and its storage shows "NA". Fix or remove it.
   - Google reviews link, rating and count; Instagram / YouTube / Facebook links (hidden until filled in).
4. Test the WhatsApp buttons on one Android and one iPhone.

## Done
- 23 Dec: the website moved here from the application repo (it was copied before). Own tests (`tests/check.mjs`,
  `tests/site.mjs`) and build step (`tools/build.sh`). No Google Map; contact details full width.
- 23 Dec: no Warranty or Condition grades pages; the Settings address on Contact and in the footer; hours
  "10 AM – 9 PM, every day including Sunday".
- 22 Dec: the new design (menu with Questions, phone hero, Budget/Brand rows, request box, repairs layout, tests band).
