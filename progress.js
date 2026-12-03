// Ops Lab progress: the set of solved case ids, kept in browser storage (with an in-memory copy for
// browsers that block storage) and merged with whatever arrives from sync. Everything else reads it here.
// Also: best scores per case, unlocked achievements, finished Linux lessons, and which guides and devices you have opened.
(() => {
const load = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch (e) { return undefined; } };
const save = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* storage blocked: memory only */ } };
const drop = key => { try { localStorage.removeItem(key); } catch (e) { /* ignore */ } };
const emit = (name, source) => window.dispatchEvent(new CustomEvent(name, { detail: { source } }));

window.OpsProgress = (() => {
  const KEY = 'ops-solved';
  let mem = [];
  const read = () => { const v = load(KEY, []); return Array.isArray(v) ? v : mem; };
  const write = list => { mem = list; save(KEY, list); };
  return {
    get() { const a = read(); return a.length >= mem.length ? a : mem; },
    add(id) { const s = new Set(this.get()); if (s.has(id)) return; s.add(id); write([...s]); emit('ops-progress', 'local'); },
    // Union with ids from another device; returns how many were new.
    merge(ids, source = 'sync') { const s = new Set(this.get()); const before = s.size; for (const id of ids || []) if (typeof id === 'string') s.add(id); if (s.size === before) return 0; write([...s]); emit('ops-progress', source); return s.size - before; },
    // Starting over clears scores, achievements and saved cases too.
    clear() {
      write([]); OpsScores.clear(); OpsAch.clear(); OpsLinux.clear(); OpsPhoto.clear(); OpsCerts.clear();
      try { Object.keys(localStorage).filter(k => k.startsWith('ops-run:')).forEach(drop); } catch (e) { /* ignore */ }
      emit('ops-progress', 'reset');
    },
  };
})();

// Best result per case. Stars come from hints: none = 3, one or two = 2, more = 1. The step-by-step guide = 1.
window.OpsScores = (() => {
  const KEY = 'ops-scores';
  let mem = {};
  const read = () => { const v = load(KEY, {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : mem; };
  const write = o => { mem = o; save(KEY, o); };
  const starsFor = hints => hints === 0 ? 3 : hints <= 2 ? 2 : 1;
  const valid = s => s && typeof s === 'object' && [1, 2, 3].includes(s.stars) && Number.isFinite(s.secs);
  const better = (a, b) => !valid(b) || a.stars > b.stars || (a.stars === b.stars && a.secs < b.secs);
  return {
    starsFor,
    get() { return read(); },
    totalStars() { return Object.values(read()).reduce((n, s) => n + (valid(s) ? s.stars : 0), 0); },
    record(id, r) {
      const all = { ...read() }, prev = all[id];
      const run = { stars: r.guided ? 1 : starsFor(r.hints), hints: r.hints, secs: Math.max(1, Math.round(r.secs)), cmds: r.cmds, on: new Date().toISOString().slice(0, 10), ...(r.guided ? { guided: true } : {}) };
      const best = better(run, prev);
      if (best) { all[id] = run; write(all); }
      emit('ops-scores', 'local');
      return { run, best: best ? run : prev, improved: best && valid(prev), first: !valid(prev) };
    },
    merge(other, source = 'sync') {
      if (!other || typeof other !== 'object') return 0;
      const all = { ...read() }; let n = 0;
      for (const [id, s] of Object.entries(other)) if (valid(s) && better(s, all[id])) { all[id] = s; n++; }
      if (n) { write(all); emit('ops-scores', source); }
      return n;
    },
    clear() { write({}); },
  };
})();

// Simple sets of ids: unlocked achievements, opened guides, opened devices.
const idSet = key => {
  let mem = [];
  const read = () => { const v = load(key, []); return Array.isArray(v) ? v : mem; };
  return {
    get: () => new Set(read()),
    add(...ids) { const s = new Set(read()); const before = s.size; ids.forEach(i => s.add(i)); if (s.size === before) return false; mem = [...s]; save(key, mem); return true; },
    clear() { mem = []; save(key, []); },
  };
};
window.OpsAch = idSet('ops-ach');
// Linux lessons finished.
window.OpsLinux = idSet('ops-linux');
// Photography lessons finished.
window.OpsPhoto = idSet('ops-photo');
// Certificates earned: { id: 'YYYY-MM-DD' }. Merging keeps the earliest date.
window.OpsCerts = (() => {
  const KEY = 'ops-certs'; let mem = {};
  const read = () => { const v = load(KEY, {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : mem; };
  const ok = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
  return {
    get: () => ({ ...read() }),
    grant(id, date) { const all = read(); if (all[id]) return false; mem = { ...all, [id]: date }; save(KEY, mem); return true; },
    merge(other) { if (!other || typeof other !== 'object') return 0; const all = { ...read() }; let n = 0; for (const [id, d] of Object.entries(other)) if (ok(d) && (!all[id] || d < all[id])) { all[id] = d; n++; } if (n) { mem = all; save(KEY, all); } return n; },
    clear() { mem = {}; save(KEY, {}); },
  };
})();
window.OpsSeen = { guides: idSet('ops-seen-guides'), devices: idSet('ops-seen-devices') };
// Profile: a display name and a small photo (a JPEG data URL). The newest copy wins when devices sync.
// It is not progress, so starting over keeps it.
window.OpsProfile = (() => {
  const KEY = 'ops-profile'; let mem = {};
  const read = () => { const v = load(KEY, {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : mem; };
  const clean = p => ({
    name: typeof p?.name === 'string' ? p.name.trim().slice(0, 48) : '',
    avatar: typeof p?.avatar === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.avatar) && p.avatar.length < 80000 ? p.avatar : '',
    updated: typeof p?.updated === 'string' ? p.updated : '',
  });
  return {
    get: () => clean(read()),
    set(patch) { mem = clean({ ...read(), ...patch, updated: new Date().toISOString() }); save(KEY, mem); emit('ops-profile', 'local'); },
    // Take another device's copy if it is newer. Returns true if anything changed.
    merge(other, source = 'sync') {
      if (!other || typeof other !== 'object') return false;
      const o = clean(other), cur = clean(read());
      if (!o.updated || (cur.updated && cur.updated >= o.updated)) return false;
      mem = o; save(KEY, o); emit('ops-profile', source); return true;
    },
  };
})();
})();
