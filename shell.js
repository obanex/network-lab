// Ops Lab shell: hash routing between the home board, the three track pages and the case view.
(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const { CASES } = OpsCases;
const SLUG = { net: 'network', sys: 'sysadmin', sec: 'security' };
const TRACK_OF = { network: 'net', sysadmin: 'sys', security: 'sec' };
const INFO = {
  net: { name: 'Network', blurb: 'From the cable in the wall to the packet leaving the building: the hardware, addressing, routing and DNS behind every outage.', tabs: ['cases', 'hardware', 'workbench', 'guide', 'drills', 'compare'], bullets: ['8 devices to take apart, panel by panel', 'A workbench that animates ARP, routing and NAT', 'Outages: dead routes, bad DNS, closed ports'] },
  sys: { name: 'Sysadmin', blurb: 'Keep Linux servers alive: services, disks, permissions, processes and the 3 a.m. pages that come with them.', tabs: ['cases', 'guide'], bullets: ['Full disks and files that will not free', 'Services that will not start', 'Permissions, cron and runaway jobs'] },
  sec: { name: 'Security', blurb: 'Read the attack in the logs, close the hole, evict the intruder and harden what is left.', tabs: ['cases', 'guide'], bullets: ['Brute force, SQL injection and leaked secrets', 'A real break-in with persistence to remove', 'Phishing, headers and mail filtering'] },
};
const TAB_LABEL = { cases: 'Cases', hardware: 'Hardware', workbench: 'Workbench', guide: 'Field guide', drills: 'Drills', compare: 'Compare' };
const ORDER = ['sys', 'sec', 'net'];
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } } };

const flap = (text, cls = '') => `<span class="flap ${cls}" aria-hidden="true">${[...text].map(c => `<i${c === ' ' ? ' class="sp"' : ''}>${c === ' ' ? '' : esc(c)}</i>`).join('')}</span><span class="vh">${esc(text)}</span>`;
const solved = () => new Set(OpsCases.solved());

// ── Board rows ──────────────────────────────────────────────────────────────
function rows(list) {
  const done = solved();
  return list.map(c => `<a class="row" data-track="${c.track}" href="#case-${c.id}">
    <span class="no">${c.no}</span>
    <span class="t"><b>${esc(c.title)}</b><span>${esc(c.summary)}</span></span>
    <span class="host">${c.host}</span>
    <span class="sev sev-${c.sev}">${c.sev}</span>
    <span class="st">${done.has(c.id) ? flap('SOLVED', 'ok') : flap('OPEN', 'acc')}</span></a>`).join('');
}
const sevRank = { P1: 0, P2: 1, P3: 2 };

// ── Home ────────────────────────────────────────────────────────────────────
function renderHome() {
  const done = solved();
  const list = [...CASES].sort((a, b) => sevRank[a.sev] - sevRank[b.sev] || ORDER.indexOf(a.track) - ORDER.indexOf(b.track));
  $('#board-rows').innerHTML = rows(list);
  $('#board-count').textContent = `${CASES.length} incidents · ${done.size} solved`;
  const guides = Object.values(OpsGuides).reduce((n, g) => n + g.length, 0);
  $('#hero-stats').innerHTML = `<span><b>${CASES.length}</b> cases</span><span><b>${guides}</b> field guides</span><span><b>${DEVICES.length}</b> devices</span><span><b>4</b> workbench missions</span>`;
  const next = list.find(c => !done.has(c.id) && c.level === 'Beginner') || list.find(c => !done.has(c.id));
  $('#hero-start').href = '#case-' + (next || list[0]).id;
  $('#hero-start').textContent = done.size ? 'Take the next ticket' : 'Take the first ticket';
  $('#track-cards').innerHTML = ['net', 'sys', 'sec'].map(t => {
    const cs = CASES.filter(c => c.track === t), n = cs.filter(c => done.has(c.id)).length;
    return `<a class="track-card" data-track="${t}" href="#${SLUG[t]}">
      <h3>${INFO[t].name}</h3><p>${esc(INFO[t].blurb)}</p>
      <ul>${INFO[t].bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>
      <div class="meter"><span>${cs.length} cases · ${OpsGuides[t].length} guides</span><span class="bar-p" aria-hidden="true"><i style="width:${cs.length ? n / cs.length * 100 : 0}%"></i></span><span>${n}/${cs.length}</span></div></a>`;
  }).join('');
  $('#foot-progress').textContent = `${done.size} of ${CASES.length} cases solved on this device`;
}
function animateFlap() {
  const el = $('#hero-flap'), word = 'OPS LAB';
  el.innerHTML = [...word].map(c => `<i${c === ' ' ? ' class="sp"' : ''}>${c === ' ' ? '' : c}</i>`).join('');
  if (reduced) return;
  const tiles = $$('i', el), pool = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/';
  tiles.forEach((t, i) => {
    if (word[i] === ' ') return;
    let n = 0; const stop = 8 + i * 3;
    const tick = () => { t.textContent = n >= stop ? word[i] : pool[Math.floor(Math.random() * pool.length)]; if (n++ < stop) setTimeout(tick, 55); };
    tick();
  });
}

