// Ops Lab welcome page: the first thing a new visitor sees. It says what the site is, shows what a case looks
// like, and lets them pick where to start. On the public site, starting offers a free account first (with a way
// to skip it); once they sign up they land in the case or lesson they picked. Returning learners get the board.
(() => {
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } } };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const { CASES, LEVELS } = OpsCases;
const NAME = { it: 'IT Support', sys: 'Sysadmin', net: 'Network', sec: 'Security' };
const PICK = {
  it: 'Lockouts, printers, mailboxes and new starters: the front line, where most IT careers begin.',
  sys: 'Keep Linux servers alive: full disks, crashed services, expired certificates and 3 a.m. pages.',
  net: 'Cables, addresses, routing and DNS: why the internet is “down” and how to prove it isn’t.',
  sec: 'Read the attack in the logs, close the hole, evict the intruder and harden what is left.',
};

// Someone has "started" once they have any progress, are signed in, or have picked a place to start.
function started() {
  if (store.get('ops-welcomed')) return true;
  if (window.OpsAccount?.user) return true;
  try { return OpsCases.solved().length > 0 || OpsLinux.get().size > 0 || OpsPhoto.get().size > 0 || Object.keys(OpsScores.get()).length > 0; } catch (e) { return false; }
}
// Accounts exist on the public site only (inside Claude, the Claude account keeps progress). accounts.js loads after
// this page first renders, so decide from where we are rather than whether OpsAccount is there yet.
const publicSite = typeof window.claude?.use !== 'function';
const offersAccounts = () => publicSite && window.OpsAccount?.state !== 'unavailable';
const acct = () => offersAccounts() && window.OpsAccount ? window.OpsAccount : null;

const order = LEVELS.flatMap(l => l.ids);
function firstFor(t) {
  const done = new Set(OpsCases.solved());
  const ids = order.filter(id => CASES.find(c => c.id === id)?.track === t && OpsCases.isUnlocked(id));
  const id = ids.find(x => !done.has(x)) || ids[0];
  const c = CASES.find(x => x.id === id);
  return { dest: '#case-' + id, title: c.title, next: done.size > 0 && ids.some(x => done.has(x)) };
}
function firstLesson() {
  const done = OpsLinux.get(), L = OpsLinuxCourse.LESSONS;
  const l = L.find(x => !done.has(x.id)) || L[0];
  return { dest: '#linux-' + l.id, title: l.title, next: done.size > 0 };
}

function firstPhoto() {
  const done = OpsPhoto.get(), L = OpsPhotoCourse.LESSONS;
  const l = L.find(x => !done.has(x.id)) || L[0];
  return { dest: '#photo-' + l.id, title: l.title, next: done.size > 0 };
}

function go(dest) {
  store.set('ops-welcomed', '1');
  if (location.hash === dest) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = dest;
}
// Start somewhere: offer an account first when accounts are available and the visitor isn't signed in.
function start(dest, title) {
  const a = acct();
  if (a && !a.user) a.open('signup', { then: () => go(dest), skip: 'Skip for now and start without an account', intro: `Create a free account to save your progress, then you’ll go straight to ${title ? `“${title}”` : 'your first case'}.` });
  else go(dest);
}
function toPick() {
  const el = $('#wl-pick'); if (!el) return;
  el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}

const ICON = {
  term: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 9l3 3-3 3M12 15h5"/>',
  book: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
  guide: '<path d="M12 3v18"/><path d="M12 5h6l2 2.5L18 10h-6M12 12H6l-2 2.5L6 17h6"/>',
  hw: '<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M7 12h.01M10 12h.01M14 11v2M17 11v2"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
  cert: '<circle cx="12" cy="9" r="5"/><path d="M9 13.5L7.5 21l4.5-2.5 4.5 2.5-1.5-7.5"/>',
  it: '<path d="M4 6h16v10H4z"/><path d="M9 20h6M12 16v4"/>',
  sys: '<rect x="4" y="4" width="16" height="6" rx="1.5"/><rect x="4" y="14" width="16" height="6" rx="1.5"/><path d="M8 7h.01M8 17h.01"/>',
  net: '<circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><path d="M12 7v5M12 12l-6 5M12 12l6 5"/>',
  sec: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
  lnx: '<path d="M5 7l4 4-4 4M11 17h8"/>',
  pho: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
};
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

