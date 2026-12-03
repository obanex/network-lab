// Ops Lab shell: hash routing between the home board, the four track pages, the case view, the Linux and photography courses,
// plus the level locks and the theme picker.
(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const { CASES, LEVELS } = OpsCases;
const SLUG = { net: 'network', sys: 'sysadmin', sec: 'security', it: 'support' };
const TRACK_OF = { network: 'net', sysadmin: 'sys', security: 'sec', support: 'it' };
const INFO = {
  it: { name: 'IT Support', blurb: 'The front line: accounts, printers, mailboxes, file access and the people on the other end of the phone.', tabs: ['cases', 'hardware', 'workbench', 'guide', 'drills', 'compare'], bullets: ['Lockouts, resets and new starters', 'Print queues, shares and full mailboxes', 'BitLocker keys and verifying callers'] },
  sys: { name: 'Sysadmin', blurb: 'Keep Linux servers alive: services, disks, memory, certificates, backups and the 3 a.m. pages that come with them.', tabs: ['cases', 'hardware', 'workbench', 'guide', 'drills', 'compare'], bullets: ['Full disks, OOM kills and runaway jobs', 'Expired certificates and broken services', 'Backups that only look like they work'] },
  net: { name: 'Network', blurb: 'From the cable in the wall to the packet leaving the building: the hardware, addressing, routing and DNS behind every outage.', tabs: ['cases', 'hardware', 'workbench', 'guide', 'drills', 'compare'], bullets: ['8 devices to take apart, panel by panel', 'A workbench that animates ARP, routing and NAT', 'Dead routes, DNS zones, duplex and IP conflicts'] },
  sec: { name: 'Security', blurb: 'Read the attack in the logs, close the hole, evict the intruder and harden what is left.', tabs: ['cases', 'hardware', 'workbench', 'guide', 'drills', 'compare'], bullets: ['Brute force, SQL injection and leaked secrets', 'Break-ins, privilege escalation and ransomware', 'Phishing, headers and mail filtering'] },
};
const TAB_LABEL = { cases: 'Cases', hardware: 'Hardware', workbench: 'Workbench', guide: 'Field guide', drills: 'Drills', compare: 'Compare' };
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } } };

const flap = (text, cls = '') => `<span class="flap ${cls}" aria-hidden="true">${[...text].map(c => `<i${c === ' ' ? ' class="sp"' : ''}>${c === ' ' ? '' : esc(c)}</i>`).join('')}</span><span class="vh">${esc(text)}</span>`;
const solved = () => new Set(OpsCases.solved());
const lock = '<svg class="lock" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>';

