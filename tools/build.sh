#!/usr/bin/env bash
# Cloudflare Pages "build": copies only the website's own files into dist/. Nothing is compiled.
# README.md, docs/, tests/ and tools/ are not published.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist
mkdir dist
cp index.html app.js config.js favicon.png og.png robots.txt sitemap.xml _headers _redirects _routes.json _worker.js dist/
cp -r assets lib dist/
# not served as files when this runs as a Worker (wrangler.jsonc); Cloudflare Pages ignores this file
printf "_worker.js\n_routes.json\n" > dist/.assetsignore
echo "dist/ ready: $(find dist -type f | wc -l) files"
