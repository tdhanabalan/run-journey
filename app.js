// Dhana · Running Planet Earth — installable app.
// Saved Strava snapshot (data/*.json) + live Strava activities since the snapshot + 2027–2028 plan (data/plan.json).
(function () {
  'use strict';
  const EARTH = 40075;
  const SNAP_DATE = '2026-12-09'; // first day after the saved snapshot
  const TYPES = ['Run', 'TrailRun', 'VirtualRun', 'Walk', 'Hike'];
  const LS = 'rj.strava', CACHE = 'rj.recent';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const n0 = (v) => Math.round(+v).toLocaleString('en-US');
  const n1 = (v) => (+v).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const ud = (s) => new Date(String(s).slice(0, 10) + 'T00:00:00Z');
  const iso = (d) => d.toISOString().slice(0, 10);
  const fDay = (s) => { const d = ud(s); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
  const fDow = (s) => { const d = ud(s); return DOW[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
  const fMonth = (s) => { const d = ud(s); return MONL[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
  const todayIso = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const daysBetween = (a, b) => Math.round((ud(b) - ud(a)) / 864e5);
  const addDays = (s, n) => iso(new Date(ud(s).getTime() + n * 864e5));
  const FLAGS = { USA: '🇺🇸', Canada: '🇨🇦', Germany: '🇩🇪', UK: '🇬🇧', Japan: '🇯🇵', Australia: '🇦🇺', Netherlands: '🇳🇱', India: '🇮🇳', Singapore: '🇸🇬', Italy: '🇮🇹', France: '🇫🇷' };
  const flag = (c) => FLAGS[c] || '🏁';
  const hms = (s) => Math.floor(s / 3600) + ':' + String(Math.floor((s % 3600) / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  const isTrue = (v) => v === true || v === 'true';

  const S = { recent: [], ready: false };
  const live = { mode: 'off', msg: '', at: null };

  // ---------------- derived numbers ----------------
  function derive() {
    const s = S.summary[0], rec = S.recent;
    const newKm = rec.reduce((a, r) => a + r.km, 0);
    const asOf = rec.reduce((m, r) => (r.date > m ? r.date : m), s.as_of);
    const year = asOf.slice(0, 4), snapYear = s.as_of.slice(0, 4);
    const kmYear = (year === snapYear ? s.km_2026 : 0) + rec.filter((r) => r.date.slice(0, 4) === year).reduce((a, r) => a + r.km, 0);
    const daysYear = daysBetween(year + '-01-01', asOf) + 1;
    const early = year !== snapYear && daysYear < 90;
    const paceKm = early ? s.km_2026 + kmYear : kmYear, paceDays = early ? s.days_2026 + daysYear : daysYear;
    const total = s.total_km + newKm;
    const perDay = paceKm / paceDays;
    const remaining = EARTH - total;
    const projected = addDays(asOf, Math.ceil(remaining / perDay));
    const ath = S.plan.athens;
    const daysToAthens = Math.max(1, daysBetween(asOf, ath.date));
    const needPerDay = Math.max(0, EARTH - ath.crossKm - total) / daysToAthens;
    const newRaces = rec.filter((r) => r.km >= 40);

    // annual + monthly with new activities merged in
    const ann = new Map(S.annual.map((r) => [String(r.year), { year: String(r.year), km: +r.km, n: +r.activities }]));
    const mon = new Map(S.monthly.map((r) => [r.month, { month: r.month, year: +r.year, mon: +r.mon, km: +r.km }]));
    rec.forEach((r) => {
      const y = r.date.slice(0, 4), m = r.date.slice(0, 7);
      const a = ann.get(y) || { year: y, km: 0, n: 0 }; a.km += r.km; a.n += 1; ann.set(y, a);
      const o = mon.get(m) || { month: m, year: +y, mon: +m.slice(5, 7), km: 0 }; o.km += r.km; mon.set(m, o);
    });
    const races = S.marathons.map((r) => ({ ...r, wmm: isTrue(r.wmm), intl: isTrue(r.intl) })).concat(newRaces.map((r, i) => ({
      n: S.marathons.length + i + 1, date: r.date, name: r.name, city: r.place || 'New on Strava', country: '—', km: r.km,
      time: hms(r.elapsed_s), hours: r.elapsed_s / 3600, tags: r.elapsed_s < 14400 && r.km < 50 ? 'Sub-4' : '', wmm: false, intl: false, note: 'Fresh from Strava'
    })));
    // progressive personal bests (real road marathons only)
    let best = Infinity;
    races.forEach((r) => {
      r.pb = false;
      if (/Virtual|Ultra/.test(r.tags) || r.km > 45) return;
      if (+r.hours < best) { best = +r.hours; r.pb = true; }
    });
    return {
      s, total, newKm, newCount: rec.length, asOf, year, kmYear, perDay, remaining, projected,
      pct: (100 * total) / EARTH, activities: s.activities + rec.length, marathons: races.length,
      weeksAhead: Math.round(daysBetween(projected, ath.date) / 7), daysToAthens, needPerDay,
      annual: [...ann.values()].sort((a, b) => a.year.localeCompare(b.year)),
      monthly: [...mon.values()].sort((a, b) => a.month.localeCompare(b.month)),
      races,
      kmOn: (date) => total + needPerDay * Math.max(0, daysBetween(asOf, date))
    };
  }

  // ---------------- views ----------------
  const TABS = [
    { id: 'home', label: 'Home', icon: '<path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>' },
    { id: 'goals', label: 'Goals', icon: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>' },
    { id: 'majors', label: 'Majors', icon: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>' },
    { id: 'races', label: 'Races', icon: '<circle cx="12" cy="15" r="6"/><path d="M8.5 3h7l-2 6.5h-3z"/><path d="M12 12.5v5"/>' },
    { id: 'journey', label: 'Journey', icon: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>' }
  ];
  function buildNav() {
    const btn = (t) => `<button data-tab="${t.id}"><span class="pill"><svg viewBox="0 0 24 24">${t.icon}</svg></span>${t.label}</button>`;
    $('#bottomNav').innerHTML = TABS.map(btn).join('');
    $('.toptabs').innerHTML = TABS.map((t) => `<button data-tab="${t.id}">${t.label}</button>`).join('');
    document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { location.hash = b.dataset.tab; }));
    addEventListener('hashchange', show);
  }
  function show() {
    const id = (location.hash || '#home').slice(1);
    const tab = TABS.some((t) => t.id === id) ? id : 'home';
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('on', v.id === 'v-' + tab));
    document.querySelectorAll('[data-tab]').forEach((b) => { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }
  addEventListener('scroll', () => $('#top').classList.toggle('scrolled', scrollY > 4), { passive: true });

  // ---------------- HOME ----------------
  function ringSvg(pct) {
    const R = 138, C = 2 * Math.PI * R, p = Math.min(pct, 100) / 100;
    const a = 2 * Math.PI * p - Math.PI / 2, x = 160 + R * Math.cos(a), y = 160 + R * Math.sin(a);
    const half = 2 * Math.PI * 0.5 - Math.PI / 2;
    return `<svg viewBox="0 -4 320 348" role="img" aria-label="${n1(pct)}% of the way around the Earth">
      <defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#16A374"/><stop offset="1" stop-color="#075E42"/></linearGradient></defs>
      <circle cx="160" cy="160" r="${R}" fill="none" stroke="#E2E8E5" stroke-width="14"/>
      <circle cx="160" cy="160" r="${R}" fill="none" stroke="#F59E0B" stroke-opacity=".35" stroke-width="14" stroke-dasharray="4 7" transform="rotate(-90 160 160)"/>
      <circle cx="160" cy="160" r="${R}" fill="none" stroke="url(#rg)" stroke-width="14" stroke-linecap="round" stroke-dasharray="${C * p} ${C}" transform="rotate(-90 160 160)" style="transition:stroke-dasharray 1.2s ease"/>
      <line x1="${160 + (R - 12) * Math.cos(half)}" y1="${160 + (R - 12) * Math.sin(half)}" x2="${160 + (R + 12) * Math.cos(half)}" y2="${160 + (R + 12) * Math.sin(half)}" stroke="#0F172A" stroke-width="2" stroke-dasharray="3 2"/>
      <text x="160" y="${160 + R + 30}" text-anchor="middle" font-size="10" fill="#64748B" font-family="JetBrains Mono,monospace" letter-spacing="1.5">HALFWAY · JUN 2022</text>
      <circle cx="${x}" cy="${y}" r="11" fill="#fff" stroke="#C26A05" stroke-width="5"/>
      <text x="160" y="14" text-anchor="middle" font-size="10" fill="#C26A05" font-family="JetBrains Mono,monospace" letter-spacing="1.5">ATHENS · 40,075</text>
    </svg><div class="ringtxt"><div><div class="p num">${n1(pct)}%</div><div class="l">of Earth</div><div class="k num"><b>${n0(D.total)}</b> / 40,075 km</div></div></div>`;
  }
  function renderHome() {
    const s = D.s, plan = S.plan;
    $('#heroLine').classList.remove('skel');
    $('#heroLine').innerHTML = `<b>${n0(D.total)} km</b> across ${+D.year - 2012} years, ${D.marathons} marathons and ultras, and ${s.countries} countries. Chasing the full circumference of the Earth, finishing in Athens in November 2028.`;
    $('#heroChips').innerHTML = [
      ['', `🏃 ${D.marathons} marathons`], ['amber', '⭐ 7 stars · chasing 9'], ['sky', '🌍 4 continents · 6 in 2027'], ['slate', `🏆 PB ${s.fastest_time}`]
    ].map(([c, t]) => `<span class="chip ${c}">${t}</span>`).join('');
    $('#ring').innerHTML = ringSvg(D.pct);
    $('#updated').textContent = 'Updated to ' + fDay(D.asOf);

    const today = todayIso();
    const nx = plan.season2027.find((r) => r.date >= today);
    const nr = $('#nextRace');
    if (nx) {
      const days = daysBetween(today, nx.date);
      nr.innerHTML = `<div class="days num">${days}<small>DAYS</small></div><div><p class="kicker" style="color:#BFF0D8;margin:0 0 2px">Next goal race</p><div class="nm">${nx.flag} ${esc(nx.name)}</div><div class="meta">${fDow(nx.date)}${nx.dateTbc ? ' (to be confirmed)' : ''} · ${esc(nx.city)}</div><div class="chips">${nx.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div></div>`;
    } else {
      const days = daysBetween(today, plan.athens.date);
      nr.innerHTML = `<div class="days num">${days}<small>DAYS</small></div><div><p class="kicker" style="color:#BFF0D8;margin:0 0 2px">Grand finale</p><div class="nm">🇬🇷 ${esc(plan.athens.name)}</div><div class="meta">November 2028 · cross 40,075 km at km 8</div></div>`;
    }

    const tiles = [
      ['g', '🌍', n0(D.remaining), 'km to go', 'to the 40,075 km equator'],
      ['a', '🎯', n0(D.needPerDay * 7), 'km a week needed', `to cross at Athens km ${plan.athens.crossKm}`],
      ['b', '⚡', n0(D.perDay * 7), `km a week in ${D.year}`, `on track for ${fMonth(D.projected)}`],
      ['n', '🗓', D.weeksAhead >= 0 ? D.weeksAhead : -D.weeksAhead, D.weeksAhead >= 0 ? 'weeks of buffer' : 'weeks behind', D.weeksAhead >= 0 ? 'ahead of the Athens plan at this pace' : 'behind the Athens plan at this pace'],
      ['g', '🏃', n0(D.activities), 'activities', 'runs, walks and hikes since 2012'],
      ['a', '🔥', n0(s.top_year_km), 'best year (km)', s.top_year + ', the peak so far'],
      ['b', '🏅', D.marathons, 'marathons and ultras', `${s.sub4} of them under 4 hours`],
      ['n', '⏱', s.fastest_time, 'personal best', 'Edmonton Marathon 2019']
    ];
    $('#mission').innerHTML = tiles.map(([c, i, v, t, sub]) => `<div class="tile ${c}"><span class="ico">${i}</span><div class="v num">${v}</div><div class="t">${t}</div><div class="s">${sub}</div></div>`).join('');

    // fresh from Strava
    $('#newCount').textContent = n0(D.newCount);
    $('#newKm').textContent = n1(D.newKm);
    $('#liveDot').classList.toggle('on', live.mode === 'ok');
    const rows = S.recent.slice().reverse().slice(0, 8);
    $('#freshList').innerHTML = rows.map((r) => `<div class="row"><span><span class="muted">${fDay(r.date)}</span> · ${esc(r.name)}</span><b>${n1(r.km)} km</b></div>`).join('') +
      (S.recent.length > 8 ? `<div class="row muted small"><span>+ ${S.recent.length - 8} more</span><span></span></div>` : '');
    const ago = (t) => { const m = Math.round((Date.now() - Date.parse(t)) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : fDay(t); };
    $('#freshState').innerHTML = {
      off: 'Strava isn’t connected on this device, so totals show the 8 Dec 2026 snapshot. <button class="btn strava" style="padding:5px 12px;margin-left:4px" onclick="document.getElementById(\'gear\').click()">Connect</button>',
      loading: 'Checking Strava for new activities…',
      ok: (S.recent.length ? '' : 'No new activities since the snapshot yet. ') + 'Checked Strava ' + (live.at ? ago(live.at) : '') + '.',
      stale: 'Showing the last fetch from ' + (live.at ? ago(live.at) : 'earlier') + '. ' + esc(live.msg),
      error: esc(live.msg) + ' Totals show the 8 Dec 2026 snapshot only.'
    }[live.mode] || '';

    // road to Athens timeline
    const items = [];
    S.milestones.filter((m) => m.km >= 25000).forEach((m) => items.push({ cls: '', k: m.label, d: fDay(m.date) }));
    items.push({ cls: 'now', k: n0(D.total) + ' km · today', d: n1(D.pct) + '% of the Earth · ' + fDay(D.asOf) });
    const fut = [];
    [35000, 37500, 40000].filter((k) => k > D.total).forEach((k) => fut.push({ date: addDays(D.asOf, Math.ceil((k - D.total) / D.needPerDay)), k: n0(k) + ' km', d: n1((100 * k) / EARTH) + '% of the Earth' }));
    plan.season2027.forEach((r) => { if (r.date >= D.asOf) fut.push({ date: r.date, k: r.flag + ' ' + r.city, d: '~' + n0(D.kmOn(r.date)) + ' km on race day' + (r.star ? ' · ⭐ star ' + r.star : '') }); });
    fut.push({ date: plan.athens.date, k: '🇬🇷 Athens · 40,075 km', d: 'Full lap of the Earth at km ' + plan.athens.crossKm });
    fut.sort((a, b) => a.date.localeCompare(b.date)).forEach((f) => items.push({ cls: 'future', k: f.k, d: (f.date === plan.athens.date ? 'November 2028' : fMonth(f.date)) + ' · ' + f.d }));
    $('#roadTl').innerHTML = items.map((i) => `<li class="${i.cls}"><div class="k num">${i.k}</div><div class="d">${i.d}</div></li>`).join('');
    $('#footLine').textContent = `${n0(D.total)} of 40,075 km · ${D.marathons} marathons · ${s.countries} countries · 4 continents · 7-star World Majors · Athens, November 2028`;
  }

  // ---------------- GOALS ----------------
  function renderGoals() {
    const plan = S.plan, today = todayIso();
    $('#season').innerHTML = plan.season2027.map((r) => {
      const days = daysBetween(today, r.date), km = D.kmOn(r.date), pct = (100 * km) / EARTH;
      const badge = r.status ? `<span class="badge ${/Official/.test(r.status) ? 'ok' : ''}">${esc(r.status)}</span>` : '';
      return `<article class="card goal">
        <div class="hd"><div class="flag">${r.flag}</div><div><div class="when">${fDow(r.date)}${r.dateTbc ? ' · TBC' : ''}</div><div class="nm">${esc(r.name)}</div><div class="small muted">${esc(r.city)}, ${esc(r.country)} · ${esc(r.continent)}</div>${badge}</div></div>
        <div class="bd"><p>${esc(r.blurb)}</p><div class="chips" style="margin-top:0">${r.tags.map((t, i) => `<span class="chip ${/Star/.test(t) ? 'amber' : i ? 'slate' : ''}">${esc(t)}</span>`).join('')}</div></div>
        <div class="ft"><div><div class="v num">${days > 0 ? days : '✓'}</div><div class="t">${days > 0 ? 'days to go' : 'race day passed'}</div></div><div><div class="v num">~${n0(km)}</div><div class="t">km on race day</div></div><div><div class="v num">${n1(pct)}%</div><div class="t">of the Earth</div></div></div>
        <div class="bar"><i style="width:${Math.min(100, pct)}%"></i></div></article>`;
    }).join('');
    const a = plan.athens, dA = daysBetween(today, a.date);
    $('#finale').innerHTML = `<p class="kicker">Grand finale · November 2028</p><h3>🇬🇷 Athens: the lap of the planet ends here</h3>
      <p>${esc(a.blurb)}</p>
      <div class="big"><div><div class="v num">${n0(dA)}</div><div class="t">days to go</div></div><div><div class="v num">${n0(D.remaining)}</div><div class="t">km left</div></div><div><div class="v num">${n0(D.needPerDay * 7)}</div><div class="t">km a week needed</div></div></div>
      <p class="small" style="color:#D6E2EA">${esc(a.tour)}</p><p class="note">${esc(a.dateNote)} At ${D.year}'s pace (${n0(D.perDay * 7)} km a week) you'd reach 40,075 km around ${fMonth(D.projected)}, so there's room to ease off and still finish in Athens.</p>`;
    const done = plan.continents.filter((c) => c.status === 'done').length, y27 = plan.continents.filter((c) => c.status === '2027').length;
    $('#contTitle').textContent = `${done} done · ${y27} in 2027 · 1 to dream`;
    $('#continents').innerHTML = plan.continents.map((c) => `<div class="c ${c.status === 'done' ? 'done' : c.status === '2027' ? 'y27' : 'fut'}"><div class="i">${c.icon}</div><div class="n">${esc(c.name)}</div><div class="s">${c.status === 'done' ? 'Complete ✓' : c.status === '2027' ? 'Planned 2027' : 'Future goal'}</div><div class="x">${esc(c.detail)}</div></div>`).join('');
    $('#bucket').innerHTML = plan.bucket.map((b, i) => `<div class="card b"><div class="no">${String(i + 1).padStart(2, '0')}</div><div><div class="nm">${b.flag} ${esc(b.name)}</div><div class="small muted">${esc(b.where)} · ${esc(b.when)}</div><div class="small" style="margin-top:3px">${esc(b.line)}</div></div></div>`).join('');
  }

  // ---------------- MAJORS ----------------
  function renderMajors() {
    const byCity = new Map();
    D.races.filter((r) => r.wmm).forEach((r) => { if (!byCity.has(r.city)) byCity.set(r.city, []); byCity.get(r.city).push(r); });
    const cards = [...byCity.entries()].map(([city, rs], i) => {
      const best = rs.reduce((m, r) => (+r.hours < +m.hours ? r : m));
      return `<div class="card major"><div class="no">STAR<b>${i + 1}</b></div><div><div class="nm">${flag(rs[0].country)} ${esc(city === 'New York' ? 'New York City' : city)} Marathon</div><div class="small muted">${rs.map((r) => r.date.slice(0, 4)).join(' · ')}</div><div class="small" style="margin-top:2px">${esc(S.plan.majorNotes[city] || '')}</div></div><div class="tm num">${best.time.replace(/^(\d+:\d\d):\d\d$/, '$1')}</div></div>`;
    });
    const p = S.plan.season2027;
    const plannedStar = (r) => `<div class="card major" style="border-style:dashed"><div class="no">STAR<b style="color:var(--amber)">${r.star}</b></div><div><div class="nm">${r.flag} ${esc(r.name)}</div><div class="small muted">${fDow(r.date)}${r.dateTbc ? ' (TBC)' : ''}</div><div class="small" style="margin-top:2px">${esc(r.status)}</div></div><div class="tm" style="color:var(--amber)">2027</div></div>`;
    $('#majors').innerHTML = cards.join('') + p.filter((r) => r.star).map(plannedStar).join('');
    $('#starRow').innerHTML = cards.map(() => '<span class="star">⭐</span>').join('') + '<span class="star todo">8</span><span class="star todo">9</span>';
    const notable = D.races.filter((r) => !r.wmm && !['Canada', 'USA', '—'].includes(r.country));
    $('#notable').innerHTML = notable.map((r) => `<div class="card major"><div class="no" style="font-size:28px">${flag(r.country)}</div><div><div class="nm">${esc(r.name.split(' · ')[0])}</div><div class="small muted">${esc(r.city)}, ${esc(r.country)} · ${fDay(r.date)}</div>${r.note ? `<div class="small" style="margin-top:2px">${esc(r.note)}</div>` : ''}</div><div class="tm num">${r.time.replace(/^(\d+:\d\d):\d\d$/, '$1')}</div></div>`).join('');
  }

  // ---------------- RACES ----------------
  const F = { f: 'all', q: '' };
  const FILTERS = [['all', 'All'], ['wmm', '⭐ World Majors'], ['sub4', '⚡ Sub-4'], ['pb', '🏆 PB progression'], ['ca', '🇨🇦 Canada'], ['intl', '🌍 International']];
  function buildFilters() {
    $('#filters').innerHTML = FILTERS.map(([k, l]) => `<button class="fchip" data-f="${k}" aria-pressed="${k === F.f}">${l}</button>`).join('');
    $('#filters').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; F.f = b.dataset.f; document.querySelectorAll('.fchip').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); renderRaceList(); });
    $('#search').addEventListener('input', (e) => { F.q = e.target.value.trim().toLowerCase(); renderRaceList(); });
  }
  function renderRaceList() {
    const keep = (r) => (F.f === 'all' || (F.f === 'wmm' && r.wmm) || (F.f === 'sub4' && /Sub-4/.test(r.tags)) || (F.f === 'pb' && r.pb) || (F.f === 'ca' && r.country === 'Canada') || (F.f === 'intl' && r.country !== 'Canada'))
      && (!F.q || [r.name, r.city, r.country, r.date, r.note].join(' ').toLowerCase().includes(F.q));
    const rows = D.races.filter(keep).slice().reverse();
    $('#racesTitle').textContent = `All ${D.races.length} marathons and ultras`;
    $('#raceCount').textContent = `Showing ${rows.length} of ${D.races.length}, newest first`;
    $('#raceList').innerHTML = rows.map((r) => {
      const tags = [];
      if (r.wmm) tags.push('<span class="tag w">World Major</span>');
      if (/All-time PB/.test(r.tags)) tags.push('<span class="tag p">All-time PB</span>'); else if (r.pb) tags.push('<span class="tag p">PB</span>');
      if (/Sub-4/.test(r.tags)) tags.push('<span class="tag s">Sub-4</span>');
      if (/Ultra/.test(r.tags)) tags.push('<span class="tag v">Ultra</span>');
      if (/Virtual/.test(r.tags)) tags.push('<span class="tag v">Virtual</span>');
      if (/Pacer/.test(r.tags)) tags.push('<span class="tag">Pacer</span>');
      return `<div class="race ${r.wmm ? 'wmm' : /All-time/.test(r.tags) ? 'pb' : ''}"><div class="n num">${r.n}</div><div><div class="nm">${esc(r.name.split(' · ')[0])}</div><div class="sub">${flag(r.country)} ${esc(r.city)} · ${fDay(r.date)}${r.note ? ' · ' + esc(r.note) : ''}</div>${tags.length ? `<div class="tags">${tags.join('')}</div>` : ''}</div><div class="tm num">${esc(r.time)}<small>${n1(r.km)} km</small></div></div>`;
    }).join('') || '<p class="muted">No races match.</p>';
  }
  const chartW = (id) => Math.max(280, Math.round(($(id).clientWidth || Math.min(innerWidth, 1080) - 66)));
  function renderScatter() {
    const W = chartW('#scatter'), H = 220, m = { t: 10, r: 10, b: 24, l: 38 };
    const rs = D.races.filter((r) => !/Ultra/.test(r.tags));
    const x0 = ud('2012-07-01'), x1 = new Date(Math.max(ud('2027-01-01'), ...rs.map((r) => +ud(r.date) + 60 * 864e5)));
    const yMax = Math.ceil(Math.max(...rs.map((r) => +r.hours))), yMin = 3;
    const X = (d) => m.l + ((ud(d) - x0) / (x1 - x0)) * (W - m.l - m.r), Y = (h) => m.t + (1 - (h - yMin) / (yMax - yMin)) * (H - m.t - m.b);
    let g = `<rect x="${m.l}" y="${Y(4)}" width="${W - m.l - m.r}" height="${Y(3) - Y(4)}" fill="#E8F6EF"/>`;
    for (let h = 3; h <= yMax; h++) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(h)}" y2="${Y(h)}" stroke="#E2E8E5"/><text x="${m.l - 6}" y="${Y(h) + 4}" text-anchor="end" font-size="11" fill="#64748B">${h}:00</text>`;
    for (let y = 2013; y <= x1.getUTCFullYear(); y += W < 500 ? 3 : 2) g += `<text x="${X(y + '-01-01')}" y="${H - 6}" text-anchor="middle" font-size="11" fill="#64748B">${y}</text>`;
    g += `<text x="${m.l + 6}" y="${Y(3) - 6}" font-size="11" fill="#0E8A5F" font-weight="600">Sub-4 zone</text>`;
    rs.slice().sort((a, b) => a.wmm - b.wmm).forEach((r) => {
      g += r.wmm ? `<circle data-n="${r.n}" cx="${X(r.date)}" cy="${Y(+r.hours)}" r="7" fill="#F59E0B" stroke="#fff" stroke-width="1.5"/>` : `<circle data-n="${r.n}" cx="${X(r.date)}" cy="${Y(+r.hours)}" r="5" fill="#0E8A5F" fill-opacity=".85" stroke="#fff" stroke-width="1"/>`;
    });
    $('#scatter').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Marathon finish times from 2012 to 2026; the list below has every time">${g}</svg>`;
  }

  // ---------------- JOURNEY ----------------
  function renderAnnual() {
    const W = chartW('#annual'), H = 250, m = { t: 26, r: 2, b: 24, l: 2 };
    const rows = D.annual.map((r) => ({ ...r, plan: false })).concat(Object.entries(S.plan.annualPlan).filter(([y]) => !D.annual.some((r) => r.year === y)).map(([y, km]) => ({ year: y, km, n: 0, plan: true })));
    const max = Math.max(...rows.map((r) => r.km)) * 1.08, peak = Math.max(...D.annual.map((r) => r.km));
    const bw = (W - m.l - m.r) / rows.length, pad = Math.max(2, bw * 0.16);
    const Y = (v) => m.t + (1 - v / max) * (H - m.t - m.b);
    const first = D.annual[0].year, cur = D.year;
    let g = `<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#CFEBDD"/><rect width="3" height="6" fill="#0E8A5F"/></pattern></defs>`;
    rows.forEach((r, i) => {
      const x = m.l + i * bw + pad / 2, w = bw - pad, y = Y(r.km), h = H - m.b - y;
      const part = !r.plan && (r.year === first || r.year === cur);
      const fill = r.plan ? 'none' : r.km === peak ? '#F59E0B' : part ? 'url(#hatch)' : '#0E8A5F';
      g += `<rect data-y="${r.year}" x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${fill}" ${r.plan ? 'stroke="#F59E0B" stroke-width="2" stroke-dasharray="4 3"' : ''} style="cursor:pointer"/>`;
      const lab = w < 30 ? (r.km / 1000).toFixed(1) + 'k' : n0(r.km);
      g += `<text x="${x + w / 2}" y="${y - 5}" text-anchor="middle" font-size="${w < 22 ? 9 : 11}" fill="${r.plan ? '#C26A05' : '#334155'}" font-weight="${r.km === peak ? 700 : 500}">${lab}</text>`;
      if (bw >= 26 || i % 2 === 0) g += `<text x="${x + w / 2}" y="${H - 6}" text-anchor="middle" font-size="11" fill="#64748B">${bw < 40 ? '’' + r.year.slice(2) : r.year}</text>`;
    });
    $('#annual').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Kilometres per year from 2012, with the 2027 and 2028 plan">${g}</svg>`;
    $('#annual').onclick = (e) => {
      const y = e.target.dataset && e.target.dataset.y; if (!y) return;
      const r = rows.find((x) => x.year === y);
      $('#annualRead').innerHTML = r.plan ? `<b>${y} plan:</b> ${n0(r.km)} km` : `<b>${y}:</b> ${n0(r.km)} km · ${n0(r.n)} activities${r.km === peak ? ' · best year' : ''}${y === cur ? ' · so far' : ''}`;
    };
  }
  const HEAT = ['#EEF5F1', '#BFE6D2', '#6CC79D', '#22A06B', '#0E7A54', '#064E3B'];
  const lerp = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const heatColor = (t) => { const s = t * (HEAT.length - 1), i = Math.min(HEAT.length - 2, Math.floor(s)); return lerp(HEAT[i], HEAT[i + 1], s - i); };
  function renderHeat() {
    const rows = D.monthly, max = Math.max(...rows.map((r) => r.km));
    const by = new Map(rows.map((r) => [r.month, r]));
    const years = [...new Set(rows.map((r) => r.year))].sort((a, b) => b - a);
    let h = '<div></div>' + 'JFMAMJJASOND'.split('').map((c) => `<div class="h">${c}</div>`).join('');
    years.forEach((y) => {
      h += `<div class="y">${y}</div>`;
      for (let mo = 1; mo <= 12; mo++) {
        const k = y + '-' + String(mo).padStart(2, '0'), r = by.get(k);
        if (!r) { h += '<div></div>'; continue; }
        const col = r.km === max ? '#F59E0B' : r.km <= 0 ? '#EEF2F6' : heatColor(Math.sqrt(r.km / max));
        h += `<button class="c" data-m="${k}" style="background:${col}" aria-label="${MONL[mo - 1]} ${y}: ${n0(r.km)} km"></button>`;
      }
    });
    $('#heat').innerHTML = h;
    $('#heatKey').innerHTML = `<span>0 km</span><span style="display:inline-block;width:120px;height:10px;border-radius:5px;background:linear-gradient(90deg,${HEAT.join(',')})"></span><span>${n0(max)} km</span><span><i style="background:#F59E0B"></i>Best month</span>`;
    $('#heat').onclick = (e) => {
      const k = e.target.dataset && e.target.dataset.m; if (!k) return;
      document.querySelectorAll('.heat .sel').forEach((x) => x.classList.remove('sel')); e.target.classList.add('sel');
      const r = by.get(k); $('#heatRead').innerHTML = `<b>${MONL[r.mon - 1]} ${r.year}:</b> ${n0(r.km)} km${r.km === max ? ' · biggest month ever' : ''}`;
    };
  }
  function renderJourney() {
    const s = D.s;
    $('#milestones').innerHTML = S.milestones.map((m) => `<div><div class="k num">${esc(m.label)}</div><div class="d">${fDay(m.date)}</div></div>`).join('');
    const b = [
      ['a', n0(s.top_year_km) + ' km', 'Biggest year', s.top_year],
      ['g', n0(s.best_month_km) + ' km', 'Biggest month', fMonth(s.best_month + '-01')],
      ['b', n0(s.best_week_km) + ' km', 'Biggest week', 'Week of ' + fDay(s.best_week_start)],
      ['n', n1(s.longest_km) + ' km', 'Longest effort', 'First ultra, ' + fDay(s.longest_date)],
      ['g', s.streak_days + ' days', 'Daily streak', fDay(s.streak_start) + ' to ' + fDay(s.streak_end)],
      ['a', n0(s.half_plus_runs), 'Half-marathon-plus outings', 'Activities of 21.1 km or more'],
      ['b', s.sub4, 'Sub-4 marathons', 'By Strava elapsed time'],
      ['n', s.countries, 'Countries raced', s.country_list],
      ['g', s.top_city_count + '×', 'Hometown favourite', s.top_city + ' Marathon, the most-run race'],
      ['a', s.sunday_pct + '%', 'Sunday is long-run day', n0(s.sunday_km) + ' km came on Sundays'],
      ['b', n0(s.marathon_km) + ' km', 'Race-day kilometres', 'Run in marathons and ultras alone'],
      ['n', n0(s.active_days), 'Days on the move', 'Days with at least one activity']
    ];
    $('#brag').innerHTML = b.map(([c, v, t, sub]) => `<div class="tile ${c}"><div class="v num">${v}</div><div class="t">${t}</div><div class="s">${esc(sub)}</div></div>`).join('');
  }

  let D = null;
  function renderAll() {
    if (!S.ready) return;
    D = derive();
    renderHome(); renderGoals(); renderMajors(); renderRaceList(); renderScatter(); renderAnnual(); renderHeat(); renderJourney();
  }
  $('#scatter').addEventListener('click', (e) => {
    const n = e.target.dataset && e.target.dataset.n; if (!n) return;
    const r = D.races.find((x) => String(x.n) === n);
    $('#scatterRead').innerHTML = `<b>#${r.n} ${esc(r.name.split(' · ')[0])}</b> · ${esc(r.time)} · ${fDay(r.date)}`;
  });
  let rw = innerWidth, rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (innerWidth !== rw) { rw = innerWidth; renderAll(); } }, 200); });

  // ---------------- Strava ----------------
  const cfg = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch (e) { return {}; } };
  const save = (o) => { try { localStorage.setItem(LS, JSON.stringify({ ...cfg(), ...o })); } catch (e) {} };
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  async function tokenCall(params) {
    let r;
    try { r = await fetch('https://www.strava.com/oauth/token', { method: 'POST', body: new URLSearchParams(params) }); }
    catch (e) { throw new Error('Strava’s sign-in service could not be reached from this browser (no connection, or Strava blocked the request).'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((j.message || 'Strava refused the request') + (j.errors ? ': ' + j.errors.map((x) => x.field + ' ' + x.code).join(', ') : ''));
    return j;
  }
  async function accessToken() {
    const c = cfg();
    if (!c.refresh_token || !c.client_id || !c.client_secret) throw new Error('off');
    if (c.access_token && c.expires_at - 120 > Date.now() / 1000) return c.access_token;
    const j = await tokenCall({ client_id: c.client_id, client_secret: c.client_secret, grant_type: 'refresh_token', refresh_token: c.refresh_token });
    save({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at });
    return j.access_token;
  }
  async function fetchRecent() {
    const tok = await accessToken();
    const after = Math.floor(Date.parse(SNAP_DATE + 'T00:00:00Z') / 1000) - 86400;
    let all = [];
    for (let page = 1; page <= 10; page++) {
      const r = await fetch(`https://www.strava.com/api/v3/athlete/activities?after=${after}&per_page=200&page=${page}`, { headers: { Authorization: 'Bearer ' + tok } });
      if (r.status === 401) { save({ access_token: '', expires_at: 0 }); throw new Error('Strava says this connection is no longer allowed. Connect again in Settings.'); }
      if (r.status === 429) throw new Error('Strava’s rate limit was reached. Try again in 15 minutes.');
      if (!r.ok) throw new Error('Strava returned an error (' + r.status + ').');
      const batch = await r.json(); all = all.concat(batch);
      if (batch.length < 200) break;
    }
    return all.filter((a) => TYPES.includes(a.sport_type || a.type) && String(a.start_date_local).slice(0, 10) >= SNAP_DATE)
      .map((a) => ({ id: String(a.id), date: String(a.start_date_local).slice(0, 10), name: a.name, sport: a.sport_type || a.type, km: Math.round(a.distance / 10) / 100, elapsed_s: a.elapsed_time, place: a.location_city || '' }))
      .sort((a, b) => (a.date + a.id).localeCompare(b.date + b.id));
  }
  let busy = false;
  async function refresh() {
    if (busy) return; busy = true; $('#refresh').classList.add('spin');
    let cached = null; try { cached = JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch (e) {}
    if (!cfg().refresh_token) { live.mode = 'off'; S.recent = []; renderAll(); }
    else {
      live.mode = 'loading'; if (cached) { live.at = cached.at; S.recent = cached.rows; } renderAll();
      try {
        const rows = await fetchRecent(), at = new Date().toISOString();
        try { localStorage.setItem(CACHE, JSON.stringify({ rows, at })); } catch (e) {}
        live.mode = 'ok'; live.at = at; live.msg = ''; S.recent = rows;
      } catch (e) {
        live.mode = cached ? 'stale' : 'error'; live.msg = e.message; live.at = cached ? cached.at : null; S.recent = cached ? cached.rows : [];
      }
      renderAll();
    }
    $('#refresh').classList.remove('spin'); busy = false;
  }

  // settings dialog
  const dlg = $('#settings');
  function paint() {
    const c = cfg();
    $('#cid').value = c.client_id || ''; $('#csec').value = c.client_secret || '';
    $('#connState').textContent = c.refresh_token ? 'Connected to Strava' + (c.athlete ? ' as ' + c.athlete : '') + '.' : 'Not connected.';
    $('#disconnect').hidden = !c.refresh_token;
    $('#cbDomain').textContent = location.hostname || 'your-site';
    const code = c.refresh_token ? btoa(JSON.stringify({ i: c.client_id, s: c.client_secret, r: c.refresh_token, a: c.athlete || '' })) : '';
    $('#codeOut').value = code; $('#codeBox').hidden = !code;
  }
  $('#gear').addEventListener('click', () => { paint(); dlg.showModal(); });
  $('#closeSet').addEventListener('click', () => dlg.close());
  $('#refresh').addEventListener('click', refresh);
  $('#connect').addEventListener('click', () => {
    const id = $('#cid').value.trim(), secret = $('#csec').value.trim();
    if (!/^\d+$/.test(id) || !secret) { $('#msg').textContent = 'Enter the Client ID (a number) and Client Secret from your Strava API application first.'; return; }
    const st = Math.random().toString(36).slice(2);
    save({ client_id: id, client_secret: secret, oauth_state: st });
    location.href = 'https://www.strava.com/oauth/authorize?' + new URLSearchParams({ client_id: id, response_type: 'code', redirect_uri: location.origin + location.pathname, approval_prompt: 'auto', scope: 'read,activity:read_all', state: st });
  });
  $('#disconnect').addEventListener('click', () => { localStorage.removeItem(LS); localStorage.removeItem(CACHE); live.mode = 'off'; S.recent = []; paint(); renderAll(); });
  $('#copyCode').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('#codeOut').value); $('#msg').textContent = 'Setup code copied.'; } catch (e) { $('#codeOut').select(); $('#msg').textContent = 'Select the code and copy it.'; } });
  $('#useCode').addEventListener('click', () => {
    try {
      const o = JSON.parse(atob($('#codeIn').value.trim())); if (!o.i || !o.s || !o.r) throw 0;
      save({ client_id: o.i, client_secret: o.s, refresh_token: o.r, athlete: o.a, access_token: '', expires_at: 0 });
      $('#codeIn').value = ''; $('#msg').textContent = 'Connected. Fetching your latest activities…'; paint(); refresh();
    } catch (e) { $('#msg').textContent = 'That setup code wasn’t recognised. Copy it again in full.'; }
  });
  async function handleReturn() {
    const q = new URLSearchParams(location.search);
    if (!q.has('code') && !q.has('error')) return;
    history.replaceState(null, '', location.pathname + location.hash);
    const c = cfg(); paint(); dlg.showModal();
    if (q.get('error')) { $('#msg').textContent = 'Strava access was not granted (' + q.get('error') + ').'; return; }
    if (q.get('state') !== c.oauth_state) { $('#msg').textContent = 'That sign-in didn’t start from this app, so it was ignored. Tap Connect to try again.'; return; }
    if (!/activity:read/.test(q.get('scope') || '')) { $('#msg').textContent = 'Please tick “View data about your activities” on Strava’s page. Tap Connect to try again.'; return; }
    try {
      $('#msg').textContent = 'Finishing the connection…';
      const j = await tokenCall({ client_id: c.client_id, client_secret: c.client_secret, code: q.get('code'), grant_type: 'authorization_code' });
      save({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at, athlete: j.athlete ? [j.athlete.firstname, j.athlete.lastname].filter(Boolean).join(' ') : '', oauth_state: '' });
      paint();
      $('#msg').textContent = standalone() ? 'Connected. Fetching your latest activities…' : 'Connected in this browser. If the home-screen icon on iPhone still says “not connected”, copy the setup code below and paste it into Settings there.';
    } catch (e) { $('#msg').textContent = 'The connection couldn’t be finished: ' + e.message; }
  }

  // ---------------- start ----------------
  buildNav(); buildFilters(); show();
  Promise.all(['summary', 'annual', 'monthly', 'marathons', 'milestones', 'plan'].map((k) => fetch('data/' + k + '.json').then((r) => { if (!r.ok) throw new Error(k); return r.json(); })))
    .then(([summary, annual, monthly, marathons, milestones, plan]) => {
      Object.assign(S, { summary, annual, monthly, marathons, milestones, plan, ready: true });
      try { const c = JSON.parse(localStorage.getItem(CACHE) || 'null'); if (c && cfg().refresh_token) { S.recent = c.rows; live.at = c.at; } } catch (e) {}
      renderAll();
      return handleReturn();
    })
    .catch((e) => { $('#heroLine').textContent = 'The saved data could not load (' + e.message + '). Check that the data folder was uploaded.'; })
    .finally(() => {
      refresh();
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && cfg().refresh_token && (!live.at || Date.now() - Date.parse(live.at) > 10 * 60000)) refresh(); });
    });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
