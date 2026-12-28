#!/usr/bin/env node
// Writes the parts of the site that search engines and AI assistants read. Most of their crawlers don't run
// JavaScript, so without this the home page is an empty shell to them and nothing links to the wiki.
//   node tools/build-static.mjs           writes the text into index.html, and sitemap.xml + sitemap-pages.xml
//   node tools/build-static.mjs --check   only says whether index.html still matches games.json
// grimoire.js draws its own version over this text when the page loads, so it never shows for long. The email address is
// left out on purpose: only spam bots would gain from it.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://bartmamzer.com';
const STORES = { steam: 'Steam', appstore: 'App Store', googleplay: 'Google Play', itch: 'itch.io', crazygames: 'CrazyGames', web: 'Play in browser' };
const PLATFORMS = { pc: 'PC', ios: 'iOS', android: 'Android', web: 'Web' };
// Pages with their own sitemap (each wiki writes one when it is built).
const WIKI_SITEMAPS = ['/powerlust/wiki/sitemap.xml'];
// Pages for sitemap-pages.xml. Privacy policies stay out: only the stores link them.
const PAGES = ['/', '/powerlust/'];

const { studio, games: all } = JSON.parse(readFileSync(join(ROOT, 'games.json'), 'utf8'));
const esc = (v = '') => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const key = g => String(g.released).padEnd(10, '-');
const games = [...all].sort((a, b) => key(b).localeCompare(key(a)));
const isPort = g => Boolean(g.originalDeveloper);
const featured = games.filter(g => g.featured !== false);

const meta = g => [String(g.released).slice(0, 4), g.platforms.map(p => PLATFORMS[p] || p).join(', ')].map(x => `<span>${esc(x)}</span>`).join(' ');
const links = g => [
  g.wiki && `<a href="${esc(g.wiki)}">${esc(g.title)} Wiki</a>`,
  ...(g.stores || []).map(s => `<a href="${esc(s.url)}">${esc(g.title)} on ${esc(s.label || STORES[s.type] || s.type)}</a>`),
].filter(Boolean).join(' ');
const port = g => (isPort(g) ? `<p class="port-line">Mobile port. Original game by ${esc(g.originalDeveloper)}</p>` : '');

const card = g => `<article class="card" style="--accent:${esc(g.accent)}">
          <div class="card-media"><img src="${esc(g.media.cover)}" alt="" width="1280" height="720" loading="lazy" decoding="async"></div>
          <div class="card-body">
            <p class="meta">${meta(g)}</p>
            ${port(g)}
            <h3 class="card-title"><a href="#${esc(g.id)}">${esc(g.title)}</a></h3>
            <p class="card-tagline">${esc(g.tagline)}</p>
            <p class="card-summary">${esc(g.summary)}</p>
            <p class="card-links">${links(g)}</p>
          </div>
        </article>`;
const relic = g => `<li class="relic"><div class="relic-text"><h4><a href="#${esc(g.id)}">${esc(g.title)}</a></h4><p class="meta">${meta(g)}</p><p>${esc(g.tagline)}</p></div></li>`;

const years = new Map();
for (const g of [...games].reverse()) { const y = String(g.released).slice(0, 4); years.set(y, [...(years.get(y) || []), g]); }