function render(root) {
  const a = offersAccounts(), user = window.OpsAccount?.user || null;
  const guides = Object.values(OpsGuides).reduce((n, g) => n + g.length, 0);
  const nCert = OpsCertsUI.CERTS.length, nLessons = OpsLinuxCourse.LESSONS.length, nMods = OpsLinuxCourse.MODULES.length;
  const demo = CASES.find(c => c.id === 'disk-full') || CASES[0];
  const first = firstFor(demo.track);
  const lx = firstLesson();
  const arrow = '<span aria-hidden="true">→</span>';

  let cta, note;
  if (user) {
    cta = `<a class="btn" href="#board">Go to the incident board ${arrow}</a><button type="button" class="btn ghost" data-w="pick">Pick where to start</button>`;
    note = `Signed in as <b>${esc(user.email || 'your account')}</b>. Your progress is saved to your account.`;
  } else if (a) {
    cta = `<button type="button" class="btn" data-w="signup">Create a free account</button><button type="button" class="btn ghost" data-start="${first.dest}" data-direct>Try a case first</button>`;
    note = `Already have an account? <button type="button" class="acct-link" data-w="signin">Sign in</button>`;
  } else {
    cta = `<button type="button" class="btn" data-start="${first.dest}">Take the first ticket ${arrow}</button><button type="button" class="btn ghost" data-start="${lx.dest}">Learn Linux from zero</button>`;
    note = 'No sign-up needed: your progress saves as you go.';
  }

  const feats = [
    ['term', 'sys', 'Real incidents, simulated machines', `${CASES.length} cases, each a pretend server with a working terminal. Nothing to install, nothing you can break.`],
    ['book', 'lnx', 'Learn Linux from zero', `${nLessons} short lessons in ${nMods} modules, from your first <code>ls</code> to scripts that automate the boring parts.`],
    ['guide', 'it', 'A guide when you’re stuck', 'Every case has a step-by-step walkthrough. Follow it, or switch it off and solve it yourself.'],
    ['hw', 'net', 'Hardware you can take apart', `Devices drawn panel by panel, ${guides} field guides, and workbenches where you wire up a network.`],
    ['star', 'sec', 'Stars, levels and badges', `Solve without hints for three stars. Every five cases open a new level, ${LEVELS.length} in all.`],
    ['cert', 'brand', 'Certificates with your name', `Finish a track or the Linux course and download one of ${nCert} certificates as a PDF.`],
  ];
  const card = (t, name, text, f, label, extra = '') => `<article class="wl-card${extra}" data-track="${t}">
      <div class="wl-card-top"><span class="wl-ico">${svg(t)}</span>${extra ? '<span class="wl-badge">New? Start here</span>' : ''}</div>
      <h3>${name}</h3><p>${esc(text)}</p>
      <p class="wl-first"><span>${f.next ? 'Next up' : label}</span>${esc(f.title)}</p>
      <button type="button" class="wl-go" data-start="${f.dest}" data-title="${esc(f.title)}" aria-label="Start here: ${name}">Start here ${arrow}</button>
    </article>`;
  const tracks = ['it', 'sys', 'net', 'sec'].map(t => card(t, NAME[t], PICK[t], firstFor(t), 'First case')).join('');

  root.innerHTML = `<div class="wrap pg wl">
    <header class="wl-hero">
      <div class="wl-intro">
        <p class="wl-pill"><i aria-hidden="true"></i>Free · runs in your browser · nothing to install</p>
        <h1 class="pg-h1">Learn IT by fixing <em>real incidents.</em></h1>
        <p class="pg-lede">Ops Lab teaches IT support, Linux, networking and security the way the job actually works: a ticket comes in, you open a terminal on the broken machine, find the cause and fix it.</p>
        <div class="pg-cta">${cta}</div>
        <p class="wl-note">${note}</p>
      </div>
      <figure class="wl-console" aria-label="What a case looks like">
        <div class="wl-win"><span class="wl-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>${esc(demo.host)} · ${esc(demo.no)}</span></div>
        <div class="wl-ticket"><span class="wl-ticket-k"><span class="sev sev-${esc(demo.sev)}">${esc(demo.sev)}</span>${esc(NAME[demo.track])} · Level 1</span><b>${esc(demo.title)}</b><span>${esc(demo.summary)}</span></div>
        <pre class="wl-term"><span class="p">admin@${esc(demo.host)}:~$</span> df -h /
<span class="d">Filesystem      Size  Used Avail Use%</span>
/dev/sda1        40G   40G     0 <span class="r">100%</span>
<span class="p">admin@${esc(demo.host)}:~$</span> sudo du -sh /var/log/* | sort -h | tail -1
25G	/var/log/app
<span class="p">admin@${esc(demo.host)}:~$</span> <span class="c">▍</span></pre>
        <ul class="wl-check" aria-label="Checklist">${demo.objectives.map(o => `<li>${esc(String(o.text).replace(/<[^>]+>/g, ''))}</li>`).join('')}</ul>
      </figure>
    </header>

    <dl class="wl-stats">
      <div><dt>cases</dt><dd>${CASES.length}</dd></div><div><dt>Linux lessons</dt><dd>${nLessons}</dd></div><div><dt>field guides</dt><dd>${guides}</dd></div><div><dt>certificates</dt><dd>${nCert}</dd></div>
    </dl>

    <section class="pg-sec" aria-labelledby="wl-what-h">
      <div class="pg-head"><p class="pg-eye">What you’ll do</p><h2 class="pg-h2" id="wl-what-h">Hands on from the first minute</h2></div>
      <div class="wl-feats">${feats.map(([ic, t, h, p]) => `<div class="wl-feat"${t === 'brand' ? '' : ` data-track="${t}"`}><span class="wl-ico">${svg(ic)}</span><h3>${h}</h3><p>${p}</p></div>`).join('')}</div>
    </section>

    <section class="pg-sec" id="wl-pick" aria-labelledby="wl-pick-h">
      <div class="pg-head"><p class="pg-eye">${user ? 'You’re signed in' : 'Choose a track'}</p><h2 class="pg-h2" id="wl-pick-h">Pick where to start</h2>
        <p class="pg-sub">Every track starts at Level 1 and gets harder as you go. Switch any time, or take a break with the photography course.</p></div>
      <div class="wl-pick">
        ${card('lnx', 'Linux', 'Never used a terminal? Start from zero. Most lessons take under five minutes.', lx, 'First lesson', ' wl-lx')}
        ${tracks}
        ${card('pho', 'Photography', 'Something different: learn exposure, focus and composition on a simulated camera.', firstPhoto(), 'First lesson')}
      </div>
      <p class="wl-all"><a href="#board">Or browse all ${CASES.length} cases on the incident board ${arrow}</a></p>
    </section>

    <section class="pg-sec" aria-labelledby="wl-how-h">
      <div class="pg-head"><p class="pg-eye">How it works</p><h2 class="pg-h2" id="wl-how-h">Four steps to your first fix</h2></div>
      <ol class="wl-steps">
        <li>${a ? '<b>Create a free account</b><span>An email and a password. Your progress follows you to any device.</span>' : '<b>Open a case</b><span>No sign-up and nothing to install. Progress saves as you go.</span>'}</li>
        <li><b>Pick a track</b><span>Start with Linux if the terminal is new, or jump straight into a case.</span></li>
        <li><b>Work the ticket</b><span>Investigate in the terminal and fix the real cause. Only a working fix counts.</span></li>
        <li><b>Level up</b><span>Read the debrief, earn stars, open new levels and collect certificates.</span></li>
      </ol>
    </section>

    <section class="wl-final" aria-labelledby="wl-final-h">
      <h2 class="pg-h2" id="wl-final-h">Your first ticket is waiting.</h2>
      <p>${esc(demo.title)} · ${esc(NAME[demo.track])} · Level 1</p>
      <div class="pg-cta">${user ? `<button type="button" class="btn" data-start="${first.dest}">Open the ticket ${arrow}</button>` : a ? `<button type="button" class="btn" data-w="signup">Create a free account</button><button type="button" class="btn ghost" data-start="${first.dest}" data-direct>Just open the ticket</button>` : `<button type="button" class="btn" data-start="${first.dest}">Open the ticket ${arrow}</button>`}</div>
    </section>
  </div>`;
}

document.addEventListener('click', e => {
  const b = e.target.closest('#v-welcome [data-start], #v-welcome [data-w]'); if (!b) return;
  if (b.dataset.start && 'direct' in b.dataset) return go(b.dataset.start);
  if (b.dataset.start) return start(b.dataset.start, b.dataset.title);
  const w = b.dataset.w, a = acct();
  if (w === 'pick') return toPick();
  if (!a) return;
  if (w === 'signup') a.open('signup', { then: () => { store.set('ops-welcomed', '1'); if (location.hash !== '#welcome') location.hash = 'welcome'; setTimeout(toPick, 80); } });
  if (w === 'signin') a.open('signin', { then: () => { store.set('ops-welcomed', '1'); location.hash = 'board'; } });
});

window.OpsWelcome = { render, started };
})();