const starsOf = id => { const s = OpsScores.get()[id]; return s ? `<span class="stars s${s.stars}" role="img" aria-label="Best: ${s.stars} of 3 stars">${'★'.repeat(s.stars)}${'☆'.repeat(3 - s.stars)}</span>` : ''; };
// ── Board rows and levels ───────────────────────────────────────────────────
function row(c, done, open, plain) {
  if (!open) return `<div class="row locked" data-track="${c.track}" aria-disabled="true"><span class="no">${c.no}</span><span class="t"><b>${esc(c.title)}</b><span>${INFO[c.track].name} · ${c.level}</span></span><span class="host">${c.host}</span><span class="sev sev-${c.sev}">${c.sev}</span><span class="st">${lock}</span></div>`;
  return `<a class="row" data-track="${c.track}" href="#case-${c.id}"><span class="no">${c.no}</span><span class="t"><b>${esc(c.title)}</b><span>${esc(c.summary)}</span></span><span class="host">${c.host}</span><span class="sev sev-${c.sev}">${c.sev}</span><span class="st">${plain ? (done.has(c.id) ? '<span class="hb-st ok">Solved</span>' + starsOf(c.id) : '<span class="hb-st">Open</span>') : done.has(c.id) ? flap('SOLVED', 'ok') + starsOf(c.id) : flap('OPEN', 'acc')}</span></a>`;
}
// Groups cases by level. Locked levels collapse to one line unless `expandLocked` is set.
function levelBoard(filter, expandLocked) {
  const done = solved(), open = OpsCases.unlockedLevels();
  return LEVELS.map((lv, i) => {
    const cs = lv.ids.map(id => CASES.find(c => c.id === id)).filter(c => c && (!filter || filter(c)));
    if (!cs.length) return '';
    const n = lv.ids.filter(id => done.has(id)).length, isOpen = i < open;
    const need = 5 * i - done.size;
    const state = isOpen ? `${n}/${lv.ids.length} solved` : `Locked · solve ${need} more case${need === 1 ? '' : 's'}`;
    const body = isOpen || expandLocked ? `<div class="rows">${cs.map(c => row(c, done, isOpen, true)).join('')}</div>` : '';
    return `<section class="lvl${isOpen ? '' : ' is-locked'}" aria-label="Level ${i + 1}"><header class="lv-head"><span class="hb-lvn">Level ${i + 1}</span><b>${lv.name}</b><span class="lv-state">${isOpen ? '' : lock}${state}</span></header>${body}</section>`;
  }).join('');
}
function progressHTML() {
  const done = solved().size, open = OpsCases.unlockedLevels(), total = LEVELS.length * 5;
  const toNext = open < LEVELS.length ? 5 * open - done : 0;
  return `<div class="prog" role="group" aria-label="Progress">
    <div class="prog-segs" style="--levels:${LEVELS.length}">${LEVELS.map((lv, i) => { const n = lv.ids.filter(id => solved().has(id)).length; return `<span class="seg-l${i < open ? ' open' : ''}" title="Level ${i + 1}: ${lv.name}"><i style="width:${n / 5 * 100}%"></i></span>`; }).join('')}</div>
    <p><b>Level ${open} of ${LEVELS.length}</b> unlocked · ${done}/${total} solved${toNext > 0 ? ` · ${toNext} more to open Level ${open + 1}` : open === LEVELS.length && done < total ? ' · every level is open' : done === total ? ' · all cases solved' : ''}</p></div>`;
}

