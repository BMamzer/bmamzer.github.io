#!/usr/bin/env node
// Tells Bing (and through it DuckDuckGo, Copilot and others) which pages changed, with IndexNow. Google doesn't use it.
//   node tools/indexnow.mjs                  every page in the sitemaps
//   node tools/indexnow.mjs /powerlust/wiki/sets/ ...   only these
// Run it after a push, once the pages are live. The key is public by design: the file in the root proves the site is ours.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://bartmamzer.com';
const KEY = '75a9ba1d987b14236b33c4aa8ccdbced';

const locs = f => [...readFileSync(join(ROOT, f), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
const args = process.argv.slice(2);
const urlList = args.length ? args.map(p => new URL(p, SITE).href) : locs('sitemap.xml').flatMap(u => locs(new URL(u).pathname));

const live = await fetch(`${SITE}/${KEY}.txt`).then(r => (r.ok ? r.text() : ''));
if (live.trim() !== KEY) { console.error('The key file is not live yet: push first and wait a minute.'); process.exit(1); }
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: 'bartmamzer.com', key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList }),
});
console.log(`IndexNow answered ${res.status} for ${urlList.length} pages (200 = accepted, 202 = accepted, key still being checked).`);
process.exit(res.status === 200 || res.status === 202 ? 0 : 1);
