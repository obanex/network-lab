// Ops Knight workbenches for IT Support (ticket triage), Sysadmin (a Linux sandbox) and Security (a firewall lab).
(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } } };

// ═══════════════════════════════════════ IT SUPPORT · triage desk
// ITIL-style priority: impact (how many are affected) × urgency (how soon it hurts).
const MATRIX = { H: { H: 1, M: 2, L: 3 }, M: { H: 2, M: 3, L: 4 }, L: { H: 3, M: 4, L: 5 } };
const LVL = { H: 'High', M: 'Medium', L: 'Low' };
const CATS = ['Account', 'Hardware', 'Network', 'Server', 'Software', 'Security', 'Request'];
const TICKETS = [
  { id: 't1', from: 'Store operations', text: 'Card payments are failing at every till in every store. Customers are leaving.', impact: 'H', urgency: 'H', cat: 'Software',
    actions: ['Ask each store to restart their tills', 'Declare a major incident, tell the business, and check the payment service status', 'Log it with the payment vendor and wait for their reply'], right: 1,
    why: 'Whole business, revenue stopping now: P1. Major incidents need a coordinator and regular updates first; restarting hundreds of tills is guesswork.' },
  { id: 't2', from: 'Office manager, 3rd floor', text: 'Nobody on the 3rd floor has network or Wi-Fi, and the desk phones are dark too.', impact: 'M', urgency: 'H', cat: 'Network',
    actions: ['Reset everyone’s passwords', 'Reinstall Wi-Fi drivers on a laptop', 'Check the 3rd-floor switch and its power: phones and PCs both depend on it'], right: 2,
    why: 'A whole floor (a department), work stopped: P2. Dark phones point at PoE, so the shared switch or its power is the common cause.' },
  { id: 't3', from: 'Priya Shah, Finance', text: 'My account says locked and the payroll run is due at noon.', impact: 'L', urgency: 'H', cat: 'Account',
    actions: ['Verify her identity, find the lockout source, then unlock', 'Reset her password straight away', 'Tell her to wait 30 minutes for it to unlock itself'], right: 0,
    why: 'One person, but time-critical: P3 by the matrix (many desks add a “business deadline” bump). Verify, fix the cause, then unlock.' },
  { id: 't4', from: 'Everyone, via 14 tickets', text: 'The shared drive has been very slow for the whole company since 9 a.m. Files still open, eventually.', impact: 'H', urgency: 'M', cat: 'Server',
    actions: ['Reboot the file server immediately', 'Check the file server’s disk, CPU and network, and look for a scan or backup running', 'Tell people to save files locally for now'], right: 1,
    why: 'Everyone affected, degraded but working: P2. Look before rebooting: a reboot drops everyone’s open files and hides the cause.' },
  { id: 't5', from: 'Sam Okafor, Sales', text: 'An email from “the CEO” asks me to buy gift cards urgently and keep it quiet. Is it real?', impact: 'M', urgency: 'H', cat: 'Security',
    actions: ['Reply to the sender to check', 'Tell Sam not to reply or buy, report it to security, and search other mailboxes for the same email', 'Delete it and close the ticket'], right: 1,
    why: 'Others almost certainly received it, and it’s an active attack: P2. Containment means finding every copy, not just this one.' },
  { id: 't6', from: 'Reception', text: 'The 2nd-floor printer shows a paper jam. The 3rd-floor printer works.', impact: 'M', urgency: 'L', cat: 'Hardware',
    actions: ['Order a new printer', 'Point people to the 3rd-floor printer, then clear the jam', 'Restart the print server'], right: 1,
    why: 'A floor is affected but there’s a workaround: P4. Give the workaround, then fix.' },
  { id: 't7', from: 'HR', text: 'A new starter joins next Monday and needs a laptop and accounts.', impact: 'L', urgency: 'M', cat: 'Request',
    actions: ['Start the onboarding checklist from HR’s form', 'Copy another user’s account', 'Wait until Monday and do it then'], right: 0,
    why: 'One person, a known deadline: P4. Requests follow a checklist, and copying another user copies their mistakes.' },
  { id: 't8', from: 'Kim Chen, Finance', text: 'Could I get Visio installed when someone has time?', impact: 'L', urgency: 'L', cat: 'Software',
    actions: ['Install it right now from a download site', 'Check licence approval, then deploy it from the software catalogue', 'Refuse: nobody needs Visio'], right: 1,
    why: 'One person, no deadline: P5. Software requests need a licence check, and should come from the managed catalogue.' },
];
function mountTriage(root) {
  const saved = store.get('ops-triage') || {};
  const ans = Object.fromEntries(TICKETS.map(t => [t.id, { impact: '', urgency: '', cat: '', act: null, ...(saved[t.id] || {}) }]));
  let checked = false;
  const pr = a => a.impact && a.urgency ? MATRIX[a.impact][a.urgency] : null;
  const render = () => {
    let score = 0;
    root.innerHTML = `<div class="triage">
      <aside class="panel tri-side">
        <p class="ins-k">How priority works</p>
        <p class="ins-p">Priority comes from two questions: how many people are affected (<b>impact</b>) and how soon it hurts (<b>urgency</b>). The matrix turns them into P1–P5.</p>
        <table class="tri-matrix"><thead><tr><th>Impact ↓ / Urgency →</th><th>High</th><th>Med</th><th>Low</th></tr></thead><tbody>${['H', 'M', 'L'].map(i => `<tr><th>${LVL[i]}</th>${['H', 'M', 'L'].map(u => `<td class="p${MATRIX[i][u]}">P${MATRIX[i][u]}</td>`).join('')}</tr>`).join('')}</tbody></table>
        <dl class="ins-keys"><div><dt>High impact</dt><dd>Whole organisation or a critical service</dd></div><div><dt>Medium</dt><dd>A team, floor or department</dd></div><div><dt>Low</dt><dd>One person</dd></div><div><dt>High urgency</dt><dd>Work stopped, or a deadline now</dd></div><div><dt>Medium</dt><dd>Degraded, or a workaround exists</dd></div><div><dt>Low</dt><dd>Can wait</dd></div></dl>
        <div class="tri-actions"><button type="button" class="btn" id="tri-check">Check my triage</button><button type="button" class="btn ghost sm" id="tri-reset">Clear answers</button></div>
        <p class="tri-score" id="tri-score" aria-live="polite"></p>
      </aside>
      <div class="tri-queue">${TICKETS.map((t, n) => {
        const a = ans[t.id], p = pr(a);
        const okP = p === MATRIX[t.impact][t.urgency], okC = a.cat === t.cat, okA = a.act === t.right;
        if (checked) score += okP + okC + okA;
        const mark = ok => checked ? (ok ? ' good' : ' bad') : '';
        return `<article class="tri-card${checked ? (okP && okC && okA ? ' all-good' : '') : ''}">
          <header><span class="kick">Ticket ${n + 1} · ${esc(t.from)}</span><span class="tri-p${p ? ' p' + p : ''}">${p ? 'P' + p : 'P?'}</span></header>
          <p class="tri-text">${esc(t.text)}</p>
          <div class="tri-fields">
            <label class="${mark(a.impact === t.impact)}">Impact<select data-t="${t.id}" data-f="impact"><option value="">Choose…</option>${['H', 'M', 'L'].map(v => `<option value="${v}"${a.impact === v ? ' selected' : ''}>${LVL[v]}</option>`).join('')}</select></label>
            <label class="${mark(a.urgency === t.urgency)}">Urgency<select data-t="${t.id}" data-f="urgency"><option value="">Choose…</option>${['H', 'M', 'L'].map(v => `<option value="${v}"${a.urgency === v ? ' selected' : ''}>${LVL[v]}</option>`).join('')}</select></label>
            <label class="${mark(okC)}">Category<select data-t="${t.id}" data-f="cat"><option value="">Choose…</option>${CATS.map(v => `<option${a.cat === v ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
          </div>
          <fieldset class="tri-acts"><legend>First action</legend>${t.actions.map((x, i) => `<label class="${checked && i === t.right ? 'right' : ''}${checked && a.act === i && i !== t.right ? 'wrong' : ''}"><input type="radio" name="act-${t.id}" data-t="${t.id}" value="${i}"${a.act === i ? ' checked' : ''}> ${esc(x)}</label>`).join('')}</fieldset>
          ${checked ? `<p class="tri-why"><b>P${MATRIX[t.impact][t.urgency]} · ${LVL[t.impact]} impact, ${LVL[t.urgency]} urgency · ${t.cat}.</b> ${esc(t.why)}</p>` : ''}
        </article>`;
      }).join('')}</div></div>`;
    if (checked) $('#tri-score', root).textContent = `${score} of ${TICKETS.length * 3} right. ${score === TICKETS.length * 3 ? 'A flawless shift.' : 'Read the notes under each ticket, adjust, and check again.'}`;
    $$('select', root).forEach(el => el.addEventListener('change', () => { ans[el.dataset.t][el.dataset.f] = el.value; store.set('ops-triage', ans); if (!checked) { const card = el.closest('.tri-card'), p = pr(ans[el.dataset.t]); const chip = card.querySelector('.tri-p'); chip.textContent = p ? 'P' + p : 'P?'; chip.className = 'tri-p' + (p ? ' p' + p : ''); } else render(); }));
    $$('input[type=radio]', root).forEach(el => el.addEventListener('change', () => { ans[el.dataset.t].act = +el.value; store.set('ops-triage', ans); if (checked) render(); }));
    $('#tri-check', root).addEventListener('click', () => { checked = true; render(); });
    $('#tri-reset', root).addEventListener('click', () => { for (const k in ans) ans[k] = { impact: '', urgency: '', cat: '', act: null }; store.set('ops-triage', ans); checked = false; render(); });
  };
  render();
}

// ═══════════════════════════════════════ SYSADMIN · sandbox server
const SANDBOX = {
  id: 'sandbox', track: 'sys', no: 'LAB-01', sev: 'P3', level: 'Practice', minutes: 20,
  title: 'Linux sandbox', host: 'lab-01', from: 'Practice server',
  summary: 'A spare server with everyday tasks to practise.',
  ticket: ['A spare server to practise on. Nothing here is urgent: work through the tasks in any order, and break things freely.', '<b>Reset the machine</b> brings everything back. Progress here does not count towards levels.'],
  setup(m) {
    m.hostname = 'lab-01'; m.write('/etc/hostname', 'lab-01\n');
    const { M, G } = OpsTerm;
    m.users.app = { uid: 1001, groups: ['app'], home: '/srv/app', shell: '/bin/bash' };
    m.users.deploy = { uid: 1002, groups: ['deploy'], home: '/home/deploy', shell: '/bin/bash' };
    m.mkdir('/srv/app', { owner: 'app', group: 'app' });
    m.write('/srv/app/run.sh', '#!/bin/sh\nexec java -jar /srv/app/metabase.jar\n', { owner: 'app', group: 'app', mode: 0o644 });
    m.write('/srv/app/backup.sh', '#!/bin/sh\npg_dump shop | gzip > /var/backups/shop-$(date +%F).sql.gz\n', { owner: 'app', group: 'app', mode: 0o755 });
    m.mkdir('/srv/app/releases', { owner: 'root', group: 'root', mode: 0o755 });
    m.write('/srv/app/metabase.jar', '', { owner: 'app', group: 'app', size: 280 * M });
    m.mkdir('/var/log/archive');
    m.write('/var/log/archive/old-app.log.1', '', { size: 2.4 * G, group: 'adm', mode: 0o640 });
    m.write('/var/log/archive/old-app.log.2.gz', '', { size: 180 * M, group: 'adm', mode: 0o640 });
    m.write('/var/log/app.log', 'INFO started\n', { size: 22 * M, group: 'adm', mode: 0o640 });
    m.service('telnetd', { desc: 'Telnet server (plain-text remote login)', cmd: '/usr/sbin/in.telnetd', procName: 'in.telnetd', listen: [{ proto: 'tcp', addr: '0.0.0.0', port: 23 }] });
    m.service('metabase', { desc: 'Reporting dashboard', user: 'app', cmd: 'java -jar /srv/app/metabase.jar', procName: 'java', cpu: 3.2, mem: 18, listen: [{ proto: 'tcp', addr: '0.0.0.0', port: 8080 }] });
  },
  questions: [
    { text: 'What is the path of the largest file under /var?', answers: ['/var/log/archive/old-app.log.1'] },
    { text: 'Which program is listening on port 8080?', answers: ['java', 'metabase'] },
  ],
  objectives: [
    { text: 'Only app (the owner) can run /srv/app/run.sh', check: m => { const n = m.node('/srv/app/run.sh'); return n && (n.mode & 0o111) === 0o100 && n.owner === 'app'; } },
    { text: 'The deploy group can create files in /srv/app/releases', check: m => m.can('deploy', '/srv/app/releases', 2) && m.can('deploy', '/srv/app/releases', 1) && !(m.node('/srv/app/releases').mode & 0o002) },
    { text: '/srv/app/backup.sh runs as app every night at 02:30', check: m => (m.crontabs.app || '').split('\n').some(l => /^\s*30\s+2\s+\*\s+\*\s+\*\s+\/srv\/app\/backup\.sh/.test(l)) },
    { text: 'The insecure telnet service is stopped and disabled', check: m => m.services.telnetd.active !== 'active' && !m.services.telnetd.enabled },
    { text: 'The 2.4 GB archived log no longer takes up space', check: m => m.size('/var/log/archive/old-app.log.1') < OpsTerm.M },
  ],
  hints: [
    '<code>sudo find /var -size +500M</code> or <code>sudo du -ah /var | sort -h | tail</code> finds big files. <code>sudo ss -tlnp</code> shows who listens where.',
    'Owner-only execute: <code>sudo chmod 744 /srv/app/run.sh</code> (rwxr--r--). Group write: <code>sudo chgrp deploy /srv/app/releases</code> and <code>sudo chmod 775 /srv/app/releases</code>.',
    'A nightly job for another user: <code>sudo crontab -u app -e</code> and add <code>30 2 * * * /srv/app/backup.sh</code>.',
    '<code>sudo systemctl disable --now telnetd</code>. For the old log, nothing has it open, so <code>sudo rm</code> is fine here.',
  ],
  learned: ['<b>Every task here comes up weekly on real servers.</b> Permissions, cron, services and disk space are the daily bread of Linux administration.', 'Try breaking things on purpose: remove execute from a directory, enable a service that fails, fill the disk. Reset brings it all back.'],
};

// ═══════════════════════════════════════ SECURITY · firewall lab
const FW_MISSIONS = [
  { id: 'web', title: 'Lock down a web server', brief: 'A public web server. Visitors from anywhere may use HTTP (80) and HTTPS (443). SSH (22) only from the office network 10.0.5.0/24. Everything else must be blocked.',
    start: { def: 'allow', rules: [] },
    tests: [['203.0.113.50', 80, 'allow', 'Visitor → HTTP'], ['203.0.113.50', 443, 'allow', 'Visitor → HTTPS'], ['203.0.113.50', 22, 'deny', 'Internet → SSH'], ['10.0.5.99', 22, 'allow', 'Office admin → SSH'], ['203.0.113.50', 3306, 'deny', 'Internet → MySQL'], ['10.0.5.99', 3306, 'deny', 'Office → MySQL']],
    tip: 'Start by switching the default policy to deny. Then allow only what the brief lists.' },
  { id: 'attacker', title: 'Block an attacker, keep the site up', brief: 'The server already allows web traffic and office SSH. 198.51.100.77 is attacking it: block that address from everything, without blocking anyone else.',
    start: { def: 'deny', rules: [{ action: 'allow', src: 'any', port: '80' }, { action: 'allow', src: 'any', port: '443' }, { action: 'allow', src: '10.0.5.0/24', port: '22' }] },
    tests: [['198.51.100.77', 80, 'deny', 'Attacker → HTTP'], ['198.51.100.77', 443, 'deny', 'Attacker → HTTPS'], ['198.51.100.77', 22, 'deny', 'Attacker → SSH'], ['203.0.113.50', 80, 'allow', 'Visitor → HTTP'], ['203.0.113.50', 443, 'allow', 'Visitor → HTTPS'], ['10.0.5.99', 22, 'allow', 'Office admin → SSH']],
    tip: 'Rules are checked top to bottom and the first match wins. Where must a deny go to beat “allow 80 from any”?' },
  { id: 'db', title: 'Fence in a database', brief: 'A PostgreSQL server (port 5432). Only the two app servers, 10.0.5.24 and 10.0.5.31, may connect to it. Admins on 10.0.9.0/24 may SSH in. Nothing else, including the app servers on SSH.',
    start: { def: 'deny', rules: [{ action: 'allow', src: '10.0.5.0/24', port: 'any' }] },
    tests: [['10.0.5.24', 5432, 'allow', 'App server A → Postgres'], ['10.0.5.31', 5432, 'allow', 'App server B → Postgres'], ['10.0.5.40', 5432, 'deny', 'API server → Postgres'], ['203.0.113.50', 5432, 'deny', 'Internet → Postgres'], ['10.0.9.15', 22, 'allow', 'Admin → SSH'], ['10.0.5.24', 22, 'deny', 'App server → SSH']],
    tip: 'The existing rule opens every port to the whole subnet. Replace it with narrow rules: a single host is written as 10.0.5.24 or 10.0.5.24/32.' },
];
function validSrc(s) { if (s === 'any') return true; const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d{1,2}))?$/.exec(s); return !!m && m.slice(1, 5).every(x => +x <= 255) && (m[5] === undefined || +m[5] <= 32); }
const validPort = p => p === 'any' || (/^\d+$/.test(p) && +p > 0 && +p < 65536);
function evaluate(state, ip, port) {
  for (let i = 0; i < state.rules.length; i++) {
    const r = state.rules[i];
    if (!validSrc(r.src) || !validPort(r.port)) continue;
    const srcOk = r.src === 'any' || OpsTerm.inCidr(ip, r.src.includes('/') ? r.src : r.src + '/32');
    const portOk = r.port === 'any' || +r.port === port;
    if (srcOk && portOk) return { action: r.action, rule: i + 1 };
  }
  return { action: state.def, rule: 0 };
}
function mountFirewall(root) {
  const done = new Set(store.get('ops-fw-done') || []);
  let mi = 0, state = null;
  const load = i => { mi = i; state = JSON.parse(JSON.stringify(FW_MISSIONS[i].start)); render(); };
  const render = () => {
    const ms = FW_MISSIONS[mi];
    const results = ms.tests.map(([ip, port, want, label]) => ({ ip, port, want, label, ...evaluate(state, ip, port) }));
    const pass = results.every(r => r.action === r.want);
    if (pass && !done.has(ms.id)) { done.add(ms.id); store.set('ops-fw-done', [...done]); }
    root.innerHTML = `<div class="fw">
      <aside class="panel fw-side"><p class="ins-k">Missions</p>${FW_MISSIONS.map((x, i) => `<button type="button" class="mis${i === mi ? ' on' : ''}" data-m="${i}"><b>${esc(x.title)}</b><span>${done.has(x.id) ? 'done' : i + 1 + ' of 3'}</span></button>`).join('')}
        <p class="ins-k sm">Brief</p><p class="ins-p">${esc(ms.brief)}</p><p class="ins-p muted">${esc(ms.tip)}</p>
        <button type="button" class="btn ghost sm" data-a="restart">Restart this mission</button></aside>
      <section class="panel fw-rules" aria-label="Firewall rules">
        <div class="fw-head"><p class="ins-k">Rules · first match wins</p><label class="fw-def">Default policy <select data-a="def"><option value="deny"${state.def === 'deny' ? ' selected' : ''}>deny</option><option value="allow"${state.def === 'allow' ? ' selected' : ''}>allow</option></select></label></div>
        <ol class="fw-list">${state.rules.map((r, i) => `<li class="${!validSrc(r.src) || !validPort(r.port) ? 'invalid' : ''}"><span class="fw-n">${i + 1}</span>
          <label class="vh" for="fw-a-${i}">Action for rule ${i + 1}</label><select id="fw-a-${i}" data-i="${i}" data-f="action" class="fw-act ${r.action}"><option${r.action === 'allow' ? ' selected' : ''}>allow</option><option${r.action === 'deny' ? ' selected' : ''}>deny</option></select>
          <span class="fw-w">from</span><label class="vh" for="fw-s-${i}">Source for rule ${i + 1}</label><input id="fw-s-${i}" data-i="${i}" data-f="src" value="${esc(r.src)}" spellcheck="false" autocomplete="off">
          <span class="fw-w">port</span><label class="vh" for="fw-p-${i}">Port for rule ${i + 1}</label><input id="fw-p-${i}" data-i="${i}" data-f="port" value="${esc(r.port)}" spellcheck="false" autocomplete="off" class="fw-port">
          <span class="fw-btns"><button type="button" data-up="${i}" aria-label="Move rule ${i + 1} up"${i ? '' : ' disabled'}>↑</button><button type="button" data-down="${i}" aria-label="Move rule ${i + 1} down"${i < state.rules.length - 1 ? '' : ' disabled'}>↓</button><button type="button" data-del="${i}" aria-label="Delete rule ${i + 1}">×</button></span></li>`).join('')}
          <li class="fw-default"><span class="fw-n">·</span><span>Anything not matched above: <b class="${state.def}">${state.def}</b></span></li></ol>
        <div class="fw-add"><button type="button" class="btn sm" data-a="add">Add rule</button><span class="ins-p muted">Source: <code>any</code>, an IP, or a network like <code>10.0.5.0/24</code>. Port: a number or <code>any</code>.</span></div>
      </section>
      <section class="panel fw-tests" aria-label="Test traffic" aria-live="polite">
        <p class="ins-k">Test traffic ${pass ? '<span class="fw-pass">all correct</span>' : ''}</p>
        <table class="ins-t fw-t"><thead><tr><th>Packet</th><th>Should be</th><th>Result</th></tr></thead><tbody>${results.map(r => `<tr class="${r.action === r.want ? 'ok' : 'no'}"><td><b>${esc(r.label)}</b><span>${r.ip} → :${r.port}</span></td><td>${r.want}</td><td><span class="fw-res ${r.action}">${r.action}</span><span>${r.rule ? 'rule ' + r.rule : 'default'}</span></td></tr>`).join('')}</tbody></table>
        ${pass ? `<div class="done"><b>Mission complete.</b> ${mi < FW_MISSIONS.length - 1 ? 'Try the next one.' : 'You have built all three rule sets.'}</div>` : ''}
      </section></div>`;
  };
  root.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.a === 'def') { state.def = el.value; render(); return; }
    if (el.dataset.f === 'action') { state.rules[+el.dataset.i].action = el.value; render(); }
  });
  root.addEventListener('input', e => {
    const el = e.target; if (!el.dataset.f || el.tagName !== 'INPUT') return;
    state.rules[+el.dataset.i][el.dataset.f] = el.value.trim().toLowerCase();
    // Re-render only the test table while typing, so the input keeps focus.
    const id = el.id, pos = el.selectionStart; render(); const again = document.getElementById(id); if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (_) { /* fine */ } }
  });
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.m) return load(+b.dataset.m);
    if (b.dataset.a === 'restart') return load(mi);
    if (b.dataset.a === 'add') { state.rules.push({ action: 'allow', src: 'any', port: 'any' }); render(); document.getElementById(`fw-s-${state.rules.length - 1}`)?.focus(); return; }
    const sw = (i, j) => { [state.rules[i], state.rules[j]] = [state.rules[j], state.rules[i]]; render(); };
    if (b.dataset.up) sw(+b.dataset.up, +b.dataset.up - 1);
    if (b.dataset.down) sw(+b.dataset.down, +b.dataset.down + 1);
    if (b.dataset.del) { state.rules.splice(+b.dataset.del, 1); render(); }
  });
  load(0);
}

let mounted = null;
window.OpsBench2 = {
  intro: {
    it: ['Triage desk', 'Eight tickets just arrived. Set impact and urgency to get each priority, pick a category and the right first move, then check your shift.'],
    sys: ['Sandbox server', 'A practice Linux server with everyday tasks: permissions, cron, services and disk space. Nothing here counts towards levels; reset it as often as you like.'],
    sec: ['Firewall lab', 'Build ordered firewall rules and watch test traffic hit them. The first matching rule wins, exactly like ufw, iptables and cloud security groups.'],
  },
  mount(track, root) {
    if (mounted === track && root.childElementCount) return;
    mounted = track;
    if (track === 'it') mountTriage(root);
    if (track === 'sys') { root.innerHTML = ''; OpsCases.open(SANDBOX, root, { practice: true }); }
    if (track === 'sec') mountFirewall(root);
  },
  evaluate, MATRIX, TICKETS, FW_MISSIONS, SANDBOX,
};
})();