// ── Home ────────────────────────────────────────────────────────────────────
// Open levels list their cases; the locked ones fold into one line so the board stays short.
function homeBoard() {
  const done = solved(), open = OpsCases.unlockedLevels();
  const lv = LEVELS.slice(0, open).map((l, i) => {
    const cs = l.ids.map(id => CASES.find(c => c.id === id)).filter(Boolean), n = l.ids.filter(id => done.has(id)).length;
    return `<section class="hb-lvl" aria-label="Level ${i + 1}"><header><span class="hb-lvn">Level ${i + 1}</span><b>${esc(l.name)}</b><span class="hb-lvs">${n === l.ids.length ? 'All solved' : `${n} of ${l.ids.length} solved`}</span></header><div class="rows">${cs.map(c => row(c, done, true, true)).join('')}</div></section>`;
  }).join('');
  if (open >= LEVELS.length) return lv;
  const need = 5 * open - done.size;
  return lv + `<div class="hb-locked">${lock}<p><b>${LEVELS.length - open} more level${LEVELS.length - open === 1 ? '' : 's'} to unlock</b><span>Solve ${need} more case${need === 1 ? '' : 's'} to open Level ${open + 1} · ${esc(LEVELS[open].name)}</span></p>
    <ol class="hb-chips">${LEVELS.slice(open).map((l, j) => `<li>${open + j + 1} · ${esc(l.name)}</li>`).join('')}</ol></div>`;
}
const TRACK_ICON = {
  it: '<path d="M4 6h16v10H4z"/><path d="M9 20h6M12 16v4"/>',
  sys: '<rect x="4" y="4" width="16" height="6" rx="1.5"/><rect x="4" y="14" width="16" height="6" rx="1.5"/><path d="M8 7h.01M8 17h.01"/>',
  net: '<circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><path d="M12 7v5M12 12l-6 5M12 12l6 5"/>',
  sec: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
};
const icon = t => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRACK_ICON[t]}</svg>`;
function renderHome() {
  const done = solved(), open = OpsCases.unlockedLevels(), lessons = OpsLinuxCourse.count();
  const fresh = !done.size && !lessons;
  $('#hb-eye').textContent = fresh ? 'Night shift · you are on call' : `Level ${open} of ${LEVELS.length} · ${LEVELS[open - 1].name}`;
  const who = OpsProfile.get().name.split(' ')[0];
  $('#hb-h1').textContent = fresh ? 'Your first shift starts now.' : done.size === CASES.length ? 'Every ticket closed.' : who ? `Welcome back, ${who}.` : 'Welcome back.';
  $('#hb-lede').textContent = fresh ? `${LEVELS[0].ids.length} beginner incidents are waiting. Pick one, open the terminal and find the cause.`
    : done.size === CASES.length ? 'You have solved every case. Go back for three stars, or finish the Linux course.'
    : `You have solved ${done.size} of ${CASES.length} cases${lessons ? ` and ${lessons} Linux lesson${lessons === 1 ? '' : 's'}` : ''}. Your next ticket is ready.`;
  $('#board-rows').innerHTML = homeBoard();
  $('#board-count').textContent = `${CASES.length} incidents · ${done.size} solved`;
  $('#hero-progress').innerHTML = progressHTML();
  $('#hero-stats').innerHTML = [[done.size, 'cases solved'], [OpsScores.totalStars(), 'stars'], [lessons, 'Linux lessons'], [Object.keys(OpsCerts.get()).length, 'certificates']]
    .map(([n, l]) => `<div><dt>${l}</dt><dd>${n}</dd></div>`).join('');
  const next = LEVELS.flatMap(l => l.ids).find(id => !done.has(id) && OpsCases.isUnlocked(id)) || LEVELS[0].ids[0];
  const c = CASES.find(x => x.id === next), lvi = OpsCases.levelOf(next);
  const nx = $('#hero-start');
  nx.href = '#case-' + next; nx.dataset.track = c.track;
  nx.innerHTML = `<span class="hb-next-k">${done.size ? 'Next ticket' : 'Your first ticket'}</span>
    <span class="hb-next-meta"><span class="hb-ico">${icon(c.track)}</span><span>${INFO[c.track].name}</span><span>${esc(c.no)}</span><span class="sev sev-${c.sev}">${c.sev}</span></span>
    <b class="hb-next-t">${esc(c.title)}</b><span class="hb-next-s">${esc(c.summary)}</span>
    <span class="hb-next-f"><span>${esc(c.host)} · Level ${lvi + 1}</span><span class="btn">Open the ticket <span aria-hidden="true">→</span></span></span>`;
  OpsLinuxCourse.promo($('#lx-promo'));
  OpsPhotoCourse.promo($('#ph-promo'));
  OpsCertsUI.renderHome();
  $('#track-cards').innerHTML = ['it', 'sys', 'net', 'sec'].map(t => {
    const cs = CASES.filter(c => c.track === t), n = cs.filter(c => done.has(c.id)).length;
    return `<a class="hb-track" data-track="${t}" href="#${SLUG[t]}"><span class="hb-ico">${icon(t)}</span><h3>${INFO[t].name}</h3><p>${esc(INFO[t].blurb)}</p>
      <span class="hb-track-f"><span class="bar-p" aria-hidden="true"><i style="width:${cs.length ? n / cs.length * 100 : 0}%"></i></span><span>${n}/${cs.length}</span></span></a>`;
  }).join('');
  footer();
}
$('#ach-more')?.addEventListener('click', e => { const g = $('#ach-grid'), on = g.classList.toggle('all'); e.currentTarget.setAttribute('aria-expanded', String(on)); e.currentTarget.textContent = on ? 'Show fewer' : 'Show all achievements'; });
const FOOT_TRACKS = [['it', 'support', 'IT Support'], ['sys', 'sysadmin', 'Sysadmin'], ['net', 'network', 'Network'], ['sec', 'security', 'Security']];
const footer = () => {
  const done = solved(), per = FOOT_TRACKS.map(([t, slug, name]) => { const all = CASES.filter(c => c.track === t); return { t, slug, name, n: all.filter(c => done.has(c.id)).length, of: all.length }; });
  const lx = OpsLinuxCourse.count(), lxOf = OpsLinuxCourse.LESSONS.length, ph = OpsPhotoCourse.count(), phOf = OpsPhotoCourse.LESSONS.length;
  $('#foot-tracks').innerHTML = per.map(p => `<li><a href="#${p.slug}" data-track="${p.t}"><i class="dot" aria-hidden="true"></i><span class="t">${p.name}</span><span class="n">${p.n}/${p.of}</span></a></li>`).join('') + `<li><a href="#linux" data-track="lnx"><i class="dot" aria-hidden="true"></i><span class="t">Learn Linux</span><span class="n">${lx}/${lxOf}</span></a></li><li><a href="#photo" data-track="pho"><i class="dot" aria-hidden="true"></i><span class="t">Learn Photography</span><span class="n">${ph}/${phOf}</span></a></li>`;
  const open = OpsCases.unlockedLevels();
  $('#foot-progress').innerHTML = `<p class="big">${done.size}<small>of ${CASES.length} cases solved</small></p><p class="lv">Level ${open} of ${LEVELS.length} · ${esc(LEVELS[open - 1].name)}</p><p class="lv"><span class="stars">★</span> ${OpsScores.totalStars()} of ${CASES.length * 3} stars · ${OpsAch.get().size} of ${window.OpsAchievements?.list.length || 18} achievements</p>
    <div class="foot-bars">${per.map(p => `<div data-track="${p.t}"><span>${p.name.replace(' Support', '')}</span><span class="track"><i style="width:${p.of ? p.n / p.of * 100 : 0}%"></i></span><b>${p.n}/${p.of}</b></div>`).join('')}<div data-track="lnx"><span>Linux</span><span class="track"><i style="width:${lx / lxOf * 100}%"></i></span><b>${lx}/${lxOf}</b></div><div data-track="pho"><span>Photo</span><span class="track"><i style="width:${ph / phOf * 100}%"></i></span><b>${ph}/${phOf}</b></div></div>`;
};
$('#foot-sync')?.addEventListener('click', () => $('#sync-btn')?.click());
$('#to-top')?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
{ const y = $('#foot-year'); if (y) y.textContent = String(Math.max(2026, new Date().getFullYear())); }
function animateFlap() {
  const el = $('#hero-flap'), word = 'OPS LAB';
  if (!el) return;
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
const guideSel = {};
function renderTrack(t, tab, topic) {
  const v = $('#v-track');
  v.dataset.track = t;
  $('#t-name').textContent = INFO[t].name;
  $('#t-ico').innerHTML = icon(t);
  { const cs = CASES.filter(c => c.track === t), n = cs.filter(c => solved().has(c.id)).length;
    $('#t-stats').innerHTML = [[`${n}/${cs.length}`, 'cases solved'], [OpsGuides[t].length, 'field guides'], [DEVICES.filter(d => d.track === t).length, 'devices']].map(([v, l]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join(''); }
  $('#t-blurb').textContent = INFO[t].blurb;
  $('#t-tabs').innerHTML = INFO[t].tabs.map(k => `<a href="#${SLUG[t]}${k === 'cases' ? '' : '-' + k}"${k === tab ? ' aria-current="page"' : ''}>${TAB_LABEL[k]}</a>`).join('');
  { const nav = $('#t-tabs'), cur = $('[aria-current="page"]', nav); if (cur && nav.scrollWidth > nav.clientWidth) nav.scrollLeft += cur.getBoundingClientRect().left - nav.getBoundingClientRect().left - 16; }
  $$('.tpanel', v).forEach(p => { p.hidden = p.id !== 'p-' + tab; });
  if (tab === 'cases') {
    const certOn = OpsCerts.get()[t];
    $('#p-cases').innerHTML = `${certOn ? `<a class="cert-flag" href="#cert-${t}"><b>Track complete.</b> Your ${INFO[t].name} certificate is ready. <span>View certificate →</span></a>` : ''}<div class="tpanel-intro"><h2>Incidents by level</h2><p>Each case is a simulated machine with something wrong. Levels mix all four tracks; every five cases you solve, anywhere, opens the next five.</p></div>
      ${progressHTML()}<div class="board" data-track="${t}">${levelBoard(c => c.track === t, true)}</div>`;
  }
  if (tab === 'guide') renderGuide(t, topic);
  if (['hardware', 'drills', 'compare'].includes(tab)) window.NetLab?.setTrack(t);
  if (tab === 'hardware') requestAnimationFrame(() => window.NetLab?.relayout());
  if (tab === 'workbench') {
    const net = t === 'net', alt = $('#bench-alt');
    $('#bench-frame').hidden = !net; alt.hidden = net;
    const [h, p] = net ? ['Workbench', 'Put devices on the mat, cable them port to port, give them addresses and press Ping. ARP, switching, routing, DHCP and NAT are drawn hop by hop.'] : OpsBench2.intro[t];
    $('#wb-h').textContent = h; $('#wb-p').textContent = p;
    if (!net) OpsBench2.mount(t, alt);
  }
  if (tab === 'drills') {
    $('#crimp').hidden = t !== 'net'; $('#drill-alt').hidden = t === 'net';
    if (t !== 'net') OpsDrills.mount(t, $('#drill-alt'));
  }
  if (tab === 'compare') $('#cmp-h').textContent = `All ${DEVICES.filter(d => d.track === t).length}, side by side`;
  lastTrack = { t, tab, topic };
}
let lastTrack = null;
function renderGuide(t, topic) {
  const list = OpsGuides[t];
  const g = list.find(x => x.id === topic) || list.find(x => x.id === guideSel[t]) || list[0];
  guideSel[t] = g.id;
  const caseLink = id => { const c = CASES.find(x => x.id === id); if (!c) return ''; return OpsCases.isUnlocked(id) ? `<a href="#case-${c.id}" data-track="${c.track}">${esc(c.title)}</a>` : `<span class="g-locked" data-track="${c.track}">${lock}${esc(c.title)} · Level ${OpsCases.levelOf(id) + 1}</span>`; };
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
function renderLocked(id) {
  const c = CASES.find(x => x.id === id), lv = OpsCases.levelOf(id), need = 5 * lv - solved().size;
  $('#case-root').innerHTML = `<div class="locked-case" data-track="${c.track}">
    <p class="kick">${c.no} · ${INFO[c.track].name}</p>${flap('LOCKED', 'dim')}
    <h1>${esc(c.title)}</h1>
    <p>This case is in <b>Level ${lv + 1} · ${LEVELS[lv].name}</b>. Solve ${need} more case${need === 1 ? '' : 's'} to open it.</p>
    ${progressHTML()}
    <a class="btn" href="#board">Back to the board</a></div>`;
}

// ── Router ──────────────────────────────────────────────────────────────────
let last = null;
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  // New visitors get the welcome page at the bare address; returning learners get the board. Both have their own address too.
  let view = !h || h === 'home' ? (OpsWelcome.started() ? 'home' : 'welcome') : h === 'welcome' ? 'welcome' : 'home', t = null, tab = 'cases', topic = null, caseId = null, lesson = null;
  let cert = null;
  if (h === 'linux' || h.startsWith('linux-')) { view = 'linux'; t = 'lnx'; lesson = h.slice(6) || null; }
  else if (h === 'photo' || h.startsWith('photo-')) { view = 'photo'; t = 'pho'; lesson = h.slice(6) || null; }
  else if (h === 'profile') view = 'profile';
  else if (h === 'certificates' || h.startsWith('cert-')) { view = 'cert'; cert = h === 'certificates' ? null : h.slice(5); }
  else if (h.startsWith('case-')) { caseId = h.slice(5); view = CASES.some(c => c.id === caseId) ? 'case' : 'home'; t = CASES.find(c => c.id === caseId)?.track; }
  else if (h.startsWith('hw-')) { view = 'track'; t = DEVICES.find(d => d.id === h.slice(3))?.track || 'net'; tab = 'hardware'; window.NetLab?.setDevice(h.slice(3)); }
  else {
    const [slug, sub, ...rest] = h.split('-');
    if (TRACK_OF[slug]) { view = 'track'; t = TRACK_OF[slug]; if (sub && INFO[t].tabs.includes(sub)) tab = sub; if (sub === 'guide' && rest.length) topic = rest.join('-'); }
  }
  $$('.view').forEach(v => { v.hidden = v.id !== 'v-' + view; });
  if (t) document.body.dataset.track = t; else document.body.removeAttribute('data-track');
  $$('[data-nav]').forEach(a => { if (a.dataset.nav === t) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  // On narrow screens the tab row scrolls sideways: keep the current tab in view.
  { const cur = $('.tabs-top [aria-current="page"]'), nav = $('.tabs-top'); if (cur && nav.scrollWidth > nav.clientWidth) { const a = cur.getBoundingClientRect(), b = nav.getBoundingClientRect(); if (a.right > b.right) nav.scrollLeft += a.right - b.right + 8; else if (a.left < b.left) nav.scrollLeft -= b.left - a.left + 8; } }
  const locked = view === 'case' && !OpsCases.isUnlocked(caseId);
  const key = view + '|' + t + '|' + (view === 'case' ? caseId + locked : view === 'linux' || view === 'photo' ? lesson : view === 'cert' ? cert : '');
  if (view === 'home') { renderHome(); document.title = 'Ops Lab · Franex Solutions'; }
  if (view === 'welcome') { OpsWelcome.render($('#welcome-root')); document.title = 'Welcome to Ops Lab · Franex Solutions'; }
  if (view === 'case' || ((view === 'linux' || view === 'photo') && lesson)) store.set('ops-welcomed', '1');
  if (view === 'track') { renderTrack(t, tab, topic); document.title = `${INFO[t].name} · Ops Lab`; if (topic && OpsSeen.guides.add(t + ':' + topic)) window.dispatchEvent(new CustomEvent('ops-seen')); }
  if (view === 'cert' && key !== last) document.title = `${OpsCertsUI.render($('#cert-root'), cert)} · Ops Lab`;
  if (view === 'linux' && key !== last) document.title = `${OpsLinuxCourse.render($('#linux-root'), lesson)} · Ops Lab`;
  if (view === 'profile') document.title = `${OpsProfileUI.render()} · Ops Lab`;
  if (view === 'photo' && key !== last) document.title = `${OpsPhotoCourse.render($('#photo-root'), lesson)} · Ops Lab`;
  if (view === 'case' && key !== last) {
    const c = CASES.find(x => x.id === caseId);
    if (locked) renderLocked(caseId); else OpsCases.open(caseId, $('#case-root'));
    document.title = `${c.title} · Ops Lab`;
  }
  if (key !== last || view === 'track') window.scrollTo(0, 0);
  last = key;
}
window.addEventListener('hashchange', route);

// A solve can open the next level: say so, once.
let openBefore = OpsCases.unlockedLevels();
// Progress that arrives from another device (cloud sync, a code or a link) redraws what is on screen.
window.addEventListener('ops-progress', e => {
  footer();
  if (e.detail?.source === 'local') return;
  openBefore = OpsCases.unlockedLevels();
  if (!$('#v-home').hidden) renderHome();
  else if (!$('#v-track').hidden && lastTrack && (lastTrack.tab === 'cases' || lastTrack.tab === 'guide')) renderTrack(lastTrack.t, lastTrack.tab, lastTrack.topic);
  else if (!$('#v-case').hidden && $('.locked-case')) { last = null; route(); }
  else if (!$('#v-welcome').hidden) route();
});
// Signing in or out changes what the welcome page offers, and a signed-in learner at the bare address gets the board.
window.addEventListener('ops-account', () => { if (!$('#v-welcome').hidden) route(); });
window.addEventListener('ops-ach', footer);
window.addEventListener('ops-profile', () => { if (!$('#v-home').hidden) renderHome(); });
// A finished lesson (here or synced from another device) updates the footer, the home banner and the course page.
// A finished photography lesson updates the footer, the home banner and the course page.
window.addEventListener('ops-photo', () => {
  footer();
  if (!$('#v-home').hidden) OpsPhotoCourse.promo($('#ph-promo'));
  if (!$('#v-photo').hidden && !$('#photo-root .ph-lesson')) OpsPhotoCourse.render($('#photo-root'));
});
window.addEventListener('ops-linux', e => {
  footer();
  if (!$('#v-home').hidden) OpsLinuxCourse.promo($('#lx-promo'));
  if (!$('#v-linux').hidden && !$('#linux-root .lx-lesson')) OpsLinuxCourse.render($('#linux-root'));
});
window.addEventListener('ops-scores', () => { footer(); if (!$('#v-home').hidden) renderHome(); });
window.addEventListener('ops-solved', () => {
  footer();
  const now = OpsCases.unlockedLevels();
  if (now > openBefore) toast(`Level ${now} unlocked · ${LEVELS[now - 1].name}`, `Five new cases are open on the board.`);
  openBefore = now;
});
// Toasts queue up, so a level unlock and an achievement earned by the same solve both get seen.
const toastQ = [];
function toast(title, body, o = {}) { toastQ.push({ title, body, ...o }); if ($('#toast').hidden) nextToast(); }
function nextToast() {
  const el = $('#toast'), t = toastQ.shift(); clearTimeout(nextToast.t);
  if (!t) { el.hidden = true; return; }
  const link = t.link || ['#board', 'See the board'];
  el.innerHTML = `${flap(t.tag || 'UNLOCKED', 'ok')}<div><b>${esc(t.title)}</b><span>${esc(t.body)}</span></div><a class="btn sm" href="${link[0]}">${esc(link[1])}</a><button type="button" class="t-x" aria-label="Dismiss">×</button>`;
  el.hidden = false;
  el.querySelector('.t-x').addEventListener('click', nextToast);
  el.querySelector('a').addEventListener('click', e => { toastQ.length = 0; el.hidden = true; t.onLink?.(e); });
  nextToast.t = setTimeout(nextToast, t.ms || 12000);
}
window.OpsShell = { toast, esc, flap, footer };

// ── Theme picker (per viewer) ───────────────────────────────────────────────
const PALETTES = [
  ['sky', 'Sky', 'Pale blue with a cobalt header'],
  ['mint', 'Mint', 'Fresh green with a teal header'],
  ['lilac', 'Lilac', 'Soft violet with a purple header'],
  ['peach', 'Peach', 'Warm peach with a coral header'],
];
const root = document.documentElement;
const applyPalette = p => { if (!PALETTES.some(x => x[0] === p)) p = 'sky'; if (p !== 'sky') root.dataset.palette = p; else root.removeAttribute('data-palette'); $$('#palettes [data-p], #nav-panel [data-p]').forEach(b => b.setAttribute('aria-checked', String(p === b.dataset.p))); };
$('#palettes').innerHTML = `<p class="kick">Theme</p>${PALETTES.map(([id, name, d]) => `<button type="button" role="menuitemradio" data-p="${id}" aria-checked="false"><i class="sw sw-${id}" aria-hidden="true"></i><span><b>${name}</b><small>${d}</small></span></button>`).join('')}`;
applyPalette(store.get('ops-palette'));
const menu = $('#palettes'), btn = $('#theme');
btn.addEventListener('click', e => { e.stopPropagation(); menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden)); });
menu.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; applyPalette(b.dataset.p); store.set('ops-palette', b.dataset.p === 'sky' ? null : b.dataset.p); menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); window.NetLab?.relayout(); });
document.addEventListener('click', e => { if (!menu.hidden && !e.target.closest('#palettes')) { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { menu.hidden = true; btn.focus(); } });

// ── Menu panel (tablets and phones): every section, the profile, and the theme colours ──
const ICON = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const panel = $('#nav-panel'), mbtn = $('#menu-btn');
const NP = [
  ['Tracks', [['#support', 'it', 'IT Support'], ['#sysadmin', 'sys', 'Sysadmin'], ['#network', 'net', 'Network'], ['#security', 'sec', 'Security']]],
  ['Courses', [['#linux', 'lnx', 'Learn Linux'], ['#photo', 'pho', 'Learn Photography']]],
];
panel.innerHTML = `<div class="wrap np">
  ${NP.map(([h, links]) => `<div class="np-g"><h2>${h}</h2><ul>${links.map(([href, t, name]) => `<li><a href="${href}" data-track="${t}" data-np="${t}"><i aria-hidden="true"></i>${name}</a></li>`).join('')}</ul></div>`).join('')}
  <div class="np-g"><h2>You</h2><ul>
    <li><a href="#profile" data-np="profile">${ICON('<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.4-3.8 4.4-5.6 7.5-5.6s6.1 1.8 7.5 5.6"/>')}Your profile</a></li>
    <li><a href="#board" data-np="home">${ICON('<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>')}Incident board</a></li>
    <li><a href="#certificates" data-np="cert">${ICON('<circle cx="12" cy="9" r="5"/><path d="M9 13.5L7.5 21l4.5-2.5 4.5 2.5-1.5-7.5"/>')}Certificates</a></li>
    <li><button type="button" class="np-link" data-np-act="progress">${ICON('<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/>')}Save or move progress</button></li>
  </ul></div>
  <div class="np-g"><h2>Theme</h2><div class="np-themes" role="radiogroup" aria-label="Theme">${PALETTES.map(([id, name]) => `<button type="button" role="radio" data-p="${id}" aria-checked="false"><i class="sw sw-${id}" aria-hidden="true"></i>${name}</button>`).join('')}</div></div>
