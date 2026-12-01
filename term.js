// Ops Knight terminal: a small simulated Linux host (files, users, processes, services, firewall,
// network) and a shell that runs real-looking commands against it. Cases build on top of this.
(() => {
const K = 1024, M = K * K, G = M * K;

// ── Helpers ──────────────────────────────────────────────────────────────────
const human = (n, unit = true) => {
  if (n < K) return n + (unit ? 'B' : '');
  const u = ['K', 'M', 'G', 'T']; let i = -1;
  do { n /= K; i++; } while (n >= K && i < u.length - 1);
  return (n < 10 ? n.toFixed(1) : Math.round(n)) + u[i];
};
const parseHuman = s => { const m = /^([\d.]+)\s*([KMGT]?)/i.exec(String(s).trim()); if (!m) return 0; return parseFloat(m[1]) * ({ '': 1, K, M, G, T: G * K })[m[2].toUpperCase()]; };
const pad = (s, n, right) => { s = String(s); return right ? s.padStart(n) : s.padEnd(n); };
const ipn = s => { const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(s || ''); return m ? m.slice(1).reduce((a, b) => a * 256 + +b, 0) : null; };
const inCidr = (ip, cidr) => { const [net, p = '32'] = cidr.split('/'); const a = ipn(ip), b = ipn(net); if (a == null || b == null) return false; const k = 2 ** (32 - +p); return Math.floor(a / k) === Math.floor(b / k); };
const modeStr = (d, m) => (d ? 'd' : '-') + [6, 3, 0].map(s => ((m >> s) & 4 ? 'r' : '-') + ((m >> s) & 2 ? 'w' : '-') + ((m >> s) & 1 ? 'x' : '-')).join('');
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const b64d = s => { try { return decodeURIComponent(escape(atob(s.trim()))); } catch (e) { return null; } };
const b64e = s => btoa(unescape(encodeURIComponent(s)));
const dateStr = 'Nov 30 03:14';

// ── Machine ──────────────────────────────────────────────────────────────────
class Machine {
  constructor(opt = {}) {
    this.hostname = opt.hostname || 'web-01';
    this.ip = opt.ip || '10.0.5.24';
    this.user = 'admin'; this.root = false;
    this.cwd = '/home/admin';
    this.fs = new Map();
    this.users = {
      root: { uid: 0, groups: ['root'], home: '/root', shell: '/bin/bash' },
      admin: { uid: 1000, groups: ['admin', 'sudo', 'adm'], home: '/home/admin', shell: '/bin/bash' },
      'www-data': { uid: 33, groups: ['www-data'], home: '/var/www', shell: '/usr/sbin/nologin' },
    };
    this.procs = []; this.nextPid = 3000;
    this.services = {};
    this.deleted = [];          // files removed while a process still holds them open
    this.disk = { total: 40 * G, base: 6.2 * G };
    this.load = [0.12, 0.18, 0.21];
    this.ufw = { enabled: false, rules: [] };
    this.crontabs = {};
    this.net = {
      ifaces: [{ name: 'eth0', ip: this.ip, prefix: 24, mac: '52:54:00:3a:1c:' + (hash(this.hostname) % 256).toString(16).padStart(2, '0') }],
      routes: [{ dst: '10.0.5.0/24', dev: 'eth0', src: this.ip }, { dst: 'default', via: '10.0.5.1', dev: 'eth0' }],
      gateways: ['10.0.5.1'], dnsOk: ['10.0.5.1', '1.1.1.1', '8.8.8.8', '9.9.9.9'],
      hosts: { 'example.com': '203.0.113.80', 'api.stripe.com': '203.0.113.90', 'deb.debian.org': '203.0.113.20', 'github.com': '203.0.113.30' },
      lan: { '10.0.5.1': 'gw', '10.0.5.10': 'db-01', '10.0.5.21': 'web-02' },
    };
    this.syslog = []; this.lastLog = []; this.sessions = [];
    this.history = []; this.answers = {}; this.flags = {}; this.minute = 0;
    // Shell state: variables (and which are exported), aliases, the last exit code, script arguments,
    // programs not installed yet (apt installs them), groups that have no members yet, and the package cache.
    this.vars = {}; this.exported = new Set(); this.aliases = {}; this.lastCode = 0; this.argv = [];
    this.missing = new Set(['cowsay']); this.extraGroups = new Set(); this.apt = null;
    this.ui = null; this.onTick = null; this.http = null; this.remote = null;
    this.baseSystem();
  }
  // Paths
  abs(p, nofollow, depth = 0) {
    if (!p) return this.cwd;
    const home = this.users[this.who()]?.home || '/';
    if (p === '~' || p.startsWith('~/')) p = home + p.slice(1);
    if (!p.startsWith('/')) p = (this.cwd === '/' ? '' : this.cwd) + '/' + p;
    const out = [];
    for (const part of p.split('/')) { if (!part || part === '.') continue; if (part === '..') out.pop(); else out.push(part); }
    // Follow symbolic links on the way, and at the end too unless `nofollow` (rm and ls -l act on the link itself).
    let res = '';
    for (let i = 0; i < out.length; i++) {
      const next = res + '/' + out[i], n = this.fs.get(next);
      if (n?.type === 'l' && depth < 16 && !(nofollow && i === out.length - 1)) {
        const t = n.target.startsWith('/') ? n.target : res + '/' + n.target, rest = out.slice(i + 1).join('/');
        return this.abs(t + (rest ? '/' + rest : ''), nofollow, depth + 1);
      }
      res = next;
    }
    return res || '/';
  }
  who() { return this.root ? 'root' : this.user; }
  node(p) { return this.fs.get(p); }
  mkdir(p, o = {}) {
    if (p !== '/' && !this.fs.has(dirname(p))) this.mkdir(dirname(p));
    if (!this.fs.has(p)) this.fs.set(p, { type: 'd', mode: o.mode ?? 0o755, owner: o.owner || 'root', group: o.group || o.owner || 'root' });
    else Object.assign(this.fs.get(p), o);
    return this.fs.get(p);
  }
  write(p, content, o = {}) {
    this.mkdir(dirname(p));
    const prev = this.fs.get(p);
    const n = { type: 'f', content: content ?? '', mode: o.mode ?? prev?.mode ?? 0o644, owner: o.owner || prev?.owner || 'root', group: o.group || prev?.group || o.owner || 'root' };
    if (o.size != null) n.size = Math.round(o.size);
    if (o.open) n.open = o.open;
    this.fs.set(p, n);
    return n;
  }
  read(p) { const n = this.fs.get(p); return n && n.type === 'f' ? n.content : null; }
  size(p) { const n = this.fs.get(p); if (!n) return 0; if (n.type === 'f') return n.size ?? n.content.length; let t = 0; for (const [k, v] of this.fs) if (v.type === 'f' && k.startsWith(p === '/' ? '/' : p + '/')) t += v.size ?? v.content.length; return t; }
  children(p) { const pre = p === '/' ? '/' : p + '/'; return [...this.fs.keys()].filter(k => k !== p && k.startsWith(pre) && !k.slice(pre.length).includes('/')).sort(); }
  remove(p) { const pre = p + '/'; for (const k of [...this.fs.keys()]) if (k === p || k.startsWith(pre)) this.fs.delete(k); }
  groupsOf(u) { return this.users[u]?.groups || [u]; }
  can(u, p, bit) { // bit: 4 read, 2 write, 1 exec
    if (u === 'root') return true;
    const n = this.fs.get(p); if (!n) return false;
    if (n.owner === u) return !!((n.mode >> 6) & bit);
    if (this.groupsOf(u).includes(n.group)) return !!((n.mode >> 3) & bit);
    return !!(n.mode & bit);
  }
  used() { let t = this.disk.base; for (const [k, v] of this.fs) if (v.type === 'f' && !k.startsWith('/proc')) t += v.size ?? v.content.length; for (const d of this.deleted) t += d.size; return Math.min(t, this.disk.total); }
  // Processes and services
  spawn(p) { const proc = { pid: p.pid || this.nextPid++, user: 'root', cpu: 0, mem: 0.1, stat: 'Ss', start: '00:00', time: '0:00', ...p }; this.procs.push(proc); return proc; }
  procByPid(pid) { return this.procs.find(p => p.pid === +pid); }
  service(name, def) {
    const s = { name, desc: name, active: 'active', enabled: true, pid: null, logs: [], listen: [], ...def };
    if (s.active === 'active' && !s.pid) s.pid = this.spawn({ user: s.user || 'root', cmd: s.cmd || `/usr/sbin/${name}`, svc: name, cpu: s.cpu || 0.1, mem: s.mem || 0.4 }).pid;
    this.services[name] = s; return s;
  }
  log(svc, line) { const s = this.services[svc]; const l = `${dateStr}:${String(this.minute % 60).padStart(2, '0')} ${this.hostname} ${svc}[${s?.pid || 1}]: ${line}`; if (s) s.logs.push(l); this.syslog.push(l); }
  startService(name) {
    const s = this.services[name];
    if (!s) return `Failed to start ${name}.service: Unit ${name}.service not found.`;
    if (s.active === 'active') return null;
    const err = s.check ? s.check(this) : null;
    if (err) { s.active = 'failed'; s.pid = null; [].concat(err).forEach(l => this.log(name, l)); this.log(name, `${name}.service: Failed with result 'exit-code'.`); return `Job for ${name}.service failed because the control process exited with error code.\nSee "systemctl status ${name}.service" and "journalctl -xeu ${name}.service" for details.`; }
    s.active = 'active';
    s.pid = this.spawn({ user: s.user || 'root', cmd: s.cmd || `/usr/sbin/${name}`, svc: name, cpu: s.cpu || 0.1, mem: s.mem || 0.4 }).pid;
    this.log(name, `Started ${s.desc}.`);
    s.onStart?.(this);
    return null;
  }
  stopService(name) {
    const s = this.services[name]; if (!s) return `Failed to stop ${name}.service: Unit ${name}.service not loaded.`;
    if (s.pid) this.killPid(s.pid, true);
    s.active = 'inactive'; s.pid = null; this.log(name, `Stopped ${s.desc}.`);
    return null;
  }
  killPid(pid, quiet) {
    const p = this.procByPid(pid); if (!p) return false;
    this.procs = this.procs.filter(x => x !== p);
    // Releasing a process frees any deleted files it was still holding open.
    this.deleted = this.deleted.filter(d => d.pid !== p.pid);
    if (p.svc && !quiet && this.services[p.svc]) { const s = this.services[p.svc]; if (s.restartOnKill) { s.pid = this.spawn({ ...p, pid: undefined }).pid; this.log(p.svc, 'Main process exited, code=killed. Scheduled restart.'); } else { s.active = 'failed'; s.pid = null; this.log(p.svc, 'Main process exited, code=killed, status=9/KILL'); } }
    p.onKill?.(this);
    return true;
  }
  listeners() {
    const out = [];
    for (const s of Object.values(this.services)) if (s.active === 'active') {
      const ls = typeof s.listen === 'function' ? s.listen(this) : s.listen;
      for (const l of ls) out.push({ ...l, svc: s.name, pid: s.pid, proc: s.procName || s.name });
    }
    return out;
  }
  tick() { this.minute++; this.onTick?.(this); }
  // First matching ufw rule wins; with no match the default incoming policy (deny) applies.
  ufwAllows(ip, port) {
    if (!this.ufw.enabled) return true;
    const svc = { ssh: 22, openssh: 22, http: 80, https: 443, 'nginx full': 80 };
    for (const r of this.ufw.rules) {
      const fromOk = r.from === 'Anywhere' || inCidr(ip, r.from.includes('/') ? r.from : r.from + '/32');
      const key = String(r.toKey).toLowerCase().replace(/\/(tcp|udp)$/, '');
      const toOk = key === 'anywhere' || +key === port || svc[key] === port;
      if (fromOk && toOk) return r.action === 'allow' || r.action === 'limit';
    }
    return false;
  }
  // Networking
  resolvers() { return (this.read('/etc/resolv.conf') || '').split('\n').map(l => /^\s*nameserver\s+(\S+)/.exec(l)?.[1]).filter(Boolean); }
  routeTo(ip) {
    if (ip === '127.0.0.1' || ip === this.ip) return { local: true };
    for (const r of this.net.routes) if (r.dst !== 'default' && inCidr(ip, r.dst)) return { dev: r.dev, direct: true };
    const d = this.net.routes.find(r => r.dst === 'default');
    if (d && this.net.gateways.includes(d.via)) return { dev: d.dev, via: d.via };
    return null;
  }
  resolve(name, dnsOnly) {
    if (ipn(name) != null) return { ip: name };
    if (name === 'localhost') return { ip: '127.0.0.1' };
    if (name === this.hostname) return { ip: this.ip };
    const hostsFile = !dnsOnly && (this.read('/etc/hosts') || '').split('\n').map(l => l.trim().split(/\s+/)).find(p => p.slice(1).includes(name));
    if (hostsFile) return { ip: hostsFile[0] };
    const ns = this.resolvers();
    const ok = ns.find(s => this.net.dnsOk.includes(s) && this.routeTo(s));
    if (!ok) return { err: ns.length ? `;; connection timed out; no servers could be reached (tried ${ns.join(', ')})` : ';; no nameservers configured in /etc/resolv.conf', ns };
    const ip = this.net.hosts[name];
    return ip ? { ip, server: ok } : { nx: true, server: ok };
  }
  baseSystem() {
    for (const d of ['/bin', '/boot', '/dev', '/etc', '/etc/ssh', '/etc/cron.d', '/home', '/opt', '/proc', '/root', '/srv', '/tmp', '/usr/bin', '/usr/sbin', '/var', '/var/log', '/var/lib', '/var/backups', '/var/www']) this.mkdir(d);
    this.fs.get('/tmp').mode = 0o1777; this.fs.get('/root').mode = 0o700;
    this.mkdir('/home/admin', { owner: 'admin', group: 'admin' });
    this.write('/home/admin/.bashrc', '# ~/.bashrc\nalias ll="ls -la"\n', { owner: 'admin', group: 'admin' });
    this.write('/etc/hostname', this.hostname + '\n');
    this.write('/etc/hosts', `127.0.0.1 localhost\n${this.ip} ${this.hostname}\n`);
    this.write('/etc/resolv.conf', '# managed by systemd-resolved\nnameserver 10.0.5.1\n');
    this.write('/etc/os-release', 'PRETTY_NAME="Debian GNU/Linux 12 (bookworm)"\nNAME="Debian GNU/Linux"\nVERSION_ID="12"\n');
    this.write('/etc/shadow', 'root:*:19700:0:99999:7:::\nadmin:$y$j9T$Qm1...:19700:0:99999:7:::\n', { mode: 0o640, group: 'shadow' });
    this.write('/etc/ssh/sshd_config', 'Port 22\nPermitRootLogin no\nPasswordAuthentication no\nPubkeyAuthentication yes\nUsePAM yes\n');
    this.write('/var/log/syslog', '', { group: 'adm', mode: 0o640 });
    this.write('/var/log/auth.log', '', { group: 'adm', mode: 0o640 });
    this.service('ssh', { desc: 'OpenBSD Secure Shell server', cmd: 'sshd: /usr/sbin/sshd -D [listener]', listen: [{ proto: 'tcp', addr: '0.0.0.0', port: 22 }], procName: 'sshd' });
    this.service('cron', { desc: 'Regular background program processing daemon', cmd: '/usr/sbin/cron -f' });
    this.service('rsyslog', { desc: 'System Logging Service', cmd: '/usr/sbin/rsyslogd -n', mem: 0.2 });
    this.spawn({ pid: 1, cmd: '/sbin/init', cpu: 0, mem: 0.3 });
    this.spawn({ pid: 2281, user: 'admin', cmd: '-bash', stat: 'Ss', tty: 'pts/0', mem: 0.1 });
    this.sessions = [{ user: 'admin', tty: 'pts/0', from: '10.0.5.99', at: '03:02' }];
    this.lastLog = ['admin    pts/0        10.0.5.99        Mon Nov 30 03:02   still logged in'];
  }
  sudoRules(u) {
    const files = ['/etc/sudoers', ...this.children('/etc/sudoers.d')];
    const rules = [];
    if (this.groupsOf(u).includes('sudo')) rules.push('    (ALL : ALL) ALL   [via group sudo]');
    for (const f of files) for (const l of (this.read(f) || '').split('\n')) { const t = l.trim(); if (!t || t.startsWith('#') || t.startsWith('Defaults')) continue; const [who, ...rest] = t.split(/\s+/); if (who === u) rules.push(`    ${rest.join(' ').replace(/^ALL=/, '')}   [${f}]`); }
    return rules.length ? `User ${u} may run the following commands on ${this.hostname}:\n${rules.join('\n')}\n` : `User ${u} is not allowed to run sudo on ${this.hostname}.\n`;
  }
  passwd() { return Object.entries(this.users).map(([u, v]) => `${u}:x:${v.uid}:${v.uid}::${v.home}:${v.shell}`).join('\n') + '\n'; }
  allGroups() { const g = new Map(); for (const [u, v] of Object.entries(this.users)) v.groups.forEach((x, i) => { if (!g.has(x)) g.set(x, { gid: i === 0 && x === u ? v.uid : null, members: [] }); if (i > 0 || x !== u) g.get(x).members.push(u); }); for (const x of this.extraGroups) if (!g.has(x)) g.set(x, { gid: null, members: [] }); let n = 1100; for (const v of g.values()) if (v.gid == null) v.gid = n++; return g; }
  groupExists(x) { return this.allGroups().has(x); }
  groupFile() { return [...this.allGroups()].map(([x, v]) => `${x}:x:${v.gid}:${v.members.join(',')}`).join('\n') + '\n'; }
}
const dirname = p => p.replace(/\/[^/]*$/, '') || '/';
const basename = p => p.replace(/.*\//, '');

// ── Parsing ─────────────────────────────────────────────────────────────────
const closeParen = (s, i) => { let d = 0, q = null; for (let j = i; j < s.length; j++) { const c = s[j]; if (q) { if (c === q) q = null; continue; } if (c === '"' || c === "'") { q = c; continue; } if (c === '(') d++; else if (c === ')' && --d === 0) return j; } return s.length - 1; };
function tokenize(line, raw) {
  const toks = []; let cur = null, q = null, quoted = false, parts = null;
  const add = (ch, lit) => { cur = (cur ?? '') + ch; parts ??= []; const lp = parts[parts.length - 1]; if (lp && lp.sq === lit) lp.s += ch; else parts.push({ s: ch, sq: lit }); };
  const push = () => { if (cur !== null) toks.push({ t: 'w', v: cur, q: quoted, parts: parts || [] }); cur = null; quoted = false; parts = null; };
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === q) { q = null; continue; }
      if (c === '\\' && q === '"' && i + 1 < line.length) { add(line[++i], true); continue; }
      if (q === '"' && c === '$' && line[i + 1] === '(' && !raw) { const j = closeParen(line, i + 1); add(line.slice(i, j + 1), false); i = j; continue; }
      add(c, q === "'"); continue;
    }
    if (c === '"' || c === "'") { q = c; cur ??= ''; parts ??= []; quoted = true; continue; }
    if (c === '\\' && !raw && i + 1 < line.length) { add(line[++i], true); continue; }
    if (c === '$' && line[i + 1] === '(' && !raw) { const j = closeParen(line, i + 1); add(line.slice(i, j + 1), false); i = j; continue; }
    if (/\s/.test(c)) { push(); continue; }
    const two = line.slice(i, i + 2), four = line.slice(i, i + 4);
    if (four === '2>&1') { push(); i += 3; continue; }
    if (two === '2>') { push(); toks.push({ t: 'op', v: '2>' }); i++; continue; }
    if (two === '&&' || two === '||' || two === '>>') { push(); toks.push({ t: 'op', v: two }); i++; continue; }
    if (c === '|' || c === ';' || c === '>' || c === '<') { push(); toks.push({ t: 'op', v: c }); continue; }
    if (c === '#' && cur === null) break;
    add(c, false);
  }
  if (q) return { err: 'unexpected EOF while looking for matching quote' };
  push();
  return { toks };
}
function parse(line, raw) {
  const r = tokenize(line, raw); if (r.err) return r;
  const seq = []; let pipe = [], cmd = { args: [], out: null, append: false, errNull: false, inp: null }, link = ';';
  const endCmd = () => { if (cmd.args.length) pipe.push(cmd); cmd = { args: [], out: null, append: false, errNull: false, inp: null }; };
  const endPipe = next => { endCmd(); if (pipe.length) seq.push({ pipe, link }); pipe = []; link = next; };
  const t = r.toks;
  for (let i = 0; i < t.length; i++) {
    const k = t[i];
    if (k.t === 'w') { cmd.args.push(k); continue; }
    if (k.v === '|') endCmd();
    else if (k.v === ';' || k.v === '&&' || k.v === '||') endPipe(k.v);
    else if (k.v === '>' || k.v === '>>') { cmd.outTok = t[i + 1]; cmd.out = t[++i]?.v; cmd.append = k.v === '>>'; if (!cmd.out) return { err: 'syntax error near unexpected token `newline\'' }; }
    else if (k.v === '2>') { const tgt = t[++i]?.v; if (tgt === '/dev/null') cmd.errNull = true; }
    else if (k.v === '<') { cmd.inpTok = t[i + 1]; cmd.inp = t[++i]?.v; }
  }
  endPipe(';');
  return { seq };
}
const globRe = pat => { let r = ''; for (let i = 0; i < pat.length; i++) { const c = pat[i]; if (c === '*') r += '.*'; else if (c === '?') r += '.'; else if (c === '[' && pat.indexOf(']', i + 2) > 0) { const j = pat.indexOf(']', i + 2); r += '[' + pat.slice(i + 1, j).replace(/^!/, '^').replace(/\\/g, '\\\\') + ']'; i = j; } else r += c.replace(/[.+^${}()|[\]\\]/g, '\\$&'); } return new RegExp('^' + r + '$'); };
function glob(m, w) {
  if (w.q || !/[*?]|\[[^\]]+\]/.test(w.v)) return [w.v];
  const p = m.abs(w.v), dir = dirname(p), pat = basename(p);
  const re = globRe(pat);
  const hits = m.children(dir).filter(k => re.test(basename(k)) && (pat.startsWith('.') || !basename(k).startsWith('.')));
  if (!hits.length) return [w.v];
  const rel = !w.v.startsWith('/') && !w.v.startsWith('~');
  return hits.map(h => rel ? (dirname(w.v) === '.' || !w.v.includes('/') ? basename(h) : w.v.replace(/[^/]*$/, basename(h))) : h);
}
// Brace expansion: a{b,c}d → abd acd, and {1..5}.
function braces(s) {
  const i = s.indexOf('{'); if (i < 0) return [s];
  let d = 0, j = -1; for (let k = i; k < s.length; k++) { if (s[k] === '{') d++; else if (s[k] === '}' && --d === 0) { j = k; break; } }
  if (j < 0) return [s];
  const inner = s.slice(i + 1, j), pre = s.slice(0, i), post = s.slice(j + 1);
  const rn = /^(-?\d+)\.\.(-?\d+)$/.exec(inner), rl = /^([a-z])\.\.([a-z])$/.exec(inner);
  let items = null;
  if (rn) { const a = +rn[1], b = +rn[2], st = a <= b ? 1 : -1; items = []; for (let x = a; st > 0 ? x <= b : x >= b; x += st) { items.push(String(x)); if (items.length > 200) break; } }
  else if (rl) { const a = rl[1].charCodeAt(0), b = rl[2].charCodeAt(0), st = a <= b ? 1 : -1; items = []; for (let x = a; st > 0 ? x <= b : x >= b; x += st) items.push(String.fromCharCode(x)); }
  else { const parts = []; let dd = 0, cur = ''; for (const ch of inner) { if (ch === '{') dd++; if (ch === '}') dd--; if (ch === ',' && dd === 0) { parts.push(cur); cur = ''; } else cur += ch; } parts.push(cur); if (parts.length > 1) items = parts; }
  if (!items) return braces(post).map(x => pre + '{' + inner + '}' + x);
  return items.flatMap(it => braces(pre + it + post));
}

