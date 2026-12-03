// Ops Lab profile (#profile): your photo and display name, a summary of everything earned, stars by track,
// the badges and certificates, and account settings (password, sync, sign out). The profile itself (name and a
// small photo) is kept with your progress, so it follows your account; it never leaves your account or device.
(() => {
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const publicSite = typeof window.claude?.use !== 'function';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = d => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
const PERSON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.4-3.8 4.4-5.6 7.5-5.6s6.1 1.8 7.5 5.6"/></svg>';
const TRACKS = [['it', 'IT Support', 'support'], ['sys', 'Sysadmin', 'sysadmin'], ['net', 'Network', 'network'], ['sec', 'Security', 'security']];

// claude: inside the Claude artifact; in / out: signed in or out on the website; na: accounts unreachable.
const mode = () => !publicSite ? 'claude' : window.OpsAccount?.user ? 'in' : window.OpsAccount?.state === 'unavailable' ? 'na' : 'out';
const avatarHTML = (p, user) => p.avatar ? `<img alt="" src="${esc(p.avatar)}">` : (p.name || user?.email) ? esc((p.name || user.email).trim()[0].toUpperCase()) : PERSON;

// ── The top-bar button: your photo and "Profile" (or "Sign in" when signed out on the website) ──
function paintButton() {
  const b = $('#acct-btn'); if (!b) return;
  const m = mode(), p = OpsProfile.get(), user = window.OpsAccount?.user;
  if (m === 'claude') b.hidden = false;
  b.querySelector('.av').innerHTML = avatarHTML(p, user);
  b.querySelector('.long').textContent = m === 'out' || m === 'na' ? 'Sign in' : 'Profile';
  b.setAttribute('aria-label', m === 'in' ? `Your profile (${user.email})` : m === 'claude' ? 'Your profile' : 'Sign in or create an account');
}
if (!publicSite) $('#acct-btn')?.addEventListener('click', () => { location.hash = 'profile'; });

// A square, 192-pixel JPEG from whatever image was picked: small enough to sync with your progress.
async function toAvatar(file) {
  if (!file || !/^image\//.test(file.type)) throw new Error('That file isn’t an image. Pick a JPG, PNG or WebP photo.');
  if (file.size > 20e6) throw new Error('That photo is over 20 MB. Pick a smaller one.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('Couldn’t read that image. Try a JPG or PNG.')); i.src = url; });
    const S = 192, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'), side = Math.min(img.naturalWidth, img.naturalHeight);
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, S, S);
    x.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, S, S);
    return c.toDataURL('image/jpeg', 0.82);
  } finally { URL.revokeObjectURL(url); }
}

// ── Page parts ──────────────────────────────────────────────────────────────
function headHTML() {
  const p = OpsProfile.get(), m = mode(), user = window.OpsAccount?.user;
  const since = user?.created_at ? ` · member since ${longDate(new Date(user.created_at))}` : '';
  const sub = m === 'in' ? `${esc(user.email)}${since}` : m === 'claude' ? 'Signed in with Claude · saved automatically' : 'Not signed in · saved on this device';
  return `<header class="pf-head">
    <div class="pf-photo">
      <span class="pf-av" aria-hidden="true">${avatarHTML(p, user)}</span>
      <div class="pf-photo-acts">
        <label class="btn ghost sm pf-up">${p.avatar ? 'Change photo' : 'Add a photo'}<input type="file" accept="image/*" data-pf-file class="vh"></label>
        ${p.avatar ? '<button type="button" class="pg-more" data-pf="rm-photo">Remove</button>' : ''}
      </div>
    </div>
    <div class="pf-id">
      <p class="pg-eye">Your profile</p>
      <h1 class="pg-h1 pf-name">${esc(p.name || 'Your profile')}</h1>
      <p class="pf-sub">${sub}</p>
      <form class="pf-form pf-nameform" data-pf="name"><label for="pf-name">Display name</label>
        <div class="pf-row"><input id="pf-name" maxlength="48" autocomplete="nickname" spellcheck="false" placeholder="How should we greet you?" value="${esc(p.name)}"><button type="submit" class="btn sm">Save</button></div>
        <span class="pf-hint">It also fills in the name on your certificates.</span></form>
      <p class="pf-msg" data-pf-msg role="status"></p>
    </div>
  </header>`;
}
function statsHTML() {
  const CASES = OpsCases.CASES, ach = window.OpsAchievements?.list.length || 22;
  const items = [[`${OpsProgress.get().length}/${CASES.length}`, 'cases solved'], [`${OpsScores.totalStars()}/${CASES.length * 3}`, 'stars'],
    [`${OpsLinux.get().size}/${OpsLinuxData.LESSONS.length}`, 'Linux lessons'], [`${OpsPhoto.get().size}/${OpsPhotoData.LESSONS.length}`, 'photo lessons'],
    [`${OpsAch.get().size}/${ach}`, 'badges'], [`${Object.keys(OpsCerts.get()).length}/${OpsCertsUI.CERTS.length}`, 'certificates']];
  return `<dl class="hb-stats pf-stats">${items.map(([v, l]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}
function starsHTML() {
  const CASES = OpsCases.CASES, sc = OpsScores.get(), done = new Set(OpsProgress.get());
  return `<section class="pg-sec" aria-labelledby="pf-stars-h">
    <div class="pg-head pg-head-row"><div><p class="pg-eye">Stars</p><h2 class="pg-h2" id="pf-stars-h">Stars by track</h2></div><span class="pg-meta">${OpsScores.totalStars()} of ${CASES.length * 3} stars</span></div>
    <div class="pf-tracks">${TRACKS.map(([t, name, slug]) => {
      const cs = CASES.filter(c => c.track === t), stars = cs.reduce((n, c) => n + (sc[c.id]?.stars || 0), 0), n = cs.filter(c => done.has(c.id)).length;
      return `<a class="pf-track" data-track="${t}" href="#${slug}"><b>${name}</b><span class="pf-bar" aria-hidden="true"><i style="width:${stars / (cs.length * 3) * 100}%"></i></span><span class="pf-tn"><span class="stars">★</span> ${stars}/${cs.length * 3}</span><small>${n} of ${cs.length} cases solved</small></a>`;
    }).join('')}</div>
  </section>`;
}
function statusLine() {
  const a = window.OpsAccount; if (!a) return '';
  if (a.state === 'syncing') return 'Syncing…';
  if (a.state === 'error') return a.note || 'Couldn’t reach your account just now.';
  const t = a.lastSync ? `, last synced at ${a.lastSync.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : '';
  return `Your progress and profile are saved to your account${t}.`;
}
function accountHTML() {
  const m = mode(), user = window.OpsAccount?.user;
  const progress = `<div class="pf-card"><h3>Progress codes</h3><p>Move your progress by hand with a short code or a link. You can also start over from here.</p><button type="button" class="btn ghost sm" data-pf="progress">Save or move progress</button></div>`;
  let cards;
  if (m === 'in') cards = `
    <div class="pf-card"><h3>Sync</h3><p data-pf-status>${esc(statusLine())}</p><button type="button" class="btn ghost sm" data-pf="sync">Sync now</button></div>
    <div class="pf-card"><h3>Change password</h3>
      <form class="pf-form" data-pf="pw"><input class="vh" type="email" autocomplete="username" value="${esc(user.email)}" readonly tabindex="-1" aria-hidden="true">
        <label for="pf-pw">New password</label><input id="pf-pw" type="password" autocomplete="new-password" minlength="8" required>
        <label for="pf-pw2">Type it again</label><input id="pf-pw2" type="password" autocomplete="new-password" minlength="8" required>
        <button type="submit" class="btn sm">Update password</button><p class="pf-msg" data-pf-pwmsg role="status"></p></form></div>
    ${progress}
    <div class="pf-card"><h3>Sign out</h3><p>Your progress stays on this device and in your account.</p><button type="button" class="btn ghost sm" data-pf="signout">Sign out</button></div>`;
  else if (m === 'out') cards = `
    <div class="pf-card pf-card-cta"><h3>Keep it everywhere</h3><p>Create a free account to keep your profile, stars, badges and certificates on every device.</p>
      <div class="pf-btns"><button type="button" class="btn sm" data-pf="signup">Create a free account</button><button type="button" class="btn ghost sm" data-pf="signin">Sign in</button></div></div>
    ${progress}`;
  else if (m === 'claude') cards = `<div class="pf-card"><h3>Saved automatically</h3><p>Your progress and profile are saved to your Claude account, so they follow you to any device where you open Ops Lab.</p></div>${progress}`;
  else cards = `<div class="pf-card"><h3>Accounts unavailable</h3><p>Accounts can’t be reached right now. Everything is still saved on this device.</p></div>${progress}`;
  // The theme picker moved here from the top bar.
  const cur = document.documentElement.dataset.palette || 'sky';
  cards += `<div class="pf-card"><h3>Theme</h3><p>Pick the colours for the whole site. It’s saved on this device.</p>
    <div class="np-themes" data-pf-themes role="radiogroup" aria-label="Theme">${(window.OpsShell?.palettes || []).map(([id, name]) => `<button type="button" role="radio" data-p="${id}" aria-checked="${id === cur}"><i class="sw sw-${id}" aria-hidden="true"></i>${name}</button>`).join('')}</div></div>`;
  return `<section class="pg-sec" aria-labelledby="pf-acct-h"><div class="pg-head"><p class="pg-eye">Account</p><h2 class="pg-h2" id="pf-acct-h">Account and settings</h2></div><div class="pf-cards">${cards}</div></section>`;
}

// ── Render and refresh ──────────────────────────────────────────────────────
let lastMode = null;
function render() {
  const root = $('#profile-root'); if (!root) return 'Your profile';
  root.innerHTML = `<div data-pf-head>${headHTML()}</div><div data-pf-stats>${statsHTML()}</div><div data-pf-stars>${starsHTML()}</div>`;
  $('#profile-account').innerHTML = accountHTML(); lastMode = mode();
  window.OpsAchievements?.render(); window.OpsCertsUI?.renderHome();
  return 'Your profile';
}
// Redraw the parts that changed without wiping anything being typed.
function refresh() {
  paintButton();
  if ($('#v-profile')?.hidden !== false) return;
  const typing = document.activeElement?.closest?.('#v-profile form');
  const head = $('[data-pf-head]');
  if (head && !typing) head.innerHTML = headHTML();
  else if (head) { const p = OpsProfile.get(); head.querySelector('.pf-av').innerHTML = avatarHTML(p, window.OpsAccount?.user); head.querySelector('.pf-name').textContent = p.name || 'Your profile'; }
  const st = $('[data-pf-stats]'); if (st) st.innerHTML = statsHTML();
  const sr = $('[data-pf-stars]'); if (sr) sr.innerHTML = starsHTML();
  if (mode() !== lastMode && !typing) { $('#profile-account').innerHTML = accountHTML(); lastMode = mode(); }
  else { const s = $('[data-pf-status]'); if (s) s.textContent = statusLine(); }
}
for (const ev of ['ops-profile', 'ops-account', 'ops-progress', 'ops-scores', 'ops-ach', 'ops-certs', 'ops-linux', 'ops-photo']) window.addEventListener(ev, refresh);
window.addEventListener('load', refresh);

const say = (sel, kind, text) => { const el = $(sel); if (el) { el.className = `pf-msg ${kind}`; el.textContent = text; } };
document.addEventListener('click', async e => {
  const th = e.target.closest('#v-profile [data-pf-themes] [data-p]'); if (th) { window.OpsShell?.setPalette(th.dataset.p); return; }
  const b = e.target.closest('#v-profile [data-pf]'); if (!b || b.tagName === 'FORM') return;
  const a = b.dataset.pf;
  if (a === 'rm-photo') { OpsProfile.set({ avatar: '' }); say('[data-pf-msg]', 'ok', 'Photo removed.'); }
  if (a === 'sync') window.OpsAccount?.syncNow();
  if (a === 'progress') $('#sync-btn')?.click();
  if (a === 'signup') window.OpsAccount?.open('signup');
  if (a === 'signin') window.OpsAccount?.open('signin');
  if (a === 'signout') { b.disabled = true; try { await window.OpsAccount?.signOut(); } finally { b.disabled = false; } }
});
document.addEventListener('change', async e => {
  if (!e.target.matches('#v-profile [data-pf-file]')) return;
  const file = e.target.files?.[0]; e.target.value = '';
  try { OpsProfile.set({ avatar: await toAvatar(file) }); say('[data-pf-msg]', 'ok', 'Photo updated.'); }
  catch (err) { say('[data-pf-msg]', 'bad', err.message || 'Couldn’t use that image.'); }
});
document.addEventListener('submit', async e => {
  const f = e.target.closest('#v-profile form[data-pf]'); if (!f) return;
  e.preventDefault();
  if (f.dataset.pf === 'name') {
    const name = $('#pf-name').value.trim(); OpsProfile.set({ name });
    document.activeElement?.blur?.(); refresh(); say('[data-pf-msg]', 'ok', name ? 'Name saved.' : 'Name removed.');
  }
  if (f.dataset.pf === 'pw') {
    const pw = $('#pf-pw').value, pw2 = $('#pf-pw2').value, btn = f.querySelector('button[type="submit"]');
    if (pw.length < 8) return say('[data-pf-pwmsg]', 'bad', 'Choose a longer password: at least 8 characters.');
    if (pw !== pw2) return say('[data-pf-pwmsg]', 'bad', 'The two passwords don’t match.');
    btn.disabled = true; say('[data-pf-pwmsg]', '', 'Updating…');
    try { await window.OpsAccount.changePassword(pw); f.reset(); say('[data-pf-pwmsg]', 'ok', 'Password updated.'); }
    catch (err) { say('[data-pf-pwmsg]', 'bad', window.OpsAccount.errText(err)); }
    btn.disabled = false;
  }
});

paintButton();
window.OpsProfileUI = { render, refresh, paintButton };
})();
