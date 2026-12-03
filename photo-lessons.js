// Ops Lab · Learn Photography: the scenes, the camera maths and the lessons.
// The camera is simulated with real optics: exposure follows EV = log2(N²/t) − log2(ISO/100), depth of field
// follows the thin-lens circle of confusion on a 36 × 24 mm sensor, and motion blur is how far the subject moves
// across the sensor while the shutter is open. Everything here is plain data and maths, so it can be tested
// without a browser; photo.js draws it.
(() => {
// ── Camera settings ─────────────────────────────────────────────────────────
const AP = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 22];
const SHUT = [1 / 4000, 1 / 2000, 1 / 1000, 1 / 500, 1 / 250, 1 / 125, 1 / 60, 1 / 30, 1 / 15, 1 / 8, 1 / 4, 1 / 2, 1, 2, 4];
const ISO = [100, 200, 400, 800, 1600, 3200, 6400, 12800];
const FL = [24, 35, 50, 85, 135, 200];
const WB = [['auto', 'Auto'], [5500, 'Daylight'], [6500, 'Cloudy'], [7500, 'Shade'], [3200, 'Tungsten'], [4000, 'Fluorescent']];
const shLabel = t => t >= 1 ? `${t}″` : `1/${Math.round(1 / t)}`;
const apLabel = n => `f/${n}`;
const wbLabel = w => (WB.find(x => x[0] === w) || ['', `${w} K`])[1];

// Scene units: the whole scene is 2400 × 1600; at 24 mm the frame shows a 1600 × 1067 window of it.
// An object H metres tall at D metres is 1067·H/D units tall. The rendered frame is 960 × 640 pixels.
const SW = 2400, SCH = 1600, CW = 960, CH = 640;
const viewW = f => 1600 * 24 / f;
const viewH = f => viewW(f) * 2 / 3;

// Deterministic randomness, so a scene looks the same every time.
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ── Drawing helpers (scene units) ───────────────────────────────────────────
const lin = (ctx, x0, y0, x1, y1, stops) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
const ell = (ctx, x, y, rx, ry, fill, rot = 0) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); };
const poly = (ctx, pts, fill) => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
const rrect = (ctx, x, y, w, h, r, fill) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); ctx.fillStyle = fill; ctx.fill(); };
const line = (ctx, pts, stroke, width, cap = 'round') => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.lineCap = cap; ctx.lineJoin = 'round'; ctx.stroke(); };
const ridge = (ctx, r, y0, amp, step, fill, base = SCH) => { const pts = [[-50, base]]; for (let x = -50; x <= SW + 50; x += step) pts.push([x, y0 + Math.sin(x / 260 + r() * 0.4) * amp * 0.5 + (r() - 0.5) * amp]); pts.push([SW + 50, base]); poly(ctx, pts, fill); };

// A person standing, feet at (x, feet), `h` units tall.
function person(ctx, x, feet, h, o) {
  const u = h / 100; // 1 u = 1% of height
  const head = feet - h, cy = head + 7 * u;
  line(ctx, [[x - 5 * u, feet - 46 * u], [x - 6 * u, feet - 2 * u]], o.legs, 9 * u, 'butt');
  line(ctx, [[x + 5 * u, feet - 46 * u], [x + 6 * u, feet - 2 * u]], o.legs, 9 * u, 'butt');
  ell(ctx, x - 7 * u, feet - 1.5 * u, 7 * u, 3 * u, '#222');
  ell(ctx, x + 8 * u, feet - 1.5 * u, 7 * u, 3 * u, '#222');
  poly(ctx, [[x - 16 * u, head + 19 * u], [x + 16 * u, head + 19 * u], [x + 15 * u, head + 58 * u], [x - 15 * u, head + 58 * u]], o.coat);
  line(ctx, [[x - 15 * u, head + 21 * u], [x - 19 * u, head + 40 * u], [x - 16 * u, head + 55 * u]], o.coat, 7 * u);
  line(ctx, [[x + 15 * u, head + 21 * u], [x + 19 * u, head + 40 * u], [x + 16 * u, head + 55 * u]], o.coat, 7 * u);
  ell(ctx, x - 16 * u, head + 57 * u, 3.5 * u, 4 * u, o.skin); ell(ctx, x + 16 * u, head + 57 * u, 3.5 * u, 4 * u, o.skin);
  rrect(ctx, x - 3.5 * u, head + 12 * u, 7 * u, 8 * u, 2 * u, o.skin);
  if (o.scarf) { line(ctx, [[x - 9 * u, head + 19 * u], [x + 9 * u, head + 19 * u]], o.scarf, 5 * u); line(ctx, [[x + 5 * u, head + 20 * u], [x + 7 * u, head + 32 * u]], o.scarf, 4 * u); }
  ell(ctx, x, cy, 7.5 * u, 9 * u, o.skin);
  ctx.beginPath(); ctx.ellipse(x, cy - 2 * u, 8 * u, 8 * u, 0, Math.PI, Math.PI * 2); ctx.fillStyle = o.hair; ctx.fill();
  ell(ctx, x - 7 * u, cy - 1 * u, 2 * u, 5 * u, o.hair);
  ell(ctx, x - 2.6 * u, cy + 0.5 * u, 0.9 * u, 0.9 * u, '#2a1d16'); ell(ctx, x + 2.6 * u, cy + 0.5 * u, 0.9 * u, 0.9 * u, '#2a1d16');
  line(ctx, [[x - 2 * u, cy + 4.5 * u], [x + 2 * u, cy + 4.5 * u]], '#a5604a', 0.8 * u);
}

// A real photo of a person (background removed) stands in for the drawn figure once it has loaded.
// The photo is cropped at the thighs; in it the face is 45.8% across and 20.4% down from the top.
const PERSON = typeof Image === 'undefined' ? null : Object.assign(new Image(), { decoding: 'async', src: 'img/person.webp' });
const FACE_X = 0.458, FACE_Y = 0.204;
const loaded = () => !!(PERSON && PERSON.complete && PERSON.naturalWidth > 0);
const waiting = [];
PERSON?.addEventListener('load', () => waiting.splice(0).forEach(f => f()));
// Run `f` once the photo arrives (only needed if it has not loaded yet).
const onAssets = f => { if (PERSON && !loaded()) waiting.push(f); };
// Draw the photo `h` units tall with the face centred on (fx, fy); otherwise draw the figure.
function photoPerson(ctx, fx, fy, h, fallback) {
  if (!loaded()) return fallback();
  const w = h * PERSON.naturalWidth / PERSON.naturalHeight;
  ctx.drawImage(PERSON, fx - w * FACE_X, fy - h * FACE_Y, w, h);
}