// ── Commands ────────────────────────────────────────────────────────────────
const R = (out = '', err = '', code = 0) => ({ out, err, code: err && !code ? 1 : code });
const flagsOf = (args, known = '') => { const f = new Set(), rest = []; let end = false; for (const a of args) { if (!end && a === '--') { end = true; continue; } if (!end && /^-[a-zA-Z]+$/.test(a)) for (const c of a.slice(1)) f.add(c); else rest.push(a); } return { f, rest }; };
const needRoot = (c, what) => c.user === 'root' ? null : R('', `${what}: Permission denied${c.m.groupsOf(c.user).includes('sudo') ? ' (try sudo)' : ''}`, 1);
const readFile = (c, p, cmd) => {
  const a = c.m.abs(p), n = c.m.node(a);
  if (!n) return { err: `${cmd}: ${p}: No such file or directory` };
  if (n.type === 'd') return { err: `${cmd}: ${p}: Is a directory` };
  if (!c.m.can(c.user, a, 4)) return { err: `${cmd}: ${p}: Permission denied` };
  return { text: n.content, path: a, node: n };
};
const lines = s => { if (!s) return []; const l = s.split('\n'); if (l[l.length - 1] === '') l.pop(); return l; };
const join = l => l.length ? l.join('\n') + '\n' : '';
const canWriteAt = (c, a) => { const n = c.m.node(a); return n ? c.m.can(c.user, a, 2) : c.m.can(c.user, dirname(a), 2); };

const CMDS = {};
const def = (names, fn, help) => { for (const n of [].concat(names)) CMDS[n] = Object.assign(fn, { help }); };

