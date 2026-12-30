/* ---------------------------------------------------------------
   app.js — the player app (/app/): Schedule, Team chat, Standings,
   Stats along the bottom. Captains also get each game's sheet,
   where they mark who's out and add APs. Scorekeepers still enter
   goals and penalties in the league office.
   All database work goes through ../assets/js/team-api.js.
--------------------------------------------------------------- */
(async function () {
  const CFG = window.IVY_CONFIG;
  const TZ = CFG.TIMEZONE || 'America/Toronto';
  const api = window.createTeamApi({ url: CFG.SUPABASE_URL, anonKey: CFG.SUPABASE_ANON_KEY });
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const name = p => p ? `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim() : '';
  const fmt = (iso, o) => new Date(iso).toLocaleString('en-CA', { timeZone: TZ, ...o });
  const toast = t => { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 2600); };

  let mine = [], me = null, tab = 'schedule', stat = 'points', unsubChat = null, sheetGame = null;
  const TITLES = { schedule: () => `${me.team_name} schedule`, chat: () => `${me.team_name} chat`, standings: () => 'Standings', stats: () => 'League leaders', sheet: () => 'Scoresheet' };

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  /* ---------- sign in ---------- */
  function showSignIn() {
    $('title').textContent = 'Sign in';
    document.querySelectorAll('[data-pane]').forEach(p => p.hidden = true);
    $('tabs').hidden = true; $('compose').hidden = true; $('signin').hidden = false;
  }
  $('signin-form').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = e.target.querySelector('button'), msg = $('si-msg');
    btn.disabled = true; msg.hidden = true;
    try { mine = await api.signIn($('si-email').value, $('si-phone').value, navigator.userAgent); start(); }
    catch (err) { msg.textContent = err.message; msg.hidden = false; }
    btn.disabled = false;
  });
  api.onSignedOut(() => { mine = []; me = null; showSignIn(); });

  /* ---------- tabs ---------- */
  function go(next) {
    tab = next;
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === (tab === 'sheet' ? 'schedule' : tab)));
    document.querySelectorAll('[data-pane]').forEach(p => p.hidden = p.dataset.pane !== tab);
    $('compose').hidden = tab !== 'chat' || me.chat_muted;
    document.body.classList.toggle('chatting', tab === 'chat');
    $('title').textContent = TITLES[tab]();
    window.scrollTo(0, 0);
    ({ schedule: drawSchedule, chat: drawChat, standings: drawStandings, stats: drawStats, sheet: drawSheet })[tab]();
  }
  $('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.tab); });

  function start() {
    if (!mine.length) return showSignIn();
    me = mine.find(m => m.team_id === localStorage.getItem('ivy-app-team')) || mine[0];
    $('signin').hidden = true; $('tabs').hidden = false;
    const sw = $('switch');
    sw.hidden = mine.length < 2;
    sw.innerHTML = mine.map(m => `<option value="${m.team_id}" ${m.team_id === me.team_id ? 'selected' : ''}>${esc(m.team_name)}</option>`).join('');
    $('badge').innerHTML = me.logo_url ? `<img src="${esc(me.logo_url)}" alt="">` : esc((me.team_name || 'IL').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase());
    api.touch();
    go(tab === 'sheet' ? 'schedule' : tab);
  }
  $('switch').addEventListener('change', e => { localStorage.setItem('ivy-app-team', e.target.value); if (unsubChat) { unsubChat(); unsubChat = null; } start(); });

  /* ---------- schedule ---------- */
  const opp = g => g.home_team_id === me.team_id ? g.away?.name : g.home?.name;
  const result = g => {
    if (g.status !== 'final') return ['', ''];
    const us = g.home_team_id === me.team_id ? g.home_score : g.away_score, them = g.home_team_id === me.team_id ? g.away_score : g.home_score;
    return us > them ? [`W ${us}–${them}`, 'w'] : us < them ? [`L ${us}–${them}`, 'l'] : [`T ${us}–${them}`, ''];
  };
  async function drawSchedule() {
    let games;
    try { games = await api.games(me.team_id); } catch (e) { $('games').innerHTML = `<p class="empty">${esc(e.message)}</p>`; return; }
    if (tab !== 'schedule') return;
    const now = Date.now();
    const next = games.find(g => g.status === 'live') || games.find(g => g.status !== 'final' && new Date(g.starts_at) > now - 3 * 3600e3);
    $('next').innerHTML = next ? `
      <p class="eyebrow">${next.status === 'live' ? 'Playing now' : 'Next game'}</p>
      <div class="card" style="margin-top:8px">
        <div class="meta">${esc(fmt(next.starts_at, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))} · ${esc(next.venue ?? '')}</div>
        <div class="vs-row"><div class="team">${esc(next.home?.name ?? 'TBD')}</div>
          ${next.status === 'live' ? `<div class="score">${next.home_score}–${next.away_score}</div>` : '<div class="vs">VS</div>'}
          <div class="team">${esc(next.away?.name ?? 'TBD')}</div></div>
        ${me.captain ? `<button class="btn" data-sheet="${next.id}">Scoresheet · Captains only</button>` : ''}
      </div>` : '';
    const rest = games.filter(g => g !== next);
    $('games').innerHTML = rest.map(g => {
      const [res, cls] = result(g);
      const inner = `<div class="date"><small>${esc(fmt(g.starts_at, { weekday: 'short' }))}</small><b>${esc(fmt(g.starts_at, { day: 'numeric' }))}</b></div>
        <div class="grow"><div class="strong">vs ${esc(opp(g) ?? 'TBD')}</div>
        <div class="meta">${esc(fmt(g.starts_at, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))} · ${esc((g.venue ?? '').replace('Milton Sports Centre, ', ''))}</div></div>
        <div class="res ${cls}">${esc(res)}</div>`;
      return me.captain ? `<button class="row" data-sheet="${g.id}" aria-label="Open the scoresheet">${inner}</button>` : `<div class="row">${inner}</div>`;
    }).join('') || '<p class="empty">No games scheduled yet.</p>';
  }
  $('main').addEventListener('click', e => { const b = e.target.closest('[data-sheet]'); if (b) { sheetGame = b.dataset.sheet; go('sheet'); } });
  $('sheet-back').addEventListener('click', () => go('schedule'));

  /* ---------- captain's scoresheet ---------- */
  async function drawSheet() {
    const el = $('sheet');
    if (!me.captain) { el.innerHTML = '<p class="empty">Only captains can open the scoresheet.</p>'; return; }
    el.innerHTML = '<p class="empty">Loading…</p>';
    let g, events, ours, theirs, out;
    try {
      g = await api.game(sheetGame);
      const other = g.home_team_id === me.team_id ? g.away_team_id : g.home_team_id;
      [events, ours, theirs, out] = await Promise.all([api.events(g.id), api.roster(me.team_id), other ? api.roster(other) : [], api.lineup(g.id).catch(() => new Set())]);
    } catch (e) { el.innerHTML = `<p class="empty">${esc(e.message)}</p>`; return; }
    if (tab !== 'sheet') return;
    const who = new Map([...ours, ...theirs].map(p => [p.id, p]));
    const nm = id => id ? `${who.get(id)?.jersey_number != null ? '#' + who.get(id).jersey_number + ' ' : ''}${name(who.get(id)) || 'Unknown'}` : '';
    const evs = events.filter(e => e.type === 'goal' || e.type === 'penalty').map(e => {
      const team = e.team_id === g.home_team_id ? g.home?.name : g.away?.name;
      const txt = e.type === 'goal'
        ? `Goal · ${nm(e.player_id)}${e.assist1_id ? ` (${[nm(e.assist1_id), nm(e.assist2_id)].filter(Boolean).join(', ')})` : ''}`
        : `Penalty · ${nm(e.player_id)} · ${e.minutes ?? 2} min${e.infraction ? ' ' + e.infraction : ''}`;
      return `<div class="ev"><span class="meta">P${e.period ?? '?'}${e.clock ? ' ' + esc(e.clock) : ''} · ${esc(team ?? '')}</span><br>${esc(txt)}</div>`;
    }).join('');
    const playing = ours.filter(p => !out.has(p.id)).length;
    el.innerHTML = `
      <div class="meta">${esc(fmt(g.starts_at, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))} · ${esc(g.venue ?? '')}</div>
      <div class="vs-row" style="margin:6px 0 18px"><div class="team">${esc(g.home?.name ?? 'TBD')}</div>
        <div class="score">${g.status === 'scheduled' ? '–' : `${g.home_score}–${g.away_score}`}</div><div class="team">${esc(g.away?.name ?? 'TBD')}</div></div>
      <p class="eyebrow">${esc(me.team_name)} lineup · ${playing} playing</p>
      ${ours.map(p => `<button class="row" data-out="${p.id}" data-on="${out.has(p.id) ? 1 : 0}">
          <div class="num">${p.jersey_number ?? ''}</div>
          <div class="grow strong">${esc(name(p))}${p.captain ? '<span class="tag">C</span>' : ''}${p.status === 'ap' ? '<span class="tag">AP</span>' : ''}</div>
          <div class="in ${out.has(p.id) ? 'out' : ''}">${out.has(p.id) ? 'Out' : 'Playing'}</div></button>`).join('') || '<p class="empty">No players on the roster yet.</p>'}
      <p class="eyebrow" style="margin-top:20px">Add an AP</p>
      <form id="ap-form" class="ap-form">
        <div><label for="ap-first">First name</label><input id="ap-first" required maxlength="40"></div>
        <div><label for="ap-last">Last name</label><input id="ap-last" required maxlength="40"></div>
        <div><label for="ap-num">Number</label><input id="ap-num" type="number" min="0" max="99" inputmode="numeric"></div>
        <div><label for="ap-pos">Position</label><select id="ap-pos"><option>Forward</option><option>Defence</option><option>Goalie</option></select></div>
        <div><label for="ap-phone">Phone (optional)</label><input id="ap-phone" type="tel" inputmode="tel"></div>
        <div><label for="ap-email">Email (optional)</label><input id="ap-email" type="email"></div>
        <button class="btn full">Add to the lineup</button>
      </form>
      <p class="muted">With a phone and email, the AP can sign in to the app too.</p>
      <p class="eyebrow" style="margin-top:20px">Game events</p>
      ${evs || '<p class="empty">No goals or penalties yet.</p>'}
      <p class="muted">The scorekeeper enters goals, assists and penalties.</p>`;
    el.querySelectorAll('[data-out]').forEach(b => b.onclick = async () => {
      try { await api.setOut(g.id, b.dataset.out, b.dataset.on !== '1'); drawSheet(); } catch (e) { toast(e.message); }
    });
    $('ap-form').onsubmit = async e => {
      e.preventDefault();
      const btn = e.target.querySelector('button'); btn.disabled = true;
      try {
        await api.addAp(me.team_id, { first: $('ap-first').value.trim(), last: $('ap-last').value.trim(),
          number: $('ap-num').value ? parseInt($('ap-num').value, 10) : null, position: $('ap-pos').value,
          phone: $('ap-phone').value.trim(), email: $('ap-email').value.trim() });
        toast('AP added.'); drawSheet();
      } catch (err) { toast(err.message); btn.disabled = false; }
    };
  }

  /* ---------- team chat ---------- */
  function msgHtml(m) {
    const mineMsg = m.player_id && mine.some(x => x.player_id === m.player_id);
    return `<div class="msg ${mineMsg ? 'me' : ''}" data-id="${m.id}"><div class="who">${esc(m.author_name ?? '')} · ${esc(fmt(m.created_at, { hour: 'numeric', minute: '2-digit' }))}</div>
      <div class="bubble">${esc(m.body)}</div></div>`;
  }
  async function drawChat() {
    let rows;
    try { rows = await api.messages(me.team_id); } catch (e) { $('msgs').innerHTML = `<p class="empty">${esc(e.message)}</p>`; return; }
    if (tab !== 'chat') return;
    const pin = rows.filter(m => m.pinned).pop();
    $('pinned').innerHTML = pin ? `<div class="pinned">Pinned · ${esc(pin.body)}</div>` : '';
    $('msgs').innerHTML = rows.map(msgHtml).join('') || '<p class="empty">No messages yet. Say hi to your team.</p>';
    if (me.chat_muted) $('msgs').insertAdjacentHTML('afterend', '<p class="muted">The league office has paused your posting in team chat.</p>');
    window.scrollTo(0, document.body.scrollHeight);
    if (!unsubChat) unsubChat = api.subscribe(me.team_id, () => { if (tab === 'chat') drawChat(); });
  }
  $('compose').addEventListener('submit', async e => {
    e.preventDefault();
    const t = $('msg-text'), body = t.value.trim(); if (!body) return;
    t.value = '';
    try { await api.post(me.team_id, body); drawChat(); } catch (err) { t.value = body; toast(err.message); }
  });

  /* ---------- standings + stats (my division) ---------- */
  async function drawStandings() {
    let rows;
    try { rows = await api.standings(); } catch (e) { $('standings').innerHTML = `<p class="empty">${esc(e.message)}</p>`; return; }
    const div = rows.some(r => r.division === me.division) ? rows.filter(r => r.division === me.division) : rows;
    div.sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga));
    $('standings').innerHTML = div.length ? `<table class="table"><thead><tr><th>#</th><th>Team</th><th>GP</th><th>W</th><th>L</th><th>OTL</th><th>Pts</th></tr></thead><tbody>
      ${div.map((t, i) => `<tr class="${t.team_id === me.team_id ? 'mine' : ''}"><td>${i + 1}</td><td>${esc(t.name)}</td><td>${t.gp}</td><td>${t.w}</td><td>${t.l}</td><td>${t.otl ?? 0}</td><td><b>${t.pts}</b></td></tr>`).join('')}
      </tbody></table>` : '<p class="empty">No results recorded yet.</p>';
  }
  async function drawStats() {
    let rows;
    try { rows = await api.leaders(); } catch (e) { $('leaders').innerHTML = `<p class="empty">${esc(e.message)}</p>`; return; }
    const div = rows.some(r => r.division === me.division) ? rows.filter(r => r.division === me.division) : rows;
    const top = div.filter(r => Number(r[stat]) > 0).sort((a, b) => b[stat] - a[stat] || b.points - a.points).slice(0, 25);
    $('leaders').innerHTML = top.map((p, i) => `<div class="row"><div class="num" style="width:22px">${i + 1}</div>
      <div class="grow"><div class="strong">${esc(name(p))}</div><div class="meta">${esc(p.team_name ?? '')}</div></div><div class="big">${p[stat]}</div></div>`).join('')
      || '<p class="empty">No stats yet. They show up once games are played.</p>';
  }
  document.querySelector('.pills').addEventListener('click', e => {
    const b = e.target.closest('[data-stat]'); if (!b) return;
    stat = b.dataset.stat; document.querySelectorAll('.pill').forEach(p => p.classList.toggle('on', p === b)); drawStats();
  });

  /* ---------- go ---------- */
  try { mine = (await api.hasSession()) ? await api.memberships() : []; } catch (e) { mine = []; }
  start();
})();