</div>`;
applyPalette(store.get('ops-palette'));
const setMenu = open => {
  panel.hidden = !open; mbtn.setAttribute('aria-expanded', String(open)); mbtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  if (!open) return;
  const cur = $('.tabs-top [aria-current="page"]')?.dataset.nav || (location.hash.startsWith('#profile') ? 'profile' : location.hash.startsWith('#cert') ? 'cert' : !$('#v-home').hidden ? 'home' : '');
  panel.querySelectorAll('[data-np]').forEach(a => { if (a.dataset.np === cur) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
};
mbtn.addEventListener('click', e => { e.stopPropagation(); setMenu(panel.hidden); });
panel.addEventListener('click', e => {
  const p = e.target.closest('[data-p]'); if (p) { applyPalette(p.dataset.p); store.set('ops-palette', p.dataset.p === 'sky' ? null : p.dataset.p); window.NetLab?.relayout(); return; }
  if (e.target.closest('[data-np-act="progress"]')) { setMenu(false); $('#sync-btn')?.click(); return; }
  if (e.target.closest('a')) setMenu(false);
});
document.addEventListener('click', e => { if (!panel.hidden && !e.target.closest('#nav-panel, #menu-btn')) setMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { setMenu(false); mbtn.focus(); } });
window.addEventListener('hashchange', () => setMenu(false));
matchMedia('(min-width: 901px)').addEventListener?.('change', m => { if (m.matches) setMenu(false); });

animateFlap();
route();
})();