def('help', c => c.m.helpText ? R(c.m.helpText) : R(`Commands you can use here:

  Files      ls cd pwd tree cat less head tail grep wc sort uniq cut awk sed find
             touch mkdir rmdir rm mv cp chmod chown chgrp stat file nano base64 sha256sum
  System     whoami id sudo echo env which uptime date uname df du free ps top kill pkill
             systemctl journalctl crontab lsof last who passwd usermod history
  Network    ip ss ping curl nslookup dig ufw nc netplan
  Services   nginx -t
  Lab        objectives   show this case's checklist
             hint         reveal the next hint
             submit X     answer a question in the ticket
             clear        clear the screen

Pipes (|), redirects (>, >>), && and ; work. Tab completes, ↑ recalls history.
`), 'list available commands');
def('man', (c, a) => { const f = CMDS[a[0]]; return f ? R(`${a[0]} — ${f.help || 'no manual entry in this lab'}\n`) : R('', `No manual entry for ${a[0] || ''}`); }, 'show a one-line manual');
def('pwd', c => R(c.m.cwd + '\n'), 'print working directory');
def('cd', (c, a) => {
  const t = c.m.abs(a[0] || '~'), n = c.m.node(t);
  if (!n) return R('', `cd: ${a[0]}: No such file or directory`);
  if (n.type !== 'd') return R('', `cd: ${a[0]}: Not a directory`);
  if (!c.m.can(c.user, t, 1)) return R('', `cd: ${a[0]}: Permission denied`);
  c.m.cwd = t; return R();
}, 'change directory');
def('ls', (c, args) => {
  const { f, rest } = flagsOf(args);
  const targets = rest.length ? rest : ['.'];
  const out = [], err = [];
  const longLine = (p, name) => { const n = c.m.node(p); if (n.type === 'l') return `lrwxrwxrwx 1 ${pad(n.owner, 8)} ${pad(n.group, 8)} ${pad(n.target.length, f.has('h') ? 5 : 11, true)} ${dateStr} ${name.replace(/\/$/, '')} -> ${n.target}`; const sz = n.type === 'd' ? 4096 : c.m.size(p); return `${modeStr(n.type === 'd', n.mode)}${n.mode & 0o1000 ? '' : ''} 1 ${pad(n.owner, 8)} ${pad(n.group, 8)} ${pad(f.has('h') ? human(sz, false) : sz, f.has('h') ? 5 : 11, true)} ${dateStr} ${name}`; };
  for (const t of targets) {
    const la = c.m.abs(t, true);
    if (c.m.node(la)?.type === 'l' && f.has('l') && !t.endsWith('/')) { out.push(longLine(la, t)); continue; }
    const a = c.m.abs(t), n = c.m.node(a);
    if (!n) { err.push(`ls: cannot access '${t}': No such file or directory`); continue; }
    if (n.type === 'f') { out.push(f.has('l') ? longLine(a, t) : t); continue; }
    if (!c.m.can(c.user, a, 4)) { err.push(`ls: cannot open directory '${t}': Permission denied`); continue; }
    if (targets.length > 1) out.push(`${t}:`);
    let kids = c.m.children(a);
    if (!f.has('a')) kids = kids.filter(k => !basename(k).startsWith('.'));
    if (f.has('S')) kids.sort((x, y) => c.m.size(y) - c.m.size(x));
    if (f.has('l')) { out.push(`total ${Math.ceil(kids.reduce((s, k) => s + c.m.size(k), 0) / K)}`); if (f.has('a')) { out.push(longLine(a, '.')); } kids.forEach(k => out.push(longLine(k, basename(k) + (c.m.node(k).type === 'd' ? '/' : '')))); }
    else if (kids.length) out.push(kids.map(k => basename(k) + (c.m.node(k).type === 'd' ? '/' : '')).join('  '));
    if (targets.length > 1) out.push('');
  }
  return R(join(out), err.join('\n'));
}, 'list files (-l long, -a hidden, -h human sizes, -S by size)');
def(['cat', 'less', 'more'], (c, args, stdin) => {
  const { rest, f } = flagsOf(args);
  if (!rest.length) return R(stdin);
  let out = '', err = [];
  for (const p of rest) { const r = readFile(c, p, 'cat'); if (r.err) err.push(r.err); else { let t = r.text; if (f.has('n')) t = join(lines(t).map((l, i) => `${pad(i + 1, 6, true)}  ${l}`)); out += t; if (r.node.size > 5 * M) out += `\n[… ${human(r.node.size)} file: only the most recent lines are kept in this lab]\n`; } }
  return R(out, err.join('\n'));
}, 'print files (-n numbers lines)');
const headTail = tail => (c, args, stdin) => {
  let n = 10, files = [], follow = false;
  for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '-n') n = +args[++i]; else if (/^-n\d+$/.test(a)) n = +a.slice(2); else if (/^-\d+$/.test(a)) n = +a.slice(1); else if (a === '-f' || a === '-F') follow = true; else files.push(a); }
  const pick = t => { const l = lines(t); return join(tail ? l.slice(-n) : l.slice(0, n)); };
  if (!files.length) return R(pick(stdin));
  let out = '', err = [];
  files.forEach(p => { const r = readFile(c, p, tail ? 'tail' : 'head'); if (r.err) err.push(r.err); else out += (files.length > 1 ? `==> ${p} <==\n` : '') + pick(r.text); });
  if (follow) out += '(following is not simulated here: these are the latest lines)\n';
  return R(out, err.join('\n'));
};
def('head', headTail(false), 'first lines of a file (-n N)');
def('tail', headTail(true), 'last lines of a file (-n N, -f)');
def(['grep', 'egrep'], (c, args, stdin) => {
  const f = new Set(); const rest = []; let pat = null, maxN = Infinity;
  for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '-e') { pat = args[++i]; continue; } if (a === '-m') { maxN = +args[++i]; continue; } if (/^--?[a-zA-Z]+$/.test(a) && !a.startsWith('--')) { for (const ch of a.slice(1)) f.add(ch); continue; } if (a === '--color=auto' || a === '--color') continue; if (pat === null) pat = a; else rest.push(a); }
  if (pat === null) return R('', 'Usage: grep [OPTION]... PATTERNS [FILE]...', 2);
  let re;
  const src = f.has('F') ? pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : pat.replace(/\\([|(){}+?])/g, '$1');
  try { re = new RegExp(src, f.has('i') ? 'i' : ''); } catch (e) { re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), f.has('i') ? 'i' : ''); }
  let sources = [];
  if (!rest.length) sources = [{ name: '(stdin)', text: stdin }];
  else for (const p of rest) {
    const a = c.m.abs(p), n = c.m.node(a);
    if (n?.type === 'd') { if (f.has('r') || f.has('R')) { for (const [k, v] of c.m.fs) if (v.type === 'f' && k.startsWith(a + '/') && c.m.can(c.user, k, 4)) sources.push({ name: k, text: v.content }); } else sources.push({ err: `grep: ${p}: Is a directory` }); continue; }
    const r = readFile(c, p, 'grep'); sources.push(r.err ? { err: r.err } : { name: p, text: r.text });
  }
  const multi = sources.filter(s => !s.err).length > 1 || f.has('r');
  const out = [], err = []; let any = false;
  for (const s of sources) {
    if (s.err) { err.push(s.err); continue; }
    let cnt = 0; const hits = [];
    lines(s.text).forEach((l, i) => { if (cnt >= maxN) return; const m = re.test(l); if (m !== f.has('v')) { cnt++; hits.push(f.has('o') ? (l.match(new RegExp(re.source, re.flags + 'g')) || []).join('\n') : (f.has('n') ? `${i + 1}:` : '') + l); } });
    if (cnt) any = true;
    if (f.has('c')) out.push((multi ? s.name + ':' : '') + cnt);
    else if (f.has('l')) { if (cnt) out.push(s.name); }
    else hits.forEach(h => out.push((multi && !f.has('h') ? s.name + ':' : '') + h));
  }
  if (f.has('q')) return R('', err.join('\n'), any ? 0 : 1);
  return R(join(out), err.join('\n'), any ? 0 : 1);
}, 'search text (-i -v -c -n -r -o -E -q)');
def('wc', (c, args, stdin) => {
  const { f, rest } = flagsOf(args);
  const one = (t, name) => { const l = lines(t).length, w = (t.match(/\S+/g) || []).length, b = t.length; return (f.has('l') ? [l] : f.has('w') ? [w] : f.has('c') ? [b] : [l, w, b]).map(x => pad(x, f.size ? 1 : 7, true)).join(' ') + (name ? ' ' + name : ''); };
  if (!rest.length) return R(one(stdin) + '\n');
  return R(join(rest.map(p => { const r = readFile(c, p, 'wc'); return r.err || one(r.text, p); })));
}, 'count lines, words, bytes (-l)');
def('sort', (c, args, stdin) => {
  let f = new Set(), key = null, sep = null, files = [];
  for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '-k') key = parseInt(args[++i]); else if (/^-k\d+/.test(a)) key = parseInt(a.slice(2)); else if (a === '-t') sep = args[++i]; else if (/^-t./.test(a)) sep = a.slice(2); else if (/^-[a-zA-Z]+$/.test(a)) for (const ch of a.slice(1)) f.add(ch); else files.push(a); }
  let text = stdin; if (files.length) text = files.map(p => readFile(c, p, 'sort').text || '').join('');
  const k = l => { if (!key) return l; const parts = sep ? l.split(sep) : l.trim().split(/\s+/); return parts[key - 1] ?? ''; };
  let l = lines(text);
  l.sort((a, b) => { const x = k(a), y = k(b); if (f.has('h')) return parseHuman(x) - parseHuman(y); if (f.has('n')) return (parseFloat(x) || 0) - (parseFloat(y) || 0); return x < y ? -1 : x > y ? 1 : 0; });
  if (f.has('r')) l.reverse();
  if (f.has('u')) l = [...new Set(l)];
  return R(join(l));
}, 'sort lines (-n numeric, -r reverse, -h human, -k N)');
def('uniq', (c, args, stdin) => {
  const { f } = flagsOf(args); const out = []; let prev = null, n = 0;
  const flush = () => { if (prev !== null && (!f.has('d') || n > 1)) out.push(f.has('c') ? `${pad(n, 7, true)} ${prev}` : prev); };
  for (const l of lines(stdin)) { if (l === prev) n++; else { flush(); prev = l; n = 1; } }
  flush(); return R(join(out));
}, 'collapse repeated lines (-c count)');
def('cut', (c, args, stdin) => {
  let d = '\t', fields = null, files = [];
  for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '-d') d = args[++i]; else if (a.startsWith('-d')) d = a.slice(2); else if (a === '-f') fields = args[++i]; else if (a.startsWith('-f')) fields = a.slice(2); else files.push(a); }
  if (!fields) return R('', 'cut: you must specify a list of fields');
  const idx = fields.split(',').flatMap(x => { const [a, b] = x.split('-').map(Number); return b ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [a]; });
  const text = files.length ? files.map(p => readFile(c, p, 'cut').text || '').join('') : stdin;
  return R(join(lines(text).map(l => { const p = l.split(d); return idx.map(i => p[i - 1]).filter(x => x !== undefined).join(d); })));
}, 'cut fields (-d delimiter -f list)');
def('awk', (c, args, stdin) => {
  let sep = null, prog = null, files = [];
  for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '-F') sep = args[++i]; else if (a.startsWith('-F')) sep = a.slice(2); else if (prog === null) prog = a; else files.push(a); }
  const m = /^\s*(?:\/(.*?)\/|(\$\d+|\$NF|\$\(NF-\d+\))\s*(==|!=|~)\s*"?([^"{]*?)"?)?\s*(?:\{\s*print\s*(.*?)\s*;?\s*\})?\s*$/.exec(prog || '');
  if (!m) return R('', `awk: this lab supports programs like '{print $1}', '/regex/ {print $1, $3}' or '$9 == 404 {print $7}'`);
  const text = files.length ? files.map(p => readFile(c, p, 'awk').text || '').join('') : stdin;
  const parts = m[5] ? m[5].split(/\s*,\s*/) : ['$0'];
  const out = [];
  for (const l of lines(text)) {
    const fl = sep ? l.split(sep === '\\t' ? '\t' : sep) : l.trim().split(/\s+/);
    const get = t => { if (t === '$0') return l; if (t === '$NF') return fl[fl.length - 1]; const back = /^\$\(NF-(\d+)\)$/.exec(t); if (back) return fl[fl.length - 1 - +back[1]] ?? ''; return /^\$\d+$/.test(t) ? (fl[+t.slice(1) - 1] ?? '') : t.replace(/^"|"$/g, ''); };
    if (m[1] !== undefined && !new RegExp(m[1]).test(l)) continue;
    if (m[2]) { const v = get(m[2]); if (m[3] === '==' && v !== m[4]) continue; if (m[3] === '!=' && v === m[4]) continue; if (m[3] === '~' && !new RegExp(m[4].replace(/^\/|\/$/g, '')).test(v)) continue; }
    out.push(parts.map(get).join(' '));
  }
  return R(join(out));
}, "pick columns: awk '{print $1}'");
def('sed', (c, args, stdin) => {
  let inplace = false, expr = null, files = [], quiet = false;
  for (const a of args) { if (a === '-i') inplace = true; else if (a === '-n') quiet = true; else if (expr === null && a !== '-e') expr = a; else if (a !== '-e') files.push(a); }
  const m = /^s(.)(.*?)\1(.*?)\1(g?)$/.exec(expr || '');
  const lineRange = /^(\d+)(?:,(\d+))?p$/.exec(expr || '');
  const apply = t => { if (lineRange) { const a = +lineRange[1], b = +(lineRange[2] || a); return join(lines(t).slice(a - 1, b)); } let re; try { re = new RegExp(m[2], m[4] ? 'g' : ''); } catch (e) { re = new RegExp(m[2].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), m[4] ? 'g' : ''); } return join(lines(t).map(l => l.replace(re, m[3].replace(/\\\//g, '/')))); };
  if (!m && !lineRange) return R('', "sed: this lab supports 's/old/new/' (with -i to edit in place) and 'N,Mp' with -n");
  if (!files.length) return R(apply(stdin));
  let out = '';
  for (const p of files) {
    const r = readFile(c, p, 'sed'); if (r.err) return R('', r.err);
    if (inplace) { if (!c.m.can(c.user, r.path, 2)) return R('', `sed: couldn't open temporary file ${dirname(r.path)}/sedXyZ: Permission denied`); r.node.content = apply(r.text); }
    else out += apply(r.text);
  }
  return R(out);
}, "replace text: sed -i 's/old/new/' file");
const envOf = c => { const u = c.m.who(), x = {}; for (const k of c.m.exported || []) if (c.m.vars[k] != null) x[k] = c.m.vars[k]; return { USER: u, LOGNAME: u, HOME: c.m.users[u]?.home || '/', PWD: c.m.cwd, SHELL: '/bin/bash', HOSTNAME: c.m.hostname, PATH: '/usr/local/bin:/usr/bin:/bin', LANG: 'C.UTF-8', TERM: 'xterm-256color', ...(c.m.env || {}), ...x }; };
const shellVars = m => ({ ...envOf({ m }), ...(m.vars || {}) });
def('echo', (c, a) => { a = [...a]; let nl = '\n', e = false; while (/^-[neE]+$/.test(a[0] || '')) { const o = a.shift(); if (o.includes('n')) nl = ''; if (o.includes('e')) e = true; } let t = a.join(' '); if (e) t = t.replace(/\\n/g, '\n').replace(/\\t/g, '\t'); return R(t + nl); }, 'print text');
def(['env', 'printenv'], (c, a) => { const env = envOf(c); if (a[0]) return env[a[0]] != null ? R(env[a[0]] + '\n') : R('', '', 1); return R(join(Object.entries(env).map(([k, v]) => `${k}=${v}`))); }, 'show environment variables');
const BUILTIN = ['cd', 'echo', 'history', 'exit', 'pwd', 'type', 'help', 'alias', 'unalias', 'export', 'unset', 'source', '.', 'test', '[', 'true', 'false'];
def('which', (c, a) => { const hit = a.filter(n => (CMDS[n] && !BUILTIN.includes(n) || n === 'echo' || n === 'pwd') && !c.m.missing?.has(n)); return R(join(hit.map(n => (/^(systemctl|journalctl)$/.test(n) ? '/usr/bin/' : /^(ip|ss|ufw|netplan|nginx|useradd|usermod)$/.test(n) ? '/usr/sbin/' : '/usr/bin/') + n)), '', hit.length === a.length ? 0 : 1); }, 'where a command lives');
def('type', (c, a) => { const out = [], err = []; for (const n of a) { if (c.m.aliases?.[n]) out.push(`${n} is aliased to \`${c.m.aliases[n]}'`); else if (BUILTIN.includes(n)) out.push(`${n} is a shell builtin`); else if (CMDS[n] && !c.m.missing?.has(n)) out.push(`${n} is /usr/bin/${n}`); else err.push(`bash: type: ${n}: not found`); } return R(join(out), err.join('\n')); }, 'is it a program or a shell builtin?');
def('tree', (c, args) => {
  const { f, rest } = flagsOf(args); const start = rest[0] || '.', a = c.m.abs(start), n = c.m.node(a);
  if (!n || n.type !== 'd') return R(`${start} [error opening dir]\n\n0 directories, 0 files\n`);
  const out = [start]; let dirs = 0, files = 0;
  const walk = (p, pre) => {
    if (!c.m.can(c.user, p, 4)) return;
    const kids = c.m.children(p).filter(k => f.has('a') || !basename(k).startsWith('.'));
    kids.forEach((k, i) => { const last = i === kids.length - 1, d = c.m.node(k).type === 'd'; out.push(`${pre}${last ? '└── ' : '├── '}${basename(k)}${c.m.node(k).type === 'l' ? ' -> ' + c.m.node(k).target : ''}`); if (d) { dirs++; walk(k, pre + (last ? '    ' : '│   ')); } else files++; });
  };
  walk(a, '');
  return R(join([...out, '', `${dirs} director${dirs === 1 ? 'y' : 'ies'}, ${files} file${files === 1 ? '' : 's'}`]));
}, 'draw a folder and everything under it');
def('touch', (c, args) => { for (const p of args) { const a = c.m.abs(p); if (c.m.node(a)) continue; if (!c.m.node(dirname(a))) return R('', `touch: cannot touch '${p}': No such file or directory`); if (!canWriteAt(c, a)) return R('', `touch: cannot touch '${p}': Permission denied`); c.m.write(a, '', { owner: c.user, group: c.m.groupsOf(c.user)[0] }); } return R(); }, 'create an empty file');
def('truncate', (c, args) => {
  let size = null; const files = [];
  for (let i = 0; i < args.length; i++) { if (args[i] === '-s') size = args[++i]; else if (args[i].startsWith('--size=')) size = args[i].slice(7); else if (/^-s\d/.test(args[i])) size = args[i].slice(2); else files.push(args[i]); }
  if (size == null) return R('', "truncate: you must specify either '--size' or '--reference'");
  for (const p of files) {
    const a = c.m.abs(p), n = c.m.node(a);
    if (!n) { if (!canWriteAt(c, a)) return R('', `truncate: cannot open '${p}' for writing: Permission denied`); c.m.write(a, ''); continue; }
    if (!c.m.can(c.user, a, 2)) return R('', `truncate: cannot open '${p}' for writing: Permission denied`);
    n.size = parseHuman(size); n.content = n.size ? n.content : '';
  }
  return R();
}, 'resize a file in place: truncate -s 0 FILE');
def(':', () => R(), 'do nothing (used as ": > file" to empty a file)');
def('rmdir', (c, args) => {
  for (const p of args.filter(x => !x.startsWith('-'))) {
    const a = c.m.abs(p), n = c.m.node(a);
    if (!n) return R('', `rmdir: failed to remove '${p}': No such file or directory`);
    if (n.type !== 'd') return R('', `rmdir: failed to remove '${p}': Not a directory`);
    if (c.m.children(a).length) return R('', `rmdir: failed to remove '${p}': Directory not empty`);
    if (!c.m.can(c.user, dirname(a), 2)) return R('', `rmdir: failed to remove '${p}': Permission denied`);
    c.m.remove(a);
  }
  return R();
}, 'remove an empty directory');
def('mkdir', (c, args) => { const { f, rest } = flagsOf(args); for (const p of rest) { const a = c.m.abs(p); if (c.m.node(a)) { if (!f.has('p')) return R('', `mkdir: cannot create directory '${p}': File exists`); continue; } if (!c.m.node(dirname(a)) && !f.has('p')) return R('', `mkdir: cannot create directory '${p}': No such file or directory`); let d = dirname(a); while (!c.m.node(d)) d = dirname(d); if (!c.m.can(c.user, d, 2)) return R('', `mkdir: cannot create directory '${p}': Permission denied`); const own = { owner: c.user, group: c.m.groupsOf(c.user)[0] }, miss = []; for (let x = a; !c.m.node(x); x = dirname(x)) miss.unshift(x); miss.forEach(x => c.m.mkdir(x, { ...own })); } return R(); }, 'make directories (-p)');
def('rm', (c, args) => {
  const { f, rest } = flagsOf(args); const err = [];
  for (const p of rest) {
    const a = c.m.abs(p, true), n = c.m.node(a);
    if (!n) { if (!f.has('f')) err.push(`rm: cannot remove '${p}': No such file or directory`); continue; }
    if (a === '/' || ['/etc', '/usr', '/bin', '/var', '/home', '/boot'].includes(a)) { err.push(`rm: refusing to remove '${p}' in this lab`); continue; }
    if (n.type === 'd' && !f.has('r') && !f.has('R')) { err.push(`rm: cannot remove '${p}': Is a directory`); continue; }
    const dirOk = c.m.can(c.user, dirname(a), 2);
    const sticky = (c.m.node(dirname(a))?.mode & 0o1000) && c.user !== 'root' && n.owner !== c.user;
    if (!dirOk || sticky) { err.push(`rm: cannot remove '${p}': Permission denied`); continue; }
    if (n.type === 'f' && n.open) c.m.deleted.push({ path: a, size: c.m.size(a), pid: n.open, proc: c.m.procByPid(n.open)?.cmd || '?' });
    c.m.remove(a);
  }
  return R('', err.join('\n'));
}, 'remove files (-r, -f)');
def(['mv', 'cp'], function (c, args) {
  const isMv = String(this) === 'mv';
  const { f, rest } = flagsOf(args);
  const name = isMv ? 'mv' : 'cp';
  if (rest.length < 2) return R('', `${name}: missing destination file operand`);
  const dst = rest[rest.length - 1], srcs = rest.slice(0, -1), dstAbs = c.m.abs(dst), err = [];
  if (srcs.length > 1 && c.m.node(dstAbs)?.type !== 'd') return R('', `${name}: target '${dst}' is not a directory`);
  for (const src of srcs) {
    const a = isMv ? c.m.abs(src, true) : c.m.abs(src); let b = dstAbs;
    const n = c.m.node(a); if (!n) { err.push(`${name}: cannot stat '${src}': No such file or directory`); continue; }
    if (n.type === 'd' && !isMv && !f.has('r') && !f.has('R') && !f.has('a')) { err.push(`cp: -r not specified; omitting directory '${src}'`); continue; }
    if (c.m.node(b)?.type === 'd') b = b + '/' + basename(a);
    if (!canWriteAt(c, b) || (isMv && !c.m.can(c.user, dirname(a), 2))) { err.push(`${name}: cannot create regular file '${dst}': Permission denied`); continue; }
    for (const [k, v] of [...c.m.fs]) if (k === a || k.startsWith(a + '/')) { c.m.fs.set(b + k.slice(a.length), isMv ? v : { ...v, owner: f.has('a') || f.has('p') ? v.owner : c.user }); if (isMv) c.m.fs.delete(k); }
  }
  return R('', err.join('\n'));
}, 'move or copy files');
CMDS.mv = CMDS.mv.bind('mv'); CMDS.mv.help = 'move or rename files'; CMDS.cp = CMDS.cp.bind('cp'); CMDS.cp.help = 'copy files (-r for directories)';
def('rsync', (c, args) => {
  const { rest } = flagsOf(args.filter(a => !a.startsWith('--')));
  if (rest.length < 2) return R('', 'rsync: usage: rsync -a SRC/ DEST/');
  const [src, dst] = rest, a = c.m.abs(src), b = c.m.abs(dst);
  if (!c.m.node(a)) return R('', `rsync: change_dir "${src}" failed: No such file or directory (2)`);
  // A trailing slash copies the directory's contents; without one, the directory itself.
  const into = src.endsWith('/') ? b : b + '/' + basename(a);
  if (!canWriteAt(c, into)) return R('', `rsync: mkdir "${dst}" failed: Permission denied (13)`);
  let n = 0;
  for (const [k, v] of [...c.m.fs]) if (k === a || k.startsWith(a + '/')) { const t = into + k.slice(a.length); if (t === into && v.type === 'd') { c.m.mkdir(t, { owner: v.owner, group: v.group, mode: v.mode }); continue; } c.m.mkdir(dirname(t)); c.m.fs.set(t, { ...v }); n++; }
  return R(args.some(x => /v/.test(x) && x.startsWith('-')) ? `sending incremental file list\n${n} files transferred\n` : '');
}, 'copy a directory tree: rsync -a SRC/ DEST/');
def('chmod', (c, args) => {
  const { f, rest } = flagsOf(args.filter(a => !/^[ugoa]*[+-=][rwxst]+$/.test(a) || false));
  const modeArg = args.find(a => /^[0-7]{3,4}$/.test(a) || /^[ugoa]*[+-=][rwxst]+(,[ugoa]*[+-=][rwxst]+)*$/.test(a));
  const files = rest.filter(a => a !== modeArg);
  if (!modeArg || !files.length) return R('', 'chmod: missing operand');
  const apply = (n) => {
    if (/^[0-7]+$/.test(modeArg)) { n.mode = parseInt(modeArg, 8); return; }
    for (const part of modeArg.split(',')) {
      const [, who = 'a', op, perms] = /^([ugoa]*)([+-=])([rwxst]+)$/.exec(part);
      let bits = 0; const ws = (who || 'a').replace('a', 'ugo');
      for (const w of ws) { const sh = { u: 6, g: 3, o: 0 }[w]; for (const p of perms) bits |= ({ r: 4, w: 2, x: 1 }[p] || 0) << sh; }
      if (perms.includes('t')) bits |= 0o1000; if (perms.includes('s')) bits |= ws.includes('u') ? 0o4000 : 0o2000;
      if (op === '+') n.mode |= bits; else if (op === '-') n.mode &= ~bits; else { for (const w of ws) n.mode &= ~(7 << { u: 6, g: 3, o: 0 }[w]); n.mode |= bits; }
    }
  };
  for (const p of files) {
    const a = c.m.abs(p), n = c.m.node(a); if (!n) return R('', `chmod: cannot access '${p}': No such file or directory`);
    if (c.user !== 'root' && n.owner !== c.user) return R('', `chmod: changing permissions of '${p}': Operation not permitted`);
    for (const [k, v] of c.m.fs) if (k === a || (f.has('R') && k.startsWith(a + '/'))) apply(v);
  }
  return R();
}, 'change permissions (755, g+w, -R)');
const chownImpl = grpOnly => (c, args) => {
  const { f, rest } = flagsOf(args);
  if (rest.length < 2) return R('', `${grpOnly ? 'chgrp' : 'chown'}: missing operand`);
  const [spec, ...files] = rest;
  let [u, g] = grpOnly ? [null, spec] : spec.split(':');
  if (u && !c.m.users[u]) return R('', `chown: invalid user: '${spec}'`);
  if (g && !c.m.groupExists(g)) return R('', `${grpOnly ? 'chgrp' : 'chown'}: invalid group: '${spec}'`);
  if (c.user !== 'root') return R('', `${grpOnly ? 'chgrp' : 'chown'}: changing ownership of '${files[0]}': Operation not permitted`);
  for (const p of files) { const a = c.m.abs(p); if (!c.m.node(a)) return R('', `chown: cannot access '${p}': No such file or directory`); for (const [k, v] of c.m.fs) if (k === a || (f.has('R') && k.startsWith(a + '/'))) { if (u) v.owner = u; if (g) v.group = g; } }
  return R();
};
def('chown', chownImpl(false), 'change owner: chown user:group path (-R)');
def('chgrp', chownImpl(true), 'change group');
def('stat', (c, args) => { const out = []; for (const p of args) { const a = c.m.abs(p), n = c.m.node(a); if (!n) return R('', `stat: cannot statx '${p}': No such file or directory`); out.push(`  File: ${p}\n  Size: ${n.type === 'd' ? 4096 : c.m.size(a)}\tType: ${n.type === 'd' ? 'directory' : 'regular file'}\nAccess: (${(n.mode & 0o7777).toString(8).padStart(4, '0')}/${modeStr(n.type === 'd', n.mode)})  Uid: ${n.owner}  Gid: ${n.group}`); } return R(join(out)); }, 'show file details');
def('file', (c, args) => R(join(args.map(p => { const ln = c.m.node(c.m.abs(p, true)); if (ln?.type === 'l') return `${p}: symbolic link to ${ln.target}`; const a = c.m.abs(p), n = c.m.node(a); if (!n) return `${p}: cannot open`; if (n.type === 'd') return `${p}: directory`; return `${p}: ${n.kind || (n.content.startsWith('#!') ? 'script, ASCII text executable' : 'ASCII text')}`; }))), 'guess file type');
def('base64', (c, args, stdin) => { const { f, rest } = flagsOf(args); const text = rest.length ? (readFile(c, rest[0], 'base64').text || '') : stdin; if (f.has('d')) { const d = b64d(text); return d == null ? R('', 'base64: invalid input') : R(d.endsWith('\n') ? d : d + '\n'); } return R(b64e(text) + '\n'); }, 'encode or decode (-d) base64');
def('sha256sum', (c, args) => R(join(args.map(p => { const r = readFile(c, p, 'sha256sum'); if (r.err) return r.err; let h = ''; for (let i = 0; i < 8; i++) h += hash(r.text + i).toString(16).padStart(8, '0'); return `${h}  ${p}`; }))), 'file checksum');
def('whoami', c => R(c.user + '\n'), 'current user');
def('id', (c, a) => { const u = a[0] || c.user; const x = c.m.users[u]; if (!x) return R('', `id: '${u}': no such user`); return R(`uid=${x.uid}(${u}) gid=${x.uid}(${x.groups[0]}) groups=${x.groups.map(g => `${Object.values(c.m.users).find(y => y.groups[0] === g)?.uid ?? 100}(${g})`).join(',')}\n`); }, 'user and groups');
def('groups', (c, a) => R((c.m.users[a[0] || c.user]?.groups || []).join(' ') + '\n'), 'list groups');
def('hostname', c => R(c.m.hostname + '\n'), 'host name');
def('uname', (c, a) => R(a.includes('-a') ? `Linux ${c.m.hostname} 6.1.0-27-amd64 #1 SMP PREEMPT_DYNAMIC Debian 6.1.115-1 x86_64 GNU/Linux\n` : 'Linux\n'), 'kernel info');
def('date', (c, a) => { const f = a.find(x => x.startsWith('+')); if (!f) return R('Mon Nov 30 03:14:07 UTC 2026\n'); const d = { Y: '2026', y: '26', m: '11', d: '30', H: '03', M: '14', S: '07', F: '2026-11-30', T: '03:14:07', R: '03:14', D: '11/30/26', a: 'Mon', A: 'Monday', b: 'Nov', B: 'November', Z: 'UTC', s: '1795928047', u: '1', j: '334' }; return R(f.slice(1).replace(/%(.)/g, (x, k) => k === '%' ? '%' : d[k] ?? x) + '\n'); }, 'current date (date +%F prints 2026-11-30)');
def('uptime', c => R(` 03:14:07 up 41 days,  6:02,  1 user,  load average: ${c.m.load.map(x => x.toFixed(2)).join(', ')}\n`), 'uptime and load');
def('df', (c, args) => {
  if (args.some(a => /^-[a-z]*i/.test(a))) {
    const n = c.m.inodes || { total: 2621440, used: 184211 }, pct = Math.ceil(n.used / n.total * 100);
    return R(`Filesystem       Inodes   IUsed   IFree IUse% Mounted on\n/dev/sda1      ${pad(n.total, 8, true)} ${pad(n.used, 7, true)} ${pad(n.total - n.used, 7, true)} ${pad(pct + '%', 5, true)} /\ntmpfs           1017806       1 1017805    1% /dev/shm\n`);
  }
  const h = args.some(a => /h/.test(a) && a.startsWith('-')), d = c.m.disk, used = c.m.used(), pct = Math.ceil(used / d.total * 100);
  const f = n => h ? human(n, false) : Math.round(n / K);
  return R([`Filesystem      ${h ? ' Size  Used Avail' : '1K-blocks      Used Available'} Use% Mounted on`,
    `/dev/sda1       ${pad(f(d.total), h ? 5 : 9, true)} ${pad(f(used), h ? 5 : 9, true)} ${pad(f(d.total - used), h ? 5 : 9, true)} ${pad(pct + '%', 4, true)} /`,
    `tmpfs           ${pad(h ? '3.9G' : 4071224, h ? 5 : 9, true)} ${pad(h ? '0' : 0, h ? 5 : 9, true)} ${pad(h ? '3.9G' : 4071224, h ? 5 : 9, true)}   0% /dev/shm`,
    `/dev/sda15      ${pad(h ? '124M' : 126678, h ? 5 : 9, true)} ${pad(h ? '12M' : 11840, h ? 5 : 9, true)} ${pad(h ? '113M' : 114838, h ? 5 : 9, true)}  10% /boot/efi`].join('\n') + '\n');
}, 'disk space per filesystem (-h)');
def('du', (c, args) => {
  let h = false, s = false, depth = null; const paths = [];
  for (const a of args) { if (a === '--max-depth=1' || a === '-d1') depth = 1; else if (/^-[a-z]+$/.test(a)) { if (a.includes('h')) h = true; if (a.includes('s')) s = true; if (a.includes('d')) depth = 1; } else if (/^\d+$/.test(a) && depth === 1) continue; else paths.push(a); }
  const out = [], err = [];
  // du counts disk blocks, so even a tiny file or folder takes at least 4K.
  const fmt = n => h ? (n < 4 * K ? '4.0K' : human(n, false)) : Math.max(4, Math.ceil(n / K));
  for (const p of paths.length ? paths : ['.']) {
    const a = c.m.abs(p), n = c.m.node(a);
    if (!n) { err.push(`du: cannot access '${p}': No such file or directory`); continue; }
    if (!c.m.can(c.user, a, 4) && n.type === 'd') { err.push(`du: cannot read directory '${p}': Permission denied`); }
    if (depth === 1 && n.type === 'd') for (const k of c.m.children(a).filter(k => c.m.node(k).type === 'd')) out.push(`${fmt(c.m.size(k))}\t${p === '.' ? './' + basename(k) : (p.endsWith('/') ? p : p + '/') + basename(k)}`);
    if (s || depth === 1 || n.type === 'f') out.push(`${fmt(c.m.size(a))}\t${p}`);
    else { for (const k of c.m.children(a)) if (c.m.node(k).type === 'd') out.push(`${fmt(c.m.size(k))}\t${k}`); out.push(`${fmt(c.m.size(a))}\t${p}`); }
  }
  return R(join(out), err.join('\n'));
}, 'space used by files (-sh, --max-depth=1)');
def('free', c => { const mm = c.m.mem || {}; return R(`               total        used        free      shared  buff/cache   available\nMem:           ${pad(mm.total || '7.8Gi', 5, true)}       ${pad(mm.used || c.m.flags.memUsed || '2.1Gi', 5, true)}       ${pad(mm.free || c.m.flags.memFree || '3.9Gi', 5, true)}        12Mi       ${pad(mm.cache || '1.8Gi', 5, true)}       ${pad(mm.avail || '5.4Gi', 5, true)}\nSwap:          ${pad(mm.swap || '2.0Gi', 5, true)}          0B       ${pad(mm.swap || '2.0Gi', 5, true)}\n`); }, 'memory use (-h)');
def('dmesg', c => R(join(c.m.kernelLog || ['[    0.000000] Linux version 6.1.0-27-amd64'])), 'kernel messages');
const psRows = (c, sortCpu) => { const l = [...c.m.procs]; if (sortCpu) l.sort((a, b) => b.cpu - a.cpu); return l; };
def('ps', (c, args) => {
  const sortCpu = args.some(a => /sort=-?%?cpu|sort=-pcpu/.test(a)), sortMem = args.some(a => /sort=-%?mem/.test(a));
  let l = psRows(c, sortCpu); if (sortMem) l.sort((a, b) => b.mem - a.mem);
  if (args.some(a => /ef/.test(a))) return R(join(['UID          PID    PPID  C STIME TTY          TIME CMD', ...l.map(p => `${pad(p.user, 8)} ${pad(p.pid, 7, true)} ${pad(p.ppid || 1, 7, true)} ${pad(Math.round(p.cpu), 2, true)} ${pad(p.start, 5)} ${pad(p.tty || '?', 8)} ${pad(p.time, 8, true)} ${p.cmd}`)]));
  return R(join(['USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND', ...l.map(p => `${pad(p.user.slice(0, 8), 8)} ${pad(p.pid, 7, true)} ${pad(p.cpu.toFixed(1), 4, true)} ${pad(p.mem.toFixed(1), 4, true)} ${pad(p.vsz || 12000 + p.pid * 7 % 90000, 6, true)} ${pad(p.rss || 4000 + p.pid * 13 % 60000, 5, true)} ${pad(p.tty || '?', 8)} ${pad(p.stat, 4)} ${pad(p.start, 5)} ${pad(p.time, 6, true)} ${p.cmd}`)]));
}, 'list processes (aux, --sort=-%cpu)');
def(['top', 'htop'], c => {
  const l = psRows(c, true).slice(0, 12), cpu = Math.min(100, l.reduce((s, p) => s + p.cpu, 0) / 4);
  return R(join([`top - 03:14:07 up 41 days,  6:02,  1 user,  load average: ${c.m.load.map(x => x.toFixed(2)).join(', ')}`,
    `Tasks: ${c.m.procs.length} total,   ${l.filter(p => p.cpu > 1).length} running`, `%Cpu(s): ${cpu.toFixed(1)} us,  ${(100 - cpu).toFixed(1)} id     (4 cores)`,
    `MiB Mem :   7951.2 total`, '', '    PID USER      %CPU %MEM     TIME+ COMMAND',
    ...l.map(p => `${pad(p.pid, 7, true)} ${pad(p.user.slice(0, 8), 8)} ${pad(p.cpu.toFixed(1), 6, true)} ${pad(p.mem.toFixed(1), 4, true)} ${pad(p.time, 9, true)} ${p.cmd.split(' ').slice(0, 3).join(' ')}`),
    '', '(one snapshot: run top again to refresh)']));
}, 'snapshot of busiest processes');
def('kill', (c, args) => {
  const pids = args.filter(a => /^\d+$/.test(a)); const err = [];
  if (!pids.length) return R('', 'kill: usage: kill [-s sigspec | -n signum | -sigspec] pid');
  for (const pid of pids) { const p = c.m.procByPid(pid); if (!p) { err.push(`kill: (${pid}) - No such process`); continue; } if (c.user !== 'root' && p.user !== c.user) { err.push(`kill: (${pid}) - Operation not permitted`); continue; } if (+pid === 1) { err.push('kill: (1) - Operation not permitted'); continue; } if (p.kernel) continue; c.m.killPid(pid); }
  return R('', err.join('\n'));
}, 'stop a process by PID (-9 forces)');
def(['pkill', 'killall'], (c, args) => {
  const pat = args.filter(a => !a.startsWith('-'))[0]; if (!pat) return R('', 'pkill: no matching criteria specified');
  const full = args.includes('-f');
  const hits = c.m.procs.filter(p => (full ? p.cmd : p.cmd.split(' ')[0].split('/').pop()).includes(pat) && p.pid !== 1);
  const denied = hits.filter(p => c.user !== 'root' && p.user !== c.user);
  hits.filter(p => !denied.includes(p) && !p.kernel).forEach(p => c.m.killPid(p.pid));
  return R('', denied.length ? `pkill: killing pid ${denied[0].pid} failed: Operation not permitted` : '', hits.length ? 0 : 1);
}, 'stop processes by name (-f matches full command)');
const unit = n => /\.(timer|socket|path|target|mount)$/.test(n) ? n : n + '.service';
def('systemctl', (c, args) => {
  const now = args.includes('--now'); const [verb, ...rest] = args.filter(a => !a.startsWith('--') || a === '--failed');
  const names = rest.map(n => n.replace(/\.service$/, '').replace(/^sshd$/, 'ssh'));
  if (!verb || verb === 'list-units' || verb === '--failed') {
    const failedOnly = args.includes('--failed') || verb === '--failed';
    const rows = Object.values(c.m.services).filter(s => !failedOnly || s.active === 'failed');
    return R(join(['  UNIT                         LOAD   ACTIVE   SUB     DESCRIPTION', ...rows.map(s => `${s.active === 'failed' ? '●' : ' '} ${pad(unit(s.name), 28)} loaded ${pad(s.active, 8)} ${pad(s.active === 'active' ? 'running' : s.active === 'failed' ? 'failed' : 'dead', 7)} ${s.desc}`), '', `${rows.length} loaded units listed.`]));
  }
  if (verb === 'daemon-reload') return needRoot(c, 'systemctl') || R();
  if (!names.length) return R('', `Too few arguments.`);
  const out = [], err = [];
  for (const n of names) {
    const s = c.m.services[n];
    if (!s) { err.push(`Unit ${unit(n)} could not be found.`); continue; }
    if (verb === 'status') {
      const since = s.active === 'active' ? 'active (running) since Mon 2026-11-30 03:0' + (c.m.minute % 10) + ':11 UTC' : s.active === 'failed' ? 'failed (Result: exit-code) since Mon 2026-11-30 03:12:40 UTC' : 'inactive (dead)';
      out.push(`${s.active === 'active' ? '●' : s.active === 'failed' ? '×' : '○'} ${unit(n)} - ${s.desc}`, `     Loaded: loaded (/lib/systemd/system/${unit(n)}; ${s.enabled ? 'enabled' : 'disabled'}; preset: enabled)`, `     Active: ${since}`);
      if (s.pid) out.push(`   Main PID: ${s.pid} (${s.procName || n})`);
      out.push('', ...s.logs.slice(-6), '');
      continue;
    }
    if (verb === 'is-active') { out.push(s.active); continue; }
    if (verb === 'is-enabled') { out.push(s.enabled ? 'enabled' : 'disabled'); continue; }
    const deny = needRoot(c, `Failed to ${verb} ${unit(n)}: Access denied. As user ${c.user}`); if (deny) return R('', `Failed to ${verb} ${unit(n)}: Interactive authentication required. (try sudo)`, 1);
    if (verb === 'start') { const e = c.m.startService(n); if (e) err.push(e); }
    else if (verb === 'stop') c.m.stopService(n);
    else if (verb === 'restart') { c.m.stopService(n); const e = c.m.startService(n); if (e) err.push(e); }
    else if (verb === 'reload') { if (s.active !== 'active') { err.push(`${unit(n)} is not active, cannot reload.`); continue; } const e = s.reload ? s.reload(c.m) : null; if (e) { err.push(`Job for ${unit(n)} failed.\nSee "systemctl status ${unit(n)}" and "journalctl -xeu ${unit(n)}" for details.`); [].concat(e).forEach(l => c.m.log(n, l)); } else c.m.log(n, `Reloaded ${s.desc}.`); }
    else if (verb === 'enable') { s.enabled = true; if (now) { const e = c.m.startService(n); if (e) err.push(e); } out.push(`Created symlink /etc/systemd/system/multi-user.target.wants/${unit(n)} → /lib/systemd/system/${unit(n)}.`); }
    else if (verb === 'disable') { s.enabled = false; if (now) c.m.stopService(n); out.push(`Removed "/etc/systemd/system/multi-user.target.wants/${unit(n)}".`); }
    else err.push(`Unknown command verb ${verb}.`);
  }
  return R(join(out), err.join('\n'), err.length ? 1 : (verb === 'status' && names.some(n => c.m.services[n]?.active !== 'active') ? 3 : 0));
}, 'control services: status, start, stop, restart, reload, enable');
def('service', (c, a) => CMDS.systemctl(c, [a[1], a[0]]), 'old-style service control');
def('journalctl', (c, args) => {
  let unit = null, n = null;
  for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '-u') unit = args[++i]; else if (a.startsWith('-u')) unit = a.slice(2); else if (/^-xeu$/.test(a)) unit = args[++i]; else if (a === '-n') n = +args[++i]; else if (/^--unit=/.test(a)) unit = a.slice(7); }
  if (args.includes('-k') || args.includes('--dmesg')) return R(join(c.m.kernelLog || ['-- No entries --']));
  if (unit) unit = unit.replace(/\.service$/, '').replace(/^sshd$/, 'ssh');
  if (unit && !c.m.services[unit]) return R('-- No entries --\n');
  let l = unit ? c.m.services[unit].logs : c.m.syslog;
  if (n || args.some(a => /e/.test(a) && a.startsWith('-x'))) l = l.slice(-(n || 20));
  return R(join(l.length ? l : ['-- No entries --']));
}, 'read service logs: journalctl -u NAME');
def(['ss', 'netstat'], (c, args) => {
  const all = c.m.listeners();
  return R(join(['State   Recv-Q  Send-Q  Local Address:Port    Peer Address:Port  Process', ...all.map(l => `LISTEN  0       511     ${pad(`${l.addr}:${l.port}`, 21)} 0.0.0.0:*          ${args.join('').includes('p') ? `users:(("${l.proc}",pid=${l.pid},fd=6))` : ''}`)]));
}, 'listening ports: ss -tlnp');
def('ip', (c, args) => {
  const [obj = 'a', verb, ...rest] = args.filter(a => !/^-/.test(a));
  const net = c.m.net;
  const only = (verb === 'show' || verb === 'list') ? (rest[0] === 'dev' ? rest[1] : rest[0]) : null;
  const shown = net.ifaces.map((f, i) => [f, i]).filter(([f]) => !only || f.name === only);
  if (only && !shown.length && only !== 'lo') return R('', `Device "${only}" does not exist.`, 1);
  const lo = only && only !== 'lo' ? '' : '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN\n';
  const head = (f, i) => `${i + 2}: ${f.name}: ${f.flags || '<BROADCAST,MULTICAST,UP,LOWER_UP>'} mtu ${f.mtu || 1500} state UP\n    link/${f.mac ? 'ether ' + f.mac + ' brd ff:ff:ff:ff:ff:ff' : 'none'}\n`;
  if (/^(a|addr|address)$/.test(obj)) return R((lo && lo + '    inet 127.0.0.1/8 scope host lo\n') + shown.map(([f, i]) => head(f, i) + `    inet ${f.ip}/${f.prefix}${f.mac ? ' brd 10.0.5.255' : ''} scope global ${f.name}\n`).join(''));
  if (/^(l|link)$/.test(obj) && verb === 'set') {
    const deny = needRoot(c, 'RTNETLINK answers'); if (deny) return R('', 'RTNETLINK answers: Operation not permitted (try sudo)', 2);
    const devName = rest[0] === 'dev' ? rest[1] : rest[0], f = net.ifaces.find(x => x.name === devName);
    if (!f) return R('', `Cannot find device "${devName}"`, 1);
    const mi = rest.indexOf('mtu'); if (mi < 0 || !/^\d+$/.test(rest[mi + 1] || '')) return R('', 'this lab supports: ip link set dev IFACE mtu N', 2);
    const v = +rest[mi + 1]; if (v < 576 || v > 9000) return R('', 'Error: mtu less than device minimum or greater than maximum.', 2);
    f.mtu = v; c.m.onMtu?.(f); return R();
  }
  if (/^(l|link)$/.test(obj)) return R(lo + shown.map(([f, i]) => head(f, i)).join(''));
  if (/^(r|route|ro)$/.test(obj)) {
    if (!verb || verb === 'show' || verb === 'list') return R(join(net.routes.map(r => r.dst === 'default' ? `default via ${r.via} dev ${r.dev} proto static` : `${r.dst} dev ${r.dev} proto kernel scope link src ${r.src || c.m.ip}`)));
    const deny = needRoot(c, 'RTNETLINK answers'); if (deny) return R('', 'RTNETLINK answers: Operation not permitted (try sudo)');
    const dst = rest[0], via = rest[rest.indexOf('via') + 1];
    if (verb === 'add') {
      if (net.routes.some(r => r.dst === dst)) return R('', 'RTNETLINK answers: File exists');
      if (rest.includes('via') && !net.routes.some(r => r.dst !== 'default' && inCidr(via, r.dst))) return R('', 'Error: Nexthop has invalid gateway.');
      net.routes.push({ dst, via, dev: 'eth0' }); return R();
    }
    if (verb === 'del' || verb === 'delete') { const before = net.routes.length; net.routes = net.routes.filter(r => r.dst !== dst); return before === net.routes.length ? R('', 'RTNETLINK answers: No such process') : R(); }
    if (verb === 'replace') { net.routes = net.routes.filter(r => r.dst !== dst); net.routes.push({ dst, via, dev: 'eth0' }); return R(); }
  }
  return R('', `Object "${obj}" is unknown or not supported in this lab. Try: ip a, ip route.`);
}, 'addresses and routes: ip a, ip route');
def('ping', (c, args) => {
  const host = args.filter(a => !a.startsWith('-') && !/^\d+$/.test(a) || /\./.test(a)).pop();
  if (!host) return R('', 'ping: usage error: Destination address required');
  const r = c.m.resolve(host);
  if (r.err || r.nx) return R('', `ping: ${host}: ${r.nx ? 'Name or service not known' : 'Temporary failure in name resolution'}`, 2);
  const route = c.m.routeTo(r.ip);
  if (!route) return R(`PING ${host} (${r.ip}) 56(84) bytes of data.\n`, 'ping: connect: Network is unreachable', 2);
  const reachable = route.local || c.m.net.lan[r.ip] || (!route.direct && Object.values(c.m.net.hosts).includes(r.ip)) || ['1.1.1.1', '8.8.8.8', '9.9.9.9'].includes(r.ip);
  if (!reachable) return R(`PING ${host} (${r.ip}) 56(84) bytes of data.\nFrom ${c.m.ip} icmp_seq=1 Destination Host Unreachable\n\n--- ${host} ping statistics ---\n4 packets transmitted, 0 received, +4 errors, 100% packet loss\n`, '', 1);
  const t = route.local ? 0.04 : route.direct ? 0.4 : 11.8;
  return R(`PING ${host} (${r.ip}) 56(84) bytes of data.\n${[1, 2, 3, 4].map(i => `64 bytes from ${r.ip}: icmp_seq=${i} ttl=${route.local ? 64 : route.direct ? 64 : 57} time=${(t + (i % 3) * t * 0.08).toFixed(route.local ? 3 : 1)} ms`).join('\n')}\n\n--- ${host} ping statistics ---\n4 packets transmitted, 4 received, 0% packet loss\n`);
}, 'test reachability');
def('getent', (c, args) => {
  if (args[0] === 'passwd' || args[0] === 'group') { const l = lines(args[0] === 'passwd' ? c.m.passwd() : c.m.groupFile()).filter(x => !args[1] || x.split(':')[0] === args[1]); return l.length ? R(join(l)) : R('', '', 2); }
  if (args[0] !== 'hosts' || !args[1]) return R('', 'getent: this lab supports "getent hosts NAME", "getent passwd [USER]" and "getent group [GROUP]"', 2);
  const r = c.m.resolve(args[1]);
  return r.ip ? R(`${r.ip.padEnd(15)} ${args[1]}\n`) : R('', '', 2);
}, 'what the system resolves for a name, /etc/hosts included');
def(['nslookup', 'dig', 'host'], function (c, args) {
  const name = args.filter(a => !a.startsWith('-') && !a.startsWith('+') && !a.startsWith('@'))[0];
  if (!name) return R('', 'usage: nslookup NAME');
  const r = c.m.resolve(name, true);
  if (r.err) return R('', r.err, 1);
  if (r.nx) return R(`Server:\t\t${r.server}\nAddress:\t${r.server}#53\n\n** server can't find ${name}: NXDOMAIN\n`, '', 1);
  return R(`Server:\t\t${r.server || '127.0.0.53'}\nAddress:\t${r.server || '127.0.0.53'}#53\n\nNon-authoritative answer:\nName:\t${name}\nAddress: ${r.ip}\n`);
}, 'look up a name in DNS');
def('curl', (c, args) => {
  const head = args.some(a => /^-[a-zA-Z]*I/.test(a)), verbose = args.some(a => /^-[a-zA-Z]*v/.test(a));
  let url = args.filter(a => !a.startsWith('-')).pop();
  if (!url) return R('', 'curl: try \'curl --help\' for more information', 2);
  if (!/^https?:\/\//.test(url)) url = 'http://' + url;
  const u = /^(https?):\/\/([^/:]+)(?::(\d+))?(\/[^\s]*)?$/.exec(url);
  if (!u) return R('', `curl: (3) URL using bad/illegal format or missing URL`, 3);
  const [, scheme, hostName, portS, path = '/'] = u, port = +(portS || (scheme === 'https' ? 443 : 80));
  const r = c.m.resolve(hostName);
  if (r.err || r.nx) return R('', `curl: (6) Could not resolve host: ${hostName}`, 6);
  const route = c.m.routeTo(r.ip);
  let res;
  if (route?.local) {
    const l = c.m.listeners().find(x => x.port === port && (x.addr === '0.0.0.0' || x.addr === '*' || x.addr === r.ip || (x.addr === '127.0.0.1' && r.ip === '127.0.0.1')));
    if (!l) return R('', `curl: (7) Failed to connect to ${hostName} port ${port} after 0 ms: Couldn't connect to server`, 7);
    res = c.m.http?.({ host: hostName, port, path, svc: l.svc, scheme }) || { status: 200, body: 'OK\n' };
    if (res.curlErr) return R('', res.curlErr, res.code || 60);
  } else {
    if (!route) return R('', `curl: (7) Failed to connect to ${hostName} port ${port}: Network is unreachable`, 7);
    res = { status: 200, headers: { 'content-type': 'text/html' }, body: `<!doctype html><title>${hostName}</title><h1>${hostName}</h1>\n` };
  }
  const reason = { 200: 'OK', 301: 'Moved Permanently', 403: 'Forbidden', 404: 'Not Found', 500: 'Internal Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable' }[res.status] || '';
  const hdr = `HTTP/1.1 ${res.status} ${reason}\nServer: nginx\n${Object.entries(res.headers || { 'content-type': 'text/html' }).map(([k, v]) => `${k}: ${v}`).join('\n')}\n`;
  if (head) return R(hdr);
  return R((verbose ? hdr.split('\n').map(l => l && '< ' + l).join('\n') + '\n' : '') + (res.body || ''));
}, 'fetch a URL (-I headers only)');
def(['nc', 'ncat'], (c, args) => {
  const [host, port] = args.filter(a => !a.startsWith('-'));
  const r = c.m.resolve(host || ''); if (!r.ip) return R('', `nc: getaddrinfo for host "${host}" port ${port}: Name or service not known`);
  const ok = c.m.routeTo(r.ip)?.local ? c.m.listeners().some(l => l.port === +port && (l.addr === '0.0.0.0' || l.addr === r.ip || (l.addr === '127.0.0.1' && r.ip === '127.0.0.1'))) : !!c.m.net.lan[r.ip];
  return ok ? R('', `Connection to ${host} ${port} port [tcp/*] succeeded!`, 0) : R('', `nc: connect to ${host} port ${port} (tcp) failed: Connection refused`, 1);
}, 'test a TCP port: nc -zv HOST PORT');
def('ufw', (c, args) => {
  const u = c.m.ufw;
  const deny = needRoot(c, 'ERROR: You need to be root to run this script'); if (deny) return R('', 'ERROR: You need to be root to run this script (try sudo)');
  const [verb, ...rest] = args;
  const fmtRule = r => `${pad(r.to, 26)} ${pad(r.action.toUpperCase() + ' IN', 11)} ${r.from}`;
  if (!verb || verb === 'status') {
    if (!u.enabled) return R('Status: inactive\n');
    return R(join(['Status: active', ...(rest.includes('verbose') ? ['Logging: on (low)', 'Default: deny (incoming), allow (outgoing), deny (routed)'] : []), '', 'To                         Action      From', '--                         ------      ----', ...u.rules.map((r, i) => (rest.includes('numbered') ? `[${pad(i + 1, 2, true)}] ` : '') + fmtRule(r))]));
  }
  if (verb === 'enable') {
    u.enabled = true;
    // Your own session comes from 10.0.5.99: enabling a default-deny firewall without allowing it cuts you off.
    if (!c.m.ufwAllows('10.0.5.99', 22)) c.m.flags.lockedOut = true;
    return R('Command may disrupt existing ssh connections. Proceed with operation (y|n)? y\nFirewall is active and enabled on system startup\n');
  }
  if (verb === 'disable') { u.enabled = false; return R('Firewall stopped and disabled on system startup\n'); }
  if (verb === 'reload') return R('Firewall reloaded\n');
  if (verb === 'delete') {
    const n = parseInt(rest[0]);
    if (n) { if (!u.rules[n - 1]) return R('', 'ERROR: Could not find rule'); u.rules.splice(n - 1, 1); return R('Rule deleted\n'); }
    const key = rest.slice(1).join(' '); const i = u.rules.findIndex(r => r.action === rest[0] && r.raw === key); if (i < 0) return R('', 'Could not delete non-existent rule'); u.rules.splice(i, 1); return R('Rule deleted\n');
  }
  // Like real ufw, new rules are appended and the first matching rule wins, so a deny added after
  // an allow for the same port does nothing. "ufw insert 1 deny from X" puts it on top.
  let at = null, v = verb, r2 = rest;
  if (verb === 'insert') { at = parseInt(rest[0]) - 1; v = rest[1]; r2 = rest.slice(2); if (isNaN(at)) return R('', 'ERROR: Invalid position'); }
  if (v === 'allow' || v === 'deny' || v === 'reject' || v === 'limit') {
    const raw = r2.join(' ');
    let from = 'Anywhere', toKey = 'Anywhere', to = 'Anywhere';
    const fm = /from\s+(\S+)/.exec(raw), pm = /port\s+(\S+)/.exec(raw), proto = /proto\s+(\S+)/.exec(raw);
    if (fm) from = fm[1] === 'any' ? 'Anywhere' : fm[1];
    if (pm) { toKey = pm[1] + (proto ? '/' + proto[1] : ''); to = toKey; }
    else if (!fm) { toKey = r2[0]; to = r2[0]; }
    if (!fm && !r2[0]) return R('', 'ERROR: Wrong number of arguments');
    const rule = { action: v, from, to, toKey, raw };
    if (u.rules.some(r => r.action === v && r.raw === raw)) return R(at != null ? 'Skipping inserting existing rule\n(it is already further down: find it with "ufw status numbered", delete it, then insert again)\n' : 'Skipping adding existing rule\n');
    if (at != null) { if (at > u.rules.length) return R('', `ERROR: Invalid position '${at + 1}'`); u.rules.splice(at, 0, rule); return R('Rule inserted\n'); }
    u.rules.push(rule);
    return R('Rule added\n');
  }
  if (verb === 'default') return R(`Default incoming policy changed to '${rest[1]}'\n`);
  return R('', `ERROR: Invalid syntax`);
}, 'firewall: status, allow, deny, enable');
def('crontab', (c, args) => {
  let user = c.user; const i = args.indexOf('-u'); if (i >= 0) { user = args[i + 1]; if (user !== c.user && c.user !== 'root') return R('', `must be privileged to use -u`); }
  if (!c.m.users[user]) return R('', `crontab: user '${user}' unknown`);
  if (args.includes('-l')) { const t = c.m.crontabs[user]; return t ? R(t.endsWith('\n') ? t : t + '\n') : R('', `no crontab for ${user}`); }
  if (args.includes('-r')) { delete c.m.crontabs[user]; return R(); }
  if (args.includes('-e')) { c.m.ui?.edit({ title: `crontab for ${user}`, text: c.m.crontabs[user] || '# m h  dom mon dow   command\n', save: t => { c.m.crontabs[user] = t; return 'crontab: installing new crontab'; } }); return R(); }
  return R('', 'usage: crontab [-u user] { -l | -r | -e }');
}, 'scheduled jobs: crontab -l, -e, -r (-u USER)');
def('lsof', (c, args) => {
  const deny = needRoot(c, 'lsof');
  const head = 'COMMAND     PID     USER   FD   TYPE DEVICE    SIZE/OFF  NLINK NAME';
  if (args.includes('+L1') || args.some(a => /deleted/.test(a))) {
    if (deny) return R(head + '\n', 'lsof: WARNING: some files could not be read (try sudo)');
    return R(join([head, ...c.m.deleted.map(d => { const p = c.m.procByPid(d.pid); return `${pad((p?.cmd || '?').split(/[ /]/).filter(Boolean)[0].slice(0, 9), 9)} ${pad(d.pid, 6, true)} ${pad(p?.user || 'root', 8, true)}   4w   REG    8,1 ${pad(d.size, 12, true)}      0 ${d.path} (deleted)`; })]));
  }
  const pi = args.indexOf('-p'), ii = args.findIndex(a => a.startsWith('-i'));
  if (ii >= 0) { const port = +(args[ii].slice(2) || args[ii + 1] || '').replace(/^:/, ''); return R(join([head, ...c.m.listeners().filter(l => !port || l.port === port).map(l => `${pad(l.proc, 9)} ${pad(l.pid, 6, true)}     root    6u  IPv4  1234        0t0    TCP ${l.addr}:${l.port} (LISTEN)`)])); }
  const files = [...c.m.fs].filter(([, v]) => v.open && (pi < 0 || v.open === +args[pi + 1])).map(([k, v]) => { const p = c.m.procByPid(v.open); return `${pad((p?.cmd || '?').split(/[ /]/).filter(Boolean)[0].slice(0, 9), 9)} ${pad(v.open, 6, true)} ${pad(p?.user || 'root', 8, true)}   4w   REG    8,1 ${pad(c.m.size(k), 12, true)}      1 ${k}`; });
  const del = c.m.deleted.filter(d => pi < 0 || d.pid === +args[pi + 1]).map(d => `${pad('?', 9)} ${pad(d.pid, 6, true)} ${pad('root', 8, true)}   4w   REG    8,1 ${pad(d.size, 12, true)}      0 ${d.path} (deleted)`);
  return R(join([head, ...files, ...del]));
}, 'open files: lsof +L1 shows deleted-but-open files');
def('find', (c, args) => {
  let root = '.', i = 0, del = false; const tests = [];
  if (args[0] && !args[0].startsWith('-')) { root = args[0]; i = 1; }
  for (; i < args.length; i++) {
    const a = args[i], v = args[i + 1];
    if (a === '-name' || a === '-iname') { const re = new RegExp('^' + v.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', a === '-iname' ? 'i' : ''); tests.push((p) => re.test(basename(p))); i++; }
    else if (a === '-type') { tests.push((p, n) => n.type === v); i++; }
    else if (a === '-user') { tests.push((p, n) => n.owner === v); i++; }
    else if (a === '-size') { const m = /^([+-]?)(\d+)([kMG]?)$/.exec(v); const lim = +m[2] * ({ '': 512, k: K, M, G })[m[3]]; tests.push((p, n) => n.type === 'f' && (m[1] === '+' ? c.m.size(p) > lim : m[1] === '-' ? c.m.size(p) < lim : true)); i++; }
    else if (a === '-perm') { const want = parseInt(v.replace(/^[-/]/, '').replace(/^o\+w$/, '2').replace(/^u=s$/, '4000'), 8); tests.push((p, n) => (n.mode & want) === want); i++; }
    else if (a === '-mmin' || a === '-mtime' || a === '-newer') { const v2 = v; tests.push((p, n) => a === '-mmin' && v2.startsWith('-') ? !!n.recent : a === '-mtime' && v2.startsWith('-') ? !!n.recent : true); i++; }
    else if (a === '-exec') return R('', 'find: -exec is disabled in this lab; use -delete, or pipe the list into another command');
    else if (a === '-delete') del = true;
  }
  const base = c.m.abs(root), out = [], err = [];
  for (const [k, n] of c.m.fs) {
    if (k !== base && !k.startsWith(base === '/' ? '/' : base + '/')) continue;
    if (k.startsWith('/proc')) continue;
    if (!c.m.can(c.user, dirname(k), 4) && c.user !== 'root') { if (!err.includes(`find: '${dirname(k)}': Permission denied`)) err.push(`find: '${dirname(k)}': Permission denied`); continue; }
    if (tests.every(t => t(k, n))) out.push(root === '.' ? '.' + k.slice(base.length) || '.' : (root.endsWith('/') && root !== '/' ? root.slice(0, -1) : root === '/' ? '' : root) + k.slice(base === '/' ? 0 : base.length));
  }
  if (del) {
    const errs = [];
    for (const p of out) { const a = c.m.abs(p), n = c.m.node(a); if (!n) continue; if (!c.m.can(c.user, dirname(a), 2)) { errs.push(`find: cannot delete '${p}': Permission denied`); continue; } if (n.type === 'd' && c.m.children(a).length) continue; c.m.remove(a); }
    return R('', [...err.slice(0, 3), ...errs.slice(0, 5)].join('\n'));
  }
  return R(join(out.sort()), err.slice(0, 3).join('\n'));
}, 'find files: find /path -name "*.log" -size +100M');
def('last', c => R(join([...c.m.lastLog, '', 'wtmp begins Sun Nov  1 00:00:01 2026'])), 'recent logins');
def(['who', 'w'], c => R(join(c.m.sessions.map(s => `${pad(s.user, 8)} ${pad(s.tty, 12)} 2026-11-30 ${s.at} (${s.from})`))), 'who is logged in');
def(['passwd', 'usermod'], function (c, args) {
  const pw = 'New password: \nRetype new password: \npasswd: password updated successfully\n(In a real terminal you type the password twice; nothing shows while you type.)\n';
  if (String(this) === 'passwd' && !args.length) return R(pw);
  const deny = needRoot(c, String(this)); if (deny) return deny;
  const user = args.filter(a => !a.startsWith('-')).pop(), u = c.m.users[user];
  if (!u) return R('', `${this}: user '${user}' does not exist`);
  if (String(this) === 'passwd' && args.length === 1) { u.hasPassword = true; return R(pw); }
  const gi = args.findIndex(a => /^-a?Ga?$/.test(a));
  if (String(this) === 'usermod' && gi >= 0) {
    const gs = (args[gi + 1] || '').split(',').filter(Boolean), append = /a/.test(args[gi]) || args.includes('-a');
    const bad = gs.find(g => !c.m.groupExists(g)); if (bad) return R('', `usermod: group '${bad}' does not exist`, 6);
    u.groups = append ? [...new Set([...u.groups, ...gs])] : [u.groups[0], ...gs];
    syncAccounts(c.m); return R();
  }
  if (args.includes('-l') || args.includes('-L')) { u.locked = true; return R(String(this) === 'passwd' ? 'passwd: password changed.\n' : ''); }
  if (args.includes('-U') || args.includes('-u')) { u.locked = false; return R(); }
  if (args.includes('-s')) { u.shell = args[args.indexOf('-s') + 1]; return R(); }
  return R('', `${this}: this lab supports -l (lock) and -U (unlock)${String(this) === 'usermod' ? ' and -s SHELL' : ''}`);
}, 'lock an account: passwd -l USER');
CMDS.passwd = CMDS.passwd.bind('passwd'); CMDS.passwd.help = 'lock an account: passwd -l USER'; CMDS.usermod = CMDS.usermod.bind('usermod'); CMDS.usermod.help = 'change an account: usermod -L USER';
def('history', c => R(join(c.m.history.map((h, i) => `${pad(i + 1, 5, true)}  ${h}`))), 'commands you ran');
def('netplan', (c, args) => {
  if (args[0] !== 'apply' && args[0] !== 'try') return R('', 'netplan: this lab supports "netplan apply"');
  const deny = needRoot(c, 'netplan'); if (deny) return deny;
  const cfg = [...c.m.fs.keys()].filter(k => k.startsWith('/etc/netplan/')).map(k => c.m.read(k)).join('\n');
  const live = cfg.split('\n').filter(l => !l.trim().startsWith('#')).join('\n');
  const gw = /via:\s*([\d.]+)/.exec(live)?.[1] || /gateway4:\s*([\d.]+)/.exec(live)?.[1];
  c.m.net.routes = c.m.net.routes.filter(r => r.dst !== 'default');
  if (gw) c.m.net.routes.push({ dst: 'default', via: gw, dev: 'eth0' });
  const dns = /addresses:\s*\[([^\]]*)\]/g; let m, ns = [];
  const nsBlock = /nameservers:[\s\S]*?addresses:\s*\[([^\]]*)\]/.exec(live); if (nsBlock) ns = nsBlock[1].split(',').map(s => s.trim()).filter(Boolean);
  if (ns.length) c.m.write('/etc/resolv.conf', '# managed by netplan\n' + ns.map(s => `nameserver ${s}`).join('\n') + '\n');
  const addr = /^\s*addresses:\s*\[\s*([\d.]+)\/(\d+)/m.exec(live.replace(/nameservers:[\s\S]*?\]/, ''));
  if (addr) { c.m.ip = addr[1]; c.m.net.ifaces[0].ip = addr[1]; c.m.net.ifaces[0].prefix = +addr[2]; c.m.net.routes.forEach(r => { if (r.src) r.src = addr[1]; }); }
  c.m.flags.netplanApplied = true;
  return R();
}, 'apply /etc/netplan config');
def('nginx', (c, args) => {
  if (!args.includes('-t') && !args.includes('-T')) return R('', 'nginx: use "nginx -t" to test the configuration, and systemctl to start or reload it');
  const err = c.m.nginxCheck ? c.m.nginxCheck(c.m) : null;
  if (err) return R('', `${err}\nnginx: configuration file /etc/nginx/nginx.conf test failed`, 1);
  return R('', 'nginx: the configuration file /etc/nginx/nginx.conf syntax is ok\nnginx: configuration file /etc/nginx/nginx.conf test is successful', 0);
}, 'test nginx config: nginx -t');
def(['nano', 'vim', 'vi', 'edit'], (c, args) => {
  const p = args.filter(a => !a.startsWith('-') && !a.startsWith('+'))[0]; if (!p) return R('', 'Usage: nano FILE');
  const a = c.m.abs(p), n = c.m.node(a);
  if (n?.type === 'd') return R('', `${p} is a directory`);
  if (n && !c.m.can(c.user, a, 4)) return R('', `Error reading ${p}: Permission denied`);
  const writable = canWriteAt(c, a);
  if (!c.m.ui) return R('', 'No editor available');
  c.m.ui.edit({ title: a, text: n?.content ?? '', readonly: !writable, save: t => { if (n) n.content = t; else c.m.write(a, t, { owner: c.user, group: c.m.groupsOf(c.user)[0] }); return `[ Wrote ${lines(t).length} lines to ${a} ]`; } });
  return R(writable ? '' : '', writable ? '' : `[ ${p} is not writable by ${c.user}: opened read-only. Use sudo nano ${p} to edit. ]`);
}, 'edit a file in the lab editor');
def(['python3', 'python', 'node', 'perl', 'reboot', 'shutdown', 'ssh', 'scp', 'wget', 'vim.tiny', 'docker'], function (c) { return R('', `${this}: not available in this lab. Everything you need is in the listed commands (type help).`, 127); }, 'not available in this lab');
for (const n of ['python3', 'python', 'node', 'perl', 'reboot', 'shutdown', 'ssh', 'scp', 'wget', 'vim.tiny', 'docker']) { const fn = CMDS[n]; CMDS[n] = fn.bind(n); CMDS[n].help = 'not available in this lab'; }


// ── Shell builtins: variables, aliases, tests, scripts ──────────────────────
const syncAccounts = m => { if (m.node('/etc/passwd')) m.write('/etc/passwd', m.passwd()); if (m.node('/etc/group')) m.write('/etc/group', m.groupFile()); };
def('export', (c, a) => {
  if (!a.length || a[0] === '-p') return R(join([...c.m.exported].sort().map(k => `declare -x ${k}="${c.m.vars[k] ?? ''}"`)));
  for (const x of a) { const i = x.indexOf('='), k = i < 0 ? x : x.slice(0, i); if (!/^[A-Za-z_]\w*$/.test(k)) return R('', `bash: export: \`${x}': not a valid identifier`); if (i >= 0) c.m.vars[k] = x.slice(i + 1); c.m.exported.add(k); }
  return R();
}, 'make a variable visible to programs and scripts');
def('unset', (c, a) => { for (const k of a) { delete c.m.vars[k]; c.m.exported.delete(k); } return R(); }, 'remove a variable');
def('alias', (c, a) => {
  if (!a.length) return R(join(Object.entries(c.m.aliases).sort().map(([k, v]) => `alias ${k}='${v}'`)));
  const err = [];
  for (const x of a) { const i = x.indexOf('='); if (i < 0) { if (c.m.aliases[x]) return R(`alias ${x}='${c.m.aliases[x]}'\n`); err.push(`bash: alias: ${x}: not found`); continue; } c.m.aliases[x.slice(0, i)] = x.slice(i + 1); }
  return R('', err.join('\n'));
}, "shortcuts: alias ll='ls -la'");
def('unalias', (c, a) => { for (const k of a) { if (!c.m.aliases[k]) return R('', `bash: unalias: ${k}: not found`); delete c.m.aliases[k]; } return R(); }, 'remove an alias');
def('true', () => R(), 'do nothing, successfully');
def('false', () => R('', '', 1), 'do nothing, unsuccessfully');
const testExpr = (c, a) => {
  if (a[0] === '!') return !testExpr(c, a.slice(1));
  if (!a.length) return false;
  if (a.length === 1) return a[0] !== '';
  if (a.length === 2) {
    const [op, x] = a, p = c.m.abs(x), n = c.m.node(p);
    return { '-e': !!n, '-f': n?.type === 'f', '-d': n?.type === 'd', '-L': c.m.node(c.m.abs(x, true))?.type === 'l', '-h': c.m.node(c.m.abs(x, true))?.type === 'l', '-s': n?.type === 'f' && c.m.size(p) > 0, '-r': !!n && c.m.can(c.user, p, 4), '-w': !!n && c.m.can(c.user, p, 2), '-x': !!n && c.m.can(c.user, p, 1), '-z': x === '', '-n': x !== '' }[op] ?? false;
  }
  const [x, op, y] = a, nx = parseInt(x, 10), ny = parseInt(y, 10);
  return { '=': x === y, '==': x === y, '!=': x !== y, '-eq': nx === ny, '-ne': nx !== ny, '-lt': nx < ny, '-le': nx <= ny, '-gt': nx > ny, '-ge': nx >= ny }[op] ?? false;
};
def(['[', '[['], (c, a) => { const end = a[a.length - 1]; if (end !== ']' && end !== ']]') return R('', "bash: [: missing `]'", 2); return R('', '', testExpr(c, a.slice(0, -1)) ? 0 : 1); }, 'test a condition: [ -f FILE ], [ "$a" = "$b" ], [ $n -gt 5 ]');
def('test', (c, a) => R('', '', testExpr(c, a) ? 0 : 1), 'test a condition (same as [ ... ])');
def(['source', '.'], (c, a) => {
  if (!a[0]) return R('', 'bash: source: filename argument required');
  const r = readFile(c, a[0], 'bash'); if (r.err) return R('', r.err.replace('bash: ', 'bash: '), 1);
  c.m.argv.push(a.slice(1)); const x = execText(c.m, r.text, {}); c.m.argv.pop();
  return R(x.out, x.err.replace(/\n$/, ''), x.code);
}, 'run a file in the current shell (reloads ~/.bashrc)');
const shFn = (c, args) => {
  const f = args.find(a => !a.startsWith('-'));
  if (args[0] === '-c') { const x = execText(c.m, args[1] || '', {}); return R(x.out, x.err.replace(/\n$/, ''), x.code); }
  if (!f) return R('', 'bash: you are already in bash here. Run a script with: bash FILE, or ./FILE once it is executable.');
  return runScript(c, f, {}, args.slice(args.indexOf(f) + 1), true);
};
def(['bash', 'sh'], shFn, 'run a script: bash FILE');

// ── Packages ────────────────────────────────────────────────────────────────
const PKGS = {
  htop: ['3.2.2-2', 'interactive processes viewer', 'htop', 152], tree: ['2.1.0-1', 'displays an indented directory tree, in color', 'tree', 56],
  cowsay: ['3.03+dfsg2-8', 'configurable talking cow', 'cowsay', 21], curl: ['7.88.1-10+deb12u8', 'command line tool for transferring data with URL syntax', 'curl', 315],
  nano: ['7.2-1+deb12u1', 'small, friendly text editor inspired by Pico', 'nano', 690],
};
def(['apt', 'apt-get'], (c, args) => {
  const m = c.m;
  if (!m.apt) return R('', 'apt: not available in this lab. Everything you need is in the listed commands (type help).', 127);
  const [verb, ...rest] = args.filter(a => a !== '-y' && a !== '--yes' && a !== '-q');
  const pk = rest.filter(a => !a.startsWith('-')), root = c.user === 'root', has = n => m.apt.installed.has(n);
  const lock = 'E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)\nE: Unable to acquire the dpkg frontend lock (/var/lib/dpkg/lock-frontend), are you root?';
  if (verb === 'update') {
    if (!root) return R('Reading package lists... Done\n', 'E: Could not open lock file /var/lib/apt/lists/lock - open (13: Permission denied)\nE: Unable to lock directory /var/lib/apt/lists/', 100);
    m.apt.updated = true;
    return R('Hit:1 http://deb.debian.org/debian bookworm InRelease\nGet:2 http://deb.debian.org/debian bookworm-updates InRelease [55.4 kB]\nGet:3 http://security.debian.org/debian-security bookworm-security InRelease [48.0 kB]\nFetched 103 kB in 1s (142 kB/s)\nReading package lists... Done\nBuilding dependency tree... Done\nAll packages are up to date.\n');
  }
  if (verb === 'search') { const q = (pk[0] || '').toLowerCase(); const hits = Object.entries(PKGS).filter(([n, v]) => n.includes(q) || v[1].includes(q)); return R('Sorting... Done\nFull Text Search... Done\n' + hits.map(([n, v]) => `${n}/stable ${v[0]} amd64${has(n) ? ' [installed]' : ''}\n  ${v[1]}\n`).join('\n')); }
  if (verb === 'show') { const v = PKGS[pk[0]]; if (!v) return R('', `N: Unable to locate package ${pk[0] || ''}\nE: No packages found`, 100); return R(`Package: ${pk[0]}\nVersion: ${v[0]}\nPriority: optional\nSection: utils\nInstalled-Size: ${v[3]} kB\nAPT-Manual-Installed: ${has(pk[0]) ? 'yes' : 'no'}\nDescription: ${v[1]}\n`); }
  if (verb === 'list') { const all = Object.entries(PKGS).filter(([n]) => !args.includes('--installed') || has(n)); return R('Listing... Done\n' + join(all.map(([n, v]) => `${n}/stable${has(n) ? ',now' : ''} ${v[0]} amd64${has(n) ? ' [installed]' : ''}`))); }
  if (verb === 'install' || verb === 'remove' || verb === 'purge') {
    if (!root) return R('', lock, 100);
    if (!pk.length) return R('', `E: You must give at least one package name to ${verb}`, 100);
    const head = 'Reading package lists... Done\nBuilding dependency tree... Done\nReading state information... Done\n';
    if (verb === 'install' && !m.apt.updated) return R(head, pk.map(n => `E: Unable to locate package ${n}`).join('\n') + '\n(The package lists on this machine are out of date: run sudo apt update first.)', 100);
    const unknown = pk.filter(n => !PKGS[n]); if (unknown.length) return R(head, unknown.map(n => `E: Unable to locate package ${n}`).join('\n'), 100);
    if (verb === 'install') {
      const fresh = pk.filter(n => !has(n)), out = [head.trimEnd(), ...pk.filter(has).map(n => `${n} is already the newest version (${PKGS[n][0]}).`)];
      if (fresh.length) out.push('The following NEW packages will be installed:', '  ' + fresh.join(' '), `0 upgraded, ${fresh.length} newly installed, 0 to remove and 0 not upgraded.`, `Need to get ${fresh.reduce((t, n) => t + Math.round(PKGS[n][3] / 2.6), 0)} kB of archives.`, `After this operation, ${fresh.reduce((t, n) => t + PKGS[n][3], 0)} kB of additional disk space will be used.`, ...fresh.map((n, i) => `Get:${i + 1} http://deb.debian.org/debian bookworm/main amd64 ${n} amd64 ${PKGS[n][0]}`), ...fresh.flatMap(n => [`Unpacking ${n} (${PKGS[n][0]}) ...`, `Setting up ${n} (${PKGS[n][0]}) ...`]));
      else out.push('0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.');
      fresh.forEach(n => { m.apt.installed.add(n); m.missing.delete(PKGS[n][2]); });
      return R(join(out));
    }
    const gone = pk.filter(has); gone.forEach(n => { m.apt.installed.delete(n); m.missing.add(PKGS[n][2]); });
    return R(head + (gone.length ? `The following packages will be REMOVED:\n  ${gone.join(' ')}\n0 upgraded, 0 newly installed, ${gone.length} to remove and 0 not upgraded.\n${gone.map(n => `Removing ${n} (${PKGS[n][0]}) ...`).join('\n')}\n` : `Package '${pk[0]}' is not installed, so not removed\n`));
  }
  return R('', `E: Invalid operation ${verb || ''}\nUsage: apt update | search WORD | show PKG | install PKG | remove PKG | list --installed`, 100);
}, 'install software: sudo apt update, sudo apt install PKG');
def('cowsay', (c, a) => { const t = a.join(' ') || 'Moo'; return R(` ${'_'.repeat(t.length + 2)}\n< ${t} >\n ${'-'.repeat(t.length + 2)}\n        \\   ^__^\n         \\  (oo)\\_______\n            (__)\\       )\\/\\\n                ||----w |\n                ||     ||\n`); }, 'a cow says something');

// ── Accounts ────────────────────────────────────────────────────────────────
const addUser = deb => (c, args) => {
  const me = deb ? 'adduser' : 'useradd', deny = needRoot(c, me); if (deny) return deny;
  let home = deb, shell = deb ? '/bin/bash' : '/bin/sh', groups = [], name = null;
  for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '-m' || a === '--create-home') home = true; else if (a === '-s' || a === '--shell') shell = args[++i]; else if (a === '-G' || a === '--groups') groups = (args[++i] || '').split(',').filter(Boolean); else if (!a.startsWith('-')) name = a; }
  if (!name) return R('', `Usage: ${me} [options] LOGIN`, 2);
  if (!/^[a-z_][a-z0-9_-]*$/.test(name)) return R('', `${me}: invalid user name '${name}'`, 3);
  if (c.m.users[name]) return R('', `${me}: user '${name}' already exists`, 9);
  const bad = groups.find(g => !c.m.groupExists(g)); if (bad) return R('', `${me}: group '${bad}' does not exist`, 6);
  const uid = Math.max(1000, ...Object.values(c.m.users).map(u => u.uid).filter(u => u < 60000)) + 1;
  c.m.users[name] = { uid, groups: [name, ...groups], home: '/home/' + name, shell };
  if (home) { c.m.mkdir('/home/' + name, { owner: name, group: name, mode: 0o750 }); c.m.write(`/home/${name}/.bashrc`, '# ~/.bashrc\n', { owner: name, group: name }); c.m.write(`/home/${name}/.profile`, '# ~/.profile\n', { owner: name, group: name }); }
  syncAccounts(c.m);
  return R(deb ? `Adding user \`${name}' ...\nAdding new group \`${name}' (${uid}) ...\nAdding new user \`${name}' (${uid}) with group \`${name} (${uid})' ...\nCreating home directory \`/home/${name}' ...\nCopying files from \`/etc/skel' ...\n` : '');
};
def('useradd', addUser(false), 'create an account: sudo useradd -m -s /bin/bash NAME');
def('adduser', addUser(true), 'create an account with a home folder (Debian’s friendly version)');
def('userdel', (c, args) => {
  const deny = needRoot(c, 'userdel'); if (deny) return deny;
  const name = args.filter(a => !a.startsWith('-')).pop(), u = c.m.users[name];
  if (!u) return R('', `userdel: user '${name || ''}' does not exist`, 6);
  if (name === 'root' || name === c.m.user) return R('', `userdel: user ${name} is currently used by process ${name === 'root' ? 1 : 2281}`, 8);
  delete c.m.users[name];
  if (args.includes('-r') || args.includes('--remove')) c.m.remove(u.home);
  syncAccounts(c.m);
  return R();
}, 'delete an account (-r removes its home folder)');
def('groupadd', (c, args) => {
  const deny = needRoot(c, 'groupadd'); if (deny) return deny;
  const g = args.filter(a => !a.startsWith('-'))[0]; if (!g) return R('', 'Usage: groupadd GROUP', 2);
  if (c.m.groupExists(g)) return R('', `groupadd: group '${g}' already exists`, 9);
  c.m.extraGroups.add(g); syncAccounts(c.m); return R();
}, 'create a group');

// ── Archives ────────────────────────────────────────────────────────────────
const clone = n => JSON.parse(JSON.stringify(n));
const sizeOf = n => n.type === 'f' ? (n.size ?? n.content.length) : 0;
def('tar', (c, args) => {
  let mode = null, z = false, v = false, file = null, dir = null; const rest = [], a = [...args];
  if (a[0] && !a[0].startsWith('-') && /^[cxtzvf]+$/.test(a[0])) a[0] = '-' + a[0];
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    if (x === '-C' || x === '--directory') { dir = a[++i]; continue; }
    if (/^-[a-zA-Z]+$/.test(x)) { for (const ch of x.slice(1)) { if ('cxt'.includes(ch)) mode = ch; else if (ch === 'z') z = true; else if (ch === 'v') v = true; else if (ch === 'f') file = a[++i]; } continue; }
    if (x.startsWith('--')) continue;
    rest.push(x);
  }
  if (!mode) return R('', "tar: You must specify one of the '-Acdtrux' options\nTry 'tar --help' for more information.", 2);
  if (!file) return R('', 'tar: this lab needs -f ARCHIVE (for example: tar -czf site.tar.gz site)', 2);
  const fa = c.m.abs(file);
  if (mode === 'c') {
    if (!rest.length) return R('', 'tar: Cowardly refusing to create an empty archive', 2);
    const base = dir ? c.m.abs(dir) : c.m.cwd;
    if (c.m.node(base)?.type !== 'd') return R('', `tar: ${dir}: Cannot open: No such file or directory`, 2);
    if (!canWriteAt(c, fa)) return R('', `tar: ${file}: Cannot open: Permission denied`, 2);
    const out = [], err = [];
    for (const p of rest) {
      const ap = c.m.abs(p.startsWith('/') || p.startsWith('~') ? p : (base === '/' ? '' : base) + '/' + p), n = c.m.node(ap);
      if (!n) { err.push(`tar: ${p}: Cannot stat: No such file or directory`); continue; }
      const name = (p.startsWith('~') ? ap : p).replace(/^\/+/, '').replace(/\/$/, '');
      for (const [k, x] of [...c.m.fs].sort(([q], [r]) => q < r ? -1 : 1)) if (k === ap || k.startsWith(ap + '/')) {
        if (x.type === 'f' && !c.m.can(c.user, k, 4)) { err.push(`tar: ${name + k.slice(ap.length)}: Cannot open: Permission denied`); continue; }
        out.push({ name: name + k.slice(ap.length) + (x.type === 'd' ? '/' : ''), node: clone(x) });
      }
    }
    if (rest.some(p => p.startsWith('/') || p.startsWith('~'))) err.unshift("tar: Removing leading `/' from member names");
    const raw = out.reduce((t, e) => t + sizeOf(e.node) + 512, 10240);
    c.m.write(fa, '', { owner: c.user, group: c.m.groupsOf(c.user)[0] });
    Object.assign(c.m.node(fa), { tar: out, gz: z, size: Math.round(z ? raw * 0.28 + 200 : raw), kind: z ? 'gzip compressed data, from Unix' : 'POSIX tar archive (GNU)' });
    return R(v ? join(out.map(e => e.name)) : '', err.join('\n'), err.some(e => /Cannot/.test(e)) ? 2 : 0);
  }
  const n = c.m.node(fa);
  if (!n) return R('', `tar: ${file}: Cannot open: No such file or directory\ntar: Error is not recoverable: exiting now`, 2);
  if (!c.m.can(c.user, fa, 4)) return R('', `tar: ${file}: Cannot open: Permission denied`, 2);
  if (!n.tar) return R('', 'tar: This does not look like a tar archive\ntar: Exiting with failure status due to previous errors', 2);
  if (mode === 't') return R(join(n.tar.map(e => v ? `${modeStr(e.node.type === 'd', e.node.mode)} ${e.node.owner}/${e.node.group} ${pad(sizeOf(e.node), 8, true)} 2026-11-30 03:14 ${e.name}` : e.name)));
  const base = dir ? c.m.abs(dir) : c.m.cwd;
  if (c.m.node(base)?.type !== 'd') return R('', `tar: ${dir}: Cannot open: No such file or directory\ntar: Error is not recoverable: exiting now`, 2);
  if (!c.m.can(c.user, base, 2)) return R('', `tar: ${n.tar[0]?.name || file}: Cannot mkdir: Permission denied`, 2);
  const want = rest.map(x => x.replace(/\/$/, '')), done = [];
  const own = e => c.user === 'root' ? { owner: e.node.owner, group: e.node.group } : { owner: c.user, group: c.m.groupsOf(c.user)[0] };
  for (const e of n.tar) {
    const nm = e.name.replace(/\/$/, '');
    if (want.length && !want.some(w => nm === w || nm.startsWith(w + '/'))) continue;
    const dst = (base === '/' ? '' : base) + '/' + nm, o = own(e);
    for (let x = dirname(dst), up = []; ; x = dirname(x)) { if (c.m.node(x)) { up.forEach(y => c.m.mkdir(y, { ...o })); break; } up.unshift(x); }
    if (e.node.type === 'd') c.m.mkdir(dst, { ...o, mode: e.node.mode }); else c.m.fs.set(dst, { ...clone(e.node), ...o });
    done.push(e.name);
  }
  return R(v ? join(done) : '');
}, 'archives: tar -czf out.tar.gz DIR · tar -tzf to list · tar -xzf to unpack (-C DIR)');
def('gzip', (c, args) => {
  const { f, rest } = flagsOf(args); const err = [];
  if (f.has('d')) return CMDS.gunzip(c, args.filter(x => x !== '-d'));
  for (const p of rest) {
    const a = c.m.abs(p), n = c.m.node(a);
    if (!n) { err.push(`gzip: ${p}: No such file or directory`); continue; }
    if (n.type === 'd') { err.push(`gzip: ${p} is a directory -- ignored`); continue; }
    if (/\.gz$/.test(a)) { err.push(`gzip: ${p} already has .gz suffix -- unchanged`); continue; }
    if (!c.m.can(c.user, dirname(a), 2) || !c.m.can(c.user, a, 4)) { err.push(`gzip: ${p}.gz: Permission denied`); continue; }
    c.m.fs.set(a + '.gz', { type: 'f', content: '', mode: n.mode, owner: n.owner, group: n.group, gzOf: clone(n), size: Math.max(40, Math.round(c.m.size(a) * 0.12)), kind: `gzip compressed data, was "${basename(a)}", from Unix` });
    if (!f.has('k')) c.m.fs.delete(a);
  }
  return R('', err.join('\n'));
}, 'compress a file: gzip FILE (-k keeps the original)');
def('gunzip', (c, args) => {
  const { f, rest } = flagsOf(args); const err = [];
  for (const p of rest) {
    const a = c.m.abs(p), n = c.m.node(a);
    if (!n) { err.push(`gzip: ${p}: No such file or directory`); continue; }
    if (n.tar && n.gz) { c.m.fs.set(a.replace(/\.(tar\.gz|tgz)$/, '.tar'), { ...n, gz: false, size: Math.round(n.size * 3.5), kind: 'POSIX tar archive (GNU)' }); if (!f.has('k')) c.m.fs.delete(a); continue; }
    if (!n.gzOf) { err.push(`gzip: ${p}: not in gzip format`); continue; }
    c.m.fs.set(a.replace(/\.gz$/, ''), clone(n.gzOf)); if (!f.has('k')) c.m.fs.delete(a);
  }
  return R('', err.join('\n'));
}, 'uncompress: gunzip FILE.gz');
def(['zcat', 'zless'], (c, args) => { let out = ''; for (const p of args.filter(x => !x.startsWith('-'))) { const r = readFile(c, p, 'zcat'); if (r.err) return R(out, r.err); if (!r.node.gzOf) return R(out, `gzip: ${p}: not in gzip format`, 1); out += r.node.gzOf.content; } return R(out); }, 'print a .gz file without unpacking it');

