// A small stand-in for the dashboard runtime: loads the saved snapshot, runs the calculations and redraws.
(function () {
  const calcs = {}, draws = {}, store = {};
  const LOADING = { status: 'loading', data: [] };
  function runDraw(name) {
    const fn = draws[name];
    if (!fn) return;
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
      try { fn(el); } catch (e) { console.error('draw ' + name, e); }
    });
  }
  function recompute() {
    for (let pass = 0; pass < 6; pass++) {
      let changed = false;
      for (const [id, c] of Object.entries(calcs)) {
        const ins = c.inputs.map((k) => store[k] || LOADING);
        let next;
        if (ins.some((s) => s.status === 'loading')) next = LOADING;
        else {
          try { next = { status: 'ok', data: c.fn(...ins.map((s) => s.data || [])) || [] }; }
          catch (e) { console.error('calc ' + id, e); next = { status: 'error', data: [] }; }
        }
        if (JSON.stringify(next) !== JSON.stringify(store[id])) { store[id] = next; changed = true; }
      }
      if (!changed) break;
    }
  }
  const redrawAll = () => Object.keys(draws).forEach(runDraw);
  window.dash = {
    calc(id, o) { calcs[id] = o; },
    loader() {},
    draw(name, fn) { if (fn) draws[name] = fn; runDraw(name); },
    data(id) { return store[id] || LOADING; },
    _set(id, s) { store[id] = s; recompute(); redrawAll(); },
    _has(id) { return !!store[id] && store[id].status === 'ok'; },
    _redraw: runDraw
  };
  ['summary', 'annual', 'monthly', 'marathons', 'milestones'].forEach((id) => {
    fetch('data/' + id + '.json')
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then((rows) => dash._set(id, { status: 'ok', data: rows }))
      .catch(() => dash._set(id, { status: 'error', data: [] }));
  });
  let w = innerWidth, t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (innerWidth !== w) { w = innerWidth; redrawAll(); } }, 200); });
})();
