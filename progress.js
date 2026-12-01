// Ops Lab progress: the set of solved case ids, kept in browser storage (with an in-memory copy for
// browsers that block storage) and merged with whatever arrives from sync. Everything else reads it here.
window.OpsProgress = (() => {
  const KEY = 'ops-solved';
  let mem = [];
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return mem; } };
  const write = list => { mem = list; try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* storage blocked: memory only */ } };
  const changed = source => window.dispatchEvent(new CustomEvent('ops-progress', { detail: { source } }));
  return {
    get() { const a = read(); return a.length >= mem.length ? a : mem; },
    add(id) { const s = new Set(this.get()); if (s.has(id)) return; s.add(id); write([...s]); changed('local'); },
    // Union with ids from another device; returns how many were new.
    merge(ids, source = 'sync') { const s = new Set(this.get()); const before = s.size; for (const id of ids || []) if (typeof id === 'string') s.add(id); if (s.size === before) return 0; write([...s]); changed(source); return s.size - before; },
    clear() { write([]); changed('reset'); },
  };
})();