function structuredData() {
  const person = { '@type': 'Person', '@id': `${SITE}/#bart`, name: studio.name, alternateName: 'Bartłomiej Mamzer', url: `${SITE}/`,
    jobTitle: 'Independent game developer', sameAs: studio.links.map(l => l.url) };
  return { '@context': 'https://schema.org', '@graph': [
    person,
    { '@type': 'WebSite', '@id': `${SITE}/#site`, url: `${SITE}/`, name: studio.name, description: studio.tagline, inLanguage: 'en', publisher: { '@id': person['@id'] } },
    ...games.map(g => {
      const stores = (g.stores || []).map(s => s.url);
      return { '@type': 'VideoGame', '@id': `${SITE}/#${g.id}-game`, name: g.title, description: g.summary, genre: g.genres, datePublished: g.released,
        image: SITE + g.media.cover, gamePlatform: g.platforms.map(p => PLATFORMS[p] || p),
        author: isPort(g) ? { '@type': 'Organization', name: g.originalDeveloper } : { '@id': person['@id'] },
        publisher: { '@id': person['@id'] },
        ...(g.wiki ? { url: new URL('..', SITE + g.wiki).href, subjectOf: { '@type': 'WebSite', name: `${g.title} Wiki`, url: SITE + g.wiki } } : stores[0] ? { url: stores[0] } : {}),
        ...(stores.length ? { sameAs: stores } : {}) };
    }),
  ] };
}

const own = featured.filter(g => !isPort(g));
const ports = featured.filter(isPort);
const parts = {
  data: `<script type="application/ld+json">${JSON.stringify(structuredData()).replace(/</g, '\\u003c')}</script>`,
  tagline: esc(studio.tagline),
  games: own.map(card).join('\n        '),
  ports: ports.map(card).join('\n        '),
  archive: games.filter(g => g.featured === false).map(relic).join('\n          '),
  about: studio.about.map(p => `<p>${esc(p)}</p>`).join('\n          '),
  stats: studio.stats.map(s => `<div class="stat"><dt>${esc(s.value)}</dt><dd>${esc(s.label)}</dd></div>`).join(''),
  timeline: [...years].map(([y, list]) => `<li class="tl-item"><span class="tl-year">${y}</span><span class="tl-games">${list.map(g => `<a href="#${esc(g.id)}">${esc(g.title)}</a>`).join(' ')}</span></li>`).join('\n        '),
  links: studio.links.map(l => `<li><a href="${esc(l.url)}" rel="noopener me">${esc(l.label)}</a></li>`).join(''),
};

/** index.html with every <!-- static:name --> block filled in from games.json. */
export function render(html) {
  for (const [name, body] of Object.entries(parts)) {
    const re = new RegExp(`(<!-- static:${name} -->)[\\s\\S]*?(<!-- /static:${name} -->)`);
    if (!re.test(html)) throw new Error(`index.html has no <!-- static:${name} --> block`);
    html = html.replace(re, (_, a, b) => a + body + b);
  }
  return html;
}

const page = join(ROOT, 'index.html');
const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
/** True when index.html already holds what games.json says. */
export const upToDate = () => { const html = readFileSync(page, 'utf8'); return render(html) === html; };

if (isMain && process.argv.includes('--check')) {
  const ok = upToDate();
  console.log(ok ? 'index.html matches games.json.' : 'index.html is behind games.json: run node tools/build-static.mjs');
  process.exit(ok ? 0 : 1);
} else if (isMain) {
  const before = readFileSync(page, 'utf8');
  const after = render(before);
  if (after !== before) writeFileSync(page, after);

  // lastmod must be true or Google ignores it: a page's date moves only when this run changed it, or with --touch /page/.
  const file = join(ROOT, 'sitemap-pages.xml');
  const old = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const today = new Date().toISOString().slice(0, 10);
  const touched = process.argv.flatMap((a, i) => (a === '--touch' ? [process.argv[i + 1]] : []));
  const dateOf = p => {
    const was = old.match(new RegExp(`<loc>${SITE}${p}</loc><lastmod>([^<]+)`))?.[1];
    return !was || touched.includes(p) || (p === '/' && after !== before) ? today : was;
  };
  writeFileSync(file, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGES.map(p => `<url><loc>${SITE}${p}</loc><lastmod>${dateOf(p)}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  writeFileSync(join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/sitemap-pages.xml', ...WIKI_SITEMAPS].map(p => `<sitemap><loc>${SITE}${p}</loc></sitemap>`).join('\n')}\n</sitemapindex>\n`);
  console.log(`${after !== before ? 'index.html updated' : 'index.html was up to date'}; sitemaps written.`);
}
