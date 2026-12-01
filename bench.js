// Network Lab workbench: cable devices together, give them addresses, and watch ARP, switching,
// routing, DHCP and NAT happen hop by hop. A small, honest model of IPv4 over Ethernet.
(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const W = 960, H = 520;

const TYPES = {
  pc:       { label: 'PC',          kind: 'host',     ports: ['eth0'] },
  laptop:   { label: 'Laptop',      kind: 'host',     ports: ['eth0'] },
  server:   { label: 'Server',      kind: 'host',     ports: ['eth0'] },
  switch:   { label: 'Switch',      kind: 'switch',   ports: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8'] },
  router:   { label: 'Router',      kind: 'router',   ports: ['g0/0', 'g0/1', 'g0/2'] },
  home:     { label: 'Home router', kind: 'home',     ports: ['WAN', 'LAN1', 'LAN2', 'LAN3', 'LAN4'] },
  internet: { label: 'Internet',    kind: 'internet', ports: ['ISP'] },
};
const LANP = ['LAN1', 'LAN2', 'LAN3', 'LAN4'];
const ISP_GW = '203.0.113.1'; // TEST-NET-3, reserved for documentation (RFC 5737)
const PUBLIC = { '8.8.8.8': 'Google DNS', '1.1.1.1': 'Cloudflare DNS', '9.9.9.9': 'Quad9 DNS' };
const PREFIXES = [8, 16, 24, 25, 26, 27, 28, 30];

// ── IPv4 helpers ─────────────────────────────────────────────────────────────
const ipn = s => {
  const m = /^\s*(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\s*$/.exec(s || '');
  if (!m) return null;
  const p = m.slice(1).map(Number);
  return p.some(x => x > 255) ? null : ((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3];
};
const n2ip = n => [24, 16, 8, 0].map(s => (n >>> s) & 255).join('.');
const maskN = p => p === 0 ? 0 : (0xFFFFFFFF << (32 - p)) >>> 0;
const maskStr = p => n2ip(maskN(p));
const sameNet = (a, b, p) => { const x = ipn(a), y = ipn(b); return x != null && y != null && ((x & maskN(p)) >>> 0) === ((y & maskN(p)) >>> 0); };
const netStr = (ip, p) => n2ip((ipn(ip) & maskN(p)) >>> 0) + '/' + p;
const isPrivate = ip => sameNet(ip, '10.0.0.0', 8) || sameNet(ip, '172.16.0.0', 12) || sameNet(ip, '192.168.0.0', 16) || sameNet(ip, '169.254.0.0', 16);
function hostProblem(ip, p) {
  const n = ipn(ip); if (n == null) return 'That is not an IPv4 address. Use four numbers from 0 to 255, like 192.168.1.10.';
  if (p <= 30) {
    const host = (n & ~maskN(p)) >>> 0, all = (~maskN(p)) >>> 0;
    if (host === 0) return `${ip} is the network address of ${netStr(ip, p)} itself. Pick a host number above it.`;
    if (host === all) return `${ip} is the broadcast address of ${netStr(ip, p)}. Pick a lower host number.`;
  }
  return '';
}

// ── State ────────────────────────────────────────────────────────────────────
let S = { nodes: [], links: [], sel: null, pending: null, mission: 'm1', events: [], viewed: new Set(), seq: 0, done: new Set() };
let macSeq = 0;
const newMac = () => { macSeq++; const h = Math.imul(macSeq, 2654435761) >>> 0; return '02:4e:' + [h >>> 24, (h >>> 16) & 255, (h >>> 8) & 255, h & 255].map(b => b.toString(16).padStart(2, '0')).join(':'); };
const N = id => S.nodes.find(n => n.id === id);
const kind = n => TYPES[n.type].kind;

function addNode(type, x, y, o = {}) {
  const id = o.id || 'n' + (++S.seq);
  const same = S.nodes.filter(n => n.type === type).length;
  const name = o.name || (type === 'internet' ? 'Internet' : type === 'home' ? `Home router${same ? ' ' + (same + 1) : ''}` : `${TYPES[type].label}-${same + 1}`);
  const n = { id, type, x, y, name, if: {}, arp: new Map() };
  const k = TYPES[type].kind;
  if (k === 'host') { n.if.eth0 = { ip: o.ip || '', prefix: o.prefix || 24, mac: newMac() }; n.gw = o.gw || ''; n.mode = o.mode || 'static'; }
  if (k === 'router') { for (const p of TYPES[type].ports) n.if[p] = { ip: '', prefix: 24, mac: newMac() }; n.route = ''; }
  if (k === 'home') { n.if.WAN = { ip: '', prefix: 24, mac: newMac() }; n.if.lan = { ip: '192.168.1.1', prefix: 24, mac: newMac() }; n.leases = new Map(); n.nat = []; }
  if (k === 'internet') n.if.ISP = { ip: ISP_GW, prefix: 24, mac: newMac() };
  if (k === 'switch') n.macs = new Map();
  S.nodes.push(n);
  return n;
}
const linkAt = (nid, port) => S.links.find(l => (l.a[0] === nid && l.a[1] === port) || (l.b[0] === nid && l.b[1] === port));
function peer(nid, port) {
  const l = linkAt(nid, port); if (!l) return null;
  const o = l.a[0] === nid && l.a[1] === port ? l.b : l.a;
  return { link: l, node: o[0], port: o[1] };
}

// ── Layer 2: flooding, learning, ARP ────────────────────────────────────────
const isBridge = (n, port) => kind(n) === 'switch' || (kind(n) === 'home' && port !== 'WAN');
const bridgePorts = n => kind(n) === 'switch' ? TYPES.switch.ports : LANP;
const ipOf = (n, ifn) => n.if[ifn]?.ip || '';
const macOf = (n, ifn) => n.if[ifn]?.mac || '';
const owns = (n, ip) => (kind(n) === 'internet' && PUBLIC[ip]) || Object.values(n.if).some(i => i.ip && i.ip === ip);
const rev = path => path.slice().reverse().map(s => ({ link: s.link, from: s.to, to: s.from }));

// Follow a broadcast from one interface through every switch it reaches.
function l2Walk(n, ifn, srcMac) {
  const found = [], flood = [], seen = new Set(), entered = new Map(), q = [];
  let loop = false;
  const out = (from, port, path) => {
    const pr = peer(from.id, port); if (!pr) return;
    const seg = { link: pr.link.id, from: [from.id, port], to: [pr.node, pr.port] };
    flood.push(seg); q.push({ nid: pr.node, port: pr.port, path: [...path, seg] });
  };
  if (kind(n) === 'home' && ifn === 'lan') LANP.forEach(p => out(n, p, []));
  else out(n, ifn, []);
  while (q.length) {
    const { nid, port, path } = q.shift();
    const key = nid + '|' + port; if (seen.has(key)) continue; seen.add(key);
    const m = N(nid);
    if (isBridge(m, port)) {
      const c = (entered.get(nid) || 0) + 1; entered.set(nid, c);
      if (c > 1 || m === n) { loop = true; continue; }
      if (kind(m) === 'switch' && srcMac) m.macs.set(srcMac, port);
      if (kind(m) === 'home') found.push({ node: m, ifn: 'lan', path });
      for (const p of bridgePorts(m)) if (p !== port) out(m, p, path);
    } else found.push({ node: m, ifn: port, path });
  }
  return { found, flood, loop };
}
function learn(path, mac, backwards) {
  for (const seg of path) {
    const [nid, port] = backwards ? seg.from : seg.to, m = N(nid);
    if (kind(m) === 'switch') m.macs.set(mac, port);
  }
}
function resolve(n, ifn, nh, steps) {
  const myIp = ipOf(n, ifn), myMac = macOf(n, ifn), cached = n.arp.get(nh);
  const walk = l2Walk(n, ifn, cached ? null : myMac);
  if (walk.loop) {
    steps.push({ segs: walk.flood, kind: 'loop', log: ['Broadcast storm: the frame came back around a loop of cables. Without Spanning Tree, switches forward it forever. Remove one cable of the loop.', 'err'] });
    return { err: 'loop' };
  }
  const ep = walk.found.find(e => ipOf(e.node, e.ifn) === nh);
  if (cached && ep) return { ep };
  steps.push({ segs: walk.flood, kind: 'arp', log: [`${n.name}: ARP who has ${nh}? Tell ${myIp}. (broadcast to everyone on this network)`, 'arp'] });
  if (!ep) return { err: 'arp' };
  const theirMac = macOf(ep.node, ep.ifn);
  learn(ep.path, theirMac, true);
  steps.push({ segs: rev(ep.path), kind: 'arp', log: [`${ep.node.name}: ARP reply, ${nh} is at ${theirMac}`, 'arp'] });
  n.arp.set(nh, theirMac); ep.node.arp.set(myIp, myMac);
  return { ep };
}

// ── Layer 3: routing, NAT, delivery ─────────────────────────────────────────
function route(n, dst) {
  const k = kind(n);
  if (k === 'host') {
    const i = n.if.eth0;
    if (!i.ip) return { err: `${n.name} has no IP address yet.` };
    if (sameNet(i.ip, dst, i.prefix)) return { ifn: 'eth0', nh: dst };
    if (!n.gw) return { err: `${n.name}: ${dst} is not on my network (${netStr(i.ip, i.prefix)}) and I have no default gateway to send it to.`, unreach: true };
    if (!sameNet(i.ip, n.gw, i.prefix)) return { err: `${n.name}: my gateway ${n.gw} is not on my own network, so I cannot reach it.`, unreach: true };
    return { ifn: 'eth0', nh: n.gw };
  }
  if (k === 'router' || k === 'home') {
    for (const [ifn, i] of Object.entries(n.if)) if (i.ip && sameNet(i.ip, dst, i.prefix)) return { ifn, nh: dst };
    const def = k === 'home' ? (n.if.WAN.ip ? ISP_GW : '') : n.route;
    if (def) for (const [ifn, i] of Object.entries(n.if)) if (i.ip && sameNet(i.ip, def, i.prefix)) return { ifn, nh: def };
    const why = k === 'router' && !n.route ? ' It only knows the networks plugged straight into it. Add a default route.' : k === 'home' && !n.if.WAN.ip ? ' Its WAN port has no internet connection.' : '';
    return { err: `${n.name}: no route to ${dst}.${why}`, unreach: true };
  }
  if (k === 'internet') {
    if (sameNet(ISP_GW, dst, 24)) return { ifn: 'ISP', nh: dst };
    return { err: `Internet: no route to ${dst}.`, unreach: true };
  }
  return { err: 'Switches do not route packets.' };
}
function deliver(pkt, start, steps) {
  let n = start, hops = 0; const routers = [];
  for (;;) {
    if (kind(n) === 'home' && pkt.natBack && pkt.dst === n.if.WAN.ip) {
      steps.push({ segs: [], log: [`${n.name}: NAT ${pkt.dst} → ${pkt.natBack} (back to the device that asked)`, 'nat'] });
      pkt.dst = pkt.natBack; pkt.natBack = null;
    }
    if (owns(n, pkt.dst)) return { ok: true, node: n, hops, routers };
    if (n !== start && kind(n) === 'host') return { err: `${n.name} got a packet for ${pkt.dst}, but ordinary computers do not forward packets.` };
    const r = route(n, pkt.dst);
    if (r.err) return { err: r.err, unreach: r.unreach };
    if (n !== start) {
      routers.push(n);
      if (++hops > 30) return { err: 'TTL expired: the packet went round in circles between routers.' };
      steps.push({ segs: [], log: [`${n.name}: route ${pkt.dst} out of ${r.ifn === 'lan' ? 'LAN' : r.ifn}${r.nh !== pkt.dst ? `, next hop ${r.nh}` : ' (directly connected)'}`, 'route'] });
    }
    if (kind(n) === 'home' && r.ifn === 'WAN' && isPrivate(pkt.src)) {
      pkt.natFrom = pkt.src; pkt.src = n.if.WAN.ip;
      n.nat.unshift({ inside: pkt.natFrom, outside: pkt.src, to: pkt.dst }); n.nat.length = Math.min(n.nat.length, 6);
      steps.push({ segs: [], log: [`${n.name}: NAT ${pkt.natFrom} → ${pkt.src} (private address swapped for the public one)`, 'nat'] });
    }
    const res = resolve(n, r.ifn, r.nh, steps);
    if (res.err) return { err: res.err === 'loop' ? '' : `${n.name}: nobody answered ARP for ${r.nh}. Nothing on that network has that address, or a cable is missing.` };
    learn(res.ep.path, macOf(n, r.ifn), false);
    steps.push({ segs: res.ep.path, kind: pkt.kind, log: null });
    n = res.ep.node;
    if (kind(n) === 'internet' && isPrivate(pkt.src)) return { err: `Internet: dropped a packet from private address ${pkt.src}. Private addresses must be translated (NAT) before they leave the building.` };
  }
}

// ── Actions ─────────────────────────────────────────────────────────────────
let chain = Promise.resolve();
const queue = fn => { chain = chain.then(fn).catch(err => { console.error(err); }); return chain; };

async function ping(h, dst) {
  log(`${h.name}> ping ${dst}`, 'cmd');
  if (ipn(dst) == null) { log('Type an IPv4 address to ping, such as 192.168.1.20.', 'err'); return; }
  const src = h.if.eth0.ip;
  if (!src) { log(`${h.name} has no IP address. Give it one, or switch it to DHCP.`, 'err'); return; }
  const steps = [], req = { src, dst, kind: 'req' };
  const a = deliver(req, h, steps);
  let b = null;
  if (a.ok) b = deliver({ src: dst, dst: req.src, kind: 'rep', natBack: req.natFrom || null }, a.node, steps);
  await play(steps);
  const ok = !!(a.ok && b && b.ok);
  if (ok) {
    const segs = steps.reduce((t, s) => t + (s.kind === 'req' || s.kind === 'rep' ? s.segs.length : 0), 0);
    const base = Math.max(1, Math.round(segs * 0.3 + (kind(a.node) === 'internet' ? 11 : 0)));
    const ttl = (kind(a.node) === 'internet' ? 117 : 64) - b.hops;
    for (let i = 0; i < 4; i++) log(`Reply from ${dst}: bytes=32 time=${base + (i === 0 ? 1 : (i * 7) % 3)}ms TTL=${ttl}`, 'ok');
    log('4 sent, 4 received, 0% loss', 'ok');
  } else {
    if ((a.ok ? b : a).err) log((a.ok ? b : a).err, 'err');
    log((a.ok ? b : a).unreach ? 'Destination unreachable.' : 'Request timed out. 4 sent, 0 received, 100% loss.', 'err');
  }
  S.events.push({ src: h.id, dst, to: a.ok ? a.node.id : null, ok, routed: a.ok ? a.routers.length : 0, nat: !!req.natFrom });
  render(); check();
}

async function dhcp(h) {
  log(`${h.name}> dhcp renew`, 'cmd');
  if (!linkAt(h.id, 'eth0')) { log(`${h.name}: no cable on eth0, so there is nobody to ask.`, 'err'); return; }
  const mac = h.if.eth0.mac, steps = [];
  const walk = l2Walk(h, 'eth0', mac);
  steps.push({ segs: walk.flood, kind: 'dhcp', log: [`${h.name}: DHCP DISCOVER, "is there a DHCP server?" (broadcast from 0.0.0.0)`, 'dhcp'] });
  if (walk.loop) { steps.push({ segs: [], log: ['Broadcast storm: the request came back around a loop of cables.', 'err'] }); await play(steps); return; }
  const srv = walk.found.find(e => kind(e.node) === 'home' && e.ifn === 'lan');
  if (!srv) {
    await play(steps);
    const h2 = Math.imul(ipn('1.0.0.0') ^ parseInt(mac.slice(-5).replace(':', ''), 16), 2654435761) >>> 0;
    const ip = `169.254.${1 + (h2 >>> 8) % 254}.${1 + h2 % 254}`;
    Object.assign(h.if.eth0, { ip, prefix: 16 }); h.gw = '';
    log(`No DHCP server answered. ${h.name} gave itself the link-local address ${ip}/16. It only reaches devices that did the same.`, 'err');
    render(); check(); return;
  }
  const home = srv.node;
  let ip = home.leases.get(mac);
  if (!ip) { const used = new Set(home.leases.values()); for (let k = 100; k < 200; k++) if (!used.has(`192.168.1.${k}`)) { ip = `192.168.1.${k}`; break; } home.leases.set(mac, ip); }
  learn(srv.path, home.if.lan.mac, true);
  steps.push({ segs: rev(srv.path), kind: 'dhcp', log: [`${home.name}: DHCP OFFER ${ip}/24, gateway 192.168.1.1, DNS 192.168.1.1`, 'dhcp'] });
  steps.push({ segs: walk.flood, kind: 'dhcp', log: [`${h.name}: DHCP REQUEST, "I will take ${ip}"`, 'dhcp'] });
  steps.push({ segs: rev(srv.path), kind: 'dhcp', log: [`${home.name}: DHCP ACK, the lease is yours for 24 hours`, 'dhcp'] });
  await play(steps);
  Object.assign(h.if.eth0, { ip, prefix: 24 }); h.gw = '192.168.1.1';
  for (const n of S.nodes) n.arp.clear();
  log(`${h.name} is now ${ip}/24 with gateway 192.168.1.1.`, 'ok');
  render(); check();
}

function updateWans() {
  S.nodes.filter(n => kind(n) === 'home').forEach((home, i) => {
    const reach = linkAt(home.id, 'WAN') && l2Walk(home, 'WAN', null).found.some(e => kind(e.node) === 'internet');
    const ip = reach ? `203.0.113.${10 + i}` : '';
    if (ip !== home.if.WAN.ip) {
      home.if.WAN.ip = ip;
      log(ip ? `${home.name}: WAN got public address ${ip} from the provider.` : `${home.name}: WAN lost its internet connection.`, ip ? 'ok' : 'info');
    }
  });
}
function topoChanged(newLink) {
  for (const n of S.nodes) { n.arp.clear(); if (n.macs) n.macs.clear(); }
  updateWans();
  if (newLink) for (const [nid] of [newLink.a, newLink.b]) {
    const h = N(nid);
    if (kind(h) === 'host' && h.mode === 'dhcp') queue(() => dhcp(h));
  }
}

// ── Animation ───────────────────────────────────────────────────────────────
const svgEl = $('#b-svg');
async function play(steps) {
  for (const st of steps) {
    if (st.log) log(...st.log);
    if (st.segs.length) await animate(st.segs, st.kind);
  }
}
function animate(segs, k) {
  if (reduced) return new Promise(r => setTimeout(r, 60));
  const dots = $('#b-dots'), ms = k === 'arp' || k === 'dhcp' || k === 'loop' ? 520 : 460;
  const items = segs.map(s => {
    const l = S.links.find(x => x.id === s.link), path = $(`#cable-${s.link}`);
    if (!l || !path) return null;
    const fwd = l.a[0] === s.from[0] && l.a[1] === s.from[1];
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('r', 6.5); c.setAttribute('class', `pkt k-${k}`);
    dots.appendChild(c);
    return { c, path, len: path.getTotalLength(), fwd };
  }).filter(Boolean);
  return new Promise(res => {
    const t0 = performance.now();
    const tick = t => {
      const p = Math.min(1, (t - t0) / ms), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      for (const it of items) {
        const pt = it.path.getPointAtLength(it.len * (it.fwd ? e : 1 - e));
        it.c.setAttribute('cx', pt.x); it.c.setAttribute('cy', pt.y);
      }
      if (p < 1) requestAnimationFrame(tick);
      else { items.forEach(it => it.c.remove()); res(); }
    };
    requestAnimationFrame(tick);
  });
}

// ── Console ─────────────────────────────────────────────────────────────────
const con = $('#b-console');
function log(text, tone = 'info') {
  const line = document.createElement('div');
  line.className = 'ln ' + tone; line.textContent = text;
  con.appendChild(line);
  while (con.children.length > 300) con.firstChild.remove();
  con.scrollTop = con.scrollHeight;
}
$('#b-clear').addEventListener('click', () => { con.innerHTML = ''; });

// ── Drawing ─────────────────────────────────────────────────────────────────
const PORT_GAP = 22, NH = 56;
function geom(n) {
  const ports = TYPES[n.type].ports, w = Math.max(150, ports.length * PORT_GAP + 28);
  const x0 = (w - (ports.length * PORT_GAP - 8)) / 2;
  return { w, ports, px: i => n.x + x0 + i * PORT_GAP + 7 };
}
const portXY = (n, port) => { const g = geom(n); return [g.px(g.ports.indexOf(port)), n.y + NH]; };
const ICON = {
  pc: '<rect x="0" y="0" width="26" height="17" rx="2"/><path d="M10 17v4M6 22h14"/>',
  laptop: '<rect x="3" y="1" width="20" height="14" rx="1.5"/><path d="M0 19h26l-2 3H2z"/>',
  server: '<rect x="2" y="0" width="22" height="6.5" rx="1.2"/><rect x="2" y="8" width="22" height="6.5" rx="1.2"/><rect x="2" y="16" width="22" height="6.5" rx="1.2"/><path d="M6 3.3h.1M6 11.3h.1M6 19.3h.1"/>',
  switch: '<rect x="0" y="5" width="26" height="13" rx="2"/><path d="M4 11.5h3M9 11.5h3M14 11.5h3M19 11.5h3"/>',
  router: '<circle cx="13" cy="11.5" r="11"/><path d="M7 8h12l-3-3M19 15H7l3 3"/>',
  home: '<path d="M1 11 13 1l12 10v12H1z"/><path d="M8 15.5a7 7 0 0 1 10 0M10.5 18.5a3.5 3.5 0 0 1 5 0"/>',
  internet: '<path d="M7 21h13a5.5 5.5 0 0 0 .6-11A7.5 7.5 0 0 0 6.2 9.5 5.8 5.8 0 0 0 7 21z"/>',
};
function infoLines(n) {
  const k = kind(n);
  if (k === 'host') { const i = n.if.eth0; return [i.ip ? `${i.ip}/${i.prefix}` : (n.mode === 'dhcp' ? 'DHCP, no lease yet' : 'no address'), n.gw ? `gw ${n.gw}` : '']; }
  if (k === 'router') return Object.entries(n.if).filter(([, i]) => i.ip).map(([p, i]) => `${p} ${i.ip}/${i.prefix}`).concat(n.route ? [`default → ${n.route}`] : []);
  if (k === 'home') return ['LAN 192.168.1.1/24', `WAN ${n.if.WAN.ip || 'not connected'}`];
  if (k === 'internet') return [`gateway ${ISP_GW}`, '8.8.8.8 · 1.1.1.1 · 9.9.9.9'];
  return [`${n.macs.size} MAC${n.macs.size === 1 ? '' : 's'} learned`];
}
function render() {
  const sel = S.sel;
  $('#b-links').innerHTML = S.links.map(l => {
    const [x1, y1] = portXY(N(l.a[0]), l.a[1]), [x2, y2] = portXY(N(l.b[0]), l.b[1]);
    const sag = 46 + Math.abs(x2 - x1) * 0.1;
    const d = `M${x1},${y1} C${x1},${y1 + sag} ${x2},${y2 + sag} ${x2},${y2}`;
    return `<g class="cable-g${sel?.kind === 'link' && sel.id === l.id ? ' on' : ''}" data-link="${l.id}"><path class="cable-hit" d="${d}"/><path id="cable-${l.id}" class="cable" d="${d}"/></g>`;
  }).join('');
  $('#b-nodes').innerHTML = S.nodes.map(n => {
    const g = geom(n), on = sel?.kind === 'node' && sel.id === n.id;
    const ports = g.ports.map((p, i) => {
      const used = !!linkAt(n.id, p), pend = S.pending && S.pending.nid === n.id && S.pending.port === p;
      const px = g.px(i) - n.x;
      return `<g class="bp${used ? ' used' : ''}${pend ? ' pending' : ''}" data-port="${p}"><rect x="${px - 7}" y="${NH - 5}" width="14" height="10" rx="2"/><text x="${px}" y="${NH + 16}" text-anchor="middle">${esc(p.replace('LAN', 'L'))}</text></g>`;
    }).join('');
    // Addresses sit above the device so cables hanging from the ports never cross them.
    const lines = infoLines(n).filter(Boolean);
    const info = lines.map((t, i) => `<text class="bi" x="${g.w / 2}" y="${-8 - (lines.length - 1 - i) * 14}" text-anchor="middle">${esc(t)}</text>`).join('');
    return `<g class="bn${on ? ' on' : ''} t-${n.type}" data-node="${n.id}" transform="translate(${n.x},${n.y})">
      <rect class="bb" width="${g.w}" height="${NH}" rx="9"/>
      <g class="ico" transform="translate(13,15)">${ICON[n.type]}</g>
      <text class="bt" x="50" y="25">${esc(n.name)}</text><text class="bs" x="50" y="41">${esc(TYPES[n.type].label)}</text>
      ${ports}${info}</g>`;
  }).join('');
  renderInspector(); renderMission(); renderShelf();
  $('#b-hint').textContent = S.pending ? `Cable from ${N(S.pending.nid).name} ${S.pending.port}: now click a free port on another device. Esc cancels.` : 'Click a port, then another port, to run a cable. Drag devices to move them.';
}

// ── Pointer interaction ─────────────────────────────────────────────────────
let drag = null;
const toSvg = e => { const p = svgEl.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svgEl.getScreenCTM().inverse()); };
svgEl.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  const portEl = e.target.closest('.bp'), nodeEl = e.target.closest('.bn'), linkEl = e.target.closest('.cable-g');
  if (portEl && nodeEl) { e.preventDefault(); clickPort(nodeEl.dataset.node, portEl.dataset.port); return; }
  if (nodeEl) {
    const n = N(nodeEl.dataset.node), pt = toSvg(e);
    drag = { n, dx: pt.x - n.x, dy: pt.y - n.y, sx: pt.x, sy: pt.y, moved: false };
    try { svgEl.setPointerCapture(e.pointerId); } catch (_) { /* fine */ }
    return;
  }
  if (linkEl) { select({ kind: 'link', id: linkEl.dataset.link }); return; }
  S.pending = null; $('#b-temp').setAttribute('d', ''); select(null);
});
svgEl.addEventListener('pointermove', e => {
  const pt = toSvg(e);
  if (drag) {
    if (!drag.moved && Math.hypot(pt.x - drag.sx, pt.y - drag.sy) > 4) drag.moved = true;
    if (drag.moved) {
      const g = geom(drag.n);
      drag.n.x = Math.round(Math.min(W - g.w - 6, Math.max(6, pt.x - drag.dx)));
      drag.n.y = Math.round(Math.min(H - NH - 74, Math.max(48, pt.y - drag.dy)));
      render();
    }
  }
  if (S.pending) {
    const [x, y] = portXY(N(S.pending.nid), S.pending.port);
    $('#b-temp').setAttribute('d', `M${x},${y} C${x},${y + 40} ${pt.x},${pt.y + 40} ${pt.x},${pt.y}`);
  }
});
svgEl.addEventListener('pointerup', () => {
  if (drag && !drag.moved) select({ kind: 'node', id: drag.n.id });
  drag = null;
});
function clickPort(nid, port) {
  const used = linkAt(nid, port);
  if (!S.pending) {
    if (used) { select({ kind: 'link', id: used.id }); return; }
    S.pending = { nid, port }; render(); return;
  }
  const p = S.pending;
  if (p.nid === nid && p.port === port) { S.pending = null; $('#b-temp').setAttribute('d', ''); render(); return; }
  if (used) { log(`${N(nid).name} ${port} already has a cable. Pick a free port.`, 'err'); return; }
  if (p.nid === nid) { log('A cable needs to go to a different device.', 'err'); return; }
  const l = { id: 'l' + (++S.seq), a: [p.nid, p.port], b: [nid, port] };
  S.links.push(l); S.pending = null; $('#b-temp').setAttribute('d', '');
  log(`Cable: ${N(p.nid).name} ${p.port} ↔ ${N(nid).name} ${port}`, 'info');
  topoChanged(l); render(); check();
}
function select(sel) {
  S.sel = sel;
  if (sel?.kind === 'node') S.viewed.add(sel.id);
  render(); check();
}
// Keys act on the bench only after the last click landed inside it.
let benchActive = false;
document.addEventListener('pointerdown', e => { benchActive = !!e.target.closest('#bench-frame'); }, true);
document.addEventListener('keydown', e => {
  if (!benchActive || e.target.closest('input, select, textarea')) return;
  if (e.key === 'Escape' && S.pending) { S.pending = null; $('#b-temp').setAttribute('d', ''); render(); }
  if ((e.key === 'Delete' || e.key === 'Backspace') && S.sel) { e.preventDefault(); removeSel(); }
});
function removeSel() {
  const s = S.sel; if (!s) return;
  if (s.kind === 'link') { const l = S.links.find(x => x.id === s.id); S.links = S.links.filter(x => x.id !== s.id); if (l) log(`Unplugged ${N(l.a[0]).name} ${l.a[1]} ↔ ${N(l.b[0]).name} ${l.b[1]}`, 'info'); }
  else { const n = N(s.id); S.links = S.links.filter(l => l.a[0] !== s.id && l.b[0] !== s.id); S.nodes = S.nodes.filter(x => x.id !== s.id); log(`Removed ${n.name}`, 'info'); }
  S.sel = null; topoChanged(null); render(); check();
}

// ── Inspector ───────────────────────────────────────────────────────────────
const prefixSelect = (id, v) => `<select id="${id}">${PREFIXES.map(p => `<option value="${p}"${p === v ? ' selected' : ''}>/${p} · ${maskStr(p)}</option>`).join('')}</select>`;
const peerText = (n, p) => { const pr = peer(n.id, p); return pr ? `to ${esc(N(pr.node).name)} ${esc(pr.port)}` : 'no cable'; };
const ico = t => `<svg class="ins-ico" viewBox="-2 -2 30 28" aria-hidden="true"><g>${ICON[t]}</g></svg>`;
function renderInspector() {
  const box = $('#b-insp'), s = S.sel;
  if (!s) {
    box.innerHTML = `<p class="ins-k">Inspector</p><p class="ins-empty">Select a device to give it an address, ping from it, or read its tables. Select a cable to unplug it.</p>
      <dl class="ins-keys"><div><dt>Amber dots</dt><dd>ARP broadcasts and replies</dd></div><div><dt>Blue dots</dt><dd>Ping requests</dd></div><div><dt>Green dots</dt><dd>Ping replies</dd></div><div><dt>Violet dots</dt><dd>DHCP</dd></div></dl>`;
    return;
  }
  if (s.kind === 'link') {
    const l = S.links.find(x => x.id === s.id); if (!l) { S.sel = null; return renderInspector(); }
    box.innerHTML = `<p class="ins-k">Cable</p><h3 class="ins-h">${esc(N(l.a[0]).name)} ${esc(l.a[1])} ↔ ${esc(N(l.b[0]).name)} ${esc(l.b[1])}</h3><p class="ins-p">A straight-through Cat6 patch cord. Every port here is auto-MDIX, so the cable type never matters.</p><button type="button" class="btn bad" id="i-remove">Unplug cable</button>`;
    $('#i-remove').addEventListener('click', removeSel);
    return;
  }
  const n = N(s.id); if (!n) { S.sel = null; return renderInspector(); }
  const k = kind(n);
  let html = `<div class="ins-head">${ico(n.type)}<div><h3 class="ins-h">${esc(n.name)}</h3><p class="ins-sub">${esc(TYPES[n.type].label)}</p></div></div>`;
  if (k === 'host') {
    const i = n.if.eth0;
    html += `<p class="ins-mac">eth0 · ${esc(i.mac)} · ${peerText(n, 'eth0')}</p>
      <div class="seg2" role="radiogroup" aria-label="Addressing"><button type="button" role="radio" aria-checked="${n.mode === 'static'}" data-mode="static">Static</button><button type="button" role="radio" aria-checked="${n.mode === 'dhcp'}" data-mode="dhcp">DHCP</button></div>`;
    if (n.mode === 'static') html += `<form id="i-form" class="ins-form" novalidate>
        <label for="i-ip">IP address</label><input id="i-ip" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="192.168.1.10" value="${esc(i.ip)}">
        <label for="i-pf">Prefix and subnet mask</label>${prefixSelect('i-pf', i.prefix)}
        <label for="i-gw">Default gateway <span>optional</span></label><input id="i-gw" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="router address" value="${esc(n.gw)}">
        <p class="ins-err" id="i-err" role="alert"></p><button type="submit" class="btn">Save address</button></form>`;
    else html += `<p class="ins-p">${i.ip ? `Leased <b>${esc(i.ip)}/${i.prefix}</b>${n.gw ? `, gateway ${esc(n.gw)}` : ''}.` : 'No lease yet.'} A DHCP server hands out addresses automatically. The home router runs one on its LAN ports.</p><button type="button" class="btn" id="i-dhcp">Ask for an address</button>`;
    const targets = [...new Set([n.gw, ...S.nodes.filter(m => m !== n && kind(m) === 'host' && m.if.eth0.ip).map(m => m.if.eth0.ip), ...(S.nodes.some(m => kind(m) === 'internet') ? ['8.8.8.8'] : [])].filter(Boolean))].slice(0, 5);
    html += `<form id="i-ping" class="ins-ping" novalidate><label for="i-pt">Ping</label><div class="row"><input id="i-pt" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="address" value="${esc(n.lastPing || targets[0] || '')}"><button type="submit" class="btn">Ping</button></div>
      ${targets.length ? `<div class="chips">${targets.map(t => `<button type="button" class="chipb" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}</form>`;
    html += `<p class="ins-k sm">ARP cache</p>${n.arp.size ? `<table class="ins-t"><tbody>${[...n.arp].map(([ip, mac]) => `<tr><td>${esc(ip)}</td><td>${esc(mac)}</td></tr>`).join('')}</tbody></table>` : '<p class="ins-p muted">Empty. It fills when this device asks who owns an address.</p>'}`;
  }
  if (k === 'router') {
    html += `<form id="i-form" class="ins-form" novalidate>${Object.entries(n.if).map(([p, i], idx) => `
      <fieldset><legend>${esc(p)} <span>${peerText(n, p)}</span></legend>
      <label for="i-ip-${idx}">IP address</label><input id="i-ip-${idx}" data-port="${esc(p)}" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="unassigned" value="${esc(i.ip)}">
      <label for="i-pf-${idx}" class="vh">Prefix for ${esc(p)}</label>${prefixSelect('i-pf-' + idx, i.prefix)}</fieldset>`).join('')}
      <label for="i-rt">Default route next hop <span>optional</span></label><input id="i-rt" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="e.g. 203.0.113.1" value="${esc(n.route)}">
      <p class="ins-err" id="i-err" role="alert"></p><button type="submit" class="btn">Save interfaces</button></form>
      <p class="ins-k sm">Routing table</p><table class="ins-t"><tbody>${Object.entries(n.if).filter(([, i]) => i.ip).map(([p, i]) => `<tr><td>${esc(netStr(i.ip, i.prefix))}</td><td>${esc(p)} · connected</td></tr>`).join('')}${n.route ? `<tr><td>0.0.0.0/0</td><td>via ${esc(n.route)}</td></tr>` : ''}</tbody></table>
      ${Object.values(n.if).some(i => i.ip) ? '' : '<p class="ins-p muted">Empty until you give an interface an address.</p>'}`;
  }
  if (k === 'home') {
    html += `<p class="ins-p">A router, a 4-port switch and a DHCP server in one box. LAN side <b>192.168.1.1/24</b>; DHCP hands out 192.168.1.100–199.</p>
      <dl class="ins-dl"><div><dt>WAN</dt><dd>${n.if.WAN.ip ? esc(n.if.WAN.ip) + '/24' : 'not connected'} · ${peerText(n, 'WAN')}</dd></div>${LANP.map(p => `<div><dt>${p}</dt><dd>${peerText(n, p)}</dd></div>`).join('')}</dl>
      <p class="ins-k sm">DHCP leases</p>${n.leases.size ? `<table class="ins-t"><tbody>${[...n.leases].map(([mac, ip]) => `<tr><td>${esc(ip)}</td><td>${esc(S.nodes.find(m => m.if.eth0?.mac === mac)?.name || mac)}</td></tr>`).join('')}</tbody></table>` : '<p class="ins-p muted">None yet.</p>'}
      <p class="ins-k sm">NAT translations</p>${n.nat.length ? `<table class="ins-t"><tbody>${n.nat.map(t => `<tr><td>${esc(t.inside)}</td><td>→ ${esc(t.outside)} → ${esc(t.to)}</td></tr>`).join('')}</tbody></table>` : '<p class="ins-p muted">None yet. They appear when a LAN device reaches the internet.</p>'}`;
  }
  if (k === 'internet') {
    html += `<p class="ins-p">Your provider’s network. Its gateway is <b>${ISP_GW}</b> on 203.0.113.0/24, a range reserved for examples. Behind it, these public servers answer pings:</p>
      <table class="ins-t"><tbody>${Object.entries(PUBLIC).map(([ip, nm]) => `<tr><td>${ip}</td><td>${nm}</td></tr>`).join('')}</tbody></table>
      <p class="ins-p muted">Packets from private addresses (10.x, 172.16–31.x, 192.168.x) are dropped here, which is why homes need NAT.</p>`;
  }
  if (k === 'switch') {
    html += `<p class="ins-p">Learns which port each MAC address lives on by reading the source of every frame. Unknown destinations get flooded out of every port.</p>
      <p class="ins-k sm">MAC address table</p>${n.macs.size ? `<table class="ins-t"><thead><tr><th>MAC</th><th>Port</th><th>Device</th></tr></thead><tbody>${[...n.macs].map(([mac, p]) => `<tr><td>${esc(mac)}</td><td>${esc(p)}</td><td>${esc(S.nodes.find(m => Object.values(m.if).some(i => i.mac === mac))?.name || '')}</td></tr>`).join('')}</tbody></table>` : '<p class="ins-p muted">Empty. Ping between two devices on this switch and it fills up.</p>'}
      <dl class="ins-dl">${TYPES.switch.ports.filter(p => linkAt(n.id, p)).map(p => `<div><dt>${p}</dt><dd>${peerText(n, p)}</dd></div>`).join('')}</dl>`;
  }
  html += `<button type="button" class="btn ghost bad-t" id="i-remove">Remove ${esc(n.name)}</button>`;
  box.innerHTML = html;

  $('#i-remove').addEventListener('click', removeSel);
  $$('[data-mode]', box).forEach(b => b.addEventListener('click', () => {
    n.mode = b.dataset.mode;
    if (n.mode === 'dhcp') queue(() => dhcp(n)); else render();
  }));
  $('#i-dhcp')?.addEventListener('click', () => queue(() => dhcp(n)));
  const pf = $('#i-ping');
  if (pf) {
    pf.addEventListener('submit', e => { e.preventDefault(); const t = $('#i-pt').value.trim(); n.lastPing = t; queue(() => ping(n, t)); });
    $$('.chipb', pf).forEach(b => b.addEventListener('click', () => { $('#i-pt').value = b.dataset.t; n.lastPing = b.dataset.t; queue(() => ping(n, b.dataset.t)); }));
  }
  const form = $('#i-form');
  if (form && k === 'host') form.addEventListener('submit', e => {
    e.preventDefault();
    const ip = $('#i-ip').value.trim(), p = +$('#i-pf').value, gw = $('#i-gw').value.trim(), err = $('#i-err');
    const bad = hostProblem(ip, p);
    if (bad) { err.textContent = bad; return; }
    if (gw && ipn(gw) == null) { err.textContent = 'The gateway is not a valid IPv4 address.'; return; }
    if (gw && !sameNet(ip, gw, p)) { err.textContent = `The gateway must be on the same network as the address (${netStr(ip, p)}).`; return; }
    if (gw === ip) { err.textContent = 'The gateway is another device, usually the router. It cannot be this computer’s own address.'; return; }
    const clash = S.nodes.find(m => m !== n && kind(m) === 'host' && m.if.eth0.ip === ip);
    Object.assign(n.if.eth0, { ip, prefix: p }); n.gw = gw;
    for (const m of S.nodes) m.arp.clear();
    log(`${n.name}: address ${ip}/${p}${gw ? `, gateway ${gw}` : ', no gateway'}`, 'info');
    if (clash) log(`Warning: ${clash.name} already uses ${ip}. Two devices with one address confuse everyone on the network.`, 'err');
    render(); check();
  });
  if (form && k === 'router') form.addEventListener('submit', e => {
    e.preventDefault();
    const err = $('#i-err'), next = {};
    for (const [idx, p] of Object.keys(n.if).entries()) {
      const ip = $('#i-ip-' + idx).value.trim(), pf = +$('#i-pf-' + idx).value;
      if (ip) { const bad = hostProblem(ip, pf); if (bad) { err.textContent = `${p}: ${bad}`; return; } }
      next[p] = { ip, prefix: pf };
    }
    const used = Object.entries(next).filter(([, v]) => v.ip);
    for (const [a, va] of used) for (const [b, vb] of used) if (a < b && (sameNet(va.ip, vb.ip, Math.min(va.prefix, vb.prefix)))) { err.textContent = `${a} and ${b} are on the same network. Each router interface needs a network of its own.`; return; }
    const rt = $('#i-rt').value.trim();
    if (rt && ipn(rt) == null) { err.textContent = 'The default route next hop is not a valid IPv4 address.'; return; }
    if (rt && !used.some(([, v]) => sameNet(v.ip, rt, v.prefix))) { err.textContent = `The next hop ${rt} must be on one of the router’s own networks.`; return; }
    for (const [p, v] of Object.entries(next)) Object.assign(n.if[p], v);
    n.route = rt;
    for (const m of S.nodes) m.arp.clear();
    log(`${n.name}: ${used.map(([p, v]) => `${p} ${v.ip}/${v.prefix}`).join(', ') || 'no addresses'}${rt ? `, default route via ${rt}` : ''}`, 'info');
    render(); check();
  });
}

// ── Missions ────────────────────────────────────────────────────────────────
const linked = (a, b) => S.links.some(l => (l.a[0] === a && l.b[0] === b) || (l.a[0] === b && l.b[0] === a));
const linkedPort = (a, b, test) => S.links.some(l => (l.a[0] === a && l.b[0] === b && test(l.a[1])) || (l.b[0] === a && l.a[0] === b && test(l.b[1])));
const pinged = (a, b) => S.events.some(e => e.src === a && e.to === b && e.ok);
function sideIp(rid, hid) {
  const r = N(rid), h = N(hid); if (!r || !h) return '';
  const l = S.links.find(l => (l.a[0] === rid && l.b[0] === hid) || (l.b[0] === rid && l.a[0] === hid)); if (!l) return '';
  const i = r.if[l.a[0] === rid ? l.a[1] : l.b[1]], hi = h.if.eth0;
  return i.ip && hi.ip && i.ip !== hi.ip && sameNet(i.ip, hi.ip, i.prefix) && i.prefix === hi.prefix ? i.ip : '';
}
const MISSIONS = [
  { id: 'm1', title: 'Two computers, one cable', level: 'Beginner',
    brief: 'The smallest network there is: two PCs, one cable and an address on each.',
    setup() { addNode('pc', 120, 110, { id: 'A', name: 'PC-A' }); addNode('pc', 640, 110, { id: 'B', name: 'PC-B' }); },
    steps: [
      { t: 'Click PC-A’s eth0 port, then PC-B’s eth0 port, to run a cable.', ok: () => linked('A', 'B') },
      { t: 'Select each PC and give it an address on the same network, for example 192.168.1.10/24 and 192.168.1.20/24.', ok: () => { const a = N('A').if.eth0, b = N('B').if.eth0; return a.ip && b.ip && a.ip !== b.ip && a.prefix === b.prefix && sameNet(a.ip, b.ip, a.prefix); } },
      { t: 'Select PC-A and ping PC-B’s address.', ok: () => pinged('A', 'B') },
    ],
    done: 'PC-A first broadcast an ARP request to learn PC-B’s hardware (MAC) address, then sent the ping straight to it. That is a network at its simplest: two addresses on one subnet and a way to find each other.' },
  { id: 'm2', title: 'Share a switch', level: 'Beginner',
    brief: 'Three PCs that already have addresses, and a switch to join them.',
    setup() {
      addNode('switch', 380, 250, { id: 'SW', name: 'Switch' });
      addNode('pc', 90, 70, { id: 'P1', name: 'PC-1', ip: '192.168.10.10' });
      addNode('pc', 405, 50, { id: 'P2', name: 'PC-2', ip: '192.168.10.20' });
      addNode('pc', 720, 70, { id: 'P3', name: 'PC-3', ip: '192.168.10.30' });
    },
    steps: [
      { t: 'Cable all three PCs to any ports on the switch.', ok: () => ['P1', 'P2', 'P3'].every(id => linked(id, 'SW')) },
      { t: 'Select PC-1 and ping PC-3 at 192.168.10.30.', ok: () => pinged('P1', 'P3') },
      { t: 'Select the switch and read its MAC address table.', ok: () => S.viewed.has('SW') && N('SW').macs.size >= 2 && S.sel?.id === 'SW' },
    ],
    done: 'The switch learned which port each PC sits on from the source address of every frame. The ARP broadcast reached all three PCs, but the ping itself only went out of PC-3’s port.' },
  { id: 'm3', title: 'Two networks, one router', level: 'Intermediate',
    brief: 'PC-A is on 10.0.1.0/24 and PC-B on 10.0.2.0/24. Only a router can join them.',
    setup() {
      addNode('pc', 70, 120, { id: 'A', name: 'PC-A', ip: '10.0.1.10' });
      addNode('router', 380, 260, { id: 'R', name: 'Router' });
      addNode('pc', 700, 120, { id: 'B', name: 'PC-B', ip: '10.0.2.10' });
    },
    steps: [
      { t: 'Cable PC-A to the router’s g0/0 and PC-B to g0/1.', ok: () => linked('A', 'R') && linked('B', 'R') },
      { t: 'Select the router. Give the port facing PC-A 10.0.1.1/24 and the port facing PC-B 10.0.2.1/24.', ok: () => !!(sideIp('R', 'A') && sideIp('R', 'B')) },
      { t: 'Set each PC’s default gateway to the router’s address on its own network.', ok: () => N('A').gw && N('A').gw === sideIp('R', 'A') && N('B').gw === sideIp('R', 'B') },
      { t: 'Ping PC-B at 10.0.2.10 from PC-A.', ok: () => pinged('A', 'B') },
    ],
    done: 'PC-A saw that 10.0.2.10 was not on its own network, so it handed the packet to its gateway. The router found 10.0.2.0/24 in its routing table and forwarded it out of g0/1. Clear one gateway and ping again to see exactly what breaks.' },
  { id: 'm4', title: 'Get a home online', level: 'Intermediate',
    brief: 'A laptop set to DHCP, a home router and the internet. Wire it the way your house is wired.',
    setup() {
      addNode('laptop', 90, 110, { id: 'L', name: 'Laptop', mode: 'dhcp' });
      addNode('home', 360, 260, { id: 'H', name: 'Home router' });
      addNode('internet', 700, 90, { id: 'I', name: 'Internet' });
    },
    steps: [
      { t: 'Cable the laptop to any LAN port (L1–L4) on the home router.', ok: () => linkedPort('H', 'L', p => p.startsWith('LAN')) },
      { t: 'Cable the home router’s WAN port to the Internet.', ok: () => linkedPort('H', 'I', p => p === 'WAN') },
      { t: 'Check the laptop got a 192.168.1.x address by DHCP. If not, select it and ask for one.', ok: () => sameNet(N('L').if.eth0.ip, '192.168.1.0', 24) },
      { t: 'Ping 8.8.8.8 from the laptop.', ok: () => S.events.some(e => e.src === 'L' && e.dst === '8.8.8.8' && e.ok) },
    ],
    done: 'The laptop’s private 192.168.1.x address can never cross the internet, so the home router swapped it for its public WAN address on the way out (NAT) and swapped it back when the reply arrived. Open the home router to see the translation.' },
  { id: 'free', title: 'Free build', level: 'Any',
    brief: 'An empty bench. Add devices from the shelf, cable them however you like, and break things on purpose.',
    setup() {}, steps: [], done: '' },
];
const mission = () => MISSIONS.find(m => m.id === S.mission);

function loadMission(id) {
  S = { nodes: [], links: [], sel: null, pending: null, mission: id, events: [], viewed: new Set(), seq: 0, done: new Set() };
  mission().setup();
  con.innerHTML = '';
  log(`${mission().title}. ${mission().brief}`, 'head');
  $('#b-temp').setAttribute('d', '');
  render(); check();
}
function check() {
  const m = mission(); if (!m.steps.length) return;
  const was = S.done.has(m.id);
  const all = m.steps.every(s => s.ok());
  if (all && !was) { S.done.add(m.id); log(`Mission complete: ${m.title}.`, 'ok'); }
  renderMission();
}
function renderMission() {
  const m = mission();
  $('#b-missions').innerHTML = MISSIONS.map(x => `<button type="button" class="mis${x.id === S.mission ? ' on' : ''}" data-m="${x.id}"><b>${esc(x.title)}</b><span>${esc(x.level)}</span></button>`).join('');
  let firstOpen = -1;
  const states = m.steps.map((s, i) => { const ok = !!s.ok(); if (!ok && firstOpen < 0) firstOpen = i; return ok; });
  const complete = m.steps.length && firstOpen < 0;
  $('#b-mission').innerHTML = `<p class="ins-k">${m.steps.length ? 'Mission' : 'Sandbox'}</p><h3 class="ins-h">${esc(m.title)}</h3><p class="ins-p">${esc(m.brief)}</p>
    ${m.steps.length ? `<ol class="steps">${m.steps.map((s, i) => `<li class="${states[i] ? 'ok' : i === firstOpen ? 'now' : ''}"><span class="tick" aria-hidden="true"></span><span>${esc(s.t)}</span><span class="vh">${states[i] ? '(done)' : ''}</span></li>`).join('')}</ol>` : ''}
    ${complete ? `<div class="done"><b>Done.</b> ${esc(m.done)}</div>` : ''}`;
}
$('#b-missions').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) loadMission(b.dataset.m); });
$('#b-reset').addEventListener('click', () => loadMission(S.mission));