// ── Links ───────────────────────────────────────────────────────────────────
def('ln', (c, args) => {
  const { f, rest } = flagsOf(args);
  if (!rest.length) return R('', 'ln: missing file operand');
  const target = rest[0], name = rest[1] || basename(target.replace(/\/$/, ''));
  let b = c.m.abs(name, true);
  const ex = c.m.node(b), follow = c.m.node(c.m.abs(name));
  if ((ex?.type === 'd') || (ex?.type === 'l' && follow?.type === 'd' && !(f.has('f') && f.has('n')))) b = c.m.abs(name) + '/' + basename(target.replace(/\/$/, ''));
  if (c.m.node(b) && !f.has('f')) return R('', `ln: failed to create ${f.has('s') ? 'symbolic ' : 'hard '}link '${rest[1] ? (b === c.m.abs(name, true) ? name : b) : name}': File exists`);
  if (!c.m.node(dirname(b))) return R('', `ln: failed to create symbolic link '${name}': No such file or directory`);
  if (!c.m.can(c.user, dirname(b), 2)) return R('', `ln: failed to create ${f.has('s') ? 'symbolic ' : 'hard '}link '${name}': Permission denied`);
  if (f.has('s')) { c.m.fs.set(b, { type: 'l', target, mode: 0o777, owner: c.user, group: c.m.groupsOf(c.user)[0] }); return R(); }
  const src = c.m.node(c.m.abs(target));
  if (!src) return R('', `ln: failed to access '${target}': No such file or directory`);
  if (src.type === 'd') return R('', `ln: ${target}: hard link not allowed for directory`);
  c.m.fs.set(b, src); return R();
}, 'make a link: ln -s TARGET NAME (symbolic)');
def('readlink', (c, args) => { const { f, rest } = flagsOf(args); const out = []; for (const p of rest) { if (f.has('f')) { out.push(c.m.abs(p)); continue; } const n = c.m.node(c.m.abs(p, true)); if (n?.type !== 'l') return R(join(out), '', 1); out.push(n.target); } return R(join(out)); }, 'where a symbolic link points (-f: the final real path)');
def('unlink', (c, args) => CMDS.rm(c, args.slice(0, 1)), 'remove one file or link');

