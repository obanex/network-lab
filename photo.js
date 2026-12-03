// Ops Lab · Learn Photography: the simulated camera, the course page (#photo) and the lesson screen (#photo-ID).
// The camera draws each scene layer at its distance, then applies depth of field, motion blur, camera shake,
// exposure, white balance and ISO noise from the settings. Lesson tasks are checked against each photo you take.
(() => {
const D = OpsPhotoData;
const { MODULES, LESSONS, SCENES, REF, AP, SHUT, ISO, FL, WB, CW, CH, SW, SCH } = D;
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tick = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const camIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
const done = () => OpsPhoto.get();
const emit = (id, source = 'local') => window.dispatchEvent(new CustomEvent('ops-photo', { detail: { source, id } }));
const nextUp = () => LESSONS.find(l => !done().has(l.id)) || null;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// Layers are drawn with a margin round the frame, so blur near the edges pulls in picture rather than black.
const M = 48, PW = CW + 2 * M, PH = CH + 2 * M;

// Can this browser blur a canvas drawing? If not, blur by shrinking and enlarging instead.
const FILTER_OK = (() => { try { const c = mk(1, 1).getContext('2d'); c.filter = 'blur(2px)'; return c.filter === 'blur(2px)'; } catch (e) { return false; } })();
function blurInto(dst, src, px) {
  if (px < 0.6) { dst.drawImage(src, 0, 0); return; }
  if (FILTER_OK) { dst.filter = `blur(${(px / 2.3).toFixed(2)}px)`; dst.drawImage(src, 0, 0); dst.filter = 'none'; return; }
  const k = Math.max(1, px / 2), w = Math.max(1, Math.round(PW / k)), h = Math.max(1, Math.round(PH / k)), t = mk(w, h), tc = t.getContext('2d');
  tc.imageSmoothingQuality = 'high'; tc.drawImage(src, 0, 0, w, h); dst.imageSmoothingQuality = 'high'; dst.drawImage(t, 0, 0, PW, PH);
}
// Average several shifted copies: motion blur (and camera shake) along a direction.
function smear(src, len, [dx, dy]) {
  if (len < 0.6) return src;
  const out = mk(PW, PH), c = out.getContext('2d'), n = Math.min(40, Math.max(2, Math.ceil(len / 1.2)));
  c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 / n;
  for (let i = 0; i < n; i++) { const o = (i / (n - 1) - 0.5) * len; c.drawImage(src, o * dx, o * dy); }
  return out;
}
const NOISE = (() => { let n = null; return () => { if (n) return n; n = mk(320, 214); const c = n.getContext('2d'), d = c.createImageData(320, 214); for (let i = 0; i < d.data.length; i += 4) { const g = Math.random() * 255; d.data[i] = g + (Math.random() - 0.5) * 60; d.data[i + 1] = g; d.data[i + 2] = g + (Math.random() - 0.5) * 60; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); return n; }; })();

// ── The camera ──────────────────────────────────────────────────────────────
function Camera(host, lesson, onShot) {
  const sc = SCENES[lesson.scene], lock = new Set(lesson.lock || []);
  const layerDist = id => sc.layers.find(L => L.id === id)?.dist ?? sc.layers[sc.layers.length - 1].dist;
  const init = () => { const s = { cx: sc.view.cx, cy: sc.view.cy, grid: false, ...lesson.start }; s.focusId = s.focus; s.focus = layerDist(s.focus); return s; };
  let s = init();
  const DIALS = [['N', 'Aperture', AP, D.apLabel], ['t', 'Shutter', SHUT, D.shLabel], ['iso', 'ISO', ISO, v => String(v)], ['f', 'Focal length', FL, v => `${v} mm`]];
  host.innerHTML = `
    <div class="con-bar"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="con-title">${esc(sc.name)}</span><span class="con-state" data-state>ready</span></div>
    <div class="cam-view" data-view tabindex="0" role="img" aria-label="Viewfinder: ${esc(sc.name)}. Click to focus, drag or use the arrow keys to aim, Space to take a photo.">
      <canvas data-c="main" width="${CW}" height="${CH}"></canvas><canvas data-c="over" width="${CW}" height="${CH}"></canvas><div class="cam-flash" data-flash></div>
    </div>
    <div class="cam-hud">
      <div class="cam-meter" aria-live="polite"><div class="cam-scale" aria-hidden="true">${[-3, -2, -1, 0, 1, 2, 3].map(n => `<span>${n > 0 ? '+' + n : n === 0 ? '0' : '−' + -n}</span>`).join('')}<i data-needle></i></div><p data-meter></p></div>
      <canvas class="cam-hist" data-hist width="200" height="64" role="img" aria-label="Histogram"></canvas>
      <p class="cam-read" data-read></p>
    </div>
    <div class="cam-ctrls">
      ${DIALS.map(([k, label]) => `<div class="cam-dial${lock.has(k) ? ' locked' : ''}" data-dial="${k}"><span class="cam-lab">${label}${lock.has(k) ? ' <small>fixed</small>' : ''}</span><div class="cam-step"><button type="button" data-step="${k}" data-d="-1" aria-label="${label} down"${lock.has(k) ? ' disabled' : ''}>−</button><output data-val="${k}"></output><button type="button" data-step="${k}" data-d="1" aria-label="${label} up"${lock.has(k) ? ' disabled' : ''}>+</button></div></div>`).join('')}
      <div class="cam-dial${lock.has('wb') ? ' locked' : ''}"><label class="cam-lab" for="wb-${lesson.id}">White balance${lock.has('wb') ? ' <small>fixed</small>' : ''}</label><select id="wb-${lesson.id}" data-wb${lock.has('wb') ? ' disabled' : ''}>${WB.map(([v, l]) => `<option value="${v}">${l}${v === 'auto' ? '' : ` · ${v} K`}</option>`).join('')}</select></div>
      <div class="cam-dial${lock.has('tilt') ? ' locked' : ''}"><label class="cam-lab" for="tilt-${lesson.id}">Level <output data-tiltv></output>${lock.has('tilt') ? ' <small>fixed</small>' : ''}</label><input type="range" id="tilt-${lesson.id}" data-tilt min="-6" max="6" step="0.5"${lock.has('tilt') ? ' disabled' : ''}></div>
      <div class="cam-toggles"><button type="button" class="cam-tog" data-tog="tripod" aria-pressed="false"${lock.has('tripod') ? ' disabled' : ''}>Tripod</button><button type="button" class="cam-tog" data-tog="grid" aria-pressed="false">Grid</button></div>
      <button type="button" class="cam-shoot" data-shoot><span aria-hidden="true"></span>Take photo</button>
    </div>
    <ol class="cam-strip" data-strip aria-label="Photos taken"><li class="cam-empty">Your photos appear here.</li></ol>`;
  const main = $('[data-c="main"]', host), over = $('[data-c="over"]', host), view = $('[data-view]', host);
  const mctx = main.getContext('2d', { willReadFrequently: true }), octx = over.getContext('2d');
  const layers = sc.layers.map(L => ({ L, c: mk(PW, PH) }));
  const work = mk(PW, PH), wctx = work.getContext('2d');
  const small = mk(192, 128), sctx = small.getContext('2d', { willReadFrequently: true });
  let viewKey = '', clip = { hi: 0, lo: 0 }, focusMark = null, raf = 0;

  const clampView = () => { const vw = D.viewW(s.f), vh = D.viewH(s.f); s.cx = Math.min(SW - vw / 2, Math.max(vw / 2, s.cx)); s.cy = Math.min(SCH - vh / 2, Math.max(vh / 2, s.cy)); };
  const setTransform = c => { const k = CW / D.viewW(s.f), a = ((sc.tilt0 || 0) + s.tilt) * Math.PI / 180; c.setTransform(1, 0, 0, 1, 0, 0); c.translate(PW / 2, PH / 2); c.rotate(a); c.scale(k, k); c.translate(-s.cx, -s.cy); };
  function drawLayers() {
    const key = [s.f, s.cx, s.cy, s.tilt].join('|'); if (key === viewKey) return; viewKey = key;
    for (const { L, c } of layers) { const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, PW, PH); setTransform(x); L.draw(x); x.setTransform(1, 0, 0, 1, 0, 0); }
  }
  function render() {
    raf = 0; clampView(); drawLayers();
    const m = D.measure(sc, s);
    // Depth of field and motion, far to near.
    wctx.setTransform(1, 0, 0, 1, 0, 0); wctx.globalCompositeOperation = 'source-over'; wctx.globalAlpha = 1; wctx.fillStyle = '#000'; wctx.fillRect(0, 0, PW, PH);
    for (const { L, c } of layers) { const src = L.v ? smear(c, m.motion[L.id], L.dir || [1, 0]) : c; blurInto(wctx, src, m.blur[L.id]); }
    const shot = smear(work, m.shake, [0.8, 0.6]);
    // Exposure: scale the light up or down by 2^offset (clipping at white, as a sensor does).
    const mult = Math.min(16, Math.max(1 / 32, 2 ** m.offset));
    mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.globalCompositeOperation = 'source-over'; mctx.globalAlpha = 1; mctx.drawImage(shot, -M, -M);
    if (mult < 1) { mctx.fillStyle = `rgba(0,0,0,${1 - mult})`; mctx.fillRect(0, 0, CW, CH); }
    else { mctx.globalCompositeOperation = 'lighter'; for (let left = mult - 1; left > 0.01; left -= 1) { mctx.globalAlpha = Math.min(1, left); mctx.drawImage(shot, -M, -M); } mctx.globalCompositeOperation = 'source-over'; mctx.globalAlpha = 1; }
    // White balance: the camera's setting against the colour of the light.
    const err = m.wbErr, cast = Math.min(0.55, Math.abs(err) / 3200);
    if (cast > 0.02) { mctx.globalCompositeOperation = 'overlay'; mctx.globalAlpha = cast; mctx.fillStyle = err > 0 ? '#ff8a2a' : '#2a6bff'; mctx.fillRect(0, 0, CW, CH); mctx.globalCompositeOperation = 'source-over'; mctx.globalAlpha = 1; }
    // ISO noise: grows with every stop above 100.
    const grain = Math.min(0.6, Math.max(0, Math.log2(s.iso / 100)) * 0.085);
    if (grain > 0.01) { mctx.globalCompositeOperation = 'overlay'; mctx.globalAlpha = grain; mctx.imageSmoothingEnabled = false; const n = NOISE(); const ox = Math.random() * 100, oy = Math.random() * 60; mctx.drawImage(n, -ox, -oy, CW + 200, CH + 120); mctx.imageSmoothingEnabled = true; mctx.globalCompositeOperation = 'source-over'; mctx.globalAlpha = 1; }
    histogram(); overlay(); hud(m);
  }
  const schedule = () => { if (!raf) raf = requestAnimationFrame(render); };
  function histogram() {
    sctx.drawImage(main, 0, 0, 192, 128);
    const d = sctx.getImageData(0, 0, 192, 128).data, bins = new Array(64).fill(0); let hi = 0, lo = 0;
    for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2], y = 0.2126 * r + 0.7152 * g + 0.0722 * b; bins[Math.min(63, y >> 2)]++; if (Math.max(r, g, b) >= 250) hi++; if (y <= 6) lo++; }
    const n = d.length / 4; clip = { hi: hi / n, lo: lo / n };
    const h = $('[data-hist]', host), c = h.getContext('2d'), max = Math.max(...bins.slice(1, 63), 1);
    c.clearRect(0, 0, 200, 64); c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(0, 0, 200, 64);
    c.fillStyle = 'rgba(235,235,230,.85)'; bins.forEach((v, i) => { const bh = Math.min(64, v / max * 58); c.fillRect(4 + i * 3, 64 - bh, 2.4, bh); });
    if (clip.hi > 0.005) { c.fillStyle = '#ff6b5b'; c.fillRect(196, 0, 4, 64); } if (clip.lo > 0.01) { c.fillStyle = '#6ba8ff'; c.fillRect(0, 0, 4, 64); }
  }
  function overlay() {
    octx.clearRect(0, 0, CW, CH);
    if (s.grid) { octx.strokeStyle = 'rgba(255,255,255,.55)'; octx.lineWidth = 1.5; octx.beginPath(); for (const k of [1, 2]) { octx.moveTo(CW * k / 3, 0); octx.lineTo(CW * k / 3, CH); octx.moveTo(0, CH * k / 3); octx.lineTo(CW, CH * k / 3); } octx.stroke(); }
    if (focusMark) { const [x, y] = focusMark; octx.strokeStyle = '#7dff9a'; octx.lineWidth = 2.5; octx.strokeRect(x - 26, y - 18, 52, 36); }
  }
  const fmt = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1);
  function hud(m) {
    const off = m.offset, pos = Math.max(-3.4, Math.min(3.4, off));
    $('[data-needle]', host).style.left = `${(pos + 3.5) / 7 * 100}%`;
    $('[data-meter]', host).textContent = Math.abs(off) <= 0.5 ? 'Exposure: correct' : `Exposure: ${fmt(off)} stops (${off > 0 ? 'too bright' : 'too dark'})`;
    for (const [k, , list, label] of DIALS) { $(`[data-val="${k}"]`, host).textContent = label(s[k]); const i = list.indexOf(s[k]); const b = host.querySelectorAll(`[data-step="${k}"]`); b[0].disabled = lock.has(k) || i <= 0; b[1].disabled = lock.has(k) || i >= list.length - 1; }
    $('[data-wb]', host).value = String(s.wb); $('[data-tilt]', host).value = String(s.tilt); $('[data-tiltv]', host).textContent = `${s.tilt > 0 ? '+' : ''}${s.tilt}°`;
    host.querySelectorAll('[data-tog]').forEach(b => b.setAttribute('aria-pressed', String(!!s[b.dataset.tog])));
    $('[data-read]', host).textContent = `${D.apLabel(s.N)} · ${D.shLabel(s.t)} · ISO ${s.iso} · ${s.f} mm · ${D.wbLabel(s.wb)}${s.tripod ? ' · tripod' : ''}`;
  }
  // Controls
  host.addEventListener('click', e => {
    const st = e.target.closest('[data-step]'); if (st && !st.disabled) { const k = st.dataset.step, list = DIALS.find(d => d[0] === k)[2], i = list.indexOf(s[k]); s[k] = list[Math.max(0, Math.min(list.length - 1, i + +st.dataset.d))]; schedule(); return; }
    const tg = e.target.closest('[data-tog]'); if (tg && !tg.disabled) { s[tg.dataset.tog] = !s[tg.dataset.tog]; schedule(); return; }
    if (e.target.closest('[data-shoot]')) shoot();
  });
  $('[data-wb]', host).addEventListener('change', e => { s.wb = e.target.value === 'auto' ? 'auto' : +e.target.value; schedule(); });
  $('[data-tilt]', host).addEventListener('input', e => { s.tilt = +e.target.value; schedule(); });
  // Aim by dragging; click to focus.
  let drag = null;
  const toCanvas = e => { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) * CW / r.width, (e.clientY - r.top) * CH / r.height, r.width]; };
  view.addEventListener('pointerdown', e => { const [x, y, w] = toCanvas(e); drag = { x0: e.clientX, y0: e.clientY, cx: s.cx, cy: s.cy, x, y, w, moved: false }; view.setPointerCapture?.(e.pointerId); });
  view.addEventListener('pointermove', e => {
    if (!drag) return; const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0; if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    if (lock.has('pan')) return; drag.moved = true; const u = D.viewW(s.f) / drag.w; s.cx = drag.cx - dx * u; s.cy = drag.cy - dy * u; focusMark = null; schedule();
  });
  view.addEventListener('pointerup', () => { if (drag && !drag.moved) focusAt(drag.x, drag.y); drag = null; });
  view.addEventListener('pointercancel', () => { drag = null; });
  view.addEventListener('keydown', e => {
    const step = D.viewW(s.f) * 0.03, mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (mv && !lock.has('pan')) { e.preventDefault(); s.cx += mv[0] * step; s.cy += mv[1] * step; focusMark = null; schedule(); }
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); shoot(); }
  });
  function focusAt(x, y) {
    const px = Math.max(0, Math.min(CW - 1, Math.round(x))), py = Math.max(0, Math.min(CH - 1, Math.round(y)));
    for (let i = layers.length - 1; i >= 0; i--) { const a = layers[i].c.getContext('2d').getImageData(px + M, py + M, 1, 1).data[3]; if (a > 40) { s.focus = layers[i].L.dist; s.focusId = layers[i].L.id; break; } }
    focusMark = [px, py]; schedule();
  }
  const verdicts = (m, rep) => {
    const out = [Math.abs(m.offset) <= 0.5 ? ['ok', 'Exposure correct'] : ['bad', `${fmt(m.offset)} stops ${m.offset > 0 ? 'too bright' : 'too dark'}`]];
    const px = v => `${v < 10 ? v.toFixed(1) : Math.round(v)} px`;
    for (const r of rep) {
      if (r === 'bg') out.push(['', `Background blur ${px(m.blur.trees)}`]);
      if (r === 'subject') out.push([m.subjectBlur <= 1.5 ? 'ok' : 'bad', m.subjectBlur <= 1.5 ? 'Subject sharp' : `Subject out of focus (${px(m.subjectBlur)})`]);
      if (r === 'fore') out.push(['', `Flowers blur ${px(m.blur.flowers)}`]);
      if (r === 'motion') out.push(['', `Motion blur ${px(m.subjectMotion)}`]);
      if (r === 'water') out.push(['', `Water blur ${px(m.motion.water)}`]);
      if (r === 'shake') out.push([m.shake <= 1.5 ? 'ok' : 'bad', m.shake <= 1.5 ? 'No camera shake' : `Camera shake ${px(m.shake)}`]);
      if (r === 'iso') out.push([s.iso >= 3200 ? 'bad' : '', `ISO ${s.iso}${s.iso >= 3200 ? ': visible noise' : ''}`]);
      if (r === 'wb') out.push([Math.abs(m.wbErr) <= 300 ? 'ok' : 'bad', Math.abs(m.wbErr) <= 300 ? 'Neutral colour' : m.wbErr > 0 ? 'Too warm (orange)' : 'Too cool (blue)']);
      if (r === 'frac') out.push(['', `${s.f} mm · subject ${Math.round(m.frac * 100)}% of frame height`]);
      if (r === 'thirds') out.push([m.thirds <= 0.05 ? 'ok' : '', m.thirds <= 0.05 ? 'Face on a third' : 'Face not on a third']);
      if (r === 'level') out.push([Math.abs(m.level) <= 0.5 ? 'ok' : 'bad', Math.abs(m.level) <= 0.5 ? 'Horizon level' : `Horizon tilted ${Math.abs(m.level)}°`]);
      if (r === 'clip') out.push([m.clip.hi <= 0.01 ? 'ok' : 'bad', `Highlights clipped ${(m.clip.hi * 100).toFixed(1)}%`]);
    }
    return out;
  };
  function shoot() {
    if (raf) { cancelAnimationFrame(raf); render(); }
    const m = { ...D.measure(sc, s), clip: { ...clip } }, settings = { ...s };
    const f = $('[data-flash]', host); if (!reduced()) { f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
    const t = mk(240, 160); t.getContext('2d').drawImage(main, 0, 0, 240, 160);
    const strip = $('[data-strip]', host); strip.querySelector('.cam-empty')?.remove();
    const li = document.createElement('li');
    li.innerHTML = `<img alt="Photo ${strip.children.length + 1}" src="${t.toDataURL('image/jpeg', 0.8)}"><div><b>${D.apLabel(s.N)} · ${D.shLabel(s.t)} · ISO ${s.iso}</b>${verdicts(m, lesson.report || []).map(([k, v]) => `<span class="${k}">${esc(v)}</span>`).join('')}</div>`;
    strip.prepend(li); while (strip.children.length > 6) strip.lastElementChild.remove();
    onShot(m, settings);
  }
  this.reset = () => { s = init(); viewKey = ''; focusMark = null; $('[data-strip]', host).innerHTML = '<li class="cam-empty">Your photos appear here.</li>'; schedule(); };
  this.setState = text => { $('[data-state]', host).textContent = text; };
  this.focus = () => view.focus({ preventScroll: true });
  this.apply = patch => { Object.assign(s, patch); if (patch.focus) { s.focusId = patch.focus; s.focus = layerDist(patch.focus); } schedule(); };
  this.shoot = shoot;
  host.camera = this; // lets the page (and tests) reach the camera
  D.onAssets(() => { viewKey = ''; schedule(); }); // redraw once the photo of the person has loaded
  render();
}