// ── Shelf (add devices) ─────────────────────────────────────────────────────
function renderShelf() {
  const hasNet = S.nodes.some(n => kind(n) === 'internet');
  $('#b-shelf').innerHTML = Object.entries(TYPES).map(([t, v]) => `<button type="button" class="shelf-b" data-add="${t}"${t === 'internet' && hasNet ? ' disabled title="One internet is enough"' : ''}><svg viewBox="-2 -2 30 28" aria-hidden="true"><g>${ICON[t]}</g></svg>${esc(v.label)}</button>`).join('');
}
$('#b-shelf').addEventListener('click', e => {
  const b = e.target.closest('[data-add]'); if (!b || b.disabled) return;
  const t = b.dataset.add, w = Math.max(150, TYPES[t].ports.length * PORT_GAP + 28);
  let spot = null;
  for (let y = 60; y < H - 140 && !spot; y += 110) for (let x = 20; x < W - w - 10 && !spot; x += 40) {
    if (!S.nodes.some(n => { const g = geom(n); return x < n.x + g.w + 24 && x + w + 24 > n.x && y < n.y + 120 && y + 170 > n.y; })) spot = { x, y };
  }
  spot ||= { x: 30 + (S.nodes.length * 23) % 500, y: 60 + (S.nodes.length * 37) % 300 };
  const n = addNode(t, spot.x, spot.y);
  log(`Added ${n.name}.`, 'info');
  select({ kind: 'node', id: n.id });
});

// ── Full screen ─────────────────────────────────────────────────────────────
$('#b-full').addEventListener('click', () => {
  const el = $('#bench-frame');
  if (document.fullscreenElement) { document.exitFullscreen?.(); return; }
  const p = el.requestFullscreen?.();
  if (!p) { log('Full screen is not available in this view.', 'err'); return; }
  p.catch(() => log('Full screen is not available in this view.', 'err'));
});
document.addEventListener('fullscreenchange', () => { $('#b-full').textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; });

loadMission('m1');
})();
