// Ops Lab sync: carry progress between devices.
// Inside Claude, progress is saved to a private per-viewer document and follows the signed-in viewer.
// Anywhere (including the public site), a short progress code or a sync link moves it by hand.
(() => {
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── Progress codes ──────────────────────────────────────────────────────────
// One bit per case, in this fixed order. Append new cases at the end; never reorder, or old codes change meaning.
const ORDER = ['disk-full', 'it-lockout', 'phish', 'no-internet', 'nginx-down', 'it-printer', 'ssh-brute', 'slow-link', 'it-newstarter', 'permissions', 'it-share', 'leaky-web', 'dns-zone', 'backups', 'sqli-logs', 'it-mailbox', 'runaway', 'dup-ip', 'sudo-esc', 'tls-expired', 'it-bitlocker', 'port-closed', 'oom', 'break-in', 'ransomware',
  // added with the third batch of cases; new ids always go at the end so old codes stay valid
  'it-offboard', 'ssh-keys', 'net-hosts', 'sec-redis', 'net-ntp', 'it-mfa', 'cron-path', 'net-vlan', 'sec-webshell', 'it-licence', 'net-failover', 'sec-rogue', 'inodes', 'net-mtu', 'it-compromised'];
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford base32: no I, L, O or U to misread
const check = body => ABC[[...body].reduce((t, ch, i) => (t + (ABC.indexOf(ch) + 1) * (i + 3)) % 32, 7)];
function encode(ids) {
  let n = 0n; ORDER.forEach((id, i) => { if (ids.includes(id)) n |= 1n << BigInt(i); });
  let body = ''; do { body = ABC[Number(n & 31n)] + body; n >>= 5n; } while (n > 0n);
  body = 'A' + body.padStart(5, '0');
  const raw = body + check(body);
  return { raw, pretty: 'OPS-' + raw.match(/.{1,4}/g).join('-') };
}
function decode(text) {
  let s = String(text || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^OPS/, '').replace(/[IL]/g, '1').replace(/O/g, '0');
  if (s.length < 4 || s[0] !== 'A' || [...s].some(ch => !ABC.includes(ch))) return null;
  const body = s.slice(0, -1); if (check(body) !== s.slice(-1)) return null;
  let n = 0n; for (const ch of body.slice(1)) n = (n << 5n) | BigInt(ABC.indexOf(ch));
  return ORDER.filter((id, i) => (n >> BigInt(i)) & 1n);
}

// ── Cloud sync inside Claude ────────────────────────────────────────────────
const cloud = { state: 'none', note: '', ref: null, remote: null, writing: false, again: false };
const setCloud = (state, note = '') => { cloud.state = state; cloud.note = note; paintBadge(); if (!$('#sync-dlg').hidden) render(); };
async function push() {
  if (!cloud.ref || cloud.state === 'readonly') return;
  const local = OpsProgress.get(), doc = { solved: [...local].sort(), scores: OpsScores.get(), ach: [...OpsAch.get()].sort(), linux: [...OpsLinux.get()].sort(), photo: [...OpsPhoto.get()].sort(), certs: OpsCerts.get(), profile: OpsProfile.get() };
  const sig = JSON.stringify(doc);
  if (cloud.remote === sig) return;
  if (cloud.writing) { cloud.again = true; return; }
  cloud.writing = true;
  try { await cloud.ref.set({ ...doc, updated: new Date().toISOString(), v: 2 }); cloud.remote = sig; if (cloud.state !== 'on') setCloud('on'); }
  catch (e) { if (e?.code === 'invalid_argument' || e?.code === 'not_granted') setCloud('readonly', 'Your access to this page is view-only, so progress can’t be saved to your account. Use a progress code instead.'); else if (e?.code === 'quota_exceeded') setCloud('off', 'The page’s storage is full. Use a progress code instead.'); }
  cloud.writing = false;
  if (cloud.again) { cloud.again = false; push(); }
}
async function startCloud() {
  if (typeof window.claude?.use !== 'function') return;
  setCloud('connecting');
  const [user, db] = await Promise.all([window.claude.use('user'), window.claude.use('db')]);
  const uid = user ? await user.id() : null;
  if (!db || !uid) { setCloud('off', 'Sign in to Claude to sync automatically. A progress code works meanwhile.'); return; }
  cloud.ref = db.doc(`data/users/${uid}/progress`);
  let first = true;
  const slow = setTimeout(() => { if (cloud.state === 'connecting') setCloud('connecting', 'Still reaching your account… progress is safe on this device meanwhile.'); }, 10000);
  cloud.ref.onSnapshot(snap => {
    const d = snap.exists ? snap.data() : {}, ids = Array.isArray(d.solved) ? d.solved : [];
    cloud.remote = JSON.stringify({ solved: [...ids].sort(), scores: d.scores || {}, ach: Array.isArray(d.ach) ? [...d.ach].sort() : [], linux: Array.isArray(d.linux) ? [...d.linux].sort() : [], photo: Array.isArray(d.photo) ? [...d.photo].sort() : [], certs: d.certs && typeof d.certs === 'object' ? d.certs : {}, profile: d.profile && typeof d.profile === 'object' ? { name: d.profile.name || '', avatar: d.profile.avatar || '', updated: d.profile.updated || '' } : OpsProfile.get() });
    if (OpsCerts.merge(d.certs)) window.dispatchEvent(new CustomEvent('ops-certs', { detail: { source: 'cloud' } }));
    if (Array.isArray(d.linux) && OpsLinux.add(...d.linux.filter(x => typeof x === 'string'))) window.dispatchEvent(new CustomEvent('ops-linux', { detail: { source: 'cloud' } }));
    if (Array.isArray(d.photo) && OpsPhoto.add(...d.photo.filter(x => typeof x === 'string'))) window.dispatchEvent(new CustomEvent('ops-photo', { detail: { source: 'cloud' } }));
    OpsProfile.merge(d.profile, 'cloud');
    OpsScores.merge(d.scores, 'cloud');
    if (Array.isArray(d.ach) && OpsAch.add(...d.ach.filter(x => typeof x === 'string'))) window.dispatchEvent(new CustomEvent('ops-ach', { detail: { source: 'cloud' } }));
    OpsProgress.merge(ids, 'cloud');
    if (snap.metadata.fromCache) return;
    clearTimeout(slow);
    if (cloud.state !== 'readonly') setCloud('on');
    // Upload this device's extra solves once, after the first answer from the store.
    if (first) { first = false; push(); }
  }, () => { clearTimeout(slow); setCloud('off', 'Automatic sync isn’t available right now. Your progress is still saved on this device.'); });
}
window.addEventListener('ops-scores', e => { if (e.detail?.source !== 'cloud') push(); });
window.addEventListener('ops-ach', e => { if (e.detail?.source !== 'cloud') push(); });
window.addEventListener('ops-linux', e => { if (e.detail?.source !== 'cloud') push(); });
window.addEventListener('ops-photo', e => { if (e.detail?.source !== 'cloud') push(); });
window.addEventListener('ops-profile', e => { if (e.detail?.source !== 'cloud') push(); });
window.addEventListener('ops-certs', e => { if (e.detail?.source !== 'cloud') push(); });
// The Progress dialog shows the Ops Lab account state, so redraw it when that changes.
window.addEventListener('ops-account', () => { if (!$('#sync-dlg').hidden) render(); });
window.addEventListener('ops-progress', e => { if (e.detail?.source !== 'cloud') push(); paintBadge(); if (!$('#sync-dlg').hidden) render(); });

// ── Dialog ──────────────────────────────────────────────────────────────────
const dlg = document.createElement('div');
dlg.id = 'sync-dlg'; dlg.className = 'sync-dlg'; dlg.hidden = true;
dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-labelledby', 'sync-title');
document.body.appendChild(dlg);
let incoming = null, msg = null, confirmReset = false;
const inClaude = () => typeof window.claude?.use === 'function';
function render() {
  const ids = OpsProgress.get(), code = encode(ids), total = OpsCases.CASES.length;
  const link = `${location.origin}${location.pathname}#sync-${code.raw}`;
  const levels = OpsCases.unlockedLevels?.() || 1;
  const cloudLine = { connecting: ['wait', 'Connecting to your Claude account…'], on: ['ok', 'Synced to your Claude account. Open this page signed in on any device and your progress is there.'], readonly: ['warn', cloud.note], off: ['warn', cloud.note] }[cloud.state];
  dlg.innerHTML = `<div class="sync-card">
    <button type="button" class="sync-x" data-a="close" aria-label="Close">×</button>
    <p class="kick">Progress</p>
    <h2 id="sync-title">${ids.length} of ${total} cases solved</h2>
    <p class="sync-sub">Level ${levels} of ${OpsCases.LEVELS?.length || 5} unlocked on this device.</p>
    ${incoming ? `<div class="sync-in"><b>This link carries ${incoming.length} solved case${incoming.length === 1 ? '' : 's'}.</b><span>${incoming.filter(i => !ids.includes(i)).length} of them are new on this device. Merging keeps everything you’ve already solved here.</span><div class="sync-row"><button type="button" class="btn" data-a="merge-in">Merge into this device</button><button type="button" class="btn ghost" data-a="skip-in">Not now</button></div></div>` : ''}
    ${cloudLine ? `<div class="sync-cloud ${cloudLine[0]}"><i aria-hidden="true"></i><span>${esc(cloudLine[1])}</span></div>` : ''}
    ${window.OpsAccount ? (window.OpsAccount.user ? `<div class="sync-cloud ok"><i aria-hidden="true"></i><span>Saved to your Ops Lab account (${esc(window.OpsAccount.user.email)}). Sign in on any device to pick up where you left off. <button type="button" class="acct-link" data-a="account">Manage account</button></span></div>` : `<div class="sync-cloud"><i aria-hidden="true"></i><span>Create a free account to keep your progress safe and use it on any device. <button type="button" class="acct-link" data-a="account">Sign in or create an account</button></span></div>`) : ''}
    <section><h3>Your progress code</h3><p>Type it on another device under “Load a code”. It records only which cases you’ve solved.</p>
      <div class="sync-code"><output id="sync-code" aria-label="Progress code">${code.pretty}</output><button type="button" class="btn ghost sm" data-a="copy-code">Copy</button></div></section>
    ${inClaude() ? '' : `<section><h3>Sync link</h3><p>Or open this link on your phone or another computer.</p><div class="sync-code link"><output id="sync-link">${esc(link)}</output><button type="button" class="btn ghost sm" data-a="copy-link">Copy</button></div></section>`}
    <section><h3>Load a code</h3><form class="sync-load" id="sync-form"><label for="sync-input" class="vh">Progress code</label><input id="sync-input" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="OPS-A000-0000"><button type="submit" class="btn">Load</button></form>
      ${msg ? `<p class="sync-msg ${msg[0]}" role="status">${esc(msg[1])}</p>` : ''}</section>
    <section class="sync-danger"><h3>Start over</h3><p>Clears every solved case${cloud.state === 'on' ? ' here and in your Claude account' : window.OpsAccount?.user ? ' here and in your Ops Lab account' : ' on this device'}. Levels lock again.</p>
      ${confirmReset ? `<p class="sync-sub">This clears solved cases, stars, achievements, finished Linux and photography lessons, certificates and anything in progress${cloud.state === 'on' || window.OpsAccount?.user ? ', here and in your account' : ' on this device'}.</p><div class="sync-row"><button type="button" class="btn bad" data-a="reset-yes">Yes, clear everything</button><button type="button" class="btn ghost" data-a="reset-no">Keep it</button></div>` : '<button type="button" class="btn ghost sm bad-t" data-a="reset">Clear progress…</button>'}</section>
  </div>`;
  $('#sync-form', dlg).addEventListener('submit', e => {
    e.preventDefault();
    const got = decode($('#sync-input', dlg).value);
    if (!got) { msg = ['bad', 'That code doesn’t look right. Check for a typo: it starts with OPS- and the last character is a check digit.']; render(); return; }
    const added = OpsProgress.merge(got, 'code');
    msg = ['ok', added ? `Loaded: ${added} new solved case${added === 1 ? '' : 's'} added.` : 'Nothing new: this device already has every case in that code.'];
    render();
  });
}
function copy(text, btn) {
  const ok = () => { btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = 'Copy'; }, 1500); };
  const fallback = () => { const out = btn.previousElementSibling; const r = document.createRange(); r.selectNodeContents(out); const s = getSelection(); s.removeAllRanges(); s.addRange(r); btn.textContent = 'Selected: press Ctrl+C'; };
  try { navigator.clipboard.writeText(text).then(ok, fallback); } catch (e) { fallback(); }
}
dlg.addEventListener('click', e => {
  if (e.target === dlg) return close();
  const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
  const ids = OpsProgress.get();
  if (a === 'close') close();
  if (a === 'account') { close(); window.OpsAccount?.open(); }
  if (a === 'copy-code') copy(encode(ids).pretty, e.target);
  if (a === 'copy-link') copy(`${location.origin}${location.pathname}#sync-${encode(ids).raw}`, e.target);
  if (a === 'merge-in') { const n = OpsProgress.merge(incoming, 'link'); incoming = null; msg = ['ok', n ? `Merged: ${n} new solved case${n === 1 ? '' : 's'} added.` : 'Nothing new: this device already had all of them.']; render(); }
  if (a === 'skip-in') { incoming = null; render(); }
  if (a === 'reset') { confirmReset = true; render(); }
  if (a === 'reset-no') { confirmReset = false; render(); }
  if (a === 'reset-yes') { confirmReset = false; OpsProgress.clear(); if (cloud.ref && cloud.state === 'on') { cloud.remote = null; cloud.ref.set({ solved: [], scores: {}, ach: [], linux: [], photo: [], certs: {}, profile: OpsProfile.get(), updated: new Date().toISOString(), v: 2 }).catch(() => {}); } msg = ['ok', 'Progress cleared.']; render(); }
});
let lastFocus = null;
function open() { lastFocus = document.activeElement; msg = null; confirmReset = false; render(); dlg.hidden = false; $('.sync-x', dlg).focus(); }
function close() { dlg.hidden = true; incoming = null; lastFocus?.focus?.(); }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !dlg.hidden) close(); });

// ── Top-bar button ──────────────────────────────────────────────────────────
function paintBadge() {
  const b = $('#sync-btn'); if (!b) return;
  b.querySelector('.n').textContent = OpsProgress.get().length;
  b.dataset.cloud = cloud.state;
  b.title = cloud.state === 'on' ? 'Progress · synced to your Claude account' : 'Progress · save or move it to another device';
}
$('#sync-btn')?.addEventListener('click', open);

// A sync link (#sync-CODE) offers to merge its progress, then lands on the board.
function fromHash() {
  const h = location.hash.slice(1); if (!h.startsWith('sync-')) return;
  const got = decode(h.slice(5));
  try { history.replaceState(null, '', location.pathname + location.search + '#board'); } catch (e) { location.hash = 'board'; }
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  incoming = got; msg = got ? null : ['bad', 'That sync link is damaged: copy it again from the other device.'];
  render(); dlg.hidden = false;
}
window.addEventListener('hashchange', fromHash);

paintBadge();
fromHash();
startCloud();
window.OpsSync = { encode, decode, open };
})();