// ── Scenes ──────────────────────────────────────────────────────────────────
// Each layer has a distance in metres; `v` (m/s) makes it move while the shutter is open, along `dir`.
const PARK = {
  id: 'park', name: 'City park, midday sun', ev: 14, kelvin: 5500, horizon: 930,
  face: { x: 1200, y: 808 }, subject: { layer: 'person', h: 226 }, view: { cx: 1200, cy: 880 },
  layers: [
    { id: 'sky', dist: 10000, draw(ctx) {
      ctx.fillStyle = lin(ctx, 0, 0, 0, 960, [[0, '#4f8fd6'], [1, '#cfe5f8']]); ctx.fillRect(-100, -100, SW + 200, SCH + 200);
      const g = ctx.createRadialGradient(2000, 200, 0, 2000, 200, 420); g.addColorStop(0, 'rgba(255,250,230,.75)'); g.addColorStop(1, 'rgba(255,250,230,0)'); ctx.fillStyle = g; ctx.fillRect(1500, -200, 900, 900);
      const r = rng(4); for (let i = 0; i < 6; i++) { const x = 150 + i * 400 + r() * 120, y = 150 + r() * 260; for (let j = 0; j < 5; j++) ell(ctx, x + j * 55 - 110, y + Math.sin(j) * 18, 70 + r() * 30, 34 + r() * 14, 'rgba(255,255,255,.82)'); }
    } },
    { id: 'hills', dist: 3000, draw(ctx) { const r = rng(9); ridge(ctx, r, 820, 70, 60, '#93b5bd'); ridge(ctx, r, 880, 50, 70, '#7fa69a'); } },
    { id: 'trees', dist: 60, draw(ctx) {
      ctx.fillStyle = lin(ctx, 0, 920, 0, SCH, [[0, '#8cc06f'], [1, '#5c984a']]); ctx.fillRect(-100, 915, SW + 200, SCH);
      const r = rng(21);
      for (let i = 0; i < 16; i++) {
        const x = i * 160 + r() * 60 - 40, y = 860 + r() * 30, s = 0.8 + r() * 0.5;
        rrect(ctx, x - 9 * s, y, 18 * s, 70 * s, 4, '#5a4030');
        ['#2e6a3b', '#3f7d48', '#356f3f'].forEach((c, k) => ell(ctx, x + (k - 1) * 40 * s, y - 20 * s - (k === 1 ? 40 * s : 0), 70 * s, 62 * s, c));
      }
    } },
    { id: 'props', dist: 12, draw(ctx) {
      poly(ctx, [[1050, 940], [1350, 940], [1900, 1600], [500, 1600]], '#d9cba9');
      rrect(ctx, 420, 1035, 230, 20, 5, '#7a5236'); rrect(ctx, 420, 1065, 230, 14, 5, '#7a5236');
      rrect(ctx, 432, 1075, 12, 55, 3, '#3b3b3b'); rrect(ctx, 626, 1075, 12, 55, 3, '#3b3b3b');
      rrect(ctx, 1872, 660, 16, 470, 6, '#2f3437'); ell(ctx, 1880, 655, 34, 22, '#2f3437'); ell(ctx, 1880, 664, 22, 12, '#f6edc8');
    } },
    { id: 'person', dist: 4, draw(ctx) { photoPerson(ctx, 1200, 808, 240, () => person(ctx, 1200, 1220, 453, { legs: '#2c3e50', coat: '#c8553d', skin: '#e2b48f', hair: '#3b2a20', scarf: '#f2c14e' })); } },
    { id: 'flowers', dist: 1.5, draw(ctx) {
      const r = rng(33);
      for (let i = 0; i < 70; i++) { const a = r() * Math.PI, rad = 120 + r() * 240; ell(ctx, 1340 + Math.cos(a) * rad * 1.3, 1080 + 520 - Math.sin(a) * rad * 1.5 + 60, 40 + r() * 30, 18 + r() * 12, r() > 0.5 ? '#3f7f3a' : '#4f9446', r() * 3); }
      // A low hedge in front of the person (it hides where the photo is cropped), leaves on a loose grid.
      for (let y = 1000; y <= 1330; y += 34) for (let x = 1060; x <= 1390; x += 40) ell(ctx, x + (r() - 0.5) * 22, y + (r() - 0.5) * 14, 30 + r() * 18, 22 + r() * 10, ['#3f7f3a', '#4f9446', '#356f3f', '#478c40'][Math.floor(r() * 4)], r() * 3);
      for (let i = 0; i < 34; i++) { const x = 1060 + r() * 500, y = 990 + r() * 280, c = ['#e8507a', '#f2c14e', '#fff2f5', '#d94467'][i % 4]; for (let p = 0; p < 5; p++) ell(ctx, x + Math.cos(p * 1.26) * 13, y + Math.sin(p * 1.26) * 13, 11, 7, c, p * 1.26); ell(ctx, x, y, 7, 7, '#8a5a1e'); }
      for (let i = 0; i < 24; i++) ell(ctx, 120 + r() * 380, 1420 + r() * 200, 50, 16, i % 2 ? '#3f7f3a' : '#4f9446', r() * 3);
    } },
  ],
};