// ── Course page ─────────────────────────────────────────────────────────────
function renderCourse(root) {
  const d = done(), n = LESSONS.filter(l => d.has(l.id)).length, next = nextUp();
  const go = next ? `<a class="btn${OpsCerts.get().photo ? ' ghost' : ''}" href="#photo-${next.id}">${n ? `Continue: ${next.no} ${esc(next.title)}` : 'Start lesson 1.1'}</a>` : `<a class="btn ghost" href="#photo-${LESSONS[0].id}">Start again</a>`;
  root.innerHTML = `<div class="lx ph" data-track="pho">
    <div class="thead lx-head"><div class="wrap">
      <div class="thead-row"><span class="hb-ico t-ico">${camIcon}</span>
        <div class="t-text"><p class="pg-eye">Course</p><h1>Learn Photography</h1><p>Learn to use a camera properly, from exposure to composition. ${LESSONS.length} short lessons on a simulated camera: change the settings, take the shot, and see exactly what each one does.</p></div>
        <dl class="t-stats"><div><dt>lessons done</dt><dd>${n}/${LESSONS.length}</dd></div><div><dt>modules</dt><dd>${MODULES.length}</dd></div><div><dt>minutes in all</dt><dd>${LESSONS.reduce((x, l) => x + l.mins, 0)}</dd></div></dl></div>
      <div class="lx-sum">
        <div class="lx-prog"><div class="lx-bar" aria-hidden="true">${MODULES.map(md => { const ls = LESSONS.filter(l => l.mod === md.id); return `<span><i style="width:${ls.filter(l => d.has(l.id)).length / ls.length * 100}%"></i></span>`; }).join('')}</div>
          <p><b>${n} of ${LESSONS.length}</b> lessons done${n === LESSONS.length ? ' · course complete' : ''}</p></div>
        <div class="lx-go">${OpsCerts.get().photo ? '<a class="btn" href="#cert-photo">Your certificate</a>' : ''}${go}<button type="button" class="btn ghost" data-ref>Quick reference</button></div>
      </div>
    </div></div>
    <div class="wrap lx-body">
      <ol class="lx-mods ph-mods">${MODULES.map((md, i) => {
        const ls = LESSONS.filter(l => l.mod === md.id), k = ls.filter(l => d.has(l.id)).length;
        return `<li class="lx-mod${k === ls.length ? ' full' : ''}"><header><span class="lx-mn">${String(i + 1).padStart(2, '0')}</span><div><h2>${esc(md.name)}</h2><p>${esc(md.blurb)}</p></div><span class="lx-mc">${k}/${ls.length}</span></header>
          <ol class="lx-ls">${ls.map(l => { const ok = d.has(l.id), isNext = next && l.id === next.id; return `<li><a href="#photo-${l.id}" class="${ok ? 'ok' : ''}${isNext ? ' next' : ''}"><span class="no">${l.no}</span><b>${esc(l.title)}</b><span class="min">${l.mins} min</span><span class="st">${ok ? tick + '<span class="vh">done</span>' : isNext ? 'Next' : ''}</span></a></li>`; }).join('')}</ol></li>`;
      }).join('')}</ol>
      <section class="lx-cheat" id="ph-ref" aria-labelledby="ph-ref-h">
        <div class="tpanel-intro"><h2 id="ph-ref-h">Quick reference</h2><p>Starting points for the four settings. Adjust from here.</p></div>
        <div class="lx-cheat-grid">${REF.map(([h, rows]) => `<div class="g-cmds"><table><caption>${esc(h)}</caption><tbody>${rows.map(([c, t]) => `<tr><td>${esc(c)}</td><td>${esc(t)}</td></tr>`).join('')}</tbody></table></div>`).join('')}</div>
      </section>
      <section class="lx-after ph-after">
        <div><p class="kick">After the course</p><h2>Take it outside</h2><p>Set your own camera, or your phone’s Pro mode, to manual and repeat the lessons for real: a portrait at f/2.8, a cyclist at 1/1000, a waterfall at 1/4 on a tripod. Finish all ${LESSONS.length} lessons here to earn your Photography certificate.</p></div>
        <div class="lx-after-go"><a class="btn" href="#cert-photo">Photography certificate</a><a class="btn ghost" href="#certificates">All certificates</a></div>
      </section>
    </div></div>`;
  root.querySelector('[data-ref]').addEventListener('click', () => $('#ph-ref').scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' }));
}

// ── Lesson ──────────────────────────────────────────────────────────────────
function openLesson(l, root) {
  const i = LESSONS.indexOf(l), prev = LESSONS[i - 1], next = LESSONS[i + 1], md = MODULES[l.modIndex];
  const RUN = 'ops-run:ph-' + l.id;
  const load = () => { try { const v = JSON.parse(localStorage.getItem(RUN)); return v && v.v === 1 && Array.isArray(v.done) ? v.done : null; } catch (e) { return null; } };
  const save = () => { try { localStorage.setItem(RUN, JSON.stringify({ v: 1, done: st.done })); } catch (e) { /* storage blocked */ } };
  const clearRun = () => { try { localStorage.removeItem(RUN); } catch (e) { /* ignore */ } };
  const st = { done: l.tasks.map((t, k) => !!load()?.[k]), shown: new Set(), complete: false };
  root.innerHTML = `<div class="wrap"><div class="case lx-lesson ph-lesson" data-track="pho">
    <aside class="ticket">
      <a class="tk-back" href="#photo">← All lessons</a>
      <div class="tk-id"><span>Lesson ${l.no}</span><span>${esc(md.name)}</span><span>~${l.mins} min</span>${done().has(l.id) ? '<span class="lx-badge">Completed</span>' : ''}</div>
      <h1 class="tk-title">${esc(l.title)}</h1>
      <div class="tk-body">${l.intro.map(p => `<p>${p}</p>`).join('')}</div>
      <div class="g-cmds lx-keys ph-keys"><table><caption>In this lesson</caption><tbody>${l.keys.map(([c, t]) => `<tr><td>${esc(c)}</td><td>${esc(t)}</td></tr>`).join('')}</tbody></table></div>
      <h2 class="tk-h">Your turn <span id="ph-count"></span></h2>
      <button type="button" class="btn sm lx-jump" data-jump>Go to the camera ↓</button>
      <ol class="tk-obj lx-tasks" id="ph-tasks"></ol>
      <p class="tk-how">Each task is checked when you take a photo. Stuck? <b>Show me</b> gives the settings.</p>
      <section class="tk-learned" id="ph-done" hidden><h2 class="tk-h">Lesson complete</h2><ul class="lx-recap">${l.recap.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
        ${next ? `<a class="btn" href="#photo-${next.id}">Next: ${next.no} ${esc(next.title)} →</a>` : `<a class="btn" href="#cert-photo">You finished the course · get your certificate</a>`}</section>
      <nav class="lx-pn" aria-label="Lessons">${prev ? `<a href="#photo-${prev.id}"><small>Previous</small>${prev.no} ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a class="nx" href="#photo-${next.id}"><small>Next</small>${next.no} ${esc(next.title)}</a>` : ''}</nav>
      <div class="tk-actions"><button type="button" class="btn ghost sm" id="ph-reset">Reset the camera</button></div>
    </aside>
    <section class="cam" aria-label="Camera" id="ph-cam"></section>
  </div></div>`;
  const list = root.querySelector('#ph-tasks');
  const render = () => {
    list.innerHTML = l.tasks.map((t, k) => { const ok = st.done[k]; const help = ok ? '' : st.shown.has(k) ? `<span class="lx-ans ph-ans">${esc(t.how)}</span>` : `<button type="button" class="lx-show" data-show="${k}">Show me</button>`; return `<li class="${ok ? 'done' : ''}"><span class="tk-box" aria-hidden="true"></span><span>${t.text}${help}</span><span class="vh">${ok ? '(done)' : '(to do)'}</span></li>`; }).join('');
    const n = st.done.filter(Boolean).length; root.querySelector('#ph-count').textContent = `${n}/${l.tasks.length}`;
    cam?.setState(n === l.tasks.length ? 'complete' : `${n}/${l.tasks.length} done`);
    if (n === l.tasks.length && !st.complete) finish();
  };
  const finish = () => {
    st.complete = true; root.querySelector('#ph-done').hidden = false; clearRun();
    if (!done().has(l.id)) {
      OpsPhoto.add(l.id); emit(l.id);
      const ls = LESSONS.filter(x => x.mod === l.mod);
      if (ls.every(x => done().has(x.id))) window.OpsShell?.toast(`Module ${l.modIndex + 1} complete · ${md.name}`, next ? `${LESSONS.filter(x => done().has(x.id)).length} of ${LESSONS.length} lessons done.` : 'You finished every photography lesson.', { tag: 'DONE', link: ['#photo', 'See the course'], ms: 8000 });
    }
    setTimeout(() => { const t = root.querySelector('.ticket'), d = root.querySelector('#ph-done'); if (t && d && t.scrollHeight > t.clientHeight + 4) t.scrollTo({ top: d.offsetTop - t.offsetTop - 12, behavior: 'smooth' }); }, 60);
  };
  let cam = null;
  const onShot = (m, s) => { let changed = false; l.tasks.forEach((t, k) => { if (!st.done[k]) { try { if (t.check(m, s)) { st.done[k] = true; changed = true; } } catch (e) { console.error(e); } } }); if (changed) { save(); render(); } };
  cam = new Camera(root.querySelector('#ph-cam'), l, onShot);
  render();
  list.addEventListener('click', e => { const s = e.target.closest('[data-show]'); if (s) { st.shown.add(+s.dataset.show); render(); } });
  root.querySelector('#ph-reset').addEventListener('click', () => cam.reset());
  root.querySelector('[data-jump]').addEventListener('click', () => { root.querySelector('.cam').scrollIntoView({ block: 'start' }); cam.focus(); });
}

// ── Home page banner ────────────────────────────────────────────────────────
function promo(el) {
  if (!el) return;
  const n = LESSONS.filter(l => done().has(l.id)).length, next = nextUp();
  el.innerHTML = `<a class="lx-promo" data-track="pho" href="#photo${next && n ? '-' + next.id : ''}">
    <div class="lx-pt"><div><h2>${n ? (next ? 'Keep learning photography' : 'Photography course complete') : 'New: learn photography'}</h2>
      <p>${n ? (next ? `${n} of ${LESSONS.length} lessons done. Next: <b>${next.no} ${esc(next.title)}</b>.` : `All ${LESSONS.length} lessons done. The quick reference is always there.`) : `${LESSONS.length} lessons on a simulated camera: exposure, aperture, shutter speed, ISO, focus, white balance and composition.`}</p></div></div>
    <div class="lx-pm"><span class="lx-bar" aria-hidden="true">${MODULES.map(md => { const ls = LESSONS.filter(l => l.mod === md.id); return `<span><i style="width:${ls.filter(l => done().has(l.id)).length / ls.length * 100}%"></i></span>`; }).join('')}</span><span class="btn">${n ? (next ? 'Continue' : 'Open the course') : 'Start lesson 1'}</span></div>
  </a>`;
}

function render(root, id) {
  const l = id && LESSONS.find(x => x.id === id);
  if (l) openLesson(l, root); else renderCourse(root);
  return l ? `${l.title} · Learn Photography` : 'Learn Photography';
}
window.OpsPhotoCourse = { render, promo, LESSONS, MODULES, count: () => LESSONS.filter(l => done().has(l.id)).length, Camera };
})();