// ── Runner ──────────────────────────────────────────────────────────────────
// Expansion happens per command, just before it runs: $VAR, ${VAR}, $?, $1, $(command), $((math)),
// then {a,b} braces, word splitting of unquoted expansions, and globs. Single-quoted text is left alone.
const varOf = (m, k) => {
  if (k === '?') return String(m.lastCode ?? 0); if (k === '$') return '2281';
  const a = m.argv?.[m.argv.length - 1] || [];
  if (k === '#') return String(a.length); if (k === '@' || k === '*') return a.join(' ');
  if (/^\d$/.test(k)) return k === '0' ? (m.scriptName || 'bash') : (a[+k - 1] ?? '');
  return shellVars(m)[k] ?? '';
};
const arith = (m, e) => { const env = shellVars(m); const x = e.replace(/\$?([A-Za-z_]\w*)/g, (_, k) => String(parseInt(env[k], 10) || 0)); if (!/^[\d\s+\-*/%()<>=!&|]*$/.test(x)) return '0'; try { return String(Math.trunc(Number(Function(`"use strict"; return (${x})`)()))); } catch (e2) { return '0'; } };
function expandVars(m, s, extra) {
  if (!s.includes('$')) return s;
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c !== '$') { out += c; continue; }
    if (s[i + 1] === '(') {
      const j = closeParen(s, i + 1);
      if (s[i + 2] === '(') out += arith(m, s.slice(i + 3, j - 1));
      else { const st = m.stream; m.stream = null; out += execText(m, s.slice(i + 2, j), extra).out.replace(/\n+$/, ''); m.stream = st; }
      i = j; continue;
    }
    if (s[i + 1] === '{') { const j = s.indexOf('}', i); if (j < 0) { out += c; continue; } out += varOf(m, s.slice(i + 2, j)); i = j; continue; }
    const mm = /^(\?|#|@|\*|\$|\d|[A-Za-z_]\w*)/.exec(s.slice(i + 1));
    if (!mm) { out += c; continue; }
    out += varOf(m, mm[1]); i += mm[1].length;
  }
  return out;
}
function expandWord(m, w, extra) {
  if (m.ps) return glob(m, w);
  const v = w.parts?.length ? w.parts.map(p => p.sq ? p.s : expandVars(m, p.s, extra)).join('') : w.v;
  if (w.q) return [v];
  const hadVar = w.parts?.some(p => !p.sq && p.s.includes('$'));
  const assign = /^[A-Za-z_]\w*=/.test(w.v);
  const split = hadVar && !assign ? v.split(/\s+/).filter(Boolean) : [v];
  return split.flatMap(x => assign ? [x] : braces(x)).flatMap(x => glob(m, { v: x, q: false }));
}