const street = dusk => ({
  id: dusk ? 'dusk' : 'street', name: dusk ? 'High street at dusk' : 'High street, overcast', ev: dusk ? 9 : 12, kelvin: dusk ? 5000 : 6500, horizon: 1000,
  face: { x: 1262, y: 1035 }, subject: { layer: 'rider', h: 270 }, view: { cx: 1200, cy: 1060 },
  layers: [
    { id: 'sky', dist: 10000, draw(ctx) { ctx.fillStyle = lin(ctx, 0, 0, 0, 900, dusk ? [[0, '#3e4f79'], [1, '#e8a070']] : [[0, '#a9b5c1'], [1, '#e3e7ea']]); ctx.fillRect(-100, -100, SW + 200, SCH + 200); } },
    { id: 'buildings', dist: 40, draw(ctx) {
      const r = rng(dusk ? 5 : 5), cols = ['#9a5b4a', '#c8b79e', '#7d8a96', '#b07f5c', '#8b7d70'];
      for (let i = 0, x = -60; x < SW + 60; i++) {
        const w = 200 + r() * 120, top = 420 + r() * 280; rrect(ctx, x, top, w - 8, 1010 - top, 0, cols[i % cols.length]);
        for (let wy = top + 40; wy < 960; wy += 70) for (let wx = x + 24; wx < x + w - 50; wx += 56) rrect(ctx, wx, wy, 30, 40, 2, dusk ? (r() > 0.45 ? '#ffd98a' : '#3a3f4d') : '#8fa3b5');
        x += w;
      }
    } },
    { id: 'road', dist: 12, draw(ctx) {
      ctx.fillStyle = '#b9b3aa'; ctx.fillRect(-100, 1000, SW + 200, 70);
      ctx.fillStyle = lin(ctx, 0, 1070, 0, SCH, [[0, '#55585e'], [1, '#3e4146']]); ctx.fillRect(-100, 1070, SW + 200, SCH);
      for (let x = -40; x < SW; x += 300) rrect(ctx, x, 1330, 130, 14, 3, '#e8e4d8');
    } },
    { id: 'rider', dist: 8, v: 6, dir: [1, 0], draw(ctx) {
      for (const wx of [1130, 1300]) { ctx.beginPath(); ctx.arc(wx, 1240, 46, 0, Math.PI * 2); ctx.strokeStyle = '#1d1d1f'; ctx.lineWidth = 9; ctx.stroke(); for (let k = 0; k < 6; k++) line(ctx, [[wx, 1240], [wx + Math.cos(k) * 42, 1240 + Math.sin(k) * 42]], '#8a8a8a', 2); }
      line(ctx, [[1130, 1240], [1195, 1160], [1270, 1160], [1300, 1240]], '#d23c3c', 9); line(ctx, [[1195, 1160], [1210, 1240], [1130, 1240]], '#d23c3c', 9); line(ctx, [[1270, 1160], [1282, 1128]], '#222', 7);
      line(ctx, [[1190, 1148], [1214, 1196], [1210, 1240]], '#222', 14); line(ctx, [[1190, 1148], [1236, 1072]], '#2f6fb3', 26);
      line(ctx, [[1240, 1080], [1280, 1128]], '#2f6fb3', 11);
      ell(ctx, 1258, 1042, 17, 19, '#d9a47f'); ctx.beginPath(); ctx.ellipse(1255, 1036, 22, 18, -0.2, Math.PI, Math.PI * 2); ctx.fillStyle = '#f2c14e'; ctx.fill();
    } },
    { id: 'posts', dist: 5, draw(ctx) {
      for (const x of [230, 2170]) { rrect(ctx, x - 10, 430, 20, 1200, 4, '#2b2f33'); rrect(ctx, x - 40, 420, 80, 22, 6, '#2b2f33'); if (dusk) { const g = ctx.createRadialGradient(x, 450, 0, x, 450, 120); g.addColorStop(0, 'rgba(255,227,163,.95)'); g.addColorStop(1, 'rgba(255,227,163,0)'); ctx.fillStyle = g; ctx.fillRect(x - 120, 330, 240, 240); } }
    } },
  ],
});

const FALLS = {
  id: 'falls', name: 'Waterfall at dusk', ev: 9, kelvin: 6000, horizon: 400,
  face: { x: 1200, y: 760 }, subject: { layer: 'water', h: 760 }, view: { cx: 1200, cy: 860 },
  layers: [
    { id: 'sky', dist: 10000, draw(ctx) { ctx.fillStyle = lin(ctx, 0, 0, 0, 700, [[0, '#7d90b3'], [1, '#f2c39a']]); ctx.fillRect(-100, -100, SW + 200, SCH + 200); } },
    { id: 'cliffs', dist: 30, draw(ctx) {
      const r = rng(12);
      ctx.fillStyle = '#5b7a8c'; ctx.fillRect(-100, 1140, SW + 200, 300);
      const rock = lin(ctx, 0, 300, 0, 1300, [[0, '#6a625a'], [1, '#3d3935']]);
      const left = [[-60, SCH]], right = [[SW + 60, SCH]];
      for (let y = 1250; y >= 330; y -= 60) left.push([1040 - (y < 420 ? 40 : 0) - r() * 40 - (1250 - y) * 0.05, y]);
      left.push([-60, 330 + r() * 60]);
      for (let y = 1250; y >= 330; y -= 60) right.push([1360 + (y < 420 ? 40 : 0) + r() * 40 + (1250 - y) * 0.05, y]);
      right.push([SW + 60, 300 + r() * 60]);
      poly(ctx, left, rock); poly(ctx, right, rock);
      for (let i = 0; i < 26; i++) { const y = 380 + r() * 820, x = r() > 0.5 ? r() * 950 : 1420 + r() * 950; line(ctx, [[x, y], [x + 120 + r() * 140, y + 8]], 'rgba(30,26,24,.45)', 5); }
      for (let i = 0; i < 40; i++) { const x = r() > 0.5 ? r() * 1000 : 1400 + r() * 1000; ell(ctx, x, 330 + r() * 50, 50 + r() * 40, 40, i % 2 ? '#3e5a35' : '#4c6b3f'); }
    } },
    { id: 'water', dist: 25, v: 3, dir: [0, 1], draw(ctx) {
      ctx.fillStyle = lin(ctx, 1030, 0, 1370, 0, [[0, '#a9c3d2'], [0.5, '#e6f0f5'], [1, '#a9c3d2']]); ctx.fillRect(1035, 400, 330, 760);
      const r = rng(7);
      for (let i = 0; i < 120; i++) { const x = 1040 + r() * 320, y = 400 + r() * 700, l = 20 + r() * 60; line(ctx, [[x, y], [x + (r() - 0.5) * 4, y + l]], r() > 0.5 ? '#ffffff' : '#7fa7bd', 3 + r() * 5); }
      for (let i = 0; i < 40; i++) ell(ctx, 1030 + r() * 340, 1150 + r() * 50, 40 + r() * 50, 14 + r() * 10, 'rgba(255,255,255,.85)');
    } },
    { id: 'rocks', dist: 6, draw(ctx) {
      const r = rng(31);
      poly(ctx, [[-60, SCH + 40], [-60, 1350], [300, 1290], [620, 1330], [900, 1420], [1100, 1470], [1500, 1440], [1800, 1330], [2150, 1300], [SW + 60, 1360], [SW + 60, SCH + 40]], '#3a3633');
      for (let i = 0; i < 30; i++) ell(ctx, r() * SW, 1360 + r() * 200, 60 + r() * 60, 18 + r() * 12, i % 3 ? '#56703f' : '#2f2c2a', r() * 0.4);
    } },
  ],
};

