// Network Lab: rack selector, faceplate viewer, lesson, quiz, crimping exercise and comparison table.
(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f = n => Math.round(n * 100) / 100;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } },
};

// ── SVG primitives ───────────────────────────────────────────────────────────
const R = (x, y, w, h, c, rx = 0, extra = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"${rx ? ` rx="${rx}"` : ''} class="${c}"${extra}/>`;
const C = (cx, cy, r, c) => `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" class="${c}"/>`;
const T = (x, y, s, size, c, anchor = 'start', weight = 500) => `<text x="${f(x)}" y="${f(y)}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" class="${c}">${esc(s)}</text>`;
const L = (x1, y1, x2, y2, c) => `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" class="${c}"/>`;
const ink = s => s.ink === 'dark' ? 'd-ink' : 'd-silk';
const LED_CLASS = { on: 'd-led-g', blink: 'd-led-g blink', amber: 'd-led-a blink', blue: 'd-led-b', red: 'd-led-r', off: 'd-led-off' };
const WIRE = { orange: 'w-orange', green: 'w-green', blue: 'w-blue', brown: 'w-brown' };

// Lay out n port positions in columns of 1 or 2 rows, numbered top-then-bottom like real switches.
function grid(s) {
  const n = s.n, cols = s.cols || n, rows = Math.ceil(n / cols);
  const [px, py] = s.pitch || [15, 0];
  const out = [];
  for (let i = 0; i < n; i++) {
    const col = rows > 1 ? Math.floor(i / rows) : i, row = rows > 1 ? i % rows : 0;
    const gx = s.group ? Math.floor(col / s.group) * (s.ggap || 0) : 0;
    out.push({ i, col, row, x: s.x + col * px + gx, y: s.y + row * py, num: (s.start ?? 1) + i, name: s.names?.[i] });
  }
  return { out, rows };
}
const tipFor = (s, p) => s.tip ? s.tip.replace(/\{n\}/g, p.num).replace(/\{name\}/g, p.name || p.num) : null;

const PRIM = {
  body(s, c) {
    c.deco(R(s.x, s.y, s.w, s.h, `d-body-${s.tone}`, s.r) + R(s.x + 2, s.y + 0.7, s.w - 4, 0.7, 'd-shine'), s);
  },
  ears(s, c) {
    for (const x of [s.x, s.x + s.w - 16]) {
      const svg = R(x, 0, 16, s.h, 'd-ear', 1.5) + R(x + 4.5, 7.5, 7, 3.4, 'd-hole', 1.7) + R(x + 4.5, s.h - 11, 7, 3.4, 'd-hole', 1.7);
      c.draw(s.p, svg, { x, y: 0, w: 16, h: s.h });
    }
  },
  antenna(s, c) {
    for (const x of s.xs) c.draw(s.p, R(x - 4.5, s.y, 9, s.h, 'd-antenna', 4.5) + C(x, s.y + s.h - 5, 2.6, 'd-hinge'), { x: x - 4.5, y: s.y, w: 9, h: s.h - 4 });
  },
  leds(s, c) {
    s.items.forEach(([label, state, p], i) => {
      const v = s.dir === 'v';
      const x = v ? s.x : s.x + i * s.gap, y = v ? s.y + i * s.gap : s.y;
      let svg = R(x - 1.5, y - 0.9, 3, 1.8, LED_CLASS[state] || 'd-led-off', 0.6);
      svg += v ? T(x + 3.6, y + 1.1, label, 2.6, ink(s), 'start', 600) : T(x, y + 5.2, label, 2.5, ink(s), 'middle', 600);
      const box = v ? { x: x - 2, y: y - 2, w: 4 + label.length * 1.8, h: 4 } : { x: x - Math.max(3, label.length * 1), y: y - 2, w: Math.max(6, label.length * 2), h: 8 };
      c.draw(p ?? s.p, svg, box, `${label} LED`);
    });
  },
  vent(s, c) {
    let svg = '';
    const n = Math.floor(s.w / 3.4);
    for (let i = 0; i < n; i++) svg += R(s.x + i * 3.4 + 0.9, s.y, 1.6, s.h, 'd-slot', 0.8);
    s.p ? c.draw(s.p, svg, { x: s.x, y: s.y, w: s.w, h: s.h }) : c.deco(svg, s);
  },
  rj45(s, c) {
    const { out, rows } = grid(s);
    const W = s.keystone ? 11.6 : 13, H = s.keystone ? 10 : 11;
    const rim = s.mgmt ? 'd-rim-mgmt' : 'd-rim';
    let labelSvg = '';
    for (const p of out) {
      const flip = s.flip && p.row === 1;
      const x = p.x, y = p.y;
      let svg = s.keystone ? R(x - 2.2, y - 2.2, W + 4.4, H + 4.4, 'd-keystone', 1) : '';
      svg += R(x - 0.8, y - 0.8, W + 1.6, H + 1.6, rim, 0.8);
      const mainY = flip ? y + 2.6 : y;
      svg += R(x, mainY, W, H - 2.6, 'd-hole', 0.4);
      svg += R(x + W / 2 - 2.7, flip ? y : y + H - 2.7, 5.4, 2.8, 'd-hole', 0.3);
      const cy = flip ? y + H - 3 : y + 0.7;
      for (let k = 0; k < 8; k++) svg += R(x + W / 2 - 4.1 + k * 1.17, cy, 0.5, 2.2, 'd-pin');
      if (s.band) svg += R(x - 0.8, y + H + 1.4, W + 1.6, 1.3, 'd-wan', 0.4);
      c.draw(s.p, svg, { x: x - 0.8, y: y - 0.8, w: W + 1.6, h: H + 1.6 }, tipFor(s, p));
      if (s.leds) {
        const ly = flip ? y + 0.5 : y + H - 2.2;
        const l1 = R(x + 0.6, ly, 2.4, 1.5, 'd-led-g', 0.3), l2 = R(x + W - 3, ly, 2.4, 1.5, p.i % 3 === 1 ? 'd-led-off' : 'd-led-a blink', 0.3);
        const lp = s.ledP ?? s.p;
        if (lp !== s.p) {
          c.draw(lp, l1, { x: x, y: ly - 0.4, w: 3.2, h: 2.3 }, `Port ${p.num} link LED`);
          c.draw(lp, l2, { x: x + W - 3.2, y: ly - 0.4, w: 3.2, h: 2.3 }, `Port ${p.num} activity LED`);
        } else c.deco(l1 + l2);
      }
      if (s.numbers) {
        const ny = s.keystone ? y - 3.6 : (p.row === 0 ? y - 1.8 : y + H + 3.9);
        const t = T(x + W / 2, ny, String(p.num), s.keystone ? 2.9 : 2.4, ink(s), 'middle', 600);
        if (s.numP) c.draw(s.numP, t, { x: x + W / 2 - 2.6, y: ny - 3, w: 5.2, h: 3.8 }, `Number ${p.num}`);
        else labelSvg += t;
      }
    }
    if (s.label) {
      const x0 = out[0].x - 0.6, y0 = s.labelBelow ? out[0].y + H + 4.4 : out[0].y - 2.4;
      labelSvg += T(x0, y0, s.label, 2.5, ink(s), 'start', 700);
    }
    if (labelSvg) c.deco(labelSvg);
  },
  rj11(s, c) {
    const W = 9, H = 7.6;
    const svg = R(s.x - 0.8, s.y - 0.8, W + 1.6, H + 1.6, 'd-rim', 0.7) + R(s.x, s.y, W, H - 2, 'd-hole', 0.3) + R(s.x + 2.7, s.y + H - 2.1, 3.6, 2.1, 'd-hole') +
      [0, 1, 2, 3].map(k => R(s.x + 2.4 + k * 1.3, s.y + 0.6, 0.5, 1.8, 'd-pin')).join('');
    c.draw(s.p, svg, { x: s.x - 0.8, y: s.y - 0.8, w: W + 1.6, h: H + 1.6 }, 'Phone (RJ11) · analogue phone');
    if (s.label) c.deco(T(s.x, s.y - 2.4, s.label, 2.5, ink(s), 'start', 700));
  },
  sfp(s, c) {
    const { out, rows } = grid(s);
    for (const p of out) {
      const svg = R(p.x - 0.7, p.y - 0.7, 15.4, 10.9, 'd-rim', 0.6) + R(p.x + 0.8, p.y + 0.9, 12.4, 7.7, 'd-hole', 0.3) + R(p.x + 5, p.y + 8.7, 4, 0.8, 'd-pin');
      c.draw(s.p, svg, { x: p.x - 0.7, y: p.y - 0.7, w: 15.4, h: 10.9 }, tipFor(s, p));
      if (rows > 1 || !s.label) c.deco(T(p.x + 7, p.row === 0 ? p.y - 1.8 : p.y + 13.4, String(p.name || p.num), 2.4, 'd-silk', 'middle', 600));
    }
    if (s.label) c.deco(T(out[0].x - 0.6, out[0].y - 2.4, s.label, 2.5, 'd-silk', 'start', 700));
  },
  usb(s, c) {
    const svg = R(s.x - 0.6, s.y - 0.6, 13.2, 6.2, 'd-rim', 0.5) + R(s.x, s.y, 12, 5, 'd-hole', 0.3) + R(s.x + 1.3, s.y + 0.8, 9.4, 1.8, s.blue ? 'd-usb3' : 'd-tongue');
    c.draw(s.p, svg, { x: s.x - 0.6, y: s.y - 0.6, w: 13.2, h: 6.2 }, s.tip || 'USB');
    if (s.label) c.deco(T(s.x - 0.6, s.labelBelow ? s.y + 9 : s.y - 2.2, s.label, 2.5, ink(s), 'start', 700));
  },
  dc(s, c) {
    c.draw(s.p, C(s.x, s.y, 4.4, 'd-rim') + C(s.x, s.y, 2.8, 'd-hole') + C(s.x, s.y, 0.9, 'd-pin'), { x: s.x - 4.4, y: s.y - 4.4, w: 8.8, h: 8.8 }, `DC in · ${s.label || ''}`);
    if (s.label) c.deco(T(s.x, s.y + 8.6, s.label, 2.4, ink(s), 'middle', 600));
  },
  rocker(s, c) {
    const k = s.big ? 1.35 : 1;
    const svg = R(s.x - 3 * k, s.y - 5 * k, 6 * k, 10 * k, 'd-btn', 1) + R(s.x - 2.2 * k, s.y - 4.2 * k, 4.4 * k, 4.2 * k, 'd-rocker');
    c.draw(s.p, svg, { x: s.x - 3 * k, y: s.y - 5 * k, w: 6 * k, h: 10 * k }, 'Power switch');
    if (s.label) c.deco(T(s.x, s.y + 5 * k + 3.6, s.label, 2.4, ink(s), 'middle', 600));
  },
  btn(s, c) {
    const r = s.r || 2.8;
    c.draw(s.p, C(s.x, s.y, r, 'd-btn') + C(s.x, s.y, r * 0.58, 'd-btn-top'), { x: s.x - r, y: s.y - r, w: r * 2, h: r * 2 }, `${s.label || ''} button`);
    if (s.label) c.deco(T(s.x, s.y + r + 3.6, s.label, 2.4, ink(s), 'middle', 600));
  },
  pin(s, c) {
    c.draw(s.p, C(s.x, s.y, 2, 'd-rim') + C(s.x, s.y, 0.95, 'd-hole'), { x: s.x - 2.2, y: s.y - 2.2, w: 4.4, h: 4.4 }, `${s.label || 'Reset'} pinhole`);
    if (s.label) c.deco(T(s.x, s.y + 5.6, s.label, 2.4, ink(s), 'middle', 600));
  },
  fiber(s, c) {
    const svg = R(s.x, s.y, 12, 16, 'd-apc', 1) + R(s.x + 3, s.y + 4, 6, 8, 'd-hole', 0.6) + C(s.x + 6, s.y + 8, 1.3, 'd-ferrule');
    c.draw(s.p, svg, { x: s.x, y: s.y, w: 12, h: 16 }, 'PON · SC/APC single-mode fiber');
    if (s.label) c.deco(T(s.x, s.y - 2.4, s.label, 2.5, 'd-ink', 'start', 700));
  },
  iec(s, c) {
    const { x, y } = s;
    const svg = `<path d="M${x},${y} h20 v10 l-5,5 h-10 l-5,-5 z" class="d-iec"/>` +
      `<path d="M${x + 2},${y + 2} h16 v7.2 l-4.2,4.2 h-7.6 l-4.2,-4.2 z" class="d-hole"/>` +
      R(x + 4.6, y + 5.2, 1.3, 4, 'd-pin') + R(x + 9.35, y + 3.2, 1.3, 4, 'd-pin') + R(x + 14.1, y + 5.2, 1.3, 4, 'd-pin');
    c.draw(s.p, svg, { x, y, w: 20, h: 15 }, 'AC inlet · IEC C14');
    if (s.label) c.deco(T(x + 10, y + 20.5, s.label, 2.3, 'd-silk', 'middle', 600));
  },
  lug(s, c) {
    c.draw(s.p, R(s.x - 5, s.y - 3, 10, 6, 'd-lug', 1) + C(s.x - 2.4, s.y, 1, 'd-hole') + C(s.x + 2.4, s.y, 1, 'd-hole'), { x: s.x - 5, y: s.y - 3, w: 10, h: 6 }, 'Chassis ground');
    c.deco(T(s.x, s.y + 7.8, '⏚', 4, 'd-silk', 'middle', 600));
  },
  fan(s, c) {
    const { x, y, r } = s;
    let svg = C(x, y, r, 'd-fan');
    for (const k of [0.82, 0.58, 0.34]) svg += C(x, y, r * k, 'd-grille');
    for (let a = 0; a < 4; a++) { const t = a * Math.PI / 2 + Math.PI / 4; svg += L(x + Math.cos(t) * r * 0.2, y + Math.sin(t) * r * 0.2, x + Math.cos(t) * r * 0.9, y + Math.sin(t) * r * 0.9, 'd-grille'); }
    c.draw(s.p, svg, { x: x - r, y: y - r, w: r * 2, h: r * 2 }, 'Cooling fan');
  },
  disc(s, c) {
    const svg = s.back
      ? C(s.cx, s.cy, s.r, 'd-plastic-back') + C(s.cx, s.cy, s.r - 6, 'd-plastic-edge')
      : C(s.cx, s.cy, s.r, 'd-plastic') + C(s.cx, s.cy, s.r - 4, 'd-plastic-edge') + C(s.cx, s.cy, s.r * 0.55, 'd-plastic-edge');
    s.p ? c.draw(s.p, svg, { x: s.cx - s.r, y: s.cy - s.r, w: s.r * 2, h: s.r * 2 }, 'Radome · antennas inside') : c.deco(svg, { x: s.cx - s.r, y: s.cy - s.r, w: s.r * 2, h: s.r * 2 });
  },
  ringled(s, c) {
    c.draw(s.p, C(s.cx, s.cy, s.r, 'd-ring breathe') + C(s.cx, s.cy, s.r - 2.4, 'd-plastic'), { x: s.cx - s.r, y: s.cy - s.r, w: s.r * 2, h: s.r * 2 }, 'Status LED');
  },
  bracket(s, c) {
    let svg = `<circle cx="${s.cx}" cy="${s.cy}" r="${s.r}" class="d-bracket"/>`;
    for (const a of [30, 150, 270]) { const t = a * Math.PI / 180; svg += R(s.cx + Math.cos(t) * s.r - 5, s.cy + Math.sin(t) * s.r - 3, 10, 6, 'd-rim', 1.5); }
    c.draw(s.p, svg, { x: s.cx - s.r - 3, y: s.cy - s.r - 3, w: s.r * 2 + 6, h: s.r * 2 + 6 }, 'Mounting bracket');
  },
  well(s, c) { c.deco(R(s.x, s.y, s.w, s.h, 'd-well', 4)); },
  screw(s, c) {
    const svg = C(s.x, s.y, 2, 'd-rim') + L(s.x - 1.2, s.y, s.x + 1.2, s.y, 'd-cross') + L(s.x, s.y - 1.2, s.x, s.y + 1.2, 'd-cross');
    c.draw(s.p, svg, { x: s.x - 2.4, y: s.y - 2.4, w: 4.8, h: 4.8 }, s.label ? 'Grounding screw' : 'Locking screw');
    if (s.label) c.deco(T(s.x, s.y + 6.8, s.label, 3.6, 'd-silk', 'middle', 600));
  },
  sticker(s, c) {
    let svg = R(s.x, s.y, s.w, s.h, 'd-sticker', 1);
    s.lines.forEach((t, i) => { svg += T(s.x + 2, s.y + 4.4 + i * 3.4, t, i === 0 ? 2.6 : 2.2, 'd-sticker-ink', 'start', i === 0 ? 700 : 500); });
    let bx = s.x + 2; const seed = s.lines.join('');
    for (let i = 0; bx < s.x + s.w - 3; i++) { const w = 0.3 + (seed.charCodeAt(i % seed.length) % 4) * 0.25; svg += R(bx, s.y + s.h - 6, w, 4.2, 'd-sticker-bar'); bx += w + 0.45; }
    c.draw(s.p, svg, { x: s.x, y: s.y, w: s.w, h: s.h }, 'Identity label');
  },
  lcd(s, c) {
    let svg = R(s.x, s.y, s.w, s.h, 'd-lcd-frame', 1) + R(s.x + 1.5, s.y + 1.5, s.w - 3, s.h - 3, 'd-lcd', 0.5);
    s.lines.forEach((t, i) => { svg += `<text x="${s.x + 3.4}" y="${s.y + 7.4 + i * 5.6}" font-size="3.4" class="d-lcd-ink">${esc(t)}</text>`; });
    c.draw(s.p, svg, { x: s.x, y: s.y, w: s.w, h: s.h }, 'Front LCD');
  },
  ledgrid(s, c) {
    let svg = '';
    for (let r = 0; r < s.rows; r++) for (let k = 0; k < s.cols; k++) {
      const i = r * s.cols + k, st = [5, 9, 13, 22, 26].includes(i) ? 'd-led-off' : (i % 4 === 1 ? 'd-led-a blink' : 'd-led-g');
      svg += R(s.x + k * s.pitch, s.y + r * s.pitch, 2, 1.3, st, 0.3);
    }
    c.draw(s.p, svg, { x: s.x - 1, y: s.y - 1, w: s.cols * s.pitch + 1, h: s.rows * s.pitch + 0.8 }, 'Port LED panel');
  },
  labelstrip(s, c) {
    for (let i = 0; i < s.n; i++) {
      const x = s.x + i * s.pitch;
      c.draw(s.p, R(x, s.y, s.w, 6.2, 'd-label', 0.6) + T(x + 2.2, s.y + 4.4, s.words[i], 2.6, 'd-label-ink', 'start', 500), { x, y: s.y, w: s.w, h: 6.2 }, 'Write-on label strip');
    }
  },
  idc(s, c) {
    for (let i = 0; i < s.n; i++) {
      const bx = s.x + i * s.pitch + Math.floor(i / s.group) * s.ggap;
      let svg = R(bx, s.y, 13, 15, 'd-idc', 0.8);
      for (let k = 0; k < 8; k++) svg += R(bx + 1.3 + k * 1.45, s.y + 1.4, 0.7, 6.4, 'd-slot');
      svg += T(bx + 6.5, s.y + 21.5, String(i + 1), 2.4, 'd-silk', 'middle', 600);
      c.draw(s.p, svg, { x: bx, y: s.y, w: 13, h: 8.8 }, `Jack ${i + 1} punch-down block`);
      let code = '';
      T568B_ORDER.forEach((w, k) => { code += R(bx + 1.1 + k * 1.45, s.y + 10, 1.25, 3.2, WIRE[w.base] + (w.stripe ? '-w' : '')); });
      c.draw(s.codeP, code, { x: bx, y: s.y + 9, w: 13, h: 5.4 }, 'T568B colour code');
    }
  },
  bar(s, c) {
    let svg = R(s.x, s.y, s.w, s.h, 'd-rim', 1.2);
    for (let x = s.x + 12; x < s.x + s.w - 6; x += 18) svg += R(x, s.y + 1.4, 3, s.h - 2.8, 'd-hole', 0.6);
    c.draw(s.p, svg, { x: s.x, y: s.y, w: s.w, h: s.h }, 'Cable support bar');
  },
  psu(s, c) {
    const { x, y, w, h } = s;
    let svg = R(x, y, w, h, 'd-psu', 1.2) + R(x + w - 13, y + 5, 8, h - 10, 'd-handle', 2.5) + R(x + w - 11, y + 8, 4, h - 16, 'd-psu', 1.5);
    svg += `<path d="M${x + 5},${y + 11} h14 v7 l-3.5,3.5 h-7 l-3.5,-3.5 z" class="d-hole"/>` + C(x + 24, y + 7, 1.2, 'd-led-g');
    for (let k = 0; k < 7; k++) svg += R(x + 24 + k * 3.4, y + 12, 1.6, h - 18, 'd-slot', 0.8);
    c.draw(s.p, svg, { x, y, w, h }, 'Hot-swap power supply');
  },
  slot(s, c) {
    const svg = R(s.x, s.y, s.w, s.h, 'd-plate', 1) + C(s.x + 5, s.y + s.h / 2, 1.8, 'd-rim') + C(s.x + s.w - 5, s.y + s.h / 2, 1.8, 'd-rim') + T(s.x + s.w / 2, s.y + s.h / 2 + 1.4, s.label, 3.6, 'd-silk', 'middle', 700);
    c.draw(s.p, svg, { x: s.x, y: s.y, w: s.w, h: s.h }, 'Module slot (blank)');
  },
  lock(s, c) {
    c.draw(s.p, R(s.x - 4.3, s.y - 2.3, 8.6, 4.6, 'd-rim', 1.6) + R(s.x - 3.5, s.y - 1.5, 7, 3, 'd-hole', 1.2), { x: s.x - 4.3, y: s.y - 2.3, w: 8.6, h: 4.6 }, 'Security slot');
  },
  text(s, c) { c.deco(T(s.x, s.y, s.s, s.size, ink(s) + (s.muted ? ' d-muted' : ''), s.anchor || 'start', s.weight || 500)); },
  // ── Connectors and parts for desk, server-room and security hardware ──
  usbc(s, c) {
    for (let i = 0; i < (s.n || 1); i++) {
      const x = s.x + i * (s.pitch || 12), y = s.y;
      c.draw(s.p, R(x - 0.6, y - 0.6, 10, 4, 'd-rim', 2) + R(x, y, 8.8, 2.8, 'd-hole', 1.4) + R(x + 2, y + 1.1, 4.8, 0.6, 'd-tongue'), { x: x - 0.6, y: y - 0.6, w: 10, h: 4 }, s.tip || 'USB-C');
    }
    if (s.label) c.deco(T(s.x, s.labelBelow ? s.y + 8 : s.y - 2.2, s.label, 2.4, ink(s), 'start', 700));
  },
  hdmi(s, c) {
    const { x, y } = s;
    c.draw(s.p, `<path d="M${x - 0.7},${y - 0.7} h15.4 v3.6 l-1.8,1.8 h-11.8 l-1.8,-1.8 z" class="d-rim"/><path d="M${x},${y} h14 v3 l-1.4,1.4 h-11.2 l-1.4,-1.4 z" class="d-hole"/>` + R(x + 2.2, y + 1.2, 9.6, 1, 'd-tongue'), { x: x - 0.7, y: y - 0.7, w: 15.4, h: 6.1 }, s.tip || 'HDMI');
    if (s.label) c.deco(T(x, s.labelBelow ? y + 9 : y - 2.2, s.label, 2.4, ink(s), 'start', 700));
  },
  dp(s, c) {
    for (let i = 0; i < (s.n || 1); i++) {
      const x = s.x + i * (s.pitch || 20), y = s.y;
      c.draw(s.p, `<path d="M${x - 0.7},${y - 0.7} h17.4 v4 l-2,2 h-15.4 z" class="d-rim"/><path d="M${x},${y} h16 v3.4 l-1.6,1.6 h-14.4 z" class="d-hole"/>` + R(x + 2, y + 1.4, 11, 1, 'd-tongue'), { x: x - 0.7, y: y - 0.7, w: 17.4, h: 6.7 }, s.tip || 'DisplayPort');
    }
    if (s.label) c.deco(T(s.x, s.labelBelow ? s.y + 9.4 : s.y - 2.2, s.label, 2.4, ink(s), 'start', 700));
  },
  usbb(s, c) {
    const { x, y } = s;
    c.draw(s.p, `<path d="M${x - 0.7},${y + 1.4} l2.1,-2.1 h5.2 l2.1,2.1 v7 h-9.4 z" class="d-rim"/><path d="M${x},${y + 1.6} l1.6,-1.6 h4.6 l1.6,1.6 v6.4 h-7.8 z" class="d-hole"/>` + R(x + 2.2, y + 2.6, 3.4, 3.2, 'd-tongue'), { x: x - 0.7, y: y - 0.7, w: 9.4, h: 9.2 }, s.tip || 'USB-B');
    if (s.label) c.deco(T(x, y - 2.4, s.label, 2.4, ink(s), 'start', 700));
  },
  audio(s, c) {
    c.draw(s.p, C(s.x, s.y, 2.2, 'd-rim') + C(s.x, s.y, 1.25, 'd-hole'), { x: s.x - 2.4, y: s.y - 2.4, w: 4.8, h: 4.8 }, s.tip || '3.5 mm headset jack');
    if (s.label) c.deco(T(s.x, s.y + 6, s.label, 2.3, ink(s), 'middle', 600));
  },
  sd(s, c) {
    c.draw(s.p, R(s.x - 0.6, s.y - 0.6, s.w + 1.2, 3.2, 'd-rim', 0.8) + R(s.x, s.y, s.w, 2, 'd-hole', 0.6), { x: s.x - 0.6, y: s.y - 0.6, w: s.w + 1.2, h: 3.2 }, s.tip || 'Card slot');
    if (s.label) c.deco(T(s.x, s.y - 2, s.label, 2.3, ink(s), 'start', 700));
  },
  dsub(s, c) {
    const pins = s.pins || 15, w = pins === 15 ? 17 : 15, h = pins === 15 ? 7.4 : 6.4, { x, y } = s;
    let svg = R(x - 4, y - 0.8, w + 8, h + 1.6, 'd-rim', 0.8) + C(x - 2, y + h / 2, 0.9, 'd-hole') + C(x + w + 2, y + h / 2, 0.9, 'd-hole') + `<path d="M${x},${y} h${w} l-1.2,${h} h-${w - 2.4} z" class="d-hole"/>`;
    const rows = pins === 15 ? [5, 5, 5] : [5, 4];
    rows.forEach((n, r) => { for (let k = 0; k < n; k++) svg += C(x + (w - (n - 1) * 2.8) / 2 + k * 2.8, y + 1.6 + r * (pins === 15 ? 2.2 : 3), 0.45, 'd-pin'); });
    c.draw(s.p, svg, { x: x - 4, y: y - 0.8, w: w + 8, h: h + 1.6 }, s.tip || (pins === 15 ? 'VGA (DE-15)' : 'Serial (DE-9)'));
    if (s.label) c.deco(T(x - 4, y - 2.6, s.label, 2.4, ink(s), 'start', 700));
  },
  bay(s, c) {
    const { out } = grid(s);
    for (const p of out) {
      const W = s.w, H = s.h; let svg = R(p.x, p.y, W, H, 'd-bay', 0.8) + R(p.x + 1.2, p.y + 1.2, W - 2.4, H - 2.4, 'd-bay-face', 0.6);
      const vert = H > W;
      for (let k = 0; k < (vert ? 10 : 6); k++) svg += vert ? R(p.x + 3, p.y + 6 + k * (H - 18) / 10, W - 6, 0.8, 'd-slot', 0.4) : R(p.x + W * 0.32 + k * (W * 0.55 / 6), p.y + 2.4, 0.8, H - 4.8, 'd-slot', 0.4);
      svg += R(vert ? p.x + W / 2 - 4 : p.x + 2, vert ? p.y + H - 6 : p.y + H / 2 - 2, vert ? 8 : 3, vert ? 3 : 4, 'd-handle', 1);
      const lx = vert ? p.x + 3 : p.x + W - 5, ly = vert ? p.y + 2.4 : p.y + 2;
      svg += R(lx, ly, 1.8, 1.1, 'd-led-g blink', 0.3) + R(vert ? lx + 3 : lx, vert ? ly : ly + 2.2, 1.8, 1.1, p.i === s.fault ? 'd-led-a' : 'd-led-off', 0.3);
      c.draw(s.p, svg, { x: p.x, y: p.y, w: W, h: H }, tipFor(s, p));
    }
  },
  outlet(s, c) {
    const { out } = grid(s);
    for (const p of out) {
      const big = s.c19, W = big ? 13 : 11, H = big ? 9.5 : 9, { x, y } = p;
      let svg = `<path d="M${x - 0.8},${y + 1.4} l2.2,-2.2 h${W - 2.8} l2.2,2.2 v${H} h-${W + 1.6} z" class="d-iec"/><path d="M${x},${y + 1.6} l1.6,-1.6 h${W - 3.2} l1.6,1.6 v${H - 1.6} h-${W} z" class="d-outlet"/>`;
      svg += big ? R(x + 2.2, y + 4.6, 2.4, 1, 'd-hole') + R(x + W - 4.6, y + 4.6, 2.4, 1, 'd-hole') + R(x + W / 2 - 0.5, y + 1.6, 1, 2.4, 'd-hole') : R(x + 2.2, y + 4.4, 1, 2.6, 'd-hole') + R(x + W - 3.2, y + 4.4, 1, 2.6, 'd-hole') + R(x + W / 2 - 0.5, y + 1.8, 1, 2.2, 'd-hole');
      c.draw(s.p, svg, { x: x - 0.8, y: y - 0.8, w: W + 1.6, h: H + 0.8 }, tipFor(s, p));
      if (s.leds) c.draw(s.ledP ?? s.p, R(x + W / 2 - 1, y - 3, 2, 1.2, p.i % 5 === 3 ? 'd-led-off' : 'd-led-g', 0.3), { x: x + W / 2 - 1.4, y: y - 3.4, w: 2.8, h: 2 }, `Outlet ${p.num} LED`);
      if (s.numbers) c.deco(T(x + W / 2, y + H + 3.6, String(p.num), 2.3, ink(s), 'middle', 600));
    }
    if (s.label) c.deco(T(out[0].x - 0.8, out[0].y - (s.leds ? 5 : 2.4), s.label, 2.4, ink(s), 'start', 700));
  },
  lens(s, c) {
    c.draw(s.p, C(s.cx, s.cy, s.r, 'd-lens-rim') + C(s.cx, s.cy, s.r * 0.72, 'd-lens') + C(s.cx, s.cy, s.r * 0.38, 'd-lens-core') + C(s.cx - s.r * 0.2, s.cy - s.r * 0.22, s.r * 0.12, 'd-glint'), { x: s.cx - s.r, y: s.cy - s.r, w: s.r * 2, h: s.r * 2 }, s.tip || 'Lens');
  },
  irring(s, c) {
    let svg = '';
    for (let i = 0; i < (s.n || 12); i++) { const t = i / (s.n || 12) * Math.PI * 2; svg += C(s.cx + Math.cos(t) * s.r, s.cy + Math.sin(t) * s.r, s.dot || 2.2, 'd-ir'); }
    c.draw(s.p, svg, { x: s.cx - s.r - 3, y: s.cy - s.r - 3, w: s.r * 2 + 6, h: s.r * 2 + 6 }, s.tip || 'Infrared LEDs');
  },
  keypad(s, c) {
    const labels = s.labels || ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
    let svg = '';
    for (let r = 0; r < s.rows; r++) for (let k = 0; k < s.cols; k++) {
      const i = r * s.cols + k, x = s.x + k * s.pitch, y = s.y + r * (s.pitchY || s.pitch), kw = s.kw || s.pitch - 1.6, kh = s.kh || (s.pitchY || s.pitch) - 1.6;
      svg += R(x, y, kw, kh, 'd-key', 1.2) + (labels[i] ? T(x + kw / 2, y + kh / 2 + 1.2, labels[i], Math.min(3.4, kh * 0.5), 'd-key-ink', 'middle', 600) : '');
    }
    c.draw(s.p, svg, { x: s.x, y: s.y, w: s.cols * s.pitch, h: s.rows * (s.pitchY || s.pitch) }, s.tip || 'Keypad');
  },
  slot2(s, c) {
    c.draw(s.p, R(s.x - 1, s.y - 1, s.w + 2, (s.h || 2.6) + 2, 'd-rim', 1) + R(s.x, s.y, s.w, s.h || 2.6, 'd-hole', 0.6), { x: s.x - 1, y: s.y - 1, w: s.w + 2, h: (s.h || 2.6) + 2 }, s.tip || 'Slot');
    if (s.label) c.deco(T(s.x, s.y + (s.h || 2.6) + 4.2, s.label, 2.3, ink(s), 'start', 700));
  },
  terminal(s, c) {
    let svg = R(s.x, s.y, s.n * 5 + 1, 7, 'd-term', 0.6);
    for (let i = 0; i < s.n; i++) svg += C(s.x + 3 + i * 5, s.y + 3.5, 1.5, 'd-rim') + L(s.x + 2 + i * 5, s.y + 3.5, s.x + 4 + i * 5, s.y + 3.5, 'd-cross');
    c.draw(s.p, svg, { x: s.x, y: s.y, w: s.n * 5 + 1, h: 7 }, s.tip || 'Screw terminals');
    if (s.labels) s.labels.forEach((t, i) => c.deco(T(s.x + 3 + i * 5, s.y + 10.4, t, 1.9, ink(s), 'middle', 600)));
    if (s.label) c.deco(T(s.x, s.y - 2.2, s.label, 2.4, ink(s), 'start', 700));
  },
  contact(s, c) {
    c.draw(s.p, C(s.x, s.y, s.r, 'd-contact') + C(s.x, s.y, s.r * 0.7, 'd-contact-in') + C(s.x, s.y, s.r * 0.36, 'd-contact'), { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 }, s.tip || 'Touch sensor');
  },
  hole(s, c) { c.draw(s.p, C(s.x, s.y, s.r + 0.8, 'd-rim') + C(s.x, s.y, s.r, 'd-bg-hole'), { x: s.x - s.r - 0.8, y: s.y - s.r - 0.8, w: (s.r + 0.8) * 2, h: (s.r + 0.8) * 2 }, s.tip || 'Hole'); },
  plug(s, c) { c.draw(s.p, R(s.x, s.y, s.w, s.h, 'd-rim', 0.8) + R(s.x + s.w * 0.25, s.y + s.h * 0.3, s.w * 0.5, s.h * 0.4, 'd-hole', 0.5), { x: s.x, y: s.y, w: s.w, h: s.h }, s.tip || 'Connector'); },
  panel(s, c) {
    let svg = R(s.x, s.y, s.w, s.h, s.cls || 'd-plate', s.r ?? 1.5);
    if (s.lines) s.lines.forEach((t, i) => { svg += T(s.x + (s.center ? s.w / 2 : 3), s.y + 5 + i * 4.2, t, s.size || 3, s.ink === 'dark' ? 'd-ink' : 'd-silk', s.center ? 'middle' : 'start', i === 0 ? 700 : 500); });
    s.p ? c.draw(s.p, svg, { x: s.x, y: s.y, w: s.w, h: s.h }, s.tip) : c.deco(svg, { x: s.x, y: s.y, w: s.w, h: s.h });
  },
};
const T568B_ORDER = typeof T568B !== 'undefined' ? T568B : [];

function drawView(view) {
  const out = [], parts = new Map(), hits = [];
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  const grow = b => { if (!b) return; bx0 = Math.min(bx0, b.x); by0 = Math.min(by0, b.y); bx1 = Math.max(bx1, b.x + b.w); by1 = Math.max(by1, b.y + b.h); };
  const ctx = {
    deco(svg, b) { out.push(svg); if (b && b.w) grow(b); },
    draw(p, svg, box, tip) {
      grow(box);
      if (p == null) { out.push(svg); return; }
      out.push(`<g data-part="${p}">${svg}</g>`);
      let e = parts.get(p); if (!e) parts.set(p, e = { boxes: [] });
      e.boxes.push(box);
      hits.push({ p, ...box, tip });
    },
  };
  for (const s of view.shapes) PRIM[s.t](s, ctx);
  for (const e of parts.values()) {
    const xs = e.boxes; e.u = { x: Math.min(...xs.map(b => b.x)), y: Math.min(...xs.map(b => b.y)) };
    e.u.w = Math.max(...xs.map(b => b.x + b.w)) - e.u.x; e.u.h = Math.max(...xs.map(b => b.y + b.h)) - e.u.y;
  }
  hits.sort((a, b) => b.w * b.h - a.w * a.h);
  const hitSvg = hits.map(h => `<rect class="hit" data-part="${h.p}"${h.tip ? ` data-tip="${esc(h.tip)}"` : ''} x="${f(h.x - 0.6)}" y="${f(h.y - 0.6)}" width="${f(h.w + 1.2)}" height="${f(h.h + 1.2)}"/>`).join('');
  return { svg: `<g class="art">${out.join('')}</g><g class="hl"></g><g class="hits">${hitSvg}</g>`, parts, bounds: { x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 } };
}

// ── State ────────────────────────────────────────────────────────────────────
const S = { dev: null, track: 'net', view: 'front', labels: true, parts: null, fit: null, vb: null, sel: null, quiz: null, hover: null };
const SLUGS = { net: 'network', it: 'support', sys: 'sysadmin', sec: 'security' };
const pool = () => DEVICES.filter(d => (d.track || 'net') === S.track);
const byId = id => DEVICES.find(d => d.id === id);
const catOf = (d, n) => d.parts.find(p => p.n === n);

const stage = $('#stage'), svg = $('#stage svg'), badges = $('#badges'), tip = $('#tip');

// ── Device strip: each card carries a small drawing of the device's front ────
function renderRack() {
  $('#rack-units').innerHTML = pool().map(d => {
    const v = drawView(d.views.front), b = v.bounds, p = 4;
    const art = v.svg.replace(/<g class="hits">[\s\S]*<\/g>$/, '');
    return `<button class="ru" type="button" data-id="${d.id}" aria-pressed="false" role="listitem">
      <svg viewBox="${f(b.x - p)} ${f(b.y - p)} ${f(b.w + p * 2)} ${f(b.h + p * 2)}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${art}</svg>
      <span class="ru-name">${esc(d.short)}</span><span class="ru-lvl">${esc(d.level)}</span>
    </button>`;
  }).join('');
  $$('#rack-units .ru').forEach(b => b.addEventListener('click', () => setDevice(b.dataset.id, true)));
}

function setDevice(id, fromUser) {
  const d = byId(id) || pool()[0];
  if ((d.track || 'net') !== S.track) { S.track = d.track || 'net'; renderRack(); }
  if (S.quiz) endQuiz(true);
  S.dev = d; S.view = 'front'; S.sel = null;
  if (fromUser && OpsSeen.devices.add(d.id)) window.dispatchEvent(new CustomEvent('ops-seen'));
  $$('#rack-units .ru').forEach(b => { const on = b.dataset.id === d.id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $('#dev-eyebrow').textContent = d.eyebrow;
  $('#dev-name').textContent = d.name;
  $('#dev-tag').textContent = d.tagline;
  $('#dev-level').textContent = d.level;
  $('#dev-level').dataset.level = d.level.toLowerCase();
  $('#quiz-dev').textContent = d.short;
  $('#quiz-count').textContent = `${Math.min(6, d.parts.length)} questions`;
  renderViewToggle(); renderViewer(); renderPartCard(); renderLesson(); renderCompare();
  if (fromUser) store.set('nl-dev-' + S.track, d.id);
}

// ── Viewer ───────────────────────────────────────────────────────────────────
function renderViewToggle() {
  $('#view-toggle').innerHTML = Object.entries(S.dev.views).map(([k, v]) => `<button type="button" class="seg${k === S.view ? ' on' : ''}" data-view="${k}">${esc(v.label)}</button>`).join('');
  $$('#view-toggle .seg').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
}
function setView(v) {
  if (v === S.view) return;
  S.view = v; renderViewToggle(); renderViewer();
}

function stageSize() { const r = stage.getBoundingClientRect(); return { W: r.width, H: r.height }; }

function renderViewer() {
  const view = S.dev.views[S.view];
  const out = drawView(view);
  svg.innerHTML = out.svg;
  S.parts = out.parts;
  const b = out.bounds, pad = Math.max(b.w, b.h) * 0.05 + 6;
  S.bounds = { x: b.x - pad, y: b.y - pad - 6, w: b.w + pad * 2, h: b.h + pad * 2 + 6 };
  // A hidden tab or a thumbnail capture can report zero width; fall back so the viewBox stays finite.
  const W = stage.parentElement.getBoundingClientRect().width || 960;
  const H = Math.round(Math.min(460, Math.max(window.innerWidth < 640 ? 190 : 250, W * S.bounds.h / S.bounds.w)));
  stage.style.height = H + 'px';
  S.fit = aspectBox(S.bounds, W / H);
  setVB(S.fit);
  if (S.sel && S.parts.has(S.sel)) drawHL(S.sel, 'sel');
}
function aspectBox(b, a) {
  let { x, y, w, h } = b;
  if (w / h > a) { const nh = w / a; y -= (nh - h) / 2; h = nh; } else { const nw = h * a; x -= (nw - w) / 2; w = nw; }
  return { x, y, w, h };
}
function setVB(vb) {
  S.vb = vb;
  svg.setAttribute('viewBox', `${f(vb.x)} ${f(vb.y)} ${f(vb.w)} ${f(vb.h)}`);
  placeBadges();
  $('#zoom-level').textContent = Math.round(S.fit.w / vb.w * 100) + '%';
}
let anim = 0;
function flyTo(target, ms = 520) {
  cancelAnimationFrame(anim);
  const from = { ...S.vb };
  if (reduced) return setVB(target);
  const t0 = performance.now();
  const step = t => {
    const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
    setVB({ x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, w: from.w + (target.w - from.w) * e, h: from.h + (target.h - from.h) * e });
    if (k < 1) anim = requestAnimationFrame(step);
  };
  anim = requestAnimationFrame(step);
}
function clampVB(vb) {
  const minW = S.fit.w / 8;
  let w = Math.min(S.fit.w, Math.max(minW, vb.w)), h = w * S.fit.h / S.fit.w;
  let x = Math.min(S.fit.x + S.fit.w - w, Math.max(S.fit.x, vb.x));
  let y = Math.min(S.fit.y + S.fit.h - h, Math.max(S.fit.y, vb.y));
  return { x, y, w, h };
}
function zoomBy(k, cx, cy) {
  const vb = S.vb;
  cx ??= vb.x + vb.w / 2; cy ??= vb.y + vb.h / 2;
  const w = vb.w * k, h = vb.h * k;
  flyTo(clampVB({ x: cx - (cx - vb.x) * k, y: cy - (cy - vb.y) * k, w, h }), 220);
}
function flyToPart(n) {
  const e = S.parts.get(n); if (!e) return;
  const u = e.u, a = S.fit.w / S.fit.h;
  const w = Math.max(S.fit.w / 3.2, u.w * 2.4, u.h * 2.4 * a);
  flyTo(clampVB({ x: u.x + u.w / 2 - w / 2, y: u.y + u.h / 2 - w / a / 2, w, h: w / a }));
}
const toPx = (x, y) => { const { W } = stageSize(); const k = W / S.vb.w; return [(x - S.vb.x) * k, (y - S.vb.y) * k]; };
const toUnits = (px, py) => { const r = stage.getBoundingClientRect(), k = S.vb.w / r.width; return [S.vb.x + (px - r.left) * k, S.vb.y + (py - r.top) * k]; };

function placeBadges() {
  if (!S.parts) return;
  const show = S.labels && !S.quiz;
  badges.hidden = !show;
  if (!show) return;
  if (badges.dataset.key !== S.dev.id + S.view) {
    badges.dataset.key = S.dev.id + S.view;
    badges.innerHTML = [...S.parts.keys()].sort((a, b) => a - b).map(n => {
      const p = catOf(S.dev, n);
      return `<button type="button" class="badge c-${p.cat}" data-part="${n}" aria-label="${n}: ${esc(p.name)}">${n}</button>`;
    }).join('');
  }
  const placed = [];
  for (const el of badges.children) {
    const e = S.parts.get(+el.dataset.part), b = e.boxes[0];
    let [x, y] = toPx(b.x + b.w / 2, b.y);
    y -= 13;
    for (let tries = 0; tries < 12 && placed.some(([px, py]) => Math.abs(px - x) < 21 && Math.abs(py - y) < 21); tries++) x += 21;
    placed.push([x, y]);
    el.style.transform = `translate(${f(x - 10)}px, ${f(y - 10)}px)`;
    el.classList.toggle('on', S.sel === +el.dataset.part);
  }
}

function drawHL(n, kind) {
  const hl = svg.querySelector('.hl'); if (!hl) return;
  hl.querySelectorAll(`.${kind}`).forEach(e => e.remove());
  if (n == null) return;
  const e = S.parts.get(n); if (!e) return;
  const p = catOf(S.dev, n), pad = 1.6;
  hl.insertAdjacentHTML('beforeend', e.boxes.map(b => `<rect class="${kind} c-${p.cat}" x="${f(b.x - pad)}" y="${f(b.y - pad)}" width="${f(b.w + pad * 2)}" height="${f(b.h + pad * 2)}" rx="1.4"/>`).join(''));
}

function selectPart(n, opts = {}) {
  const d = S.dev;
  if (n != null && !S.parts.has(n)) {
    const other = Object.keys(d.views).find(v => drawView(d.views[v]).parts.has(n));
    if (other) { S.view = other; renderViewToggle(); renderViewer(); }
  }
  S.sel = n;
  drawHL(n, 'sel');
  placeBadges();
  renderPartCard();
  $$('#parts-list li').forEach(li => li.classList.toggle('on', +li.dataset.part === n));
  if (opts.fly && n != null) flyToPart(n);
}

function renderPartCard() {
  const el = $('#partcard');
  const p = S.sel != null ? catOf(S.dev, S.sel) : null;
  if (!p) {
    el.innerHTML = `<p class="pc-hint">Click any numbered badge or part of the panel. Hover a port to read what it is. ${S.dev.parts.length} parts on this ${esc(S.dev.short.toLowerCase())}.</p>`;
    return;
  }
  el.innerHTML = `<div class="pc-head"><span class="pc-n c-${p.cat}">${p.n}</span><div><h3>${esc(p.name)}</h3><span class="chip c-${p.cat}">${esc(CATS[p.cat].label)}</span></div></div><p>${esc(p.desc)}</p>`;
}

// Pointer handling: hover tips, click to select, drag to pan, ⌘/ctrl+wheel to zoom.
let drag = null;
stage.addEventListener('pointerdown', e => {
  if (e.button !== 0 || e.target.closest('.badge, .quizbar')) return;
  drag = { x: e.clientX, y: e.clientY, vb: { ...S.vb }, moved: false, target: e.target };
});
window.addEventListener('pointermove', e => {
  if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 4) { drag.moved = true; stage.classList.add('panning'); try { stage.setPointerCapture(e.pointerId); } catch (_) { /* fine */ } }
    if (drag.moved) { const k = S.vb.w / stage.getBoundingClientRect().width; setVB(clampVB({ ...drag.vb, x: drag.vb.x - dx * k, y: drag.vb.y - dy * k })); }
  }
});
window.addEventListener('pointerup', e => {
  if (!drag) return;
  const d = drag; drag = null; stage.classList.remove('panning');
  if (d.moved) return;
  const hit = d.target.closest?.('.hit');
  if (S.quiz) { if (hit) quizAnswer(+hit.dataset.part); return; }
  selectPart(hit ? +hit.dataset.part : null);
});
svg.addEventListener('pointermove', e => {
  const hit = e.target.closest('.hit');
  const n = hit ? +hit.dataset.part : null;
  if (n !== S.hover) { S.hover = n; if (!S.quiz) drawHL(n, 'hov'); }
  if (hit && !S.quiz) {
    const p = catOf(S.dev, n);
    tip.innerHTML = `<b>${hit.dataset.tip ? esc(hit.dataset.tip) : esc(p.name)}</b><span>${n} · ${esc(p.name)}</span>`;
    const r = stage.getBoundingClientRect();
    tip.hidden = false;
    const x = Math.min(r.width - tip.offsetWidth - 8, Math.max(8, e.clientX - r.left + 14));
    const y = e.clientY - r.top + 18 + tip.offsetHeight > r.height ? e.clientY - r.top - tip.offsetHeight - 12 : e.clientY - r.top + 18;
    tip.style.transform = `translate(${f(x)}px, ${f(y)}px)`;
  } else tip.hidden = true;
});
svg.addEventListener('pointerleave', () => { tip.hidden = true; S.hover = null; drawHL(null, 'hov'); });
stage.addEventListener('wheel', e => {
  if (!(e.ctrlKey || e.metaKey)) return;
  e.preventDefault();
  const [x, y] = toUnits(e.clientX, e.clientY);
  zoomBy(e.deltaY > 0 ? 1.18 : 1 / 1.18, x, y);
}, { passive: false });
badges.addEventListener('click', e => { const b = e.target.closest('.badge'); if (b) selectPart(+b.dataset.part, { fly: false }); });

$('#zoom-in').addEventListener('click', () => zoomBy(1 / 1.4));
$('#zoom-out').addEventListener('click', () => zoomBy(1.4));
$('#zoom-fit').addEventListener('click', () => flyTo(S.fit, 300));
$('#labels-toggle').addEventListener('click', e => {
  S.labels = !S.labels; e.currentTarget.setAttribute('aria-pressed', S.labels); placeBadges();
});
$('#quiz-start').addEventListener('click', startQuiz);
$('#quiz-start-2').addEventListener('click', () => { location.hash = SLUGS[S.track] + '-hardware'; setTimeout(startQuiz, 60); });
let rz;
window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const keep = S.vb && S.fit ? S.fit.w / S.vb.w : 1; renderViewer(); if (keep > 1.02 && S.sel) flyToPart(S.sel); }, 120); });

