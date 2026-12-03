// Ops Lab · Learn Linux: the course page (#linux) and the lesson screen (#linux-ID).
// A lesson is a short explanation, a terminal and a task list that ticks as the machine changes.
// Lessons in progress are saved as the commands typed and replayed on return, like cases.
(() => {
const { MODULES, LESSONS, CHEATS, home } = OpsLinuxData;
const { Machine, Terminal, R } = OpsTerm;
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const flap = (text, cls = '') => `<span class="flap ${cls}" aria-hidden="true">${[...text].map(c => `<i${c === ' ' ? ' class="sp"' : ''}>${c === ' ' ? '' : esc(c)}</i>`).join('')}</span><span class="vh">${esc(text)}</span>`;
const plain = h => String(h).replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const norm = s => String(s).trim().toLowerCase().replace(/^["']|["']$/g, '').replace(/(.)\/$/, '$1');
const tick = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const done = () => OpsLinux.get();
const emit = (id, source = 'local') => window.dispatchEvent(new CustomEvent('ops-linux', { detail: { source, id } }));
const nextUp = () => LESSONS.find(l => !done().has(l.id)) || null;
const modOf = l => MODULES[l.modIndex];

// ── Course page ─────────────────────────────────────────────────────────────
function renderCourse(root) {
  const d = done(), n = LESSONS.filter(l => d.has(l.id)).length, next = nextUp();
  const go = next ? `<a class="btn${OpsCerts.get().linux ? ' ghost' : ''}" href="#linux-${next.id}">${n ? `Continue: ${next.no} ${esc(next.title)}` : 'Start lesson 1.1'}</a>` : `<a class="btn ghost" href="#linux-${LESSONS[0].id}">Start again</a>`;
  root.innerHTML = `<div class="lx" data-track="lnx">
    <div class="thead lx-head"><div class="wrap">
      <div class="thead-row"><span class="hb-ico t-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7l4 4-4 4M11 17h8"/></svg></span>
        <div class="t-text"><p class="pg-eye">Course</p><h1>Learn Linux</h1><p>Learn the command line from zero. ${LESSONS.length} short lessons, each with a real terminal and tasks that tick themselves as you work.</p></div>
        <dl class="t-stats"><div><dt>lessons done</dt><dd>${n}/${LESSONS.length}</dd></div><div><dt>modules</dt><dd>${MODULES.length}</dd></div><div><dt>minutes in all</dt><dd>${LESSONS.reduce((m, l) => m + l.mins, 0)}</dd></div></dl></div>
      <div class="lx-sum">
        <div class="lx-prog"><div class="lx-bar" aria-hidden="true">${MODULES.map(md => { const ls = LESSONS.filter(l => l.mod === md.id); return `<span><i style="width:${ls.filter(l => d.has(l.id)).length / ls.length * 100}%"></i></span>`; }).join('')}</div>
          <p><b>${n} of ${LESSONS.length}</b> lessons done${n === LESSONS.length ? ' · course complete' : ''}</p></div>
        <div class="lx-go">${OpsCerts.get().linux ? '<a class="btn" href="#cert-linux">Your certificate</a>' : ''}${go}<button type="button" class="btn ghost" data-cheat>Cheat sheet</button></div>
      </div>
    </div></div>
    <div class="wrap lx-body">
      <ol class="lx-mods">${MODULES.map((md, i) => {
        const ls = LESSONS.filter(l => l.mod === md.id), k = ls.filter(l => d.has(l.id)).length;
        return `<li class="lx-mod${k === ls.length ? ' full' : ''}"><header><span class="lx-mn">${String(i + 1).padStart(2, '0')}</span><div><h2>${esc(md.name)}</h2><p>${esc(md.blurb)}</p></div><span class="lx-mc">${k}/${ls.length}</span></header>
          <ol class="lx-ls">${ls.map(l => { const ok = d.has(l.id), isNext = next && l.id === next.id; return `<li><a href="#linux-${l.id}" class="${ok ? 'ok' : ''}${isNext ? ' next' : ''}"><span class="no">${l.no}</span><b>${esc(l.title)}</b><span class="min">${l.mins} min</span><span class="st">${ok ? tick + '<span class="vh">done</span>' : isNext ? 'Next' : ''}</span></a></li>`; }).join('')}</ol></li>`;
      }).join('')}</ol>
      <section class="lx-cheat" id="lx-cheat" aria-labelledby="lx-cheat-h">
        <div class="tpanel-intro"><h2 id="lx-cheat-h">Cheat sheet</h2><p>Every command from the course on one page. Keep it open in a tab.</p></div>
        <div class="lx-cheat-grid">${CHEATS.map(([h, rows]) => `<div class="g-cmds"><table><caption>${esc(h)}</caption><tbody>${rows.map(([c, t]) => `<tr><td>${esc(c)}</td><td>${esc(t)}</td></tr>`).join('')}</tbody></table></div>`).join('')}</div>
      </section>
      <section class="lx-after">
        <div><p class="kick">After the course</p><h2>Now fix a real server</h2><p>The Sysadmin cases drop you on a broken machine with a ticket and nothing else: a full disk, a crashed service, a job that never ran. Everything you practised here is what you will reach for.</p></div>
        <div class="lx-after-go"><a class="btn" href="#sysadmin">Sysadmin cases</a><a class="btn ghost" href="#sysadmin-guide">Sysadmin field guide</a></div>
      </section>
    </div></div>`;
  root.querySelector('[data-cheat]').addEventListener('click', () => $('#lx-cheat').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
}

// ── Lesson ──────────────────────────────────────────────────────────────────
function openLesson(l, root) {
  const i = LESSONS.indexOf(l), prev = LESSONS[i - 1], next = LESSONS[i + 1], md = modOf(l);
  const RUN = 'ops-run:lx-' + l.id;
  const runLoad = () => { try { const v = JSON.parse(localStorage.getItem(RUN)); return v && v.v === 1 && Array.isArray(v.ev) ? v : null; } catch (e) { return null; } };
  const runSave = () => { try { localStorage.setItem(RUN, JSON.stringify(run)); } catch (e) { /* storage full or blocked */ } };
  const runClear = () => { try { localStorage.removeItem(RUN); } catch (e) { /* ignore */ } };
  let m, term, run = { v: 1, ev: [] }, replaying = false;
  const st = { done: [], shown: new Set(), complete: false };
  const showOf = t => t.show || (t.answers ? `submit ${t.answers[0]}` : '');
  const hasQ = l.tasks.some(t => t.answers);

  root.innerHTML = `<div class="wrap"><div class="case lx-lesson" data-track="lnx">
    <aside class="ticket">
      <a class="tk-back" href="#linux">← All lessons</a>
      <div class="tk-id"><span>Lesson ${l.no}</span><span>${esc(md.name)}</span><span>~${l.mins} min</span>${done().has(l.id) ? '<span class="lx-badge">Completed</span>' : ''}</div>
      <h1 class="tk-title">${esc(l.title)}</h1>
      <div class="tk-body">${l.intro.map(p => `<p>${p}</p>`).join('')}</div>
      <div class="g-cmds lx-keys"><table><caption>Commands in this lesson</caption><tbody>${l.keys.map(([c, t]) => `<tr><td>${esc(c)}</td><td>${esc(t)}</td></tr>`).join('')}</tbody></table></div>
      <h2 class="tk-h">Your turn <span id="lx-count"></span></h2>
      <button type="button" class="btn sm lx-jump" data-jump>Go to the terminal ↓</button>
      <ol class="tk-obj lx-tasks" id="lx-tasks"></ol>
      <p class="tk-how">Tasks tick themselves as you work in the terminal.${hasQ ? ' Answer questions by typing <code>submit</code> and your answer.' : ''} Stuck? <b>Show me</b> reveals a command.</p>
      <section class="tk-learned" id="lx-done" hidden><h2 class="tk-h">Lesson complete</h2><ul class="lx-recap">${l.recap.map(r => `<li>${r}</li>`).join('')}</ul>
        ${next ? `<a class="btn" href="#linux-${next.id}">Next: ${next.no} ${esc(next.title)} →</a>` : `<a class="btn" href="#cert-linux">You finished the course · get your certificate</a>`}</section>
      <nav class="lx-pn" aria-label="Lessons">${prev ? `<a href="#linux-${prev.id}"><small>Previous</small>${prev.no} ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a class="nx" href="#linux-${next.id}"><small>Next</small>${next.no} ${esc(next.title)}</a>` : ''}</nav>
      <div class="tk-actions"><button type="button" class="btn ghost sm" id="lx-reset">Reset the machine</button></div>
    </aside>
    <section class="console" aria-label="Terminal">
      <div class="con-bar"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="con-title">admin@penguin · lesson ${l.no}</span><span class="con-state" id="lx-state">learning</span></div>
      <div class="con-body" id="lx-body"></div>
    </section>
  </div></div>`;

  const list = root.querySelector('#lx-tasks');
  const render = () => {
    list.innerHTML = l.tasks.map((t, k) => {
      const ok = st.done[k], cmd = showOf(t);
      const help = ok || !cmd ? '' : st.shown.has(k) ? `<span class="lx-ans"><code>${esc(cmd)}</code><button type="button" class="lx-type" data-type="${k}">Type it</button></span>` : `<button type="button" class="lx-show" data-show="${k}">Show me</button>`;
      return `<li class="${ok ? 'done' : ''}${t.answers ? ' q' : ''}"><span class="tk-box" aria-hidden="true"></span><span>${t.answers ? '<em>Question</em> ' : ''}${t.text}${help}</span><span class="vh">${ok ? '(done)' : '(to do)'}</span></li>`;
    }).join('');
    const n = st.done.filter(Boolean).length;
    root.querySelector('#lx-count').textContent = `${n}/${l.tasks.length}`;
    const s = root.querySelector('#lx-state'); s.textContent = n === l.tasks.length ? 'complete' : `${n}/${l.tasks.length} done`; s.className = 'con-state' + (n === l.tasks.length ? ' ok' : '');
    if (n === l.tasks.length && !st.complete) finish();
  };
  const finish = () => {
    st.complete = true;
    root.querySelector('#lx-done').hidden = false;
    if (replaying) return;
    runClear();
    term?.printHTML(`<b>✔ Lesson ${l.no} complete.</b>${next ? ` Next up: <a class="t-link" href="#linux-${next.id}">${next.no} ${esc(next.title)}</a>` : ' That was the last lesson: you finished the course.'}`, 't-ok');
    if (!done().has(l.id)) {
      OpsLinux.add(l.id); emit(l.id);
      const ls = LESSONS.filter(x => x.mod === l.mod);
      if (ls.every(x => done().has(x.id))) window.OpsShell?.toast(`Module ${l.modIndex + 1} complete · ${md.name}`, next ? `${LESSONS.filter(x => done().has(x.id)).length} of ${LESSONS.length} lessons done. Module ${l.modIndex + 2} is next.` : 'You finished every Linux lesson.', { tag: 'DONE', link: ['#linux', 'See the course'], ms: 8000 });
    }
    // Bring the debrief into view inside the side panel only; never pull the page away from the terminal.
    setTimeout(() => { const t = root.querySelector('.ticket'), d = root.querySelector('#lx-done'); if (t && d && t.scrollHeight > t.clientHeight + 4) t.scrollTo({ top: d.offsetTop - t.offsetTop - 12, behavior: 'smooth' }); }, 60);
  };
  const check = s => { l.tasks.forEach((t, k) => { if (!st.done[k] && t.check) { try { if (t.check(s)) st.done[k] = true; } catch (e) { console.error(e); } } }); };
  const lab = (name, args = []) => {
    if (name === 'objectives') return l.tasks.map((t, k) => `[${st.done[k] ? 'x' : ' '}] ${t.answers ? 'Question: ' : ''}${plain(t.text)}`).join('\n') + '\n';
    if (name === 'hint') { const k = l.tasks.findIndex((t, j) => !st.done[j] && !st.shown.has(j) && showOf(t)); if (k < 0) return 'Every hint is already showing in the task list.\n'; st.shown.add(k); render(); return `Task ${k + 1}: try  ${showOf(l.tasks[k])}\n`; }
    if (name === 'reset') { setTimeout(() => boot(), 0); return ''; }
    if (name === 'submit') {
      const a = norm(args.join(' '));
      if (!a) return 'Usage: submit ANSWER   (for example: submit 4242)\n';
      const qs = l.tasks.map((t, k) => ({ t, k })).filter(x => x.t.answers);
      if (!qs.length) return 'This lesson has no questions: every task is checked automatically.\n';
      const hit = qs.find(x => !st.done[x.k] && x.t.answers.some(y => norm(y) === a));
      if (hit) { st.done[hit.k] = true; return `Correct: ${args.join(' ')}\n`; }
      if (qs.some(x => st.done[x.k] && x.t.answers.some(y => norm(y) === a))) return 'Already answered.\n';
      const w = qs.map(x => x.t.wrong && Object.entries(x.t.wrong).find(([kk]) => norm(kk) === a)).find(Boolean);
      if (w) return w[1] + '\n';
      const open = qs.filter(x => !st.done[x.k]);
      return open.length ? `“${args.join(' ')}” is not the answer to an open question. Still open:\n${open.map(x => '  · ' + plain(x.t.text)).join('\n')}\n` : 'Every question is already answered.\n';
    }
  };
  const help = `Commands you can use here:

  Move       pwd ls cd tree
  Files      touch mkdir rmdir cp mv rm ln cat less head tail wc nano
  Text       grep sort uniq cut awk sed echo
  Users      whoami id groups sudo chmod chown useradd usermod userdel groupadd
  Processes  ps top kill pkill systemctl journalctl
  System     df du find ip ping nslookup ss crontab apt tar gzip zcat
  Shell      alias export env source history man type test [ ] bash
             if …; then …; fi    for x in …; do …; done    $VAR $(cmd) $?
  Lesson     tasks        show this lesson's tasks
             hint         reveal the next task's command
             submit X     answer a question
             reset        start the lesson's machine again
             clear        clear the screen

Pipes (|), redirects (>, >>, 2>/dev/null), && and ; work. Tab completes, ↑ recalls history.
`;
  const boot = resume => {
    const saved = resume === true ? runLoad() : null;
    if (!saved) runClear();
    run = { v: 1, ev: [] };
    st.done = l.tasks.map(() => false); st.complete = false;
    root.querySelector('#lx-done').hidden = true;
    m = new Machine({ hostname: 'penguin' });
    home(m); l.setup?.(m);
    if (!m.node('/etc/passwd')) m.write('/etc/passwd', m.passwd());
    m.helpText = help;
    m.cmds = { tasks: () => R(lab('objectives')) };
    const body = root.querySelector('#lx-body');
    term = new Terminal(body, m, {
      lab,
      after: (line, r) => {
        if (line !== '(editor)' && !replaying) { run.ev.push(['c', line]); if (run.ev.length <= 400) runSave(); }
        check({ m, line: line === '(editor)' ? '' : line, out: r?.out || '', err: r?.err || '' });
        render();
      },
    });
    term.print(`Linux penguin 6.1.0-27-amd64 #1 SMP PREEMPT_DYNAMIC Debian 6.1.115-1 x86_64\nLast login: Mon Nov 30 03:02:11 2026 from 10.0.5.99`);
    term.printHTML(`<b>Lesson ${l.no} · ${esc(l.title)}</b>. Work through the tasks on the left. Type <code>tasks</code> to list them here, <code>hint</code> if you are stuck.`, 't-note');
    const ui = m.ui.edit;
    const recordEdit = o => ui({ ...o, save: t => { const msg = o.save(t); if (!replaying) { run.ev.push(['s', t]); runSave(); } return msg; } });
    m.ui.edit = recordEdit;
    if (saved?.ev.length) {
      replaying = true; let pending = null;
      m.ui.edit = o => { pending = o; };
      for (const [k, x] of saved.ev) {
        if (k === 'c') { pending = null; term.exec(x); }
        else if (k === 's' && pending) { term.print(pending.save(x), 't-dim'); pending = null; check({ m, line: '', out: '', err: '' }); render(); }
        run.ev.push([k, x]);
      }
      m.ui.edit = recordEdit; replaying = false;
      const n = saved.ev.filter(e => e[0] === 'c').length;
      term.printHTML(`<b>Resumed where you left off</b>: ${n} command${n === 1 ? '' : 's'} replayed. <button type="button" class="t-link" data-restart>Start over</button>`, 't-note');
      body.querySelector('[data-restart]')?.addEventListener('click', () => boot());
      if (pending) recordEdit(pending);
      if (st.complete) { st.complete = false; render(); }
    }
    render();
    setTimeout(() => body.querySelector('.t-in')?.focus({ preventScroll: true }), 50);
  };
  list.addEventListener('click', e => {
    const s = e.target.closest('[data-show]'), t = e.target.closest('[data-type]');
    if (s) { st.shown.add(+s.dataset.show); render(); list.querySelector(`[data-type="${s.dataset.show}"]`)?.focus(); }
    if (t) { const inp = root.querySelector('.t-in'); if (inp && !inp.disabled) { inp.value = showOf(l.tasks[+t.dataset.type]); inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } }
  });
  root.querySelector('#lx-reset').addEventListener('click', () => boot());
  root.querySelector('[data-jump]').addEventListener('click', () => { root.querySelector('.console').scrollIntoView({ block: 'start' }); root.querySelector('.t-in')?.focus({ preventScroll: true }); });
  boot(true);
}

// ── Home page banner ────────────────────────────────────────────────────────
function promo(el) {
  if (!el) return;
  const n = LESSONS.filter(l => done().has(l.id)).length, next = nextUp();
  el.innerHTML = `<a class="lx-promo" data-track="lnx" href="#linux${next && n ? '-' + next.id : ''}">
    <div class="lx-pt">${flap('LINUX', 'acc')}<div><h2>${n ? (next ? 'Keep learning Linux' : 'Linux course complete') : 'New to the command line? Start here.'}</h2>
      <p>${n ? (next ? `${n} of ${LESSONS.length} lessons done. Next: <b>${next.no} ${esc(next.title)}</b>.` : `All ${LESSONS.length} lessons done. The cheat sheet is always there.`) : `${LESSONS.length} short lessons take you from your first <code>ls</code> to services, logs and cron, each in a real terminal.`}</p></div></div>
    <div class="lx-pm"><span class="lx-bar" aria-hidden="true">${MODULES.map(md => { const ls = LESSONS.filter(l => l.mod === md.id); return `<span><i style="width:${ls.filter(l => done().has(l.id)).length / ls.length * 100}%"></i></span>`; }).join('')}</span><span class="btn">${n ? (next ? 'Continue' : 'Open the course') : 'Start lesson 1'}</span></div>
  </a>`;
}

function render(root, id) {
  const l = id && LESSONS.find(x => x.id === id);
  if (l) openLesson(l, root); else renderCourse(root);
  return l ? `${l.title} · Learn Linux` : 'Learn Linux';
}
window.OpsLinuxCourse = { render, promo, LESSONS, MODULES, count: () => LESSONS.filter(l => done().has(l.id)).length };
})();