const CAFE = {
  id: 'cafe', name: 'Café under warm lamps', ev: 7, kelvin: 3200, horizon: 1000,
  face: { x: 1180, y: 600 }, subject: { layer: 'barista', h: 760 }, view: { cx: 1200, cy: 820 },
  layers: [
    { id: 'wall', dist: 8, draw(ctx) {
      ctx.fillStyle = '#d8cdbd'; ctx.fillRect(-100, -100, SW + 200, SCH + 200);
      const r = rng(17);
      for (const y of [330, 560]) { rrect(ctx, 150, y, 700, 18, 3, '#8a6a4f'); for (let x = 175; x < 830; x += 70) { const h = 60 + r() * 60; rrect(ctx, x, y - h, 44, h, 8, ['#5b7d8a', '#c79a3a', '#8f4f45', '#6f8b55', '#eae4d6'][Math.floor(r() * 5)]); } }
      rrect(ctx, 1500, 220, 520, 360, 10, '#2f3a33'); ctx.strokeStyle = '#8a6a4f'; ctx.lineWidth = 14; ctx.strokeRect(1500, 220, 520, 360);
      for (let i = 0; i < 6; i++) rrect(ctx, 1550, 270 + i * 50, 200 + r() * 220, 12, 4, 'rgba(240,236,226,.85)');
      for (const [x, y] of [[480, 210], [1050, 190], [2250, 230]]) { line(ctx, [[x, -100], [x, y - 40]], '#2d2a27', 4); poly(ctx, [[x - 30, y - 40], [x + 30, y - 40], [x + 60, y + 10], [x - 60, y + 10]], '#2d2a27'); const g = ctx.createRadialGradient(x, y + 18, 0, x, y + 18, 130); g.addColorStop(0, 'rgba(255,250,235,1)'); g.addColorStop(0.25, 'rgba(255,246,220,.85)'); g.addColorStop(1, 'rgba(255,246,220,0)'); ctx.fillStyle = g; ctx.fillRect(x - 140, y - 110, 280, 280); }
    } },
    { id: 'counter', dist: 5, draw(ctx) {
      ctx.fillStyle = '#6b4f3a'; ctx.fillRect(-100, 1000, SW + 200, SCH); rrect(ctx, -100, 990, SW + 200, 46, 6, '#8b6a50');
      rrect(ctx, 1650, 800, 300, 200, 14, '#b8bcc0'); rrect(ctx, 1680, 830, 240, 60, 8, '#8c9196'); rrect(ctx, 1700, 900, 26, 60, 4, '#2d2d2d'); rrect(ctx, 1860, 900, 26, 60, 4, '#2d2d2d');
    } },
    { id: 'barista', dist: 3, draw(ctx) {
      // The photo, 760 units tall, with the face at (1180, 600) and the crop below the frame; the drawn barista is the fallback.
      if (photoPerson(ctx, 1180, 600, 760, () => 'drawn') !== 'drawn') return;
      const x = 1180;
      poly(ctx, [[x - 150, 700], [x + 150, 700], [x + 190, 1060], [x - 190, 1060]], '#e9e4da');
      poly(ctx, [[x - 105, 760], [x + 105, 760], [x + 140, 1060], [x - 140, 1060]], '#3d4b5c');
      rrect(ctx, x - 26, 640, 52, 70, 14, '#d9a47f');
      line(ctx, [[x + 150, 720], [x + 200, 860], [x + 110, 930]], '#e9e4da', 56);
      ell(ctx, x + 100, 935, 26, 24, '#d9a47f');
      rrect(ctx, x + 60, 880, 70, 80, 10, '#f5f2ec'); ell(ctx, x + 95, 884, 33, 9, '#5a3a22');
      ell(ctx, x, 600, 58, 70, '#d9a47f');
      ctx.beginPath(); ctx.ellipse(x, 585, 62, 62, 0, Math.PI * 1.02, Math.PI * 1.98); ctx.fillStyle = '#2a1d16'; ctx.fill(); ell(ctx, x - 6, 515, 34, 26, '#2a1d16');
      ell(ctx, x - 20, 605, 5, 5, '#2a1d16'); ell(ctx, x + 20, 605, 5, 5, '#2a1d16'); line(ctx, [[x - 14, 640], [x + 14, 640]], '#9b5a45', 5);
    } },
    { id: 'table', dist: 1.6, draw(ctx) {
      ctx.fillStyle = lin(ctx, 0, 1380, 0, SCH, [[0, '#8a6a4f'], [1, '#6b4f3a']]); ctx.fillRect(-100, 1380, SW + 200, SCH);
      for (let i = 0; i < 8; i++) line(ctx, [[-100, 1410 + i * 26], [SW + 100, 1400 + i * 28]], 'rgba(60,40,28,.35)', 3);
      ell(ctx, 640, 1440, 170, 34, '#f5f2ec'); rrect(ctx, 560, 1300, 160, 140, 24, '#f5f2ec'); ell(ctx, 640, 1302, 80, 18, '#5a3a22'); line(ctx, [[720, 1330], [770, 1350], [720, 1400]], '#f5f2ec', 16);
      rrect(ctx, 1840, 1270, 120, 140, 14, '#b9674a'); for (let i = 0; i < 9; i++) ell(ctx, 1900 + Math.cos(i) * 60, 1230 - Math.sin(i * 1.3) * 50, 40, 16, '#4f7d3f', i);
    } },
  ],
};

const LAKE = {
  id: 'lake', name: 'Mountain lake, bright sun', ev: 15, kelvin: 5500, tilt0: 3, horizon: 900,
  face: { x: 1500, y: 985 }, subject: { layer: 'boat', h: 60 }, view: { cx: 1200, cy: 820 },
  layers: [
    { id: 'sky', dist: 10000, draw(ctx) {
      ctx.fillStyle = lin(ctx, 0, 0, 0, 900, [[0, '#6fa6df'], [1, '#cfe3f7']]); ctx.fillRect(-300, -300, SW + 600, SCH + 600);
      const r = rng(41); for (let i = 0; i < 5; i++) { const x = 200 + i * 480 + r() * 100, y = 160 + r() * 180; for (let j = 0; j < 4; j++) ell(ctx, x + j * 60 - 90, y + Math.sin(j) * 14, 80, 30, '#e6eef7'); }
    } },
    { id: 'mountains', dist: 5000, draw(ctx) {
      poly(ctx, [[-300, 900], [-300, 700], [250, 520], [520, 640], [900, 430], [1250, 610], [1600, 470], [2000, 640], [2400, 520], [2700, 700], [2700, 900]], '#6f87a3');
      for (const [x, y] of [[250, 520], [900, 430], [1600, 470], [2400, 520]]) poly(ctx, [[x, y], [x + 90, y + 70], [x + 40, y + 60], [x, y + 85], [x - 40, y + 60], [x - 90, y + 70]], '#dfe8f2');
      poly(ctx, [[-300, 900], [-300, 780], [400, 720], [1100, 790], [1800, 730], [2700, 800], [2700, 900]], '#58708f');
    } },
    { id: 'lake', dist: 300, draw(ctx) {
      ctx.fillStyle = lin(ctx, 0, 900, 0, SCH, [[0, '#4d7fa0'], [1, '#2a5269']]); ctx.fillRect(-300, 900, SW + 600, SCH + 300);
      ctx.fillStyle = '#3d5a3e'; ctx.fillRect(-300, 893, SW + 600, 14);
      const r = rng(8); for (let i = 0; i < 40; i++) rrect(ctx, r() * SW, 930 + r() * 600, 80 + r() * 200, 4, 2, 'rgba(207,227,247,.35)');
    } },
    { id: 'boat', dist: 300, draw(ctx) { poly(ctx, [[1470, 985], [1535, 985], [1525, 998], [1478, 998]], '#c0392b'); poly(ctx, [[1500, 940], [1500, 984], [1528, 984]], '#f4f4f0'); line(ctx, [[1500, 938], [1500, 986]], '#333', 2); } },
    { id: 'pines', dist: 40, draw(ctx) {
      for (const [x0, x1] of [[-300, 380], [2020, 2700]]) for (let x = x0; x < x1; x += 70) {
        const top = 300 + ((x * 37) % 200), w = 120;
        for (let k = 0; k < 6; k++) poly(ctx, [[x, top + k * 110], [x - w / 2 - k * 14, top + k * 110 + 160], [x + w / 2 + k * 14, top + k * 110 + 160]], k % 2 ? '#1c2b22' : '#22352a');
        rrect(ctx, x - 10, top + 700, 20, 700, 4, '#0f1712');
      }
      ctx.fillStyle = '#0f1712'; ctx.fillRect(-300, 1420, 720, 400); ctx.fillRect(1980, 1420, 720, 400);
    } },
  ],
};
const SCENES = { park: PARK, street: street(false), dusk: street(true), falls: FALLS, cafe: CAFE, lake: LAKE };