// ── Quiz: find the part ─────────────────────────────────────────────────────
function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function startQuiz() {
  const qs = shuffle(S.dev.parts).slice(0, 6);
  S.quiz = { qs, i: 0, score: 0, miss: false, hint: false, lock: false };
  selectPart(null); flyTo(S.fit, 250);
  stage.classList.add('quizzing');
  placeBadges(); renderQuiz();
}
function viewOf(n) { return Object.keys(S.dev.views).find(v => drawView(S.dev.views[v]).parts.has(n)); }
function renderQuiz(msg, tone) {
  const q = S.quiz, bar = $('#quizbar');
  bar.hidden = false;
  if (q.i >= q.qs.length) {
    bar.innerHTML = `<div class="qb-main"><span class="qb-k">Done</span><p><b>${q.score} of ${q.qs.length}</b> found on the first try without a hint.${q.score === q.qs.length ? ' A perfect run.' : ''}</p></div><div class="qb-act"><button type="button" class="btn" data-q="again">Play again</button><button type="button" class="btn ghost" data-q="quit">Close</button></div>`;
    return;
  }
  const p = q.qs[q.i];
  bar.innerHTML = `<div class="qb-main"><span class="qb-k">Question ${q.i + 1} of ${q.qs.length} · score ${q.score}</span><p>Find ${esc(p.q || p.name.toLowerCase())}.</p>${msg ? `<p class="qb-msg ${tone || ''}">${esc(msg)}</p>` : ''}</div>
    <div class="qb-act"><button type="button" class="btn ghost" data-q="hint">Hint</button><button type="button" class="btn ghost" data-q="skip">Show me</button><button type="button" class="btn ghost" data-q="quit" aria-label="Stop the quiz">Stop</button></div>`;
}
$('#quizbar').addEventListener('click', e => {
  const a = e.target.closest('[data-q]')?.dataset.q; if (!a || !S.quiz) return;
  const q = S.quiz, p = q.qs[q.i];
  if (a === 'quit') return endQuiz();
  if (a === 'again') return startQuiz();
  if (q.lock) return;
  if (a === 'hint') {
    q.hint = true;
    const v = viewOf(p.n);
    if (v !== S.view) { S.view = v; renderViewToggle(); renderViewer(); }
    drawHL(p.n, 'hint');
    renderQuiz(`It is one of the ${CATS[p.cat].label.toLowerCase()}, on the ${S.dev.views[v].label.toLowerCase()} view. Look for the pulsing outline.`);
  }
  if (a === 'skip') {
    q.miss = true; q.lock = true;
    const v = viewOf(p.n);
    if (v !== S.view) { S.view = v; renderViewToggle(); renderViewer(); }
    drawHL(p.n, 'ok'); flyToPart(p.n);
    renderQuiz(`Here it is: ${p.name}.`);
    setTimeout(nextQ, 1600);
  }
});
function quizAnswer(n) {
  const q = S.quiz; if (!q || q.lock || q.i >= q.qs.length) return;
  const p = q.qs[q.i];
  if (n === p.n) {
    if (!q.miss && !q.hint) q.score++;
    q.lock = true;
    drawHL(null, 'bad'); drawHL(n, 'ok');
    renderQuiz(`Correct: ${p.name}.`, 'good');
    setTimeout(nextQ, 900);
  } else {
    q.miss = true;
    drawHL(n, 'bad');
    const wrong = catOf(S.dev, n);
    const other = viewOf(p.n) !== S.view ? ` This one is on the ${S.dev.views[viewOf(p.n)].label.toLowerCase()} view.` : '';
    renderQuiz(`Not that one: you clicked ${wrong.name}. Try again.${other}`, 'bad');
  }
}
function nextQ() {
  const q = S.quiz; if (!q) return;
  q.i++; q.miss = false; q.hint = false; q.lock = false;
  ['ok', 'bad', 'hint'].forEach(k => drawHL(null, k));
  flyTo(S.fit, 250);
  renderQuiz();
}
function endQuiz(silent) {
  S.quiz = null; stage.classList.remove('quizzing');
  $('#quizbar').hidden = true;
  if (!silent) { ['ok', 'bad', 'hint'].forEach(k => drawHL(null, k)); placeBadges(); }
}