function runLine(m, line, extra = {}) {
  const trimmed = line.trim();
  if (!trimmed) return { out: '', err: '' };
  m.history.push(trimmed);
  m.stream = [];
  const r = execText(m, trimmed, extra);
  // Use the ordered stream only if it holds exactly the same text (some messages bypass it).
  const sum = k => m.stream.filter(x => x[0] === k).map(x => x[1]).join(''), stream = sum('o') === r.out && sum('e') === r.err ? m.stream : null;
  m.stream = null;
  m.tick();
  return { out: r.out, err: r.err, stream };
}

// Text with if/for/while (or several lines, as in a script) is parsed into blocks; anything else is one command line.
function execText(m, text, extra = {}) {
  m.vars ??= {}; m.aliases ??= {}; m.argv ??= [];
  if (m.ps || (!text.includes('\n') && !/(^|;)\s*(if|for|while|until)\s/.test(text))) return execSimple(m, text, extra);
  let tree;
  try { tree = parseBlock(splitStatements(text), 0, []).body; } catch (e) { return { out: '', err: `bash: ${e}\n`, code: 2 }; }
  const acc = { out: '', err: '', code: 0, steps: 0 };
  runBlock(m, tree, extra, acc);
  return acc;
}
function splitStatements(text) {
  const out = [];
  for (const raw of text.split('\n')) {
    const l = raw.trim(); if (!l || l.startsWith('#')) continue;
    let cur = '', q = null, d = 0;
    for (let i = 0; i < l.length; i++) {
      const c = l[i];
      if (q) { cur += c; if (c === q) q = null; continue; }
      if (c === '"' || c === "'") { q = c; cur += c; continue; }
      if (c === '\\') { cur += c + (l[i + 1] ?? ''); i++; continue; }
      if (c === '(') d++; else if (c === ')') d--;
      if (c === '#' && d === 0 && /\s/.test(l[i - 1] || ' ')) break;
      if (c === ';' && d === 0) { out.push(cur); cur = ''; continue; }
      cur += c;
    }
    out.push(cur);
  }
  const res = [];
  for (let x of out) { x = x.trim(); if (!x) continue; const mm = /^(then|do|else)\s+(.*)$/.exec(x); if (mm) res.push(mm[1], mm[2]); else res.push(x); }
  return res;
}
const kw = x => (x || '').split(/\s+/)[0];
function parseBlock(st, i, stops) {
  const body = [];
  while (i < st.length) {
    const x = st[i], w = kw(x);
    if (stops.includes(w)) return { body, i };
    if (w === 'if') {
      const node = { t: 'if', branches: [], other: null }; let cond = x.slice(2).trim(); i++;
      for (;;) {
        if (st[i] !== 'then') throw "syntax error: expected 'then' after the if condition (if TEST; then ...; fi)";
        const b = parseBlock(st, i + 1, ['elif', 'else', 'fi']); node.branches.push({ cond, body: b.body }); i = b.i;
        if (kw(st[i]) === 'elif') { cond = st[i].slice(4).trim(); i++; continue; }
        if (kw(st[i]) === 'else') { const e = parseBlock(st, i + 1, ['fi']); node.other = e.body; i = e.i; }
        if (kw(st[i]) !== 'fi') throw "syntax error: unexpected end of file (an if needs a closing 'fi')";
        i++; break;
      }
      body.push(node); continue;
    }
    if (w === 'for' || w === 'while' || w === 'until') {
      const node = { t: w, head: x.slice(w.length).trim() }; i++;
      if (st[i] !== 'do') throw `syntax error: expected 'do' (${w} ...; do ...; done)`;
      const b = parseBlock(st, i + 1, ['done']); node.body = b.body; i = b.i;
      if (kw(st[i]) !== 'done') throw "syntax error: unexpected end of file (a loop needs a closing 'done')";
      i++; body.push(node); continue;
    }
    if (['then', 'do', 'done', 'fi', 'else', 'elif'].includes(w)) throw `syntax error near unexpected token \`${w}'`;
    body.push({ t: 'cmd', line: x }); i++;
  }
  if (stops.length) throw `syntax error: unexpected end of file (missing '${stops[stops.length - 1]}')`;
  return { body, i };
}
function runBlock(m, body, extra, acc) {
  const add = r => { acc.out += r.out; acc.err += r.err; acc.code = r.code; };
  for (const n of body) {
    if (m.exitReq != null) return;
    if (++acc.steps > 600) { if (acc.steps === 601) acc.err += 'bash: stopped after 600 steps (is a loop running forever?)\n'; return; }
    if (n.t === 'cmd') add(execSimple(m, n.line, extra));
    else if (n.t === 'if') {
      let ran = false;
      for (const b of n.branches) { const r = execSimple(m, b.cond, extra); acc.out += r.out; acc.err += r.err; if (r.code === 0) { runBlock(m, b.body, extra, acc); ran = true; break; } }
      if (!ran && n.other) runBlock(m, n.other, extra, acc);
    } else if (n.t === 'for') {
      const mm = /^([A-Za-z_]\w*)(?:\s+in\b(.*))?$/.exec(n.head);
      if (!mm) { acc.err += `bash: \`for ${n.head}': not a valid loop (for NAME in WORDS; do ...; done)\n`; continue; }
      const t = tokenize(mm[2] || ''), items = mm[2] != null ? (t.toks || []).filter(x => x.t === 'w').flatMap(w => expandWord(m, w, extra)) : (m.argv[m.argv.length - 1] || []);
      for (const it of items) { m.vars[mm[1]] = it; runBlock(m, n.body, extra, acc); if (acc.steps > 600 || m.exitReq != null) break; }
    } else {
      for (let k = 0; k < 200; k++) { const r = execSimple(m, n.head, extra); acc.out += r.out; acc.err += r.err; if ((r.code === 0) !== (n.t === 'while')) break; runBlock(m, n.body, extra, acc); if (acc.steps > 600 || m.exitReq != null) break; }
    }
  }
}