// ── The maths ───────────────────────────────────────────────────────────────
// Where a scene point lands in the frame, as 0–1 across and down.
function frame(sc, s, x, y) {
  const a = ((sc.tilt0 || 0) + s.tilt) * Math.PI / 180, k = CW / viewW(s.f);
  const dx = x - s.cx, dy = y - s.cy, rx = dx * Math.cos(a) - dy * Math.sin(a), ry = dx * Math.sin(a) + dy * Math.cos(a);
  return { u: 0.5 + rx * k / CW, v: 0.5 + ry * k / CH };
}
const wbK = (sc, w) => w === 'auto' ? sc.kelvin + (sc.kelvin < 4500 ? 900 : 0) : w; // auto white balance leaves warm light a little warm
const THIRDS = [[1 / 3, 1 / 3], [2 / 3, 1 / 3], [1 / 3, 2 / 3], [2 / 3, 2 / 3]];

// Everything a lesson can ask about a shot. Blur figures are in pixels of the 960-pixel-wide frame.
function measure(sc, s) {
  const setEV = Math.log2(s.N * s.N / s.t) - Math.log2(s.iso / 100);
  const coc = d => { const F = s.f, S = s.focus * 1000, D = d * 1000; if (S <= F) return 30; return Math.min(30, (F * F / (s.N * (S - F))) * Math.abs(D - S) / D / 36 * CW); };
  const blur = {}, motion = {};
  for (const L of sc.layers) { blur[L.id] = coc(L.dist); motion[L.id] = L.v ? L.v * s.f / L.dist / 36 * CW * s.t : 0; }
  const face = frame(sc, s, sc.face.x, sc.face.y), sub = sc.subject;
  const thirds = Math.min(...THIRDS.map(([x, y]) => Math.hypot(face.u - x, face.v - y)));
  const hz = frame(sc, s, s.cx, sc.horizon);
  return {
    offset: sc.ev - setEV, setEV, blur, motion,
    subjectBlur: blur[sub.layer], subjectMotion: motion[sub.layer],
    shake: s.tripod ? 0 : 1.2 * s.f * s.t, iso: s.iso, wbErr: wbK(sc, s.wb) - sc.kelvin, wbK: wbK(sc, s.wb),
    face: { ...face, in: face.u >= 0.1 && face.u <= 0.9 && face.v >= 0.1 && face.v <= 0.9 }, thirds,
    frac: sub.h / viewH(s.f), level: (sc.tilt0 || 0) + s.tilt, hv: hz.v,
  };
}

