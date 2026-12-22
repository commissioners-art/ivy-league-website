/* ---------------------------------------------------------------
   layouts.js — section-by-section layouts for the site's own pages
   (Schedule, Standings, Live, Register, News…).

   Each page's working parts (the registration form and fees, the
   schedule, the standings tables, live games…) are marked in its HTML
   with data-block="name". Here they become "page parts": sections that
   can be moved, given a heading, a layout made for that part and a
   section colour, alongside the normal headline / subsection / footer
   sections from sections.js.

   A page shows its built-in design until a layout for it is published
   from the league office (table page_layouts). When one is, the page's
   content is replaced by the layout's sections and each working part is
   MOVED (not rebuilt) into its section, so its own script keeps running
   on it. Parts the layout leaves out stay on the page, hidden, so no
   script breaks; required parts are always shown.

   page.html?… and ?layout-preview=1 are used by the office editor: the
   saved layout is not loaded, and the editor passes its draft to
   window.ivyShowLayout.
--------------------------------------------------------------- */
(function () {
  const IS = window.IvySections;
  if (!IS) return;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const paras = t => String(t ?? '').split(/\n\s*\n/).filter(p => p.trim())
    .map(p => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');

  /* ---------- the pages and their parts ---------------------------
     layouts: layout choices made for that part (first = default).
     'beside' puts the heading beside the part; 'narrow' keeps it to
     reading width. Anything else is a class the part's CSS rearranges
     (see page-parts.css). */
  const P = (name, blurb, layouts, extra = {}) => ({ name, blurb, layouts, ...extra });
  const SITE_PAGES = {
    index: {
      label: 'Home', file: 'index.html', purpose: 'The front page: photo, this week’s games, standings, photos and news.',
      parts: {
        hero: P('Big league photo', 'The home photo with the league’s line and buttons (words and photo are set in the fields below).', [['full', 'Full width']], { bare: true }),
        matchups: P('This week’s matchups', 'This week’s games, with live scores.', [['full', 'Full width'], ['narrow', 'Narrower']]),
        standings: P('Standings', 'The division tables.', [['two', 'Divisions side by side'], ['one', 'One under the other']]),
        gallery: P('Photos', 'The home photos from the Photos tab. Hidden when there are none.', [['full', 'Full width']]),
        news: P('News', 'The latest announcements.', [['full', 'Full width'], ['narrow', 'Narrower']]),
        feature: P('Ivy Cup band', 'The Ivy Cup band (words and photo are set in the fields below).', [['full', 'Full width']], { bare: true })
      },
      starter: b => ['hero', 'matchups', 'standings', 'gallery', 'news', 'feature'].map(id => b(id, {}, { tone: 'charcoal' }))
    },
    teams: {
      label: 'Teams', file: 'teams.html', purpose: 'Every team, and the roster of the one picked.',
      parts: {
        teams: P('Team cards', 'A card for each team; tap one to see its roster.', [['full', 'Full width']], { required: true }),
        roster: P('Roster', 'The picked team’s roster and stats.', [['full', 'Full width'], ['narrow', 'Narrower']], { required: true })
      },
      starter: b => [
        IS.make('h-banner', { title: 'Teams', kicker: 'Rosters fill in as registrations are confirmed' }, { tone: 'graphite' }),
        b('teams', {}, { tone: 'charcoal' }),
        b('roster', {}, { tone: 'charcoal' })
      ]
    },
    schedule: {
      label: 'Schedule', file: 'schedule.html', purpose: 'Every fixture and result, with filters.',
      parts: {
        schedule: P('Schedule and filters', 'The division, team and date filters with the list of games.',
          [['filters-top', 'Filters above the games'], ['filters-side', 'Filters down the left']], { required: true })
      },
      starter: b => [
        IS.make('h-banner', { title: 'Season schedule', kicker: 'Every fixture, result and puck drop' }, { tone: 'graphite' }),
        b('schedule', {}, { tone: 'charcoal' })
      ]
    },
    standings: {
      label: 'Standings', file: 'standings.html', purpose: 'Division tables and scoring leaders.',
      parts: {
        standings: P('Division tables', 'Wins, losses and points for every team, by division.', [['full', 'Full width'], ['narrow', 'Narrower']], { required: true }),
        leaders: P('Scoring leaders', 'Top scorers with division tabs.', [['full', 'Heading above'], ['beside', 'Heading beside the table']])
      },
      starter: b => [
        IS.make('h-banner', { title: 'Standings & leaders', kicker: 'Two points for a win, one for a tie' }, { tone: 'graphite' }),
        b('standings', {}, { tone: 'charcoal' }),
        b('leaders', { title: 'Scoring leaders' }, { tone: 'charcoal' })
      ]
    },
    live: {
      label: 'Live scores', file: 'live.html', purpose: 'Games in progress, updating as the scorekeeper enters them.',
      parts: {
        'live-board': P('Live games', 'Scoreboards for games in progress.', [['full', 'Full width']], { required: true }),
        'live-today': P('Rest of today', 'Today’s other games.', [['full', 'Heading above'], ['beside', 'Heading beside the list']])
      },
      starter: b => [
        IS.make('h-banner', { title: 'Live scoreboard', kicker: 'Updated from the scorer’s bench' }, { tone: 'graphite' }),
        b('live-board', {}, { tone: 'charcoal' }),
        b('live-today', { title: 'Rest of today' }, { tone: 'charcoal' })
      ]
    },
    register: {
      label: 'Register', file: 'register.html', purpose: 'Sign-up form, fees and payment.',
      parts: {
        'register-steps': P('How it works', 'The three steps: find a team, fill in and pay, get confirmed.', [['card', 'Stacked card'], ['row', 'Three across']]),
        'register-form': P('Form and payment', 'The sign-up form, payment choice and fees.',
          [['fees-right', 'Fees on the right'], ['fees-left', 'Fees on the left'], ['fees-below', 'Fees under the form']], { required: true })
      },
      starter: b => [
        IS.make('h-banner', { title: 'Player registration' }, { tone: 'graphite' }),
        b('register-steps', {}, { tone: 'charcoal' }),
        b('register-form', {}, { tone: 'charcoal' })
      ]
    },
    news: {
      label: 'News article', file: 'news.html', purpose: 'One announcement, opened from the home page.',
      parts: {
        article: P('The article', 'The announcement itself.', [['narrow', 'Reading width'], ['full', 'Full width']], { required: true }),
        'news-more': P('More from the league office', 'Links to other announcements.', [['narrow', 'Reading width'], ['beside', 'Heading beside the list']])
      },
      starter: b => [
        b('article', {}, { tone: 'charcoal' }),
        b('news-more', { title: 'More from the league office' }, { tone: 'charcoal' })
      ]
    }
  };
  const BLOCK_TONES = ['charcoal', 'graphite', 'ivy'];

  /* Register every part as a template "b-<part>" of type "block". */
  for (const [pageKey, pg] of Object.entries(SITE_PAGES)) {
    for (const [id, part] of Object.entries(pg.parts)) {
      IS.TEMPLATES[tid(pageKey, id)] = {
        type: 'block', page: pageKey, part: id, name: part.name, blurb: part.blurb, required: !!part.required,
        tones: part.bare ? ['charcoal'] : BLOCK_TONES, layouts: part.layouts, bare: !!part.bare,
        slots: part.bare ? [] : [{ key: 'kicker', label: 'Small line above', kind: 'text' }, { key: 'title', label: 'Heading (optional)', kind: 'text' },
                { key: 'body', label: 'Intro (optional)', kind: 'longtext' }],
        render: s => {
          // full-bleed parts (Home's photo and Ivy Cup band) bring their own words and spacing
          if (part.bare) return `<div class="blk blk-${id} blk-bare"><div class="blk-slot" data-block-slot="${id}"></div></div>`;
          const head = (s.slots.kicker ? `<p class="sec-kicker" data-slot="kicker">${esc(s.slots.kicker)}</p>` : '') +
            (s.slots.title ? `<h2 class="sec-title display" data-slot="title">${esc(s.slots.title)}</h2>` : '') +
            (s.slots.body ? `<div class="sec-body" data-slot="body">${paras(s.slots.body)}</div>` : '');
          const beside = s.layout === 'beside', narrow = s.layout === 'narrow';
          return `<div class="shell sec-inner blk blk-${id} blk-l-${s.layout}${narrow ? ' sec-narrow' : ''}${beside ? ' sec-two-col' : ''}">
            ${head ? `<div class="${beside ? '' : 'sec-head'}">${head}</div>` : ''}
            <div class="blk-slot" data-block-slot="${id}"></div></div>`;
        }
      };
    }
  }
  /* Template id of a page part. Page-specific, as two pages can both have
     e.g. a "standings" part. */
  function tid(pageKey, part) { return `b-${pageKey}-${part}`; }
  /* For a page's starter layout: b('schedule', slots, opts) */
  const blockFor = pageKey => (part, slots = {}, opts = {}) => IS.make(tid(pageKey, part), slots, opts);

  IS.SITE_PAGES = SITE_PAGES;
  IS.partTemplate = tid;
  IS.blockFor = blockFor;

  /* ================= on a public page ================= */
  const main = document.getElementById('page-main');
  const key = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '') || 'index';
  if (!main || !SITE_PAGES[key]) return;

  const parts = {};
  main.querySelectorAll('[data-block]').forEach(n => { parts[n.dataset.block] = n; });
  const parking = document.createElement('div');
  parking.hidden = true; parking.id = 'page-parts-parking';
  let original = null;   // the built-in markup, to put back if a layout is removed

  function footerHost() {
    let f = document.getElementById('page-footer');
    if (!f) { f = document.createElement('div'); f.id = 'page-footer'; document.getElementById('site-footer')?.after(f) || document.body.appendChild(f); }
    return f;
  }

  function showLayout(sections) {
    const list = (Array.isArray(sections) ? sections : []).filter(s => {
      const t = IS.TEMPLATES[s?.template];
      return t && (t.type !== 'block' || t.page === key);
    });
    if (!list.length) return;
    if (!original) { original = main.innerHTML; document.body.appendChild(parking); }
    // Park every part first, so replacing the page doesn't destroy them.
    for (const n of Object.values(parts)) if (n.isConnected) parking.appendChild(n);
    const out = IS.renderPage(list);
    main.innerHTML = out.main;
    footerHost().innerHTML = out.footer;
    document.body.classList.toggle('has-page-footer', !!out.footer);
    document.documentElement.classList.add('has-layout');
    // Required parts the layout left out still show, at the end.
    for (const [id, part] of Object.entries(SITE_PAGES[key].parts)) {
      if (part.required && !main.querySelector(`[data-block-slot="${id}"]`)) main.insertAdjacentHTML('beforeend', IS.renderSection(blockFor(key)(id)));
    }
    main.querySelectorAll('[data-block-slot]').forEach(slot => {
      const n = parts[slot.dataset.blockSlot];
      // a part its own script removed (e.g. Register's steps after paying) stays gone
      if (n && n.isConnected) slot.appendChild(n);
    });
  }
  window.ivyShowLayout = showLayout;

  if (new URLSearchParams(location.search).get('layout-preview') === '1') {
    document.documentElement.classList.add('is-preview');
    return;
  }

  /* Saved layout: the copy from the last visit first (no flash), then the live one. */
  const cacheKey = 'ivy.layout.' + key;
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(cacheKey) || 'null'); } catch (e) {}
  if (cached) showLayout(cached);

  document.addEventListener('DOMContentLoaded', async () => {
    if (!window.sb) return;
    const { data, error } = await window.sb.from('page_layouts').select('sections').eq('page', key).eq('published', true).maybeSingle();
    if (error) return;   // table not set up yet: keep the built-in page
    const fresh = Array.isArray(data?.sections) && data.sections.length ? data.sections : null;
    try { fresh ? localStorage.setItem(cacheKey, JSON.stringify(fresh)) : localStorage.removeItem(cacheKey); } catch (e) {}
    if (JSON.stringify(fresh) === JSON.stringify(cached)) return;
    if (fresh) return showLayout(fresh);
    // layout was removed: back to the built-in page
    if (original) {
      for (const n of Object.values(parts)) if (n.isConnected) parking.appendChild(n);
      main.innerHTML = original;
      main.querySelectorAll('[data-block]').forEach(ph => { const n = parts[ph.dataset.block]; if (n) ph.replaceWith(n); });
      footerHost().innerHTML = ''; document.body.classList.remove('has-page-footer');
    }
  });
})();