function execSimple(m, line, extra = {}) {
  const p = parse(line, m.ps);
  if (p.err) return { out: '', err: `bash: ${p.err}\n`, code: 2 };
  let out = '', err = '', last = 0;
  const E = t => { err += t; m.stream?.push(['e', t]); };
  for (const { pipe, link } of p.seq) {
    if (link === '&&' && last !== 0) continue;
    if (link === '||' && last === 0) continue;
    let stdin = '';
    for (let i = 0; i < pipe.length; i++) {
      const cmd = pipe[i];
      let words = cmd.args.flatMap(w => expandWord(m, w, extra));
      if (!m.ps && words.length && m.aliases?.[words[0]]) { const t = tokenize(m.aliases[words[0]]); if (!t.err) words = [...t.toks.filter(x => x.t === 'w').flatMap(w => expandWord(m, w, extra)), ...words.slice(1)]; }
      // NAME=value on its own sets a shell variable; before a command it applies to that command only.
      let restore = null;
      if (!m.ps && words.length && /^[A-Za-z_]\w*=/.test(words[0])) {
        const sets = []; while (words.length && /^[A-Za-z_]\w*=/.test(words[0])) { const w = words.shift(), k = w.slice(0, w.indexOf('=')); sets.push([k, w.slice(k.length + 1)]); }
        if (!words.length) { for (const [k, v] of sets) m.vars[k] = v; last = 0; stdin = ''; continue; }
        restore = sets.map(([k]) => [k, m.vars[k]]); for (const [k, v] of sets) m.vars[k] = v;
      }
      let user = m.who();
      // sudo [-u user] [-i]
      if (words[0] === 'sudo') {
        words.shift();
        if (!m.groupsOf(m.user).includes('sudo') && !m.root) { E(`${m.user} is not in the sudoers file.\n`); last = 1; break; }
        if (words[0] === '-u') { user = words[1]; words = words.slice(2); }
        else user = 'root';
        if (words[0] === '-i' || words[0] === '-s' || (words[0] === 'su' && words.length <= 2)) { m.root = true; m.cwd = '/root'; continue; }
        if (words[0] === '-l') { const who = words.includes('-U') ? words[words.indexOf('-U') + 1] : m.user; stdin = m.sudoRules(who); continue; }
      }
      if (!words.length) continue;
      const inp = cmd.inpTok && !m.ps ? (expandWord(m, cmd.inpTok, extra)[0] ?? cmd.inp) : cmd.inp;
      if (inp) { const r = readFile({ m, user }, inp, 'bash'); if (r.err) { E(r.err.replace(/^bash: /, 'bash: ') + '\n'); last = 1; break; } stdin = r.text; }
      const name = words[0];
      if ((name === 'exit' || name === 'logout') && !m.cmds?.[name]) {
        if (m.argv?.length) { m.exitReq = parseInt(words[1], 10) || 0; last = m.exitReq; m.lastCode = last; if (stdin) m.stream?.push(['o', stdin]); return { out: out + stdin, err, code: last }; }
        if (m.root) { m.root = false; m.cwd = m.users.admin.home; stdin = ''; continue; } stdin = 'logout\n(this is a lab: the session stays open)\n'; continue;
      }
      if (name === 'clear' || (m.ps && /^(cls|clear-host)$/i.test(name))) { extra.clear?.(); stdin = ''; continue; }
      if (name === 'objectives' || name === 'hint' || name === 'submit' || name === 'reset') { stdin = (extra.lab?.(name, words.slice(1)) || ''); continue; }
      let fn = m.missing?.has(name) ? null : (m.cmds?.[name] || m.cmds?.[name.toLowerCase()] || CMDS[name]);
      if (!fn && name.includes('/')) fn = (c, a) => runScript(c, name, extra, a);
      if (!fn) { E(`bash: ${name}: command not found\n`); last = 127; stdin = ''; if (restore) for (const [k, v] of restore) { if (v == null) delete m.vars[k]; else m.vars[k] = v; } break; }
      let r;
      const st = m.stream; m.stream = null;
      try { r = fn({ m, user }, words.slice(1), stdin); } catch (e) { console.error(e); r = R('', `${name}: something went wrong in the lab simulator (${e.message})`); }
      m.stream = st;
      if (restore) for (const [k, v] of restore) { if (v == null) delete m.vars[k]; else m.vars[k] = v; }
      last = r.code || 0;
      if (r.err && !cmd.errNull) E(r.err.replace(/\n?$/, '\n'));
      stdin = r.out || '';
      if (cmd.out) {
        const target = cmd.outTok && !m.ps ? (expandWord(m, cmd.outTok, extra)[0] ?? cmd.out) : cmd.out;
        const a = m.abs(target);
        if (target === '/dev/null') { stdin = ''; continue; }
        if (!canWriteAt({ m, user: m.who() }, a)) { E(`bash: ${target}: Permission denied\n`); stdin = ''; last = 1; continue; }
        const n = m.node(a);
        if (n?.type === 'd') { E(`bash: ${target}: Is a directory\n`); stdin = ''; continue; }
        if (n) { n.content = cmd.append ? n.content + stdin : stdin; if (!cmd.append && n.size != null) n.size = stdin.length; } else m.write(a, stdin, { owner: m.who(), group: m.groupsOf(m.who())[0] });
        stdin = '';
      }
    }
    m.lastCode = last;
    out += stdin; if (stdin) m.stream?.push(['o', stdin]);
  }
  return { out, err, code: last };
}