// ── Track pages ─────────────────────────────────────────────────────────────
const guideSel = { net: null, sys: null, sec: null };
function renderTrack(t, tab, topic) {
  const v = $('#v-track');
  v.dataset.track = t;
  $('#t-name').textContent = INFO[t].name;
  $('#t-blurb').textContent = INFO[t].blurb;
  $('#t-tabs').innerHTML = INFO[t].tabs.map(k => `<a href="#${SLUG[t]}${k === 'cases' ? '' : '-' + k}"${k === tab ? ' aria-current="page"' : ''}>${TAB_LABEL[k]}</a>`).join('');
  $$('.tpanel', v).forEach(p => { p.hidden = p.id !== 'p-' + tab; });
  if (tab === 'cases') {
    const cs = CASES.filter(c => c.track === t);
    $('#p-cases').innerHTML = `<div class="tpanel-intro"><h2>Open incidents</h2><p>Each case is a simulated server with something wrong. Pick one, read the ticket, fix it in the terminal.</p></div>
      <div class="board" data-track="${t}"><div class="rows-head" aria-hidden="true"><span>Ticket</span><span>Incident</span><span>Host</span><span>Sev</span><span>Status</span></div><div class="rows">${rows(cs)}</div></div>`;
  }
  if (tab === 'guide') renderGuide(t, topic);
  if (tab === 'hardware') requestAnimationFrame(() => window.NetLab?.relayout());
}
function renderGuide(t, topic) {
  const list = OpsGuides[t];
  const g = list.find(x => x.id === topic) || list.find(x => x.id === guideSel[t]) || list[0];
  guideSel[t] = g.id;
  const caseLink = id => { const c = CASES.find(x => x.id === id); return c ? `<a href="#case-${c.id}" data-track="${c.track}">${esc(c.title)}</a>` : ''; };
  $('#p-guide').innerHTML = `<div class="guide">
    <nav class="g-index" aria-label="Topics">${list.map(x => `<button type="button" data-g="${x.id}" aria-current="${x.id === g.id}"><span>${esc(x.kicker)}</span><b>${esc(x.title)}</b></button>`).join('')}</nav>
    <article class="g-article">
      <p class="kick">${INFO[t].name} field guide · ${esc(g.kicker)}</p>
      <h2>${esc(g.title)}</h2>
      <p class="sum">${g.summary}</p>
      ${g.sections.map(([h, p]) => `<div class="g-sec"><h3>${h}</h3><p>${p}</p></div>`).join('')}
      <div class="g-cmds"><table><caption>Commands to know</caption><tbody>${g.commands.map(([c, d]) => `<tr><td>${esc(c)}</td><td>${esc(d)}</td></tr>`).join('')}</tbody></table></div>
      <div class="g-miss"><h3>Common mistakes</h3><ul>${g.mistakes.map(m => `<li>${m}</li>`).join('')}</ul></div>
      ${g.cases?.length ? `<div class="g-practice"><span>Practise it</span>${g.cases.map(caseLink).join('')}</div>` : ''}
    </article></div>`;
  $$('#p-guide [data-g]').forEach(b => b.addEventListener('click', () => { location.hash = `${SLUG[t]}-guide-${b.dataset.g}`; }));
}

// ── Router ──────────────────────────────────────────────────────────────────
let last = null;
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  let view = 'home', t = null, tab = 'cases', topic = null, caseId = null;
  if (h.startsWith('case-')) { caseId = h.slice(5); view = CASES.some(c => c.id === caseId) ? 'case' : 'home'; t = CASES.find(c => c.id === caseId)?.track; }
  else if (h.startsWith('hw-')) { view = 'track'; t = 'net'; tab = 'hardware'; window.NetLab?.setDevice(h.slice(3)); }
  else {
    const [slug, sub, ...rest] = h.split('-');
    if (TRACK_OF[slug]) { view = 'track'; t = TRACK_OF[slug]; if (sub && INFO[t].tabs.includes(sub)) tab = sub; if (sub === 'guide' && rest.length) topic = rest.join('-'); }
  }
  $$('.view').forEach(v => { v.hidden = v.id !== 'v-' + view; });
  $$('[data-nav]').forEach(a => { if (a.dataset.nav === t) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const key = view + '|' + t + '|' + (view === 'case' ? caseId : '');
  if (view === 'home') { renderHome(); document.title = 'Ops Lab'; }
  if (view === 'track') { renderTrack(t, tab, topic); document.title = `${INFO[t].name} · Ops Lab`; }
  if (view === 'case') { if (key !== last) { const cs = OpsCases.open(caseId, $('#case-root')); document.title = `${cs.title} · Ops Lab`; } }
  if (key !== last || view === 'track') window.scrollTo(0, 0);
  last = key;
}
window.addEventListener('hashchange', route);
window.addEventListener('ops-solved', () => { $('#foot-progress').textContent = `${solved().size} of ${CASES.length} cases solved on this device`; });

// ── Theme switch (per viewer) ───────────────────────────────────────────────
const root = document.documentElement;
const saved = store.get('ops-theme'); if (saved) root.dataset.theme = saved;
$('#theme').addEventListener('click', () => {
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : !matchMedia('(prefers-color-scheme: light)').matches;
  root.dataset.theme = dark ? 'light' : 'dark'; store.set('ops-theme', root.dataset.theme);
  window.NetLab?.relayout();
});

animateFlap();
route();
})();
