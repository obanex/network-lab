// Ops Lab certificates: earned by finishing the Linux or photography course, by solving every case in a track,
// and (the Ops Lab certificate) by doing all of it. The date each was earned is kept with your
// progress; the name printed on it stays on this device. Certificates are drawn on a canvas and can be
// saved as PNG or as a one-page A4 PDF built here in the browser.
(() => {
const { CASES } = OpsCases;
const LESSONS = OpsLinuxData.LESSONS, MODULES = OpsLinuxData.MODULES;
const PH = OpsPhotoData.LESSONS, PH_MODULES = OpsPhotoData.MODULES;
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NAME_KEY = 'ops-cert-name';
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } } };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = iso => { const [y, m, d] = String(iso).split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
const shortDate = iso => { const [y, m, d] = String(iso).split('-').map(Number); return `${d} ${MONTHS[m - 1].slice(0, 3)} ${y}`; };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// ── What each certificate asks for ──────────────────────────────────────────
const solved = () => new Set(OpsProgress.get()), lessons = () => OpsLinux.get(), photos = () => OpsPhoto.get();
const trackCases = t => CASES.filter(c => c.track === t);
const starsIn = list => { const sc = OpsScores.get(); return list.reduce((n, c) => n + (sc[c.id]?.stars || 0), 0); };
const track = (id, code, name, colour, desc) => ({
  id, code, colour, title: name, kicker: 'Incident track', verb: 'has resolved every incident in the',
  desc, need: `Solve all ${trackCases(id).length} ${name} cases.`,
  progress: () => { const s = solved(), cs = trackCases(id); return { have: cs.filter(c => s.has(c.id)).length, of: cs.length, unit: 'cases' }; },
  stats: () => { const cs = trackCases(id); return [[`${cs.length}/${cs.length}`, 'Cases solved'], [`${starsIn(cs)}/${cs.length * 3}`, 'Stars']]; },
  todo: () => { const s = solved(); return trackCases(id).filter(c => !s.has(c.id)).map(c => [`#case-${c.id}`, c.title]); },
});
const CERTS = [
  { id: 'linux', code: 'LNX', colour: '#6a3fc4', title: 'Linux Command Line', kicker: 'Course', verb: 'has completed the course',
    desc: `${LESSONS.length} hands-on lessons in a live terminal: files and permissions, processes and services, networking, packages, archives and shell scripting.`,
    need: `Finish all ${LESSONS.length} Linux lessons.`,
    progress: () => ({ have: LESSONS.filter(l => lessons().has(l.id)).length, of: LESSONS.length, unit: 'lessons' }),
    stats: () => [[`${LESSONS.length}/${LESSONS.length}`, 'Lessons'], [String(MODULES.length), 'Modules']],
    todo: () => LESSONS.filter(l => !lessons().has(l.id)).map(l => [`#linux-${l.id}`, `${l.no} ${l.title}`]) },
  track('it', 'IT', 'IT Support', '#0b8073', 'Account lockouts, print queues, onboarding and offboarding, mailboxes, BitLocker recovery, lost-phone MFA and a compromised account, handled on simulated systems.'),
  track('sys', 'SYS', 'Sysadmin', '#b35f00', 'Full disks, failed services, permissions, runaway jobs, expired certificates, out-of-memory crashes, silent backup failures, cron and inode exhaustion.'),
  track('net', 'NET', 'Network', '#2463d6', 'Missing routes and dead DNS, firewalls, duplex mismatches, DNS zones, IP conflicts, time sync, VLANs, tunnel MTU and ISP failover.'),
  track('sec', 'SEC', 'Security', '#c92f47', 'Brute force, break-ins, leaked secrets, SQL injection, phishing, privilege escalation, ransomware, exposed services, web shells and rogue accounts.'),
  { id: 'photo', code: 'PHO', colour: '#a3317a', title: 'Photography Fundamentals', kicker: 'Course', verb: 'has completed the course',
    desc: `${PH.length} hands-on lessons on a simulated camera: exposure, aperture, shutter speed, ISO, focal length, focus, white balance, composition and the histogram.`,
    need: `Finish all ${PH.length} photography lessons.`,
    progress: () => ({ have: PH.filter(l => photos().has(l.id)).length, of: PH.length, unit: 'lessons' }),
    stats: () => [[`${PH.length}/${PH.length}`, 'Lessons'], [String(PH_MODULES.length), 'Modules']],
    todo: () => PH.filter(l => !photos().has(l.id)).map(l => [`#photo-${l.id}`, `${l.no} ${l.title}`]) },
  { id: 'master', code: 'OPS', colour: '#a8741a', title: 'Ops Lab', kicker: 'The full programme', verb: 'has completed the full programme',
    desc: `All ${CASES.length} incidents across IT Support, Sysadmin, Network and Security, and all ${LESSONS.length} lessons of the Linux command line course.`,
    need: `Solve all ${CASES.length} cases and finish the Linux course.`,
    progress: () => { const s = solved(); return { have: CASES.filter(c => s.has(c.id)).length + LESSONS.filter(l => lessons().has(l.id)).length, of: CASES.length + LESSONS.length, unit: 'cases and lessons' }; },
    stats: () => [[`${CASES.length}/${CASES.length}`, 'Cases solved'], [`${LESSONS.length}/${LESSONS.length}`, 'Lessons'], [`${starsIn(CASES)}/${CASES.length * 3}`, 'Stars']],
    todo: () => { const s = solved(); return [...CASES.filter(c => !s.has(c.id)).map(c => [`#case-${c.id}`, c.title]), ...LESSONS.filter(l => !lessons().has(l.id)).map(l => [`#linux-${l.id}`, `Lesson ${l.no} ${l.title}`])]; } },
];
const byId = id => CERTS.find(c => c.id === id);
const eligible = c => { const p = c.progress(); return p.have >= p.of; };

// Award any certificate that is now earned. Progress that arrives from elsewhere is awarded quietly.
function check(quiet) {
  const have = OpsCerts.get(), fresh = CERTS.filter(c => !have[c.id] && eligible(c));
  if (!fresh.length) return;
  const d = today(); fresh.forEach(c => OpsCerts.grant(c.id, d));
  window.dispatchEvent(new CustomEvent('ops-certs', { detail: { source: 'local' } }));
  if (!quiet) for (const c of fresh) window.OpsShell?.toast(`Certificate earned · ${c.title}`, 'Add your name and download it.', { tag: 'CERTIFIED', link: [`#cert-${c.id}`, 'View certificate'], ms: 14000 });
}

// A short ID from the certificate, the name and the date, so the same certificate always shows the same ID.
const certId = (c, name, date) => { let h = 2166136261; for (const ch of `${c.id}|${name.trim().toLowerCase()}|${date}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; const A = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; let s = ''; for (let i = 0; i < 6; i++) { s += A[h % 32]; h = (Math.floor(h / 32) ^ Math.imul(i + 7, 2654435761)) >>> 0; } return `OL-${c.code}-${s}`; };

// ── Drawing ─────────────────────────────────────────────────────────────────
const W = 2000, H = 1414; // A4 landscape proportions
const F = { disp: '"Big Shoulders Display", "Arial Narrow", sans-serif', body: '"Instrument Sans", "Segoe UI", system-ui, sans-serif', mono: '"IBM Plex Mono", ui-monospace, Menlo, monospace' };
let fontsReady = null;
const loadFonts = () => fontsReady ??= Promise.all(['900 120px', '800 64px'].map(f => document.fonts?.load(`${f} "Big Shoulders Display"`)).concat(['400 30px', '600 30px', '700 100px'].map(f => document.fonts?.load(`${f} "Instrument Sans"`)), ['500 24px', '600 28px'].map(f => document.fonts?.load(`${f} "IBM Plex Mono"`)))).catch(() => {});
const setFont = (ctx, weight, size, fam) => { ctx.font = `${weight} ${size}px ${fam}`; };
const fitSize = (ctx, text, weight, size, fam, maxW, min = 28) => { let s = size; for (; s > min; s -= 2) { setFont(ctx, weight, s, fam); if (ctx.measureText(text).width <= maxW) break; } setFont(ctx, weight, s, fam); return s; };
const spaced = (ctx, text, x, y, gap, align = 'center') => {
  const chars = [...text], widths = chars.map(ch => ctx.measureText(ch).width), w = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x; ctx.textAlign = 'left';
  chars.forEach((ch, i) => { ctx.fillText(ch, cx, y); cx += widths[i] + gap; });
};
const wrapLines = (ctx, text, maxW) => { const out = []; let line = ''; for (const word of text.split(' ')) { const t = line ? line + ' ' + word : word; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = word; } else line = t; } if (line) out.push(line); return out; };
const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };

function draw(canvas, c, name, date) {
  const ctx = canvas.getContext('2d'), ink = '#16191c', ink2 = '#4a4f55', ink3 = '#80858b', acc = c.colour;
  ctx.textBaseline = 'alphabetic';
  // Paper and frame
  ctx.fillStyle = '#fffdf8'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 1300); g.addColorStop(0, '#fffdf800'); g.addColorStop(1, '#f1ead955'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#d9d2c0'; ctx.lineWidth = 2; ctx.strokeRect(56, 56, W - 112, H - 112);
  ctx.strokeStyle = acc; ctx.lineWidth = 6; ctx.strokeRect(80, 80, W - 160, H - 160);
  ctx.fillStyle = acc; ctx.fillRect(80, 80, W - 160, 18);
  for (const [x, y, sx, sy] of [[80, 80, 1, 1], [W - 80, 80, -1, 1], [80, H - 80, 1, -1], [W - 80, H - 80, -1, -1]]) { ctx.fillStyle = acc; ctx.fillRect(x + sx * 22 - (sx < 0 ? 70 : 0), y + sy * 40 - (sy < 0 ? 8 : 0), 70, 8); ctx.fillRect(x + sx * 22 - (sx < 0 ? 8 : 0), y + sy * 40 - (sy < 0 ? 70 : 0), 8, 70); }
  // Franex Solutions mark, top left
  const sx = 150, sy = 150, k = 72 / 64;
  ctx.lineCap = 'butt'; ctx.lineWidth = 12 * k;
  ctx.strokeStyle = '#0B0B0C'; ctx.beginPath(); ctx.moveTo(sx + 10 * k, sy + 10 * k); ctx.lineTo(sx + 54 * k, sy + 54 * k); ctx.stroke();
  ctx.strokeStyle = '#C2410C'; ctx.beginPath(); ctx.moveTo(sx + 54 * k, sy + 10 * k); ctx.lineTo(sx + 39 * k, sy + 25 * k); ctx.moveTo(sx + 25 * k, sy + 39 * k); ctx.lineTo(sx + 10 * k, sy + 54 * k); ctx.stroke();
  setFont(ctx, 700, 40, F.body); ctx.fillStyle = '#0B0B0C'; ctx.textAlign = 'left'; ctx.fillText('FRANEX', sx + 92, sy + 50);
  const fw = ctx.measureText('FRANEX').width; setFont(ctx, 400, 40, F.body); ctx.fillStyle = ink3; ctx.fillText('SOLUTIONS', sx + 92 + fw + 12, sy + 50);
  // OPS LAB split-flap tiles, top right
  const word = 'OPS LAB', tw = 42, th = 60, gap = 6, total = [...word].length * (tw + gap) - gap; let tx = W - 150 - total;
  setFont(ctx, 600, 34, F.mono);
  for (const ch of word) {
    if (ch !== ' ') { rr(ctx, tx, 148, tw, th, 7); ctx.fillStyle = '#1d2125'; ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = '#16191c'; ctx.fillRect(tx, 148 + th / 2, tw, th / 2); ctx.restore(); ctx.fillStyle = '#f3efe4'; ctx.textAlign = 'center'; ctx.fillText(ch, tx + tw / 2, 148 + th / 2 + 12); ctx.fillStyle = '#000000a6'; ctx.fillRect(tx, 148 + th / 2, tw, 2); }
    tx += tw + gap;
  }
  // Heading
  const cx = W / 2;
  ctx.fillStyle = acc; setFont(ctx, 600, 30, F.mono); spaced(ctx, 'CERTIFICATE OF COMPLETION', cx, 320, 9);
  ctx.fillStyle = ink2; setFont(ctx, 400, 36, F.body); ctx.textAlign = 'center'; ctx.fillText('This certifies that', cx, 405);
  // Name
  const shown = name.trim() || 'Your name';
  ctx.fillStyle = name.trim() ? ink : '#c9c3b6'; fitSize(ctx, shown, 700, 108, F.body, 1300); ctx.textAlign = 'center'; ctx.fillText(shown, cx, 535);
  ctx.strokeStyle = '#cfc7b4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 560, 575); ctx.lineTo(cx + 560, 575); ctx.stroke();
  // What they completed
  ctx.fillStyle = ink2; setFont(ctx, 400, 36, F.body); ctx.fillText(c.verb, cx, 650);
  ctx.fillStyle = acc; const ts = fitSize(ctx, c.title.toUpperCase(), 900, 150, F.disp, 1500); ctx.fillText(c.title.toUpperCase(), cx, 650 + 26 + ts * 0.86);
  const after = 650 + 26 + ts * 0.86;
  ctx.fillStyle = ink3; setFont(ctx, 500, 24, F.mono); spaced(ctx, c.kicker.toUpperCase(), cx, after + 50, 6);
  ctx.fillStyle = ink2; setFont(ctx, 400, 30, F.body); ctx.textAlign = 'center';
  wrapLines(ctx, c.desc, 1240).slice(0, 2).forEach((l, i) => ctx.fillText(l, cx, after + 106 + i * 44));
  // Stats
  // Four columns sit a little left and closer together so the last one clears the seal.
  const stats = [...c.stats(), [shortDate(date), 'Completed']], colW = stats.length > 3 ? 280 : 330, mid = stats.length > 3 ? cx - 50 : cx, sx0 = mid - (stats.length * colW) / 2 + colW / 2, sy0 = 1085;
  stats.forEach(([v, label], i) => {
    const x = sx0 + i * colW;
    if (i) { ctx.strokeStyle = '#e2dccd'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - colW / 2, sy0 - 66); ctx.lineTo(x - colW / 2, sy0 + 36); ctx.stroke(); }
    ctx.fillStyle = ink; fitSize(ctx, v, 800, 64, F.disp, colW - 30); ctx.textAlign = 'center'; ctx.fillText(v, x, sy0);
    ctx.fillStyle = ink3; setFont(ctx, 500, 21, F.mono); spaced(ctx, label.toUpperCase(), x, sy0 + 36, 4);
  });
  // Seal, bottom right
  const qx = W - 290, qy = H - 300;
  ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(qx, qy, 104, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(qx, qy, 88, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff'; setFont(ctx, 900, c.code.length > 2 ? 62 : 72, F.disp); ctx.textAlign = 'center'; ctx.fillText(c.code, qx, qy + 20);
  setFont(ctx, 600, 15, F.mono); spaced(ctx, 'OPS LAB', qx, qy - 44, 2); ctx.textAlign = 'center'; setFont(ctx, 400, 26, F.body); ctx.fillText('★ ★ ★', qx, qy + 62);
  // Footer: ID and issuer
  ctx.textAlign = 'left'; ctx.fillStyle = ink3; setFont(ctx, 500, 20, F.mono); spaced(ctx, 'CERTIFICATE ID', 190, H - 250, 4, 'left');
  ctx.fillStyle = ink; setFont(ctx, 600, 30, F.mono); ctx.fillText(certId(c, name, date), 190, H - 208);
  ctx.fillStyle = ink3; setFont(ctx, 400, 24, F.body); ctx.fillText(`Issued ${longDate(date)} by Franex Solutions · Ops Lab, hands-on IT operations training`, 190, H - 166);
}

// A one-page A4 landscape PDF around a JPEG of the canvas.
async function pdfBlob(canvas) {
  const jpg = new Uint8Array(await (await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.93))).arrayBuffer());
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const push = b => { const u = typeof b === 'string' ? enc.encode(b) : b; parts.push(u); len += u.length; };
  const obj = (n, ...body) => { offs[n] = len; push(`${n} 0 obj\n`); body.forEach(push); push('\nendobj\n'); };
  const PW = 842, PH = 595, draw = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
  push('%PDF-1.4\n'); push(new Uint8Array([37, 226, 227, 207, 211, 10]));
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  obj(4, `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, '\nendstream');
  obj(5, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
  obj(6, '<< /Title (Ops Lab certificate) /Producer (Ops Lab by Franex Solutions) >>');
  const xref = len;
  push(`xref\n0 7\n0000000000 65535 f \n${offs.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

// Inside Claude the page saves through the downloads capability; elsewhere through a normal link.
const inClaude = () => typeof window.claude?.use === 'function';
async function saveFile(blob, filename) {
  if (inClaude()) {
    const dl = await window.claude.use('downloads');
    if (!dl) throw { code: 'unavailable' };
    return dl.save({ filename, data: blob });
  }
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { status: 'saved' };
}

// ── Pages ───────────────────────────────────────────────────────────────────
const bar = p => `<span class="cert-bar" aria-hidden="true"><i style="width:${p.of ? Math.min(100, p.have / p.of * 100) : 0}%"></i></span>`;
function cardsHTML() {
  const have = OpsCerts.get();
  return CERTS.map(c => {
    const p = c.progress(), got = have[c.id];
    return `<li class="cert-card${got ? ' got' : ''}${c.id === 'master' ? ' master' : ''}" style="--cc:${c.colour}">
      <span class="cert-k">${esc(c.kicker)}</span><b class="cert-t">${esc(c.title)}</b>
      <span class="cert-need">${got ? `Earned ${longDate(got)}` : esc(c.need)}</span>
      ${got ? '' : `<span class="cert-p">${bar(p)}<span>${p.have}/${p.of} ${p.unit}</span></span>`}
      <a class="btn sm${got ? '' : ' ghost'}" href="#cert-${c.id}">${got ? 'View certificate' : 'See what’s left'}</a></li>`;
  }).join('');
}
function renderHome() {
  const grid = $('#cert-grid'); if (!grid) return;
  const n = Object.keys(OpsCerts.get()).length;
  $('#cert-count').textContent = `${n} of ${CERTS.length} earned`;
  grid.innerHTML = cardsHTML();
}

let current = null;
function render(root, id) {
  const c = id && byId(id);
  if (!c) {
    current = null;
    root.innerHTML = `<div class="wrap cert-page"><a class="tk-back" href="#home">← Home</a>
      <header class="cert-head"><p class="kick">Certificates</p><h1>Certificates</h1><p>Finish the Linux course, or every case in a track, to earn a certificate with your name on it. Do all of it for the Ops Lab certificate.</p></header>
      <ul class="cert-grid">${cardsHTML()}</ul></div>`;
    return 'Certificates';
  }
  current = c.id;
  const got = OpsCerts.get()[c.id];
  if (!got) {
    const p = c.progress(), todo = c.todo();
    root.innerHTML = `<div class="wrap cert-page" style="--cc:${c.colour}"><a class="tk-back" href="#certificates">← All certificates</a>
      <header class="cert-head"><p class="kick">${esc(c.kicker)} · not earned yet</p><h1>${esc(c.title)}</h1><p>${esc(c.need)} ${esc(c.desc)}</p></header>
      <div class="cert-locked"><p class="cert-p big">${bar(p)}<span><b>${p.have}</b> of ${p.of} ${p.unit}</span></p>
      <h2>Still to do</h2><ul class="cert-todo">${todo.slice(0, 50).map(([href, t]) => `<li><a href="${href}">${esc(t)}</a></li>`).join('')}</ul>
      ${todo.length > 50 ? `<p class="cert-more">…and ${todo.length - 50} more.</p>` : ''}</div></div>`;
    return `${c.title} certificate`;
  }
  const name = store.get(NAME_KEY) || window.OpsProfile?.get().name || '';
  root.innerHTML = `<div class="wrap cert-page" style="--cc:${c.colour}"><a class="tk-back" href="#certificates">← All certificates</a>
    <header class="cert-head"><p class="kick">Certificate · earned ${longDate(got)}</p><h1>${esc(c.title)}</h1></header>
    <div class="cert-tools">
      <div class="cert-field"><label for="cert-name">Name on the certificate</label><input id="cert-name" maxlength="48" autocomplete="name" spellcheck="false" placeholder="Your full name" value="${esc(name)}"></div>
      <div class="cert-btns"><button type="button" class="btn" data-dl="pdf">Download PDF</button><button type="button" class="btn ghost" data-dl="png">Download PNG</button>${inClaude() ? '' : '<button type="button" class="btn ghost" data-print>Print</button>'}</div>
      <p class="cert-msg" id="cert-msg" role="status"></p>
    </div>
    <div class="cert-frame"><canvas id="cert-canvas" width="${W}" height="${H}" role="img"></canvas></div>
    <p class="cert-note">Your name stays on this device. The certificate ID changes with the name, so add it before you share the certificate.</p></div>`;
  const canvas = $('#cert-canvas', root), input = $('#cert-name', root), msg = $('#cert-msg', root);
  const paint = () => {
    const nm = input.value.replace(/\s+/g, ' ');
    draw(canvas, c, nm, got);
    canvas.setAttribute('aria-label', `Certificate of completion: ${nm.trim() || 'your name'} ${c.verb} ${c.title}, ${longDate(got)}. Certificate ID ${certId(c, nm, got)}.`);
    root.querySelectorAll('[data-dl],[data-print]').forEach(b => { b.disabled = !nm.trim(); });
    if (!nm.trim()) msg.textContent = 'Type your name to download it.'; else if (/Type your name/.test(msg.textContent)) msg.textContent = '';
  };
  draw(canvas, c, name, got); loadFonts().then(paint); paint();
  let t; input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { store.set(NAME_KEY, input.value.trim()); paint(); }, 120); });
  root.querySelector('.cert-btns').addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.print !== undefined) { window.print(); return; }
    const kind = b.dataset.dl, file = `ops-lab-${c.id}-certificate.${kind}`;
    msg.textContent = 'Preparing…';
    try {
      const blob = kind === 'pdf' ? await pdfBlob(canvas) : await new Promise(r => canvas.toBlob(r, 'image/png'));
      const r = await saveFile(blob, file);
      msg.textContent = r?.status === 'delivered' ? '' : `Saved ${file}.`;
    } catch (err) {
      const code = err?.code;
      msg.textContent = code === 'declined' ? 'Download cancelled.' : code === 'rate_limited' ? 'A download prompt is already open. Try again in a moment.' : code === 'host_unavailable' ? 'This app can’t save files. Open the page in a browser to download it.' : 'Downloads aren’t available here. Try the page in a browser.';
    }
  });
  return `${c.title} certificate`;
}

window.OpsCertsUI = { CERTS, check, render, renderHome, eligible, draw, pdfBlob, certId };
check(true);
// New progress here can earn a certificate (with a toast); progress synced from elsewhere earns it quietly.
const refresh = () => { renderHome(); if (current && !$('#v-cert')?.hidden) render($('#cert-root'), current); };
window.addEventListener('ops-solved', () => { setTimeout(() => { check(false); refresh(); }, 0); });
window.addEventListener('ops-linux', e => { check(e.detail?.source !== 'local'); refresh(); });
window.addEventListener('ops-photo', e => { check(e.detail?.source !== 'local'); refresh(); });
window.addEventListener('ops-progress', e => { check(e.detail?.source !== 'local'); refresh(); });
window.addEventListener('ops-certs', e => { if (e.detail?.source !== 'local') refresh(); });
})();