// A path as a command (./hello.sh, /usr/local/bin/x) runs a script: it must exist, be executable
// and be readable by you (bash FILE only needs read). Like real bash, a script runs in a child shell:
// it sees exported variables only, gets its own $1 $2 ..., and its cd and variables vanish when it ends.
function runScript(c, name, extra, args = [], viaBash) {
  const m = c.m, a = m.abs(name), n = m.node(a);
  if (!n) return R('', `bash: ${name}: No such file or directory`, 127);
  if (n.type === 'd') return R('', `bash: ${name}: Is a directory`, 126);
  if ((!viaBash && !m.can(c.user, a, 1)) || !m.can(c.user, a, 4)) return R('', `bash: ${name}: Permission denied`, 126);
  if (m.argv.length > 6) return R('', `bash: ${name}: too many nested scripts`, 1);
  const saved = { vars: m.vars, cwd: m.cwd, root: m.root, name: m.scriptName };
  m.vars = Object.fromEntries([...m.exported].filter(k => saved.vars[k] != null).map(k => [k, saved.vars[k]]));
  if (c.user === 'root') m.root = true;
  m.argv.push(args); m.scriptName = name;
  const r = execText(m, n.content.includes('\n') ? n.content : n.content + '\n', extra);
  const code = m.exitReq ?? r.code;
  m.argv.pop(); m.exitReq = null; m.vars = saved.vars; m.cwd = saved.cwd; m.root = saved.root; m.scriptName = saved.name;
  return R(r.out, r.err.replace(/\n$/, ''), code);
}

// ── Terminal UI ─────────────────────────────────────────────────────────────
class Terminal {
  constructor(root, m, opts = {}) {
    this.root = root; this.m = m; this.opts = opts; this.hist = []; this.hi = 0;
    root.classList.add('term-ui');
    root.innerHTML = `<div class="t-scroll" tabindex="-1"><div class="t-out" aria-live="polite"></div><form class="t-line" autocomplete="off"><label class="t-ps1"></label><input class="t-in" spellcheck="false" autocapitalize="off" autocorrect="off" aria-label="Terminal input"></form></div><div class="t-keys" role="toolbar" aria-label="Terminal keys">${Terminal.KEYS.map(([k, label, aria]) => `<button type="button" data-k="${k}"${aria ? ` aria-label="${aria}"` : ''}>${label}</button>`).join('')}</div>`;
    this.out = root.querySelector('.t-out'); this.inp = root.querySelector('.t-in'); this.ps1 = root.querySelector('.t-ps1'); this.scroll = root.querySelector('.t-scroll');
    this.inp.id = 't-in-' + Math.random().toString(36).slice(2, 8); this.ps1.htmlFor = this.inp.id;
    m.ui = { edit: o => this.edit(o) };
    root.querySelector('form').addEventListener('submit', e => { e.preventDefault(); this.exec(this.inp.value); });
    this.inp.addEventListener('keydown', e => this.key(e));
    // Phone keyboards have no Tab or arrow keys and bury | / ~ - : this row supplies them.
    const keys = root.querySelector('.t-keys');
    keys.addEventListener('pointerdown', e => { if (e.target.closest('button')) e.preventDefault(); });
    keys.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const k = b.dataset.k, fake = { key: k, ctrlKey: k === 'c', preventDefault() {} };
      if (k === 'Tab' || k === 'ArrowUp' || k === 'ArrowDown' || k === 'c') this.key(fake);
      else { const s = this.inp.selectionStart ?? this.inp.value.length, en = this.inp.selectionEnd ?? s; this.inp.setRangeText(k, s, en, 'end'); }
      this.inp.focus({ preventScroll: true });
    });
    root.addEventListener('click', e => { if (!getSelection().toString() && !e.target.closest('.t-editor')) this.inp.focus({ preventScroll: true }); });
    this.prompt();
  }
  prompt() { if (this.m.prompt) { this.ps1.textContent = this.m.prompt(); this.ps1.className = 't-ps1 ps'; return; } if (this.m.ps) { this.ps1.textContent = `PS ${this.m.psCwd || 'C:\\Users\\' + this.m.user}>`; this.ps1.className = 't-ps1 ps'; return; } const m = this.m, u = m.who(), home = m.users[u]?.home; const cwd = home && (m.cwd === home || m.cwd.startsWith(home + '/')) ? '~' + m.cwd.slice(home.length) : m.cwd; this.ps1.textContent = `${u}@${m.hostname}:${cwd}${u === 'root' ? '#' : '$'}`; this.ps1.className = 't-ps1' + (u === 'root' ? ' root' : ''); }
  static KEYS = [['Tab', 'Tab', 'Complete (Tab)'], ['ArrowUp', '↑', 'Previous command'], ['ArrowDown', '↓', 'Next command'], ['|', '|'], ['/', '/'], ['-', '-'], ['~', '~'], ['*', '*'], ['>', '>'], ['$', '$'], ['c', '^C', 'Cancel line (Ctrl+C)']];
  print(text, cls = '') { if (!text) return; const d = document.createElement('pre'); d.className = 't-o ' + cls; d.textContent = text.replace(/\n$/, ''); this.out.appendChild(d); this.trim(); this.scroll.scrollTop = this.scroll.scrollHeight; }
  printHTML(html, cls = '') { const d = document.createElement('div'); d.className = 't-o ' + cls; d.innerHTML = html; this.out.appendChild(d); this.scroll.scrollTop = this.scroll.scrollHeight; }
  trim() { while (this.out.children.length > 400) this.out.firstChild.remove(); }
  exec(line) {
    const echo = document.createElement('pre'); echo.className = 't-o t-echo'; echo.innerHTML = `<span class="${this.ps1.className}">${this.ps1.textContent.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</span> `; echo.appendChild(document.createTextNode(line)); this.out.appendChild(echo);
    if (line.trim()) { this.hist.push(line); this.hi = this.hist.length; }
    this.inp.value = '';
    const r = runLine(this.m, line, { clear: () => { this.out.innerHTML = ''; }, lab: (n, a) => this.opts.lab?.(n, a) });
    // Print output and errors in the order they happened (falls back to all output, then all errors).
    if (r.stream?.length) { let buf = '', kind = null; const flush = () => { if (buf) this.print(buf, kind === 'e' ? 't-err' : ''); buf = ''; }; for (const [k, t] of r.stream) { if (k !== kind) { flush(); kind = k; } buf += t; } flush(); } else { this.print(r.out); this.print(r.err, 't-err'); }
    this.prompt();
    this.opts.after?.(line, r);
    this.scroll.scrollTop = this.scroll.scrollHeight;
  }
  key(e) {
    if (e.key === 'ArrowUp') { e.preventDefault(); if (this.hi > 0) { this.hi--; this.inp.value = this.hist[this.hi]; } }
    else if (e.key === 'ArrowDown') { e.preventDefault(); if (this.hi < this.hist.length) { this.hi++; this.inp.value = this.hist[this.hi] || ''; } }
    else if (e.key === 'Tab') { e.preventDefault(); this.complete(); }
    else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); this.out.innerHTML = ''; }
    else if (e.key === 'c' && e.ctrlKey && !getSelection().toString()) { e.preventDefault(); this.print(this.ps1.textContent + ' ' + this.inp.value + '^C'); this.inp.value = ''; }
  }
  complete() {
    const v = this.inp.value, parts = v.split(/\s+/), word = parts[parts.length - 1];
    let cands;
    if (parts.length === 1 || (parts.length === 2 && parts[0] === 'sudo')) {
      // Cmdlets are stored in lower case; complete them case-insensitively and in their proper case.
      const pool = new Map();
      for (const n of [...Object.keys(CMDS), ...Object.keys(this.m.cmds || {}), ...(this.m.cmdHelp || []).map(x => x[0]), 'objectives', 'hint', 'submit', 'clear', 'sudo']) { const k = n.toLowerCase(); if (n !== ':' && (!pool.has(k) || /[A-Z]/.test(n))) pool.set(k, n); }
      const ci = this.m.ps || /[A-Z]/.test(word);
      cands = [...pool.values()].filter(c => ci ? c.toLowerCase().startsWith(word.toLowerCase()) : c.startsWith(word)).map(c => c + ' ');
    }
    else {
      const dirPart = word.includes('/') ? word.replace(/[^/]*$/, '') : '', stem = word.slice(dirPart.length);
      const dir = this.m.abs(dirPart || '.');
      cands = this.m.children(dir).map(k => basename(k)).filter(n => n.startsWith(stem) && (stem.startsWith('.') || !n.startsWith('.'))).map(n => dirPart + n + (this.m.node((dir === '/' ? '' : dir) + '/' + n)?.type === 'd' ? '/' : ' '));
    }
    if (!cands.length) return;
    if (cands.length === 1) { parts[parts.length - 1] = cands[0]; this.inp.value = parts.join(' '); return; }
    let pre = cands[0]; for (const c of cands) while (!c.toLowerCase().startsWith(pre.toLowerCase())) pre = pre.slice(0, -1);
    if (pre.length > word.length) { parts[parts.length - 1] = pre; this.inp.value = parts.join(' '); }
    else this.print(cands.map(c => c.trim()).join('  '), 't-dim');
  }
  edit({ title, text, readonly, save }) {
    const ed = document.createElement('div'); ed.className = 't-editor';
    ed.innerHTML = `<div class="te-head"><span class="te-title"></span><span class="te-mode">${readonly ? 'read-only' : 'editing'}</span></div><textarea class="te-area" spellcheck="false" aria-label="File contents"></textarea><div class="te-foot"><span>${readonly ? 'Opened read-only. Close, then use sudo to edit.' : 'Ctrl+S saves · Esc cancels'}</span><span class="te-btns"><button type="button" class="te-cancel">${readonly ? 'Close' : 'Cancel'}</button>${readonly ? '' : '<button type="button" class="te-save">Save</button>'}</span></div>`;
    ed.querySelector('.te-title').textContent = title;
    const ta = ed.querySelector('textarea'); ta.value = text; ta.readOnly = !!readonly;
    this.root.appendChild(ed); this.root.classList.add('editing');
    const close = msg => { ed.remove(); this.root.classList.remove('editing'); if (msg) this.print(msg, 't-dim'); this.opts.after?.('(editor)', {}); this.inp.focus(); };
    const doSave = () => { const msg = save(ta.value.endsWith('\n') || !ta.value ? ta.value : ta.value + '\n'); close(msg); };
    ed.querySelector('.te-cancel').addEventListener('click', () => close());
    ed.querySelector('.te-save')?.addEventListener('click', doSave);
    ta.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); if (!readonly) doSave(); } if (e.key === 'Escape') close(); if (e.key === 'Tab') { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText('    ', s, ta.selectionEnd, 'end'); } });
    setTimeout(() => ta.focus(), 0);
  }
}

window.OpsTerm = { Machine, Terminal, runLine, execText, human, K, M, G, b64e, b64d, inCidr, dirname, basename, CMDS, R, pad, join, lines };
})();
