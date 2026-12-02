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
  try { return OpsCases.solved().length > 0 || OpsLinux.get().size > 0 || Object.keys(OpsScores.get()).length > 0; } catch (e) { return false; }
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

function flapHTML(text, id) {
  return `<span class="flap"${id ? ` id="${id}"` : ''} aria-hidden="true">${[...text].map(c => `<i${c === ' ' ? ' class="sp"' : ''}>${c === ' ' ? '' : esc(c)}</i>`).join('')}</span>`;
}
let animated = false;
function animate(el) {
  if (animated || reduced || !el) return; animated = true;
  const word = 'OPS LAB', pool = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/';
  [...el.querySelectorAll('i')].forEach((t, i) => {
    if (word[i] === ' ') return;
    let n = 0; const stop = 8 + i * 3;
    const tick = () => { t.textContent = n >= stop ? word[i] : pool[Math.floor(Math.random() * pool.length)]; if (n++ < stop) setTimeout(tick, 55); };
    tick();
  });
}

function render(root) {
  const a = offersAccounts(), user = window.OpsAccount?.user || null;
  const guides = Object.values(OpsGuides).reduce((n, g) => n + g.length, 0);
  const nCert = OpsCertsUI.CERTS.length, nLessons = OpsLinuxCourse.LESSONS.length, nMods = OpsLinuxCourse.MODULES.length;
  const demo = CASES.find(c => c.id === 'disk-full') || CASES[0];
  const first = firstFor(demo.track);
  const lx = firstLesson();

  let cta, note;
  if (user) {
    cta = `<a class="btn" href="#board">Go to the incident board</a><button type="button" class="btn ghost" data-w="pick">Pick where to start</button>`;
    note = `<p class="wl-note">Signed in as <b>${esc(user.email || 'your account')}</b>. Your progress is saved to your account.</p>`;
  } else if (a) {
    cta = `<button type="button" class="btn" data-w="signup">Create a free account</button><button type="button" class="btn ghost" data-start="${first.dest}" data-direct>Try a case first</button>`;
    note = `<p class="wl-note">Free. Your progress saves to your account and follows you to any device. Already have one? <button type="button" class="acct-link" data-w="signin">Sign in</button></p>`;
  } else {
    cta = `<button type="button" class="btn" data-start="${first.dest}">Take the first ticket</button><button type="button" class="btn ghost" data-start="${lx.dest}">Learn Linux from zero</button>`;
    note = `<p class="wl-note">Free, nothing to install, no sign-up needed: your progress saves as you go.</p>`;
  }

  const feats = [
    ['sys', `${CASES.length} cases`, 'Real incidents, simulated machines', 'Each case is a pretend server with a working terminal. Read the ticket, investigate, fix the cause. Nothing to install and nothing you can break.'],
    ['lnx', `${nLessons} lessons`, 'Learn Linux from zero', `${nMods} short modules, from your very first <code>ls</code> to shell scripts that automate the boring parts. Practise every command as you learn it.`],
    ['it', 'Step by step', 'A guide when you’re stuck', 'Every case has a walkthrough that explains each command before you run it. Follow it, or switch it off and solve the case on your own.'],
    ['net', `${guides} field guides`, 'Hardware you can take apart', 'Switches, routers, servers and cables drawn panel by panel, plus workbenches where you wire up a network and watch the packets move.'],
    ['sec', `${LEVELS.length} levels`, 'Stars, levels and achievements', 'Solve without hints for three stars. Five cases open the next level, from First shift all the way to Incident lead.'],
    ['brand', `${nCert} certificates`, 'Certificates with your name on them', 'Finish a track or the Linux course and download a certificate as a PDF or an image. Do everything for the Ops Lab certificate.'],
  ];
  const tracks = ['it', 'sys', 'net', 'sec'].map(t => {
    const f = firstFor(t), all = CASES.filter(c => c.track === t), n = all.filter(c => OpsCases.solved().includes(c.id)).length;
    return `<article class="wl-card" data-track="${t}">
      <h3>${NAME[t]}</h3><p>${esc(PICK[t])}</p>
      <p class="wl-first"><span>${f.next ? 'Next up' : 'First case'}</span>${esc(f.title)}</p>
      <div class="wl-card-foot"><span>${all.length} cases${n ? ` · ${n} solved` : ''}</span><button type="button" class="btn sm" data-start="${f.dest}" data-title="${esc(f.title)}" aria-label="Start here: ${NAME[t]}">Start here</button></div>
    </article>`;
  }).join('');
  const lxDone = OpsLinux.get().size;

  root.innerHTML = `<div class="wrap wl">
    <div class="wl-hero">
      <div class="wl-intro">
        <p class="kick">Welcome · free IT training in your browser</p>
        <h1>${flapHTML('OPS LAB', 'wl-flap')}<span class="vh">Ops Lab</span></h1>
        <p class="wl-tag">Learn IT by fixing it.</p>
        <p class="lede">Ops Lab teaches <b>IT support</b>, <b>Linux</b>, <b>networking</b> and <b>security</b> the way the job actually works: a ticket comes in, you open a terminal on the broken machine, find the cause and fix it properly.</p>
        <div class="hero-cta">${cta}</div>
        ${note}
        <p class="stats-strip"><span><b>${CASES.length}</b> cases</span><span><b>${nLessons}</b> Linux lessons</span><span><b>${guides}</b> field guides</span><span><b>${nCert}</b> certificates</span><span><b>0</b> installs</span></p>
      </div>
      <div class="wl-demo" aria-label="What a case looks like">
        <div class="wl-ticket" data-track="${demo.track}">
          <div class="wl-ticket-top"><span>${esc(demo.no)}</span><span>${esc(demo.host)}</span><span class="sev sev-${esc(demo.sev)}">${esc(demo.sev)}</span></div>
          <b>${esc(demo.title)}</b><p>${esc(demo.summary)}</p>
        </div>
        <div class="sample"><pre><span class="p">admin@${esc(demo.host)}:~$</span> df -h /
<span class="d">Filesystem      Size  Used Avail Use% Mounted on</span>
/dev/sda1        40G   40G     0 <span class="r">100%</span> /
<span class="p">admin@${esc(demo.host)}:~$</span> sudo du -sh /var/log/* | sort -h | tail -1
25G	/var/log/app
<span class="p">admin@${esc(demo.host)}:~$</span> <span class="n"># found it. now fix it properly…</span></pre></div>
        <ul class="wl-check" aria-label="Case checklist">
          ${demo.objectives.map(o => `<li>${esc(String(o.text).replace(/<[^>]+>/g, ''))}</li>`).join('')}
        </ul>
      </div>
    </div>

    <section class="wl-sec" aria-labelledby="wl-what-h">
      <div class="wl-head"><p class="kick">What you’ll do here</p><h2 id="wl-what-h" class="wl-h">Hands on, from day one</h2></div>
      <div class="wl-feats">${feats.map(([t, tag, h, p]) => `<div class="wl-feat"${t === 'brand' ? '' : ` data-track="${t}"`}><span class="wl-tagline">${tag}</span><h3>${h}</h3><p>${p}</p></div>`).join('')}</div>
    </section>

    <section class="wl-sec" id="wl-pick" aria-labelledby="wl-pick-h">
      <div class="wl-head"><p class="kick">${user ? 'You’re signed in' : 'Choose a track'}</p><h2 id="wl-pick-h" class="wl-h">Pick where to start</h2>
        <p>Every track starts at Level 1 and gets harder as you go. You can switch tracks any time${a && !user ? ', and your account keeps all of it in one place' : ''}.</p></div>
      <div class="wl-pick">
        <article class="wl-card wl-lx" data-track="lnx">
          <div class="wl-card-top"><h3>Linux</h3><span class="wl-badge">New? Start here</span></div><p>Never used a terminal? This course starts from zero and gets you ready for the cases. Most lessons take under five minutes.</p>
          <p class="wl-first"><span>${lx.next ? 'Next up' : 'First lesson'}</span>${esc(lx.title)}</p>
          <div class="wl-card-foot"><span>${nLessons} lessons${lxDone ? ` · ${lxDone} done` : ''}</span><button type="button" class="btn sm" data-start="${lx.dest}" data-title="${esc(lx.title)}" aria-label="Start here: Linux course">Start here</button></div>
        </article>
        ${tracks}
      </div>
      <p class="wl-all">Want to see everything first? <a href="#board">Browse all ${CASES.length} cases on the incident board →</a></p>
    </section>

    <section class="wl-sec wl-how" aria-labelledby="wl-how-h">
      <div class="wl-head"><p class="kick">How it works</p><h2 id="wl-how-h" class="wl-h">Four steps to your first fix</h2></div>
      <ol>
        <li>${a ? '<b>Create your free account.</b> An email and a password. Everything you solve is saved to it, on any device.' : '<b>Open a case.</b> No sign-up and nothing to install. Your progress saves as you go.'}</li>
        <li><b>Pick a track.</b> Start with Linux if the terminal is new to you, or jump straight into a case.</li>
        <li><b>Work the ticket.</b> Investigate in the terminal and fix the real cause. The checklist watches the machine, so only a working fix counts.</li>
        <li><b>Level up.</b> Read the debrief, earn stars, open new levels and collect your certificates.</li>
      </ol>
    </section>

    <section class="wl-band" aria-labelledby="wl-band-h">
      <div><h2 id="wl-band-h">Your first ticket is waiting.</h2><p>${esc(demo.title)} · ${esc(NAME[demo.track])} · Level 1</p></div>
      <div class="hero-cta">${user ? `<button type="button" class="btn" data-start="${first.dest}">Open the ticket</button>` : a ? `<button type="button" class="btn" data-w="signup">Create a free account</button><button type="button" class="btn ghost" data-start="${first.dest}" data-direct>Just open the ticket</button>` : `<button type="button" class="btn" data-start="${first.dest}">Open the ticket</button>`}</div>
    </section>
  </div>`;
  animate($('#wl-flap', root));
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