// ── Lesson ───────────────────────────────────────────────────────────────────
function renderLesson() {
  const d = S.dev;
  const cats = [...new Set(d.parts.map(p => p.cat))];
  const panes = [
    ['overview', 'Overview', `<h3>${esc(d.name)}</h3><p class="lede">${esc(d.intro)}</p><dl class="stats">${d.stats.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`],
    ['parts', 'On the panel', `<h3>On the panel</h3><p class="l-sub">${d.parts.length} parts, numbered like the badges above. Click one and the viewer zooms to it.</p><ol id="parts-list" class="parts">${d.parts.map(p => `<li data-part="${p.n}" class="c-${p.cat}"><button type="button"><span class="pn c-${p.cat}">${p.n}</span><span class="pt"><b>${esc(p.name)}</b><span>${esc(p.desc)}</span></span></button></li>`).join('')}</ol>`],
    ['specs', 'Specs', `<h3>Specs</h3><p class="l-sub">The data sheet in plain words.</p><dl class="specs">${d.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`],
    ['ports', 'Ports', `<h3>Ports and connectors</h3><p class="l-sub">What plugs in where. Hover any port on the panel for its exact name.</p><div class="portcards">${d.ports.map(p => `<article class="portcard c-${p.cat}"><span class="chip c-${p.cat}">${esc(CATS[p.cat].label)}</span><h4>${esc(p.title)}</h4><p>${esc(p.text)}</p></article>`).join('')}</div><ul class="legend">${cats.map(c => `<li><i class="c-${c}"></i>${esc(CATS[c].label)} <span>${esc(CATS[c].hint)}</span></li>`).join('')}</ul>`],
    ['commands', 'First commands', `<h3>First commands</h3><p class="l-sub">${esc(d.code.title)}.</p><div class="code"><div class="code-head"><span>${esc(d.code.lang)}</span><button type="button" class="btn ghost sm" id="copy-code">Copy</button></div><pre id="code-text"><code>${hl(d.code.text)}</code></pre></div>`],
    ['pitfalls', 'Strengths and pitfalls', `<h3>Strengths and pitfalls</h3><div class="sp"><div><p class="sp-k good">Strengths</p><ul>${d.strengths.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div><div><p class="sp-k bad">Watch out</p><ul>${d.pitfalls.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div></div>`],
    ['facts', 'Uses and facts', `<h3>Where it fits</h3><ul class="uses">${d.uses.map(u => `<li>${esc(u)}</li>`).join('')}</ul><h3 style="margin-top:28px">Facts</h3><ul class="facts">${d.facts.map(u => `<li>${esc(u)}</li>`).join('')}</ul>`],
  ];
  const cur = panes.some(p => p[0] === S.lessonTab) ? S.lessonTab : 'overview';
  $('#lesson-body').innerHTML = `<section class="lesson" aria-label="Lesson: ${esc(d.name)}">
    <div class="l-tabs" role="tablist" aria-label="Lesson sections">${panes.map(([k, label]) => `<button type="button" role="tab" id="lt-${k}" aria-controls="lp-${k}" aria-selected="${k === cur}" data-lt="${k}">${label}</button>`).join('')}</div>
    <div>${panes.map(([k, , html]) => `<div class="l-pane" role="tabpanel" id="lp-${k}" aria-labelledby="lt-${k}"${k === cur ? '' : ' hidden'}>${html}</div>`).join('')}</div></section>`;
  $$('#lesson-body [data-lt]').forEach(b => b.addEventListener('click', () => {
    S.lessonTab = b.dataset.lt;
    $$('#lesson-body [data-lt]').forEach(x => x.setAttribute('aria-selected', x === b));
    $$('#lesson-body .l-pane').forEach(p => { p.hidden = p.id !== 'lp-' + b.dataset.lt; });
  }));
  $$('#parts-list li').forEach(li => li.querySelector('button').addEventListener('click', () => {
    const n = +li.dataset.part;
    const hero = $('#stage');
    const r = hero.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) hero.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    selectPart(n, { fly: true });
  }));
  $('#copy-code').addEventListener('click', e => {
    const btn = e.currentTarget, text = d.code.text;
    const done = ok => { btn.textContent = ok ? 'Copied' : 'Select and copy'; setTimeout(() => { btn.textContent = 'Copy'; }, 1600); };
    try {
      navigator.clipboard.writeText(text).then(() => done(true), () => { selectCode(); done(false); });
    } catch (_) { selectCode(); done(false); }
  });
}
function selectCode() { const r = document.createRange(); r.selectNodeContents($('#code-text')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
// Light syntax colouring: comments and prompts only.
function hl(text) {
  return text.split('\n').map(line => {
    // A comment marker counts only at line start or after whitespace, so prompts like "switch#" stay code.
    const m = /^(.*?)((?:^|\s)(?:#|!|\/\/)(?:\s.*)?)$/.exec(line);
    let code = esc(m ? m[1] : line), cm = m ? `<span class="cm">${esc(m[2])}</span>` : '';
    code = code.replace(/^([\w-]+(?:\([\w-]+\))?[#>])/, '<span class="pr">$1</span>');
    return code + cm;
  }).join('\n');
}

// ── Compare table ───────────────────────────────────────────────────────────
function renderCompare() {
  const spec = TRACK_COMPARE[S.track];
  $('#compare-head').innerHTML = `<tr><th scope="col">Device</th>${spec.cols.map(([, label]) => `<th scope="col">${esc(label)}</th>`).join('')}</tr>`;
  $('#compare-body').innerHTML = pool().map(d => `
    <tr data-id="${d.id}" class="${d.id === S.dev.id ? 'on' : ''}" tabindex="0">
      <th scope="row"><b>${esc(d.short)}</b><span>${esc(d.name)}</span></th>
      ${spec.cols.map(([k], i) => `<td${i === spec.cols.length - 1 ? ' class="num"' : ''}>${esc(d.compare[k] ?? '—')}</td>`).join('')}
    </tr>`).join('');
  $('#compare-note').textContent = spec.note;
  const ref = REF_TABLES[S.track];
  $('#compare-ref').innerHTML = ref ? `<h3 class="ref-h">${esc(ref.title)}</h3><div class="table-wrap"><table class="cmp ref"><thead><tr>${ref.cols.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${ref.rows.map(r => `<tr>${r.map((v, i) => i ? `<td>${esc(v)}</td>` : `<th scope="row"><b>${esc(v)}</b></th>`).join('')}</tr>`).join('')}</tbody></table></div>${ref.foot ? `<p class="cmp-note">${esc(ref.foot)}</p>` : ''}` : '';
  $$('#compare-body tr').forEach(tr => {
    const go = () => { setDevice(tr.dataset.id, true); location.hash = SLUGS[S.track] + '-hardware'; };
    tr.addEventListener('click', go);
    tr.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
}

// ── Crimp a cable (T568B) ───────────────────────────────────────────────────
const crimp = { slots: Array(8).fill(null), tray: [] };
function crimpReset() { crimp.slots = Array(8).fill(null); crimp.tray = shuffle(T568B_ORDER.map(w => w.id)); renderCrimp(); }
const wireById = id => T568B_ORDER.find(w => w.id === id);
const wireEl = (w, attrs) => `<button type="button" class="wire ${w.stripe ? 'striped' : ''} w-${w.base}" ${attrs} aria-label="${esc(w.name)}"><span></span></button>`;
function renderCrimp(result) {
  $('#crimp-slots').innerHTML = crimp.slots.map((id, i) => {
    const w = id && wireById(id);
    const cls = result ? (result[i] ? 'good' : 'bad') : '';
    return `<li class="${cls}"><span class="pin">${i + 1}</span>${w ? wireEl(w, `data-slot="${i}"`) : `<span class="empty" aria-label="Pin ${i + 1} empty"></span>`}</li>`;
  }).join('');
  $('#crimp-tray').innerHTML = crimp.tray.map(id => wireEl(wireById(id), `data-wire="${id}"`)).join('') || '<p class="tray-empty">All eight wires are in the plug.</p>';
  $('#crimp-check').disabled = crimp.slots.some(s => !s);
}
$('#crimp').addEventListener('click', e => {
  const w = e.target.closest('[data-wire]'), s = e.target.closest('[data-slot]');
  if (w) { const i = crimp.slots.indexOf(null); if (i < 0) return; crimp.slots[i] = w.dataset.wire; crimp.tray = crimp.tray.filter(x => x !== w.dataset.wire); renderCrimp(); $('#crimp-msg').textContent = ''; }
  if (s) { const i = +s.dataset.slot; crimp.tray.push(crimp.slots[i]); crimp.slots[i] = null; renderCrimp(); $('#crimp-msg').textContent = ''; }
});
$('#crimp-check').addEventListener('click', () => {
  const res = crimp.slots.map((id, i) => id === T568B_ORDER[i].id);
  const ok = res.filter(Boolean).length;
  renderCrimp(res);
  const msg = $('#crimp-msg');
  if (ok === 8) { msg.textContent = 'All eight in T568B order. That cable would pass a tester.'; msg.className = 'crimp-msg good'; }
  else {
    const swapAB = crimp.slots.join() === ['wg', 'g', 'wo', 'b', 'wb', 'o', 'wn', 'n'].join();
    msg.textContent = swapAB ? 'That is T568A, a valid standard but not the one asked for. Mixing A and B on one cable makes a crossover.' : `${ok} of 8 pins are right. Click a wire in the plug to take it back out.`;
    msg.className = 'crimp-msg ' + (swapAB ? 'warn' : 'bad');
  }
});
$('#crimp-reset').addEventListener('click', () => { crimpReset(); $('#crimp-msg').textContent = ''; });

// ── Boot ────────────────────────────────────────────────────────────────────
renderRack();
const fromHash = (location.hash || '').replace(/^#hw-/, '');
setDevice(byId(fromHash) ? fromHash : (byId(store.get('nl-dev-net')) ? store.get('nl-dev-net') : 'home'), false);
crimpReset();
// The shell owns routing; it calls these when the hardware tab is shown or a device link is opened.
window.NetLab = {
  setDevice: id => { if (byId(id) && id !== S.dev.id) setDevice(id, true); },
  // Each track has its own shelf of devices; switching tracks restores the last device viewed there.
  setTrack: t => { if (t === S.track || !TRACK_COMPARE[t]) return; S.track = t; renderRack(); const saved = store.get('nl-dev-' + t); setDevice(pool().some(d => d.id === saved) ? saved : pool()[0].id, false); },
  track: () => S.track,
  // Renders a list of drawing primitives (used by the connector drill): { svg, bounds }.
  drawShapes: shapes => drawView({ shapes }),
  relayout: () => { if (stage.offsetParent) { renderViewer(); placeBadges(); } },
};
})();