// ── Lessons ─────────────────────────────────────────────────────────────────
const MODULES = [
  { id: 'exposure', name: 'Light and exposure', blurb: 'What makes a photo bright or dark, and the two settings that also change how it looks.' },
  { id: 'triangle', name: 'ISO and the triangle', blurb: 'Low light, noise, camera shake and balancing all three settings at once.' },
  { id: 'lens', name: 'Lenses, focus and colour', blurb: 'Focal length, choosing what is sharp, and getting colours right indoors.' },
  { id: 'comp', name: 'Composition', blurb: 'Where to put the subject, straight horizons and reading the histogram.' },
];
const ok = m => Math.abs(m.offset) <= 0.5;
const LESSONS = [
  { id: 'meter', mod: 'exposure', mins: 4, title: 'Meet the camera and the meter', scene: 'park',
    intro: ['A photo is light collected on a sensor. Too much and it is <b>overexposed</b>: washed out, with white where detail should be. Too little and it is <b>underexposed</b>: dark and muddy.',
      'The <b>light meter</b> under the viewfinder measures the scene and shows how far your settings are from a normal exposure, in <b>stops</b>. One stop is double or half the light. The needle at 0 means the camera thinks the exposure is right.',
      'In this lesson only the <b>shutter speed</b> is unlocked: how long the sensor is exposed. 1/250 lets in half the light of 1/125. Click <b>−</b> and <b>+</b> next to Shutter and watch the picture and the meter.'],
    keys: [['Exposure', 'how much light reaches the sensor'], ['Stop', 'double or half the light'], ['Meter', 'shows how many stops too bright (+) or dark (−)'], ['Shutter speed', 'how long the shutter stays open, e.g. 1/250 s']],
    start: { N: 8, t: 1 / 15, iso: 100, f: 50, wb: 5500, tripod: true, tilt: 0, focus: 'person' }, lock: ['N', 'iso', 'f', 'wb', 'tripod', 'tilt', 'pan'], report: [],
    tasks: [
      { text: 'Take any photo: press <b>Take photo</b>. It is far too bright.', how: 'Just press Take photo.', check: () => true, try: {} },
      { text: 'Bring the meter to 0 and take a correctly exposed photo.', how: 'Shutter 1/250 (faster shutter = less light).', check: ok, try: { t: 1 / 250 } },
      { text: 'Now take one about two stops too dark (meter near −2).', how: 'Shutter 1/1000: two stops less light than 1/250.', check: m => m.offset >= -2.5 && m.offset <= -1.5, try: { t: 1 / 1000 } },
    ],
    recap: ['A stop is double or half the light: 1/125 → 1/250 is one stop darker.', 'The meter shows how many stops your settings are from a normal exposure.', 'Faster shutter speeds let in less light.'] },
  { id: 'aperture', mod: 'exposure', mins: 5, title: 'Aperture and depth of field', scene: 'park',
    intro: ['The <b>aperture</b> is the hole in the lens. It is written as an <b>f-number</b>: f/2.8 is a wide hole, f/16 is a tiny one. Confusingly, a <i>smaller</i> number means a <i>bigger</i> hole and more light.',
      'Aperture also sets the <b>depth of field</b>: how much of the scene, front to back, looks sharp. A wide aperture (f/1.4–f/2.8) blurs the background and makes a person stand out. A narrow one (f/11–f/22) keeps everything sharp, which landscapes need.',
      'Each full step (f/2.8 → f/4 → f/5.6 …) halves the light, so when you change the aperture, change the shutter speed the opposite way to keep the meter at 0.'],
    keys: [['Aperture', 'the size of the lens opening'], ['f-number', 'f/2.8 = wide, f/16 = narrow'], ['Depth of field', 'how deep the sharp zone is'], ['Bokeh', 'the soft blur behind the subject']],
    start: { N: 8, t: 1 / 250, iso: 100, f: 85, wb: 5500, tripod: true, tilt: 0, focus: 'person' }, lock: ['iso', 'f', 'wb', 'tripod', 'tilt'], report: ['bg', 'subject'],
    tasks: [
      { text: 'Portrait look: aperture <b>f/2.8 or wider</b>, the trees behind clearly blurred, the person sharp and the exposure right.', how: 'f/2.8 and 1/2000 (or f/2 and 1/4000).', check: (m, s) => s.N <= 2.8 && m.blur.trees >= 6 && m.subjectBlur <= 1.5 && ok(m), try: { N: 2.8, t: 1 / 2000 } },
      { text: 'Landscape look: aperture <b>f/16 or narrower</b> so the trees are nearly sharp, still correctly exposed.', how: 'f/16 and 1/60.', check: (m, s) => s.N >= 16 && m.blur.trees <= 3 && ok(m), try: { N: 16, t: 1 / 60 } },
    ],
    recap: ['Smaller f-number = wider aperture = more light and less depth of field.', 'Wide apertures blur the background; narrow ones keep the scene sharp.', 'Trade aperture against shutter speed to keep the same exposure.'] },
  { id: 'shutter', mod: 'exposure', mins: 4, title: 'Shutter speed and motion', scene: 'street',
    intro: ['Shutter speed decides how <b>movement</b> looks. While the shutter is open, anything that moves smears across the sensor.',
      'A cyclist at 20 km/h crosses this frame fast: at <b>1/1000 s</b> they are frozen; at <b>1/60 s</b> they become a streak that says “speed”. Both can be right; it depends on the story.',
      'The camera is on a tripod here and ISO is fixed at 400. Adjust shutter and aperture together to keep the exposure right.'],
    keys: [['Freeze', 'fast shutter, 1/1000 s or quicker for moving people'], ['Motion blur', 'a slow shutter shows movement'], ['Equivalent exposure', 'faster shutter + wider aperture = same brightness']],
    start: { N: 8, t: 1 / 60, iso: 400, f: 50, wb: 6500, tripod: true, tilt: 0, focus: 'rider' }, lock: ['iso', 'f', 'wb', 'tripod', 'tilt'], report: ['motion'],
    tasks: [
      { text: 'Freeze the cyclist: motion blur under 1.5 pixels and a correct exposure.', how: 'Shutter 1/1000 and aperture f/4.', check: m => m.subjectMotion <= 1.5 && ok(m), try: { t: 1 / 1000, N: 4 } },
      { text: 'Show the speed: at least 15 pixels of motion blur on the cyclist, still correctly exposed.', how: 'Shutter 1/60 and aperture f/16.', check: m => m.subjectMotion >= 15 && ok(m), try: { t: 1 / 60, N: 16 } },
    ],
    recap: ['Fast shutter speeds freeze movement; slow ones show it as blur.', 'Each stop faster on the shutter needs a stop wider on the aperture to stay correctly exposed.'] },
  { id: 'iso', mod: 'triangle', mins: 4, title: 'ISO, noise and camera shake', scene: 'cafe',
    intro: ['Indoors there is far less light. A slow shutter speed lets more in, but your hands are not perfectly still: below about <b>1 / focal length</b> (1/35 s on a 35 mm lens) the whole picture smears with <b>camera shake</b>.',
      '<b>ISO</b> brightens the picture electronically. ISO 200 is one stop brighter than ISO 100, ISO 400 two stops. The price is <b>noise</b>: grain that grows as ISO rises.',
      'You are hand-holding the camera at f/2.8. Find the balance between shutter speed and ISO.'],
    keys: [['ISO', 'electronic brightening; double ISO = one stop'], ['Noise', 'grain from high ISO'], ['Camera shake', 'blur from your hands moving'], ['1 / focal length', 'slowest safe hand-held shutter speed']],
    start: { N: 2.8, t: 1 / 60, iso: 100, f: 35, wb: 3200, tripod: false, tilt: 0, focus: 'barista' }, lock: ['N', 'f', 'wb', 'tripod', 'tilt'], report: ['shake', 'iso'],
    tasks: [
      { text: 'Get a correctly exposed photo with no camera shake (under 1.5 pixels).', how: 'ISO 400 at 1/60.', check: m => m.shake <= 1.5 && ok(m), try: { iso: 400, t: 1 / 60 } },
      { text: 'Do it again with the lowest ISO possible: ISO 200 or less, no shake, correct exposure.', how: 'ISO 200 at 1/30: as slow as your hands allow.', check: (m, s) => s.iso <= 200 && m.shake <= 1.5 && ok(m), try: { iso: 200, t: 1 / 30 } },
      { text: 'See the cost: take any photo at <b>ISO 6400 or higher</b> and look at the grain.', how: 'Turn ISO up to 6400.', check: (m, s) => s.iso >= 6400, try: { iso: 6400, t: 1 / 1000 } },
    ],
    recap: ['Hand-held, keep the shutter at 1 / focal length or faster.', 'ISO brightens the image but adds noise, so use the lowest ISO that works.'] },
  { id: 'triangle', mod: 'triangle', mins: 5, title: 'Balancing the exposure triangle', scene: 'dusk',
    intro: ['Aperture, shutter speed and ISO together make the <b>exposure triangle</b>. Each one brightens or darkens the photo, and each has a side effect: depth of field, motion blur, noise.',
      'At dusk, a passing cyclist is the hardest case: you need a fast shutter to freeze them, but there is little light. Open the aperture wide and raise the ISO as much as you need, but no further.',
      'All three settings are unlocked. You are hand-holding a 50 mm lens.'],
    keys: [['Exposure triangle', 'aperture + shutter + ISO'], ['Priorities', 'decide which side effect matters most, then balance the others']],
    start: { N: 8, t: 1 / 60, iso: 100, f: 50, wb: 5000, tripod: false, tilt: 0, focus: 'rider' }, lock: ['f', 'wb', 'tripod', 'tilt'], report: ['motion', 'iso'],
    tasks: [
      { text: 'Freeze the cyclist (motion blur 2 pixels or less) with a correct exposure, keeping ISO at 1600 or below.', how: 'f/2, 1/500 and ISO 400.', check: (m, s) => m.subjectMotion <= 2.05 && ok(m) && s.iso <= 1600 && m.shake <= 1.5, try: { N: 2, t: 1 / 500, iso: 400 } },
    ],
    recap: ['Choose the setting that matters most for the shot first (here, a fast shutter).', 'Then open the aperture, and raise ISO only as far as you must.'] },
  { id: 'water', mod: 'triangle', mins: 5, title: 'Silky water with a slow shutter', scene: 'falls',
    intro: ['A slow shutter turns moving water into smooth silk. A quarter of a second is usually enough.',
      'No one can hand-hold a camera that long without shake, so photographers use a <b>tripod</b>. Turn it on with the Tripod button.',
      'At dusk the light is low enough for a slow shutter without overexposing. Use a narrow aperture and base ISO.'],
    keys: [['Tripod', 'removes camera shake for long exposures'], ['Long exposure', 'a shutter speed of around 1/4 s or slower']],
    start: { N: 8, t: 1 / 60, iso: 100, f: 35, wb: 6000, tripod: false, tilt: 0, focus: 'water' }, lock: ['f', 'wb', 'tilt'], report: ['water', 'shake'],
    tasks: [
      { text: 'Silky water: at least 20 pixels of blur on the falls, no camera shake, correct exposure.', how: 'Tripod on, f/11, 1/4 and ISO 100.', check: m => m.motion.water >= 20 && m.shake <= 1.5 && ok(m), try: { tripod: true, N: 11, t: 1 / 4, iso: 100 } },
      { text: 'The opposite: freeze the droplets (water blur 1.5 pixels or less), no shake, correct exposure.', how: 'f/2.8, 1/125 and ISO 200 (tripod optional).', check: m => m.motion.water <= 1.5 && m.shake <= 1.5 && ok(m), try: { N: 2.8, t: 1 / 125, iso: 200 } },
    ],
    recap: ['Slow shutter + tripod = smooth water; fast shutter = frozen droplets.', 'For long exposures, use base ISO and a narrow aperture to avoid overexposing.'] },
  { id: 'focal', mod: 'lens', mins: 4, title: 'Focal length: wide and tele', scene: 'park',
    intro: ['The <b>focal length</b>, in millimetres, sets how much of the scene the lens sees. <b>24 mm</b> is wide: the whole park. <b>85–200 mm</b> is telephoto: it brings the subject closer without you moving.',
      'Zooming in also crops: at long focal lengths you have to aim carefully. <b>Drag the picture</b> to point the camera.',
      'Exposure is fixed for you. Change the focal length and framing.'],
    keys: [['Focal length', 'how wide or tight the view is'], ['Wide angle', '24–35 mm'], ['Standard', 'around 50 mm, close to what your eyes see'], ['Telephoto', '85 mm and longer']],
    start: { N: 8, t: 1 / 250, iso: 100, f: 50, wb: 5500, tripod: true, tilt: 0, focus: 'person' }, lock: ['N', 't', 'iso', 'wb', 'tripod', 'tilt'], report: ['frac'],
    tasks: [
      { text: 'Show the whole scene: take a photo at <b>24 mm</b>.', how: 'Focal length 24 mm.', check: (m, s) => s.f === 24, try: { f: 24 } },
      { text: 'Half-length portrait: the person, down to the hedge, fills 60–100% of the frame height with their face in the picture.', how: '85 mm.', check: m => m.frac >= 0.6 && m.frac <= 1 && m.face.in, try: { f: 85 } },
      { text: 'Head and shoulders: <b>135 mm or longer</b>, with the face well inside the frame (drag to aim).', how: '135 mm, then drag the picture down a little so the face is not at the edge.', check: (m, s) => s.f >= 135 && m.face.in, try: { f: 135, cy: 820 } },
    ],
    recap: ['Short focal lengths show more; long ones magnify and crop.', 'With a telephoto lens, small movements of the camera move the frame a lot.'] },
  { id: 'focus', mod: 'lens', mins: 4, title: 'Focus where it matters', scene: 'park',
    intro: ['With a wide aperture the sharp zone is thin, so <b>where you focus</b> decides the photo. In portraits, focus on the eyes.',
      'The camera has focused on the trees in the background. <b>Click on the picture</b> to move the focus point, then take the shot.'],
    keys: [['Focus point', 'the part of the scene that will be sharpest'], ['Shallow focus', 'only a thin slice is sharp at f/2']],
    start: { N: 2, t: 1 / 4000, iso: 100, f: 85, wb: 5500, tripod: true, tilt: 0, focus: 'trees', cx: 1230, cy: 880 }, lock: ['N', 't', 'iso', 'f', 'wb', 'tripod', 'tilt'], report: ['subject', 'fore'],
    tasks: [
      { text: 'Focus on the person and take a photo where they are sharp (under 1.5 pixels of blur).', how: 'Click on the person’s face, then Take photo.', check: m => m.subjectBlur <= 1.5, try: { focus: 'person' } },
      { text: 'Now the opposite: focus on the flowers so they are sharp and the person is soft (6+ pixels).', how: 'Click on a flower near the bottom right.', check: m => m.blur.flowers <= 1.5 && m.subjectBlur >= 6, try: { focus: 'flowers' } },
    ],
    recap: ['At wide apertures, choose the focus point deliberately.', 'For people, the eyes should be the sharpest thing in the frame.'] },
  { id: 'wb', mod: 'lens', mins: 3, title: 'White balance', scene: 'cafe',
    intro: ['Light has a colour, measured in <b>kelvin</b>. Lamps are warm and orange (about 3200 K); daylight is around 5500 K; shade is blue (7500 K).',
      'Your eyes adjust automatically, but the camera has to be told. Set <b>white balance</b> to match the light and whites look white; get it wrong and everything turns orange or blue.',
      'This café is lit by tungsten lamps. The camera is set to Daylight.'],
    keys: [['White balance', 'tells the camera what colour the light is'], ['Kelvin', 'colour temperature: low = warm, high = cool'], ['Auto WB', 'good outdoors, often too warm under lamps']],
    start: { N: 2.8, t: 1 / 30, iso: 200, f: 35, wb: 5500, tripod: true, tilt: 0, focus: 'barista' }, lock: ['N', 't', 'iso', 'f', 'tripod', 'tilt'], report: ['wb'],
    tasks: [
      { text: 'Try the camera’s <b>Auto</b> white balance and take a photo. Is it neutral?', how: 'White balance: Auto.', check: (m, s) => s.wb === 'auto', try: { wb: 'auto' } },
      { text: 'Get neutral colours: white balance within 300 K of the light.', how: 'White balance: Tungsten (3200 K).', check: m => Math.abs(m.wbErr) <= 300, try: { wb: 3200 } },
    ],
    recap: ['Match white balance to the light: Tungsten indoors, Daylight in sun, Shade or Cloudy outdoors in soft light.', 'Auto white balance often leaves lamp-lit scenes too warm.'] },
  { id: 'thirds', mod: 'comp', mins: 3, title: 'The rule of thirds', scene: 'park',
    intro: ['A subject dead in the middle often looks static. The <b>rule of thirds</b> divides the frame into a 3 × 3 grid; placing the subject on one of the four <b>intersections</b> usually feels more natural.',
      'The grid is on. <b>Drag the picture</b> to move the camera until the person’s face sits on an intersection.'],
    keys: [['Rule of thirds', 'put the subject on a third line or intersection'], ['Grid', 'an overlay to help you frame'], ['Looking room', 'leave space on the side the subject faces']],
    start: { N: 8, t: 1 / 250, iso: 100, f: 50, wb: 5500, tripod: true, tilt: 0, focus: 'person', grid: true }, lock: ['N', 't', 'iso', 'f', 'wb', 'tripod', 'tilt'], report: ['thirds'],
    tasks: [
      { text: 'Put the face on a <b>left-hand</b> intersection and take the photo.', how: 'Drag the picture to the left until the face is on the left vertical line.', check: m => m.thirds <= 0.05 && m.face.u < 0.5, try: { cx: 1328 } },
      { text: 'Now on a <b>right-hand</b> intersection.', how: 'Drag the picture to the right.', check: m => m.thirds <= 0.05 && m.face.u > 0.5, try: { cx: 1072 } },
    ],
    recap: ['Placing the subject on a third gives the picture balance and direction.', 'Use the grid until it becomes habit.'] },
  { id: 'level', mod: 'comp', mins: 3, title: 'Level the horizon', scene: 'lake',
    intro: ['A tilted horizon is the quickest way to make a landscape feel wrong. Water especially looks like it is about to pour out of the frame.',
      'The camera is held slightly crooked. Use the <b>Level</b> slider to rotate it, then drag the picture so the horizon sits on a third line rather than cutting the picture in half.'],
    keys: [['Horizon', 'where the land or water meets the sky'], ['Level', 'rotate until the horizon is straight']],
    start: { N: 8, t: 1 / 500, iso: 100, f: 35, wb: 5500, tripod: true, tilt: 0, focus: 'lake', grid: true }, lock: ['N', 't', 'iso', 'f', 'wb', 'tripod'], report: ['level'],
    tasks: [
      { text: 'Straighten the horizon to within half a degree and take the photo.', how: 'Level −3°.', check: m => Math.abs(m.level) <= 0.5, try: { tilt: -3 } },
      { text: 'Level, with the horizon on the upper or lower third line.', how: 'Level −3°, then drag the picture down a little until the horizon sits on the lower grid line.', check: m => Math.abs(m.level) <= 0.5 && Math.min(Math.abs(m.hv - 1 / 3), Math.abs(m.hv - 2 / 3)) <= 0.04, try: { tilt: -3, cy: 778 } },
    ],
    recap: ['Always check the horizon before you press the shutter.', 'A horizon on a third looks calmer than one through the middle.'] },
  { id: 'histogram', mod: 'comp', mins: 4, title: 'Read the histogram', scene: 'lake',
    intro: ['The <b>histogram</b> next to the meter is a graph of every pixel from black (left) to white (right). A wall of pixels against the right edge means <b>clipped highlights</b>: pure white with no detail, which can never be recovered.',
      'The meter averages the whole scene, so in bright, high-contrast light it can be fooled. Trust the histogram: expose so the brightest part, the sky, stops just short of the right edge.',
      'Aperture and ISO are fixed; use the shutter speed.'],
    keys: [['Histogram', 'pixels from dark (left) to bright (right)'], ['Clipping', 'pure white or black, detail lost'], ['Expose for the highlights', 'keep the brightest area just inside the right edge']],
    start: { N: 8, t: 1 / 125, iso: 100, f: 35, wb: 5500, tripod: true, tilt: -3, focus: 'lake' }, lock: ['N', 'iso', 'f', 'wb', 'tripod', 'tilt'], report: ['clip'],
    tasks: [
      { text: 'Take a photo as it is and look at the histogram: the sky is clipped (more than 5% of the picture blown out).', how: 'Just press Take photo at 1/125.', check: m => m.clip && m.clip.hi > 0.05, pixels: true, try: {} },
      { text: 'Fix it: highlights clipped under 1% and shadows clipped under 3%.', how: 'Shutter 1/500 (or 1/1000).', check: m => m.clip && m.clip.hi <= 0.01 && m.clip.lo <= 0.03, pixels: true, try: { t: 1 / 500 } },
    ],
    recap: ['The histogram shows exposure better than the picture on a small screen.', 'A spike against the right edge means lost highlights: shorten the exposure.'] },
];
LESSONS.forEach((l, i) => { l.modIndex = MODULES.findIndex(m => m.id === l.mod); const inMod = LESSONS.filter(x => x.mod === l.mod); l.no = `${l.modIndex + 1}.${inMod.indexOf(l) + 1}`; l.index = i; });

const REF = [
  ['Aperture', [['f/1.4 – f/2.8', 'lots of light, blurred background: portraits, low light'], ['f/4 – f/8', 'sharp, balanced: everyday, groups'], ['f/11 – f/22', 'deep focus: landscapes, long exposures']]],
  ['Shutter speed', [['1/1000 and faster', 'freezes sport and moving people'], ['1/125 – 1/250', 'everyday hand-held'], ['1/30 and slower', 'needs steady hands or a tripod'], ['1/4 and slower', 'silky water, light trails (tripod)']]],
  ['ISO', [['100 – 200', 'bright light, cleanest image'], ['400 – 1600', 'indoors, dusk'], ['3200 and up', 'very low light, visible noise']]],
  ['White balance', [['Daylight 5500 K', 'sun'], ['Cloudy 6500 K / Shade 7500 K', 'warms up cool light'], ['Tungsten 3200 K', 'lamps indoors'], ['Fluorescent 4000 K', 'office lights']]],
];

window.OpsPhotoData = { onAssets, MODULES, LESSONS, SCENES, REF, AP, SHUT, ISO, FL, WB, shLabel, apLabel, wbLabel, measure, frame, viewW, viewH, SW, SCH, CW, CH };
})();
