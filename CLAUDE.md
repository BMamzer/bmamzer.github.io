# bartmamzer.com

- GitHub Pages site for bartmamzer.com, served from the `gh-pages` branch with no build step. The repo is public.
- Only released games go on the site; never name an unreleased game in any file or commit message.
- All game content is in `games.json` and `assets/games/<id>/`; add or update games with docs/adding-games.md.
- The home page is the Grimoire design (`index.html`, `assets/site/grimoire.*`); `/retro/` is the Pixel design (`assets/site/pixel.*`). The Time Machine button switches between them (`assets/site/time-machine.*`), and both read games.json.
- After any change to `games.json`, run `node tools/build-static.mjs` (writes the games as plain text into `index.html` for search engines and AI assistants, plus the sitemaps), then `node tools/check-games.mjs` before the push.
- Search engines find pages through `robots.txt` > `sitemap.xml` (an index) > `sitemap-pages.xml` and each wiki's own `sitemap.xml`; a new wiki goes into `WIKI_SITEMAPS` in `tools/build-static.mjs`. After a push of new or changed pages run `node tools/indexnow.mjs [paths]` (Bing). Never delete the key file `75a9ba1d987b14236b33c4aa8ccdbced.txt`.
- Never move or delete privacy policy pages, `app-ads.txt` or `CNAME`: stores and ad networks link to those paths.
- Never link privacy policies from the site (footer or game pages); the store listings link them.
- Fonts are self-hosted with `tools/fetch-font.mjs`; no Google Fonts CDN, no analytics, no cookies.
- No em dashes anywhere.
- `tt/`, `ig/`, `yt/` (bartmamzer) and `fun/tt/`, `fun/ig/`, `fun/yt/` (bartmamzerfun, casual games only) are the social bio-link pages (code in `bio/`): only games on the social media guide's released list, hard-coded in `bio/bio.js`, never read from games.json.
