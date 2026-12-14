// Strava connection, caching and settings for the installable Run Journey app.
(function () {
  const LS = 'rj.strava', CACHE = 'rj.recent';
  const SNAP_DATE = '2026-12-09'; // first day after the saved snapshot
  const TYPES = ['Run', 'TrailRun', 'VirtualRun', 'Walk', 'Hike'];
  const $ = (s) => document.querySelector(s);
  const cfg = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch (e) { return {}; } };
  const save = (o) => { try { localStorage.setItem(LS, JSON.stringify({ ...cfg(), ...o })); } catch (e) {} };
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const state = (window.RJA = { mode: 'off', msg: '', at: null });

  const form = (o) => new URLSearchParams(Object.entries(o).map(([k, v]) => [k, String(v)]));
  async function tokenCall(params) {
    let r;
    try {
      r = await fetch('https://www.strava.com/oauth/token', { method: 'POST', body: form(params) });
    } catch (e) {
      throw new Error('Strava’s sign-in service could not be reached from this browser (no connection, or Strava blocked the request).');
    }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((j.message || 'Strava refused the request') + (j.errors ? ': ' + j.errors.map((x) => x.field + ' ' + x.code).join(', ') : ''));
    return j;
  }
  async function accessToken() {
    const c = cfg();
    if (!c.refresh_token || !c.client_id || !c.client_secret) { const e = new Error('off'); e.off = true; throw e; }
    if (c.access_token && c.expires_at - 120 > Date.now() / 1000) return c.access_token;
    const j = await tokenCall({ client_id: c.client_id, client_secret: c.client_secret, grant_type: 'refresh_token', refresh_token: c.refresh_token });
    save({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at });
    return j.access_token;
  }

  async function fetchRecent() {
    const tok = await accessToken();
    const after = Math.floor(Date.parse(SNAP_DATE + 'T00:00:00Z') / 1000) - 86400; // a day early; filtered by local date below
    let all = [];
    for (let page = 1; page <= 10; page++) {
      const r = await fetch(`https://www.strava.com/api/v3/athlete/activities?after=${after}&per_page=200&page=${page}`, { headers: { Authorization: 'Bearer ' + tok } });
      if (r.status === 401) { save({ access_token: '', expires_at: 0 }); throw new Error('Strava said the connection is no longer allowed. Connect again in Settings.'); }
      if (r.status === 429) throw new Error('Strava’s rate limit was reached. Try again in 15 minutes.');
      if (!r.ok) throw new Error('Strava returned an error (' + r.status + ').');
      const batch = await r.json();
      all = all.concat(batch);
      if (batch.length < 200) break;
    }
    return all
      .filter((a) => TYPES.includes(a.sport_type || a.type) && String(a.start_date_local).slice(0, 10) >= SNAP_DATE)
      .map((a) => ({ id: String(a.id), date: String(a.start_date_local).slice(0, 10), name: a.name, sport: a.sport_type || a.type, km: Math.round(a.distance / 10) / 100, elapsed_s: a.elapsed_time, place: a.location_city || '' }))
      .sort((a, b) => (a.date + a.id).localeCompare(b.date + b.id));
  }

  let busy = false;
  async function refresh() {
    if (busy) return; busy = true;
    $('#rjRefresh').classList.add('spin');
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch (e) {}
    if (!cfg().refresh_token) {
      state.mode = 'off';
      dash._set('recent', { status: 'ok', data: [] });
    } else {
      if (cached && !dash._has('recent')) { state.mode = 'loading'; state.at = cached.at; dash._set('recent', { status: 'ok', data: cached.rows }); }
      else if (!cached) { state.mode = 'loading'; dash._redraw('recentState'); }
      try {
        const rows = await fetchRecent();
        const at = new Date().toISOString();
        try { localStorage.setItem(CACHE, JSON.stringify({ rows, at })); } catch (e) {}
        state.mode = 'ok'; state.at = at; state.msg = '';
        dash._set('recent', { status: 'ok', data: rows });
      } catch (e) {
        state.mode = cached ? 'stale' : 'error'; state.msg = e.message; state.at = cached ? cached.at : null;
        dash._set('recent', { status: 'ok', data: cached ? cached.rows : [] });
      }
    }
    $('#rjRefresh').classList.remove('spin');
    busy = false;
  }

  const ago = (iso) => {
    const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
    return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : RJ.fmt(iso, 'day');
  };
  dash.draw('recentState', (el) => {
    const n = (dash.data('recent').data || []).length;
    const t = {
      off: 'Strava is not connected yet, so totals show the 8 Dec 2026 snapshot. Tap ⚙ Settings to connect.',
      loading: 'Checking Strava for new activities…',
      ok: (n ? '' : 'No new activities since the snapshot yet. ') + 'Checked Strava ' + (state.at ? ago(state.at) : '') + '.',
      stale: 'Showing the last fetch from ' + (state.at ? ago(state.at) : 'earlier') + '. ' + state.msg,
      error: state.msg + ' Totals show the 8 Dec 2026 snapshot only.'
    }[state.mode];
    el.textContent = t || '';
  });

  // ---------- Settings ----------
  const dlg = $('#rjSettings');
  function paint() {
    const c = cfg();
    $('#rjId').value = c.client_id || '';
    $('#rjSecret').value = c.client_secret || '';
    $('#rjConnState').textContent = c.refresh_token ? 'Connected to Strava' + (c.athlete ? ' as ' + c.athlete : '') + '.' : 'Not connected.';
    $('#rjDisconnect').hidden = !c.refresh_token;
    $('#rjCbDomain').textContent = location.hostname || 'your-site';
    const code = c.refresh_token ? btoa(JSON.stringify({ i: c.client_id, s: c.client_secret, r: c.refresh_token, a: c.athlete || '' })) : '';
    $('#rjCodeOut').value = code;
    $('#rjCodeBox').hidden = !code;
  }
  $('#rjGear').addEventListener('click', () => { paint(); dlg.showModal(); });
  $('#rjClose').addEventListener('click', () => dlg.close());
  $('#rjRefresh').addEventListener('click', () => refresh());
  $('#rjConnect').addEventListener('click', () => {
    const id = $('#rjId').value.trim(), secret = $('#rjSecret').value.trim();
    if (!/^\d+$/.test(id) || !secret) { $('#rjMsg').textContent = 'Enter the Client ID (a number) and Client Secret from your Strava API application first.'; return; }
    const st = Math.random().toString(36).slice(2);
    save({ client_id: id, client_secret: secret, oauth_state: st });
    const redirect = location.origin + location.pathname;
    location.href = 'https://www.strava.com/oauth/authorize?' + new URLSearchParams({ client_id: id, response_type: 'code', redirect_uri: redirect, approval_prompt: 'auto', scope: 'read,activity:read_all', state: st });
  });
  $('#rjDisconnect').addEventListener('click', () => {
    localStorage.removeItem(LS); localStorage.removeItem(CACHE);
    state.mode = 'off'; paint(); dash._set('recent', { status: 'ok', data: [] });
  });
  $('#rjCopy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('#rjCodeOut').value); $('#rjMsg').textContent = 'Setup code copied.'; }
    catch (e) { $('#rjCodeOut').select(); $('#rjMsg').textContent = 'Select the code and copy it.'; }
  });
  $('#rjPaste').addEventListener('click', () => {
    try {
      const o = JSON.parse(atob($('#rjCodeIn').value.trim()));
      if (!o.i || !o.s || !o.r) throw 0;
      save({ client_id: o.i, client_secret: o.s, refresh_token: o.r, athlete: o.a, access_token: '', expires_at: 0 });
      $('#rjCodeIn').value = ''; $('#rjMsg').textContent = 'Connected. Fetching your latest activities…';
      paint(); refresh();
    } catch (e) { $('#rjMsg').textContent = 'That setup code was not recognised. Copy it again in full.'; }
  });

  // ---------- Return from Strava's authorisation page ----------
  async function handleReturn() {
    const q = new URLSearchParams(location.search);
    if (!q.has('code') && !q.has('error')) return false;
    history.replaceState(null, '', location.pathname);
    const c = cfg();
    paint(); dlg.showModal();
    if (q.get('error')) { $('#rjMsg').textContent = 'Strava access was not granted (' + q.get('error') + ').'; return true; }
    if (q.get('state') !== c.oauth_state) { $('#rjMsg').textContent = 'That sign-in did not start from this app, so it was ignored. Tap Connect to try again.'; return true; }
    if (!/activity:read_all|activity:read/.test(q.get('scope') || '')) { $('#rjMsg').textContent = 'Please tick “View data about your activities” on Strava’s page. Tap Connect to try again.'; return true; }
    try {
      $('#rjMsg').textContent = 'Finishing the connection…';
      const j = await tokenCall({ client_id: c.client_id, client_secret: c.client_secret, code: q.get('code'), grant_type: 'authorization_code' });
      save({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at, athlete: j.athlete ? [j.athlete.firstname, j.athlete.lastname].filter(Boolean).join(' ') : '', oauth_state: '' });
      paint();
      $('#rjMsg').textContent = standalone()
        ? 'Connected. Fetching your latest activities…'
        : 'Connected in this browser. If you open the app from a home-screen icon on iPhone and it still says “not connected”, copy the setup code below and paste it into Settings there.';
    } catch (e) { $('#rjMsg').textContent = 'The connection could not be finished: ' + e.message; }
    return true;
  }

  // ---------- Start ----------
  handleReturn().finally(() => {
    refresh();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && cfg().refresh_token && (!state.at || Date.now() - Date.parse(state.at) > 10 * 60000)) refresh();
    });
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
