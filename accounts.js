// Ops Lab accounts (Supabase): sign up and sign in with email and password, and keep progress in your
// account so it follows you to any device. Each learner has one row in public.progress, which row-level
// security lets only them read and write. Inside the Claude artifact the Claude account sync is used
// instead, so this module stays out of the way there.
(() => {
const SUPABASE_URL = 'https://deongqauedzezkbvterx.supabase.co';
// The publishable key is meant for browsers: what it can do is limited by the table's security rules.
const SUPABASE_KEY = 'sb_publishable_h3qZAfOck_eDvrzc60l4EA_MjoKzgpq';
const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
if (typeof window.claude?.use === 'function') return; // inside Claude: Claude account sync handles it

const st = { client: null, user: null, state: 'loading', mode: 'signin', msg: null, busy: false, recovery: false, lastSync: null, remoteSig: null, pushing: false, again: false, then: null, skip: null, intro: null };

// ── Progress <-> account ────────────────────────────────────────────────────
const snapshot = () => ({ v: 1, solved: [...OpsProgress.get()].sort(), scores: OpsScores.get(), ach: [...OpsAch.get()].sort(), linux: [...OpsLinux.get()].sort(), photo: [...OpsPhoto.get()].sort(), certs: OpsCerts.get(), profile: OpsProfile.get() });
const sig = d => JSON.stringify({ solved: d.solved, scores: d.scores, ach: d.ach, linux: d.linux, photo: d.photo, certs: d.certs, profile: d.profile?.updated || '' });
function mergeIn(d) {
  if (!d || typeof d !== 'object') return;
  const fire = name => window.dispatchEvent(new CustomEvent(name, { detail: { source: 'account' } }));
  OpsScores.merge(d.scores, 'account');
  if (Array.isArray(d.ach) && OpsAch.add(...d.ach.filter(x => typeof x === 'string'))) fire('ops-ach');
  if (Array.isArray(d.linux) && OpsLinux.add(...d.linux.filter(x => typeof x === 'string'))) fire('ops-linux');
  if (Array.isArray(d.photo) && OpsPhoto.add(...d.photo.filter(x => typeof x === 'string'))) fire('ops-photo');
  if (OpsCerts.merge(d.certs)) fire('ops-certs');
  OpsProfile.merge(d.profile, 'account');
  if (Array.isArray(d.solved)) OpsProgress.merge(d.solved, 'account');
}
async function pull() {
  const { data, error } = await st.client.from('progress').select('data').eq('user_id', st.user.id).maybeSingle();
  if (error) throw error;
  if (data?.data) { mergeIn(data.data); st.remoteSig = sig(data.data); }
}
async function push(force) {
  if (!st.user) return;
  const d = snapshot(), s = sig(d);
  if (!force && s === st.remoteSig) return;
  if (st.pushing) { st.again = true; return; }
  st.pushing = true;
  try {
    const { error } = await st.client.from('progress').upsert({ user_id: st.user.id, data: d, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    if (error) throw error;
    st.remoteSig = s; st.lastSync = new Date(); setState('on');
  } catch (e) { setState('error', 'Couldn’t save to your account just now. Your progress is safe on this device and will sync next time.'); }
  st.pushing = false;
  if (st.again) { st.again = false; push(); }
}
let timer = null;
const schedule = () => { clearTimeout(timer); timer = setTimeout(() => push(), 1200); };
for (const ev of ['ops-progress', 'ops-scores', 'ops-ach', 'ops-linux', 'ops-photo', 'ops-certs', 'ops-profile']) window.addEventListener(ev, e => { if (st.user && e.detail?.source !== 'account') schedule(); });

async function syncNow() {
  setState('syncing');
  try { await pull(); await push(true); } catch (e) { setState('error', 'Couldn’t reach your account just now. Your progress is safe on this device and will sync next time.'); }
}

// ── State and the top-bar button ────────────────────────────────────────────
function setState(s, note = '') { st.state = s; st.note = note; paint(); if (!dlg.hidden) render(); window.dispatchEvent(new CustomEvent('ops-account')); }
function paint() {
  const b = $('#acct-btn'); if (!b) return;
  b.hidden = false;
  b.dataset.state = st.user ? (st.state === 'error' ? 'error' : 'on') : 'off';
  window.OpsProfileUI?.paintButton(); // the photo, label and description come from the profile
}

// ── Dialog ──────────────────────────────────────────────────────────────────
const dlg = document.createElement('div');
dlg.id = 'acct-dlg'; dlg.className = 'sync-dlg'; dlg.hidden = true;
dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-labelledby', 'acct-title');
document.body.appendChild(dlg);
const msgHTML = () => st.msg ? `<p class="sync-msg ${st.msg[0]}" role="status">${esc(st.msg[1])}</p>` : '';
const when = d => d ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
function render() {
  let body;
  if (st.state === 'loading') body = '<p class="sync-sub">Connecting…</p>';
  else if (st.state === 'unavailable') body = `<div class="sync-cloud warn"><i aria-hidden="true"></i><span>Accounts aren’t reachable right now. Your progress is saved on this device; the progress code in the Progress menu still works.</span></div>`;
  else if (st.recovery) body = `<p class="sync-sub">Choose a new password for ${esc(st.user?.email || 'your account')}.</p>
      <form class="acct-form" data-f="newpw"><label for="acct-npw">New password</label><input id="acct-npw" type="password" autocomplete="new-password" minlength="8" required>
      <button type="submit" class="btn"${st.busy ? ' disabled' : ''}>Save new password</button></form>${msgHTML()}`;
  else if (st.user) {
    const line = st.state === 'syncing' ? ['wait', 'Syncing…'] : st.state === 'error' ? ['warn', st.note] : ['ok', `Your progress is saved to this account${st.lastSync ? `, last synced at ${when(st.lastSync)}` : ''}. Sign in on any device to pick up where you left off.`];
    body = `<p class="sync-sub">Signed in as <b>${esc(st.user.email)}</b></p>
      <div class="sync-cloud ${line[0]}"><i aria-hidden="true"></i><span>${esc(line[1])}</span></div>
      <section><h3>Password</h3><form class="acct-form" data-f="chpw"><label for="acct-cpw" class="vh">New password</label><input id="acct-cpw" type="password" autocomplete="new-password" minlength="8" placeholder="New password (8+ characters)" required><button type="submit" class="btn ghost"${st.busy ? ' disabled' : ''}>Change password</button></form></section>
      ${msgHTML()}
      <div class="sync-row"><button type="button" class="btn ghost" data-a="sync"${st.state === 'syncing' ? ' disabled' : ''}>Sync now</button><button type="button" class="btn ghost" data-a="signout">Sign out</button></div>
      <p class="acct-fine">Signing out keeps your progress on this device too.</p>
      <a class="acct-link" href="#profile" data-a="close">Open your profile →</a>`;
  } else if (st.mode === 'verify') {
    // New accounts confirm their email with the code Supabase sends (the "Confirm signup" email).
    body = `<p class="sync-sub">We emailed a code to <b>${esc(st.email || 'your address')}</b>. Enter it to finish creating your account.</p>
      <form class="acct-form" data-f="verify"><label for="acct-code">Code from the email</label><input id="acct-code" class="acct-code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required spellcheck="false">
      <button type="submit" class="btn"${st.busy ? ' disabled' : ''}>Confirm and sign in</button></form>${msgHTML()}
      <div class="acct-links"><button type="button" class="acct-link" data-a="resend"${st.busy ? ' disabled' : ''}>Send a new code</button><button type="button" class="acct-link" data-mode="signup">Use a different email</button></div>
      <p class="acct-fine">Can’t find it? Check your spam folder. The code works for one hour.</p>`;
  } else {
    const up = st.mode === 'signup', forgot = st.mode === 'forgot';
    body = `${forgot ? '' : `<div class="acct-tabs" role="tablist"><button type="button" role="tab" aria-selected="${!up}" data-mode="signin">Sign in</button><button type="button" role="tab" aria-selected="${up}" data-mode="signup">Create account</button></div>`}
      <p class="sync-sub">${forgot ? 'We’ll email you a link to choose a new password.' : up ? esc(st.intro || 'Save your progress to an account so it follows you to any device. Free.') : 'Welcome back. Your progress will merge with what’s on this device.'}</p>
      <form class="acct-form" data-f="${st.mode}">
        <label for="acct-email">Email</label><input id="acct-email" type="email" autocomplete="email" required spellcheck="false" value="${esc(st.email || '')}">
        ${forgot ? '' : `<label for="acct-pw">Password</label><input id="acct-pw" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" minlength="${up ? 8 : 1}" required>${up ? '<span class="acct-hint">At least 8 characters.</span>' : ''}`}
        <button type="submit" class="btn"${st.busy ? ' disabled' : ''}>${forgot ? 'Send reset link' : up ? 'Create account' : 'Sign in'}</button>
      </form>${msgHTML()}
      ${forgot ? '<button type="button" class="acct-link" data-mode="signin">← Back to sign in</button>' : up ? '' : '<button type="button" class="acct-link" data-mode="forgot">Forgot your password?</button>'}`;
  }
  if (st.then && st.skip && !st.user && !st.recovery) body += `<button type="button" class="acct-link acct-skip" data-a="skip">${esc(st.skip || 'Continue without an account')} →</button>`;
  dlg.innerHTML = `<div class="sync-card acct-card"><button type="button" class="sync-x" data-a="close" aria-label="Close">×</button>
    <p class="kick">Ops Lab account</p><h2 id="acct-title">${st.recovery ? 'New password' : st.user ? 'Your account' : st.mode === 'signup' ? 'Create an account' : st.mode === 'verify' ? 'Check your email' : st.mode === 'forgot' ? 'Reset password' : 'Sign in'}</h2>${body}</div>`;
}
const errText = e => {
  const c = e?.code || '', m = String(e?.message || '');
  if (c === 'invalid_credentials' || /invalid login/i.test(m)) return 'That email and password don’t match an account.';
  if (c === 'user_already_exists' || /already registered/i.test(m)) return 'An account with this email already exists. Sign in instead.';
  if (c === 'weak_password' || /password should be/i.test(m)) return 'Choose a longer password: at least 8 characters.';
  if (c === 'email_address_invalid' || /invalid.*email/i.test(m)) return 'That email address doesn’t look right.';
  { const wait = m.match(/after (\d+) seconds?/i); if (wait) return `Please wait ${wait[1]} seconds before asking for another code.`; }
  if (c === 'over_email_send_rate_limit' || /rate limit/i.test(m)) return 'Too many emails were sent recently. Please try again in about an hour.';
  if (c === 'code_short') return 'Enter the 6-digit code from the email.';
  if (c === 'same_password') return 'That’s already your password.';
  if (c === 'otp_expired' || /token has expired|invalid.*(otp|token)/i.test(m)) return 'That code is wrong or has expired. Check it, or send a new one.';
  if (c === 'email_not_confirmed' || /email not confirmed/i.test(m)) return 'Confirm your email first: enter the code we sent you.';
  return 'Something went wrong. Please try again.';
};
dlg.addEventListener('submit', async e => {
  e.preventDefault();
  // Read every field before render() rebuilds the dialog (and empties the inputs).
  const f = e.target.dataset.f, email = $('#acct-email', dlg)?.value.trim(), pw = $('#acct-pw', dlg)?.value, code = ($('#acct-code', dlg)?.value || '').replace(/\D/g, '');
  const npwIn = $(f === 'newpw' ? '#acct-npw' : '#acct-cpw', dlg)?.value || '';
  st.email = email || st.email; st.busy = true; st.msg = null; render();
  try {
    if (f === 'signin') {
      const { error } = await st.client.auth.signInWithPassword({ email, password: pw });
      // Signed up but never confirmed: send a fresh code and ask for it.
      if (error && (error.code === 'email_not_confirmed' || /email not confirmed/i.test(error.message || ''))) {
        await st.client.auth.resend({ type: 'signup', email });
        st.mode = 'verify'; st.msg = ['ok', 'Your email isn’t confirmed yet, so we’ve sent you a new code.'];
      } else if (error) throw error;
    }
    else if (f === 'signup') {
      if ((pw || '').length < 8) throw { code: 'weak_password' };
      const { data, error } = await st.client.auth.signUp({ email, password: pw }); if (error) throw error;
      // An existing address comes back with no identities (Supabase hides whether it is registered).
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw { code: 'user_already_exists' };
      if (!data.session) { st.mode = 'verify'; st.msg = null; }
    } else if (f === 'verify') {
      if (code.length < 6) throw { code: 'code_short' };
      const { error } = await st.client.auth.verifyOtp({ email: st.email, token: code, type: 'signup' }); if (error) throw error;
      st.mode = 'signin'; st.msg = ['ok', 'Email confirmed. You’re signed in.'];
    } else if (f === 'forgot') {
      const { error } = await st.client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }); if (error) throw error;
      st.msg = ['ok', 'If that email has an account, a reset link is on its way.'];
    } else if (f === 'newpw' || f === 'chpw') {
      const npw = npwIn;
      if (npw.length < 8) throw { code: 'weak_password' };
      const { error } = await st.client.auth.updateUser({ password: npw }); if (error) throw error;
      st.recovery = false; st.msg = ['ok', 'Password updated.'];
    }
  } catch (err) { st.msg = ['bad', errText(err)]; }
  st.busy = false; render();
  $('#acct-code', dlg)?.focus();
});
dlg.addEventListener('click', async e => {
  if (e.target === dlg) return close();
  const m = e.target.closest('[data-mode]')?.dataset.mode; if (m) { st.mode = m; st.msg = null; render(); $('#acct-email', dlg)?.focus(); return; }
  const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
  if (a === 'close') close();
  if (a === 'skip') { const f = st.then; st.then = null; close(); f?.(); }
  if (a === 'sync') syncNow();
  if (a === 'resend' && st.email) {
    st.busy = true; st.msg = null; render();
    try { const { error } = await st.client.auth.resend({ type: 'signup', email: st.email }); if (error) throw error; st.msg = ['ok', 'A new code is on its way.']; }
    catch (err) { st.msg = ['bad', errText(err)]; }
    st.busy = false; render(); $('#acct-code', dlg)?.focus();
  }
  if (a === 'signout') { await st.client.auth.signOut(); st.msg = ['ok', 'Signed out. Your progress is still on this device.']; render(); }
});
let lastFocus = null;
// open(mode, { then, skip }): `then` runs once the visitor is signed in (or picks the skip link, labelled `skip`).
function open(mode, o = {}) { lastFocus = document.activeElement; if (mode) st.mode = mode; st.then = o.then || null; st.skip = o.skip || null; st.intro = o.intro || null; st.msg = null; render(); dlg.hidden = false; ($('#acct-code', dlg) || $('#acct-email', dlg) || $('.sync-x', dlg)).focus(); }
function close() { dlg.hidden = true; st.msg = null; st.then = null; lastFocus?.focus?.(); }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !dlg.hidden) close(); });
// Signed in, the top-bar button opens the Profile page; signed out, it offers sign-in.
$('#acct-btn')?.addEventListener('click', () => { if (st.user) location.hash = 'profile'; else open('signin'); });

// ── Start: load the Supabase library, restore any session, then sync ───────
function start() {
  st.client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } });
  st.client.auth.onAuthStateChange((event, session) => {
    const was = st.user?.id;
    st.user = session?.user || null;
    if (event === 'PASSWORD_RECOVERY') { st.recovery = true; open(); }
    if (event === 'SIGNED_OUT') { st.remoteSig = null; st.lastSync = null; }
    // Signed in from a "start here" button: close the dialog and carry on to where they were going.
    if (st.user && st.user.id !== was && st.then && !st.recovery) { const f = st.then; st.then = null; dlg.hidden = true; st.msg = null; try { f(); } catch (e) { /* ignore */ } }
    setState(st.user ? (st.state === 'error' ? 'error' : 'on') : 'out');
    // Sync when a session appears (sign-in, or a session restored on page load).
    if (st.user && st.user.id !== was) setTimeout(() => { syncNow(); if (!dlg.hidden && !st.recovery) setTimeout(close, 900); }, 0);
  });
}
paint();
const s = document.createElement('script');
s.src = LIB; s.async = true; s.crossOrigin = 'anonymous';
s.onload = () => { try { start(); } catch (e) { setState('unavailable'); } };
s.onerror = () => setState('unavailable');
document.head.appendChild(s);

window.OpsAccount = {
  open, syncNow, errText,
  get user() { return st.user; }, get state() { return st.state; }, get note() { return st.note; }, get lastSync() { return st.lastSync; },
  async changePassword(pw) { if ((pw || '').length < 8) throw { code: 'weak_password' }; const { error } = await st.client.auth.updateUser({ password: pw }); if (error) throw error; },
  async signOut() { await st.client.auth.signOut(); },
};
})();
