// Powerlust Wiki: navigation drawer, search palette, list filters, on-this-page links. No libraries, no tracking.
(() => {
  const html = document.documentElement;
  const ROOT = html.dataset.root || './';

  // ---------- Play button: the store for this device ----------
  const play = document.querySelector('[data-play]');
  if (play) {
    const ua = navigator.userAgent;
    const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    play.href = /android/i.test(ua) ? play.dataset.gp : ios ? play.dataset.as : play.dataset.steam;
    play.target = '_blank';
    play.rel = 'noopener';
  }

  // ---------- Navigation drawer (phones) ----------
  const menuBtn = document.querySelector('.menu-btn');
  const scrim = document.querySelector('.scrim');
  const setNav = (open) => {
    html.classList.toggle('nav-open', open);
    html.classList.toggle('locked', open);
    if (menuBtn) menuBtn.setAttribute('aria-expanded', String(open));
  };
  menuBtn?.addEventListener('click', () => setNav(!html.classList.contains('nav-open')));
  scrim?.addEventListener('click', () => setNav(false));
  // Keep the current page visible in the sidebar.
  const current = document.querySelector('.sidebar a[aria-current="page"]');
  if (current) {
    const side = document.querySelector('.sidebar');
    const top = current.offsetTop - side.clientHeight / 3;
    if (top > 0) side.scrollTop = top;
  }

  // ---------- Search palette ----------
  const palette = document.querySelector('.palette');
  const input = palette?.querySelector('input');
  const results = palette?.querySelector('.palette-results');
  let index = null;
  let loading = null;
  let sel = 0;
  let shown = [];

  const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function loadIndex() {
    if (index) return Promise.resolve(index);
    if (!loading) {
      loading = fetch(ROOT + 'search-index.json', { credentials: 'same-origin' })
        .then((r) => r.json())
        .then((data) => {
          index = data.map((d) => ({ ...d, _t: norm(d.t), _k: norm(d.k || ''), _x: norm(d.x || '') }));
          return index;
        });
    }
    return loading;
  }

  function score(item, terms) {
    let s = 0;
    for (const term of terms) {
      const t = item._t.indexOf(term);
      if (t === 0) s += 100;
      else if (t > 0) s += item._t[t - 1] === ' ' ? 70 : 40;
      else if (item._k.includes(term)) s += 25;
      else if (item._x.includes(term)) s += 8;
      else return 0;
    }
    return s + (item.w || 0) - item.t.length * 0.05;
  }

  function highlight(text, terms) {
    let out = esc(text);
    for (const term of terms) {
      if (term.length < 2) continue;
      const re = new RegExp('(' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
      out = out.replace(re, '<mark>$1</mark>');
    }
    return out;
  }

  function snippet(text, terms) {
    if (!text) return '';
    const n = norm(text);
    let at = -1;
    for (const term of terms) { at = n.indexOf(term); if (at >= 0) break; }
    if (at < 0) return text.slice(0, 110);
    const start = Math.max(0, at - 40);
    return (start > 0 ? '... ' : '') + text.slice(start, start + 120);
  }

  const ICONS = {
    page: '<svg class="ico" viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/></svg>',
    section: '<svg class="ico" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  };

  function render(q) {
    const terms = norm(q).split(/\s+/).filter(Boolean);
    if (!terms.length) {
      results.innerHTML = '<div class="palette-hint">Search skills, talents, legendary items, sets, modes and answers.<div class="chips">' +
        ['Necromancer', 'Power Level', 'essence', 'Bloodlust', 'co-op', 'cloud save'].map((s) => `<button class="chip gold" type="button" data-q="${s}">${s}</button>`).join('') +
        '</div></div>';
      shown = [];
      return;
    }
    shown = index
      .map((item) => [score(item, terms), item])
      .filter(([s]) => s > 0)
      .sort((a, b) => b[0] - a[0])
      .slice(0, 40)
      .map(([, item]) => item);
    sel = 0;
    if (!shown.length) {
      results.innerHTML = `<div class="palette-hint">Nothing found for "${esc(q)}".</div>`;
      return;
    }
    results.innerHTML = shown.map((item, i) => {
      const pic = item.i ? `<img src="${ROOT + item.i}" alt="" loading="lazy">` : (ICONS[item.y] || ICONS.page);
      const sub = item.x ? snippet(item.x, terms) : '';
      return `<a href="${ROOT + item.u}" class="${i === 0 ? 'sel' : ''}" data-i="${i}"><span class="pi">${pic}</span><b>${highlight(item.t, terms)}</b><small><em>${esc(item.s)}</em>${sub ? ' · ' + highlight(sub, terms) : ''}</small></a>`;
    }).join('');
  }

  function move(d) {
    const links = results.querySelectorAll('a');
    if (!links.length) return;
    links[sel]?.classList.remove('sel');
    sel = (sel + d + links.length) % links.length;
    links[sel].classList.add('sel');
    links[sel].scrollIntoView({ block: 'nearest' });
  }

  function openSearch(q = '') {
    if (!palette) return;
    html.classList.add('search-open', 'locked');
    setNav(false);
    input.value = q;
    input.focus();
    results.innerHTML = '<div class="palette-hint">Loading...</div>';
    loadIndex().then(() => render(input.value)).catch(() => {
      results.innerHTML = '<div class="palette-hint">Search could not load. Check your connection and try again.</div>';
    });
  }
  function closeSearch() {
    html.classList.remove('search-open', 'locked');
  }

  document.querySelectorAll('[data-search]').forEach((b) => b.addEventListener('click', () => openSearch()));
  palette?.addEventListener('click', (e) => {
    if (e.target === palette) closeSearch();
    const chip = e.target.closest('[data-q]');
    if (chip) { input.value = chip.dataset.q; render(input.value); input.focus(); }
    if (e.target.closest('a')) closeSearch();
  });
  palette?.querySelector('.palette-close')?.addEventListener('click', closeSearch);
  input?.addEventListener('input', () => index && render(input.value));
  input?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') {
      const a = results.querySelectorAll('a')[sel];
      if (a) { closeSearch(); location.href = a.href; }
    }
  });
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
    if (e.key === 'Escape') { closeSearch(); setNav(false); }
    else if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
      e.preventDefault();
      openSearch();
    }
  });
  // Hash changes on the same page (search result on this page) close the palette and show the target.
  window.addEventListener('hashchange', closeSearch);

  // ---------- Filterable lists ----------
  document.querySelectorAll('[data-filter]').forEach((bar) => {
    const list = document.getElementById(bar.dataset.filter);
    if (!list) return;
    const items = [...list.querySelectorAll('[data-tags]')];
    const groups = [...list.querySelectorAll('[data-group]')];
    const text = bar.querySelector('.filter-input');
    const count = bar.querySelector('.filter-count');
    const empty = list.parentElement.querySelector('.empty');
    const chipSets = {};
    bar.querySelectorAll('.fchip').forEach((c) => {
      const key = c.dataset.key || 'tag';
      (chipSets[key] ||= []).push(c);
      c.addEventListener('click', () => {
        const on = c.getAttribute('aria-pressed') === 'true';
        chipSets[key].forEach((o) => o.setAttribute('aria-pressed', 'false'));
        if (!on || c.dataset.value === '') c.setAttribute('aria-pressed', 'true');
        if (!chipSets[key].some((o) => o.getAttribute('aria-pressed') === 'true')) chipSets[key][0].setAttribute('aria-pressed', 'true');
        apply();
      });
    });
    const searchText = items.map((el) => norm(el.textContent + ' ' + (el.dataset.tags || '')));
    function apply() {
      const terms = norm(text?.value || '').split(/\s+/).filter(Boolean);
      const active = Object.entries(chipSets).map(([key, chips]) => {
        const on = chips.find((c) => c.getAttribute('aria-pressed') === 'true');
        return [key, on ? on.dataset.value : ''];
      }).filter(([, v]) => v);
      let n = 0;
      items.forEach((el, i) => {
        const tags = (el.dataset.tags || '').split('|');
        const ok = active.every(([, v]) => tags.includes(v)) && terms.every((t) => searchText[i].includes(t));
        el.hidden = !ok;
        if (ok) n++;
      });
      groups.forEach((g) => { g.hidden = !g.querySelector('[data-tags]:not([hidden])'); });
      if (count) count.textContent = n === items.length ? `${n}` : `${n} of ${items.length}`;
      empty?.classList.toggle('show', n === 0);
      const q = new URLSearchParams(location.search);
      if (text) { text.value ? q.set('q', text.value) : q.delete('q'); }
      active.length ? q.set('f', active.map(([, v]) => v).join(',')) : q.delete('f');
      const s = q.toString();
      history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash);
    }
    text?.addEventListener('input', apply);
    // Restore from the address (shared links keep their filter).
    const q = new URLSearchParams(location.search);
    if (text && q.get('q')) text.value = q.get('q');
    const f = (q.get('f') || '').split(',').filter(Boolean);
    if (f.length) {
      Object.values(chipSets).forEach((chips) => {
        const hit = chips.find((c) => f.includes(c.dataset.value));
        if (hit) { chips.forEach((o) => o.setAttribute('aria-pressed', 'false')); hit.setAttribute('aria-pressed', 'true'); }
      });
    }
    apply();
  });

  // ---------- On this page ----------
  const toc = document.querySelector('.toc');
  if (toc) {
    const links = [...toc.querySelectorAll('a')];
    const heads = links.map((a) => document.getElementById(a.hash.slice(1))).filter(Boolean);
    if ('IntersectionObserver' in window && heads.length) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            links.forEach((a) => a.classList.toggle('on', a.hash === '#' + en.target.id));
          }
        });
      }, { rootMargin: '-15% 0px -70% 0px' });
      heads.forEach((h) => io.observe(h));
    }
  }

  // ---------- Back to top ----------
  const toTop = document.querySelector('.to-top');
  if (toTop) {
    const onScroll = () => toTop.classList.toggle('show', window.scrollY > 900);
    window.addEventListener('scroll', onScroll, { passive: true });
    toTop.addEventListener('click', () => window.scrollTo({ top: 0 }));
    onScroll();
  }

  // Open a FAQ answer that a link points at.
  const openTarget = () => {
    const el = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (el && el.tagName === 'DETAILS') el.open = true;
  };
  window.addEventListener('hashchange', openTarget);
  openTarget();
})();
