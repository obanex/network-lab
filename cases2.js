// Ops Knight cases, second batch: certificates, memory, backups, link speed, DNS zones, IP conflicts,
// privilege escalation and ransomware. Also defines the five unlockable levels.
(() => {
const { R, pad, join, lines, M, G, CMDS } = OpsTerm;
const { addNginx, two } = OpsCases.helpers;

const MORE = [
// ═══════════════════════════════════════ SYSADMIN
{
  id: 'tls-expired', track: 'sys', no: 'INC-2063', sev: 'P1', level: 'Intermediate', minutes: 20,
  title: 'Certificate expired on the shop', host: 'www-01', from: 'Customers · social media',
  summary: 'Browsers show “Your connection is not private”. Renewals were supposed to be automatic.',
  ticket: ['Customers are posting screenshots of a <b>certificate expired</b> warning on <code>https://shop.example.com</code>. Certificates come from Let’s Encrypt and were supposed to renew themselves.', 'Get a valid certificate in front of customers, and find out why automatic renewal stopped, so it cannot happen again in 90 days.'],
  setup(m) {
    m.hostname = 'www-01'; m.write('/etc/hostname', 'www-01\n');
    const conf = `server {
    listen 80;
    server_name shop.example.com;
    location /.well-known/acme-challenge/ {
        root /var/www/letsencrypt;
    }
    location / {
        return 301 https://$host$request_uri;
    }
}

server {
    listen 443 ssl;
    server_name shop.example.com;
    ssl_certificate /etc/letsencrypt/live/shop.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/shop.example.com/privkey.pem;
    root /var/www/shop;
}
`;
    const ng = addNginx(m, { name: 'shop.conf', conf }, { listen: [{ proto: 'tcp', addr: '0.0.0.0', port: 80 }, { proto: 'tcp', addr: '0.0.0.0', port: 443 }] });
    m.flags.certFile = '2026-11-29'; m.flags.served = '2026-11-29';
    for (const k of ['onStart', 'reload']) { const f = ng[k]; ng[k] = mm => { const e = f?.(mm); if (!e) mm.flags.served = mm.flags.certFile; return e; }; }
    m.write('/etc/letsencrypt/live/shop.example.com/fullchain.pem', '-----BEGIN CERTIFICATE-----\nMIIFLjCCBBagAwIBAgISA…\n-----END CERTIFICATE-----\n');
    m.write('/etc/letsencrypt/live/shop.example.com/privkey.pem', '-----BEGIN PRIVATE KEY-----\n(redacted)\n-----END PRIVATE KEY-----\n', { mode: 0o600 });
    m.write('/etc/letsencrypt/renewal/shop.example.com.conf', '# renew_before_expiry = 30 days\nversion = 2.9.0\narchive_dir = /etc/letsencrypt/archive/shop.example.com\ncert = /etc/letsencrypt/live/shop.example.com/cert.pem\n\n[renewalparams]\nauthenticator = webroot\nwebroot_path = /var/www/letsencrypt\nserver = https://acme-v02.api.letsencrypt.org/directory\n');
    m.mkdir('/var/www/letsencrypt'); m.mkdir('/var/www/shop'); m.write('/var/www/shop/index.html', '<h1>Shop</h1>\n');
    m.write('/var/log/letsencrypt/letsencrypt.log', '2026-09-01 03:12:04,118:DEBUG:certbot._internal.main:certbot version: 2.9.0\n2026-09-01 03:12:06,402:INFO:certbot._internal.renewal:Cert not yet due for renewal\n');
    m.ufw.enabled = true;
    m.ufw.rules = [{ action: 'allow', from: 'Anywhere', to: '22/tcp', toKey: '22/tcp', raw: '22/tcp' }, { action: 'allow', from: 'Anywhere', to: '443/tcp', toKey: '443/tcp', raw: '443/tcp' }];
    m.write('/root/firewall-hardening-notes.txt', 'Sept 14: closed port 80, the site is HTTPS-only now. — previous admin\n', { mode: 0o600 });
    m.service('certbot.timer', { desc: 'Run certbot twice daily', active: 'inactive', enabled: false, cmd: '', listen: [] });
    m.http = req => req.scheme === 'https' && m.flags.served < '2026-11-30' ? { curlErr: 'curl: (60) SSL certificate problem: certificate has expired\nMore details here: https://curl.se/docs/sslcerts.html' } : { status: req.port === 80 ? 301 : 200, body: req.port === 80 ? '' : '<h1>Shop</h1>\n', headers: req.port === 80 ? { location: 'https://shop.example.com/' } : { 'content-type': 'text/html' } };
    m.net.hosts['shop.example.com'] = m.ip;
    const certDates = d => `notBefore=${d === '2026-11-29' ? 'Aug 31 02:12:04 2026 GMT' : 'Nov 30 03:20:00 2026 GMT'}\nnotAfter=${d === '2026-11-29' ? 'Nov 29 02:12:03 2026 GMT' : 'Feb 28 03:19:59 2027 GMT'}\n`;
    m.cmds = {
      openssl: (c, a) => {
        if (a[0] === 'x509') { const f = a[a.indexOf('-in') + 1]; if (!f || !c.m.node(c.m.abs(f))) return R('', `Could not open file or uri for loading certificate from ${f || '(none)'}`, 1); if (!c.m.can(c.user, c.m.abs(f), 4)) return R('', `Could not open file ${f}: Permission denied`, 1); return R((a.includes('-subject') ? 'subject=CN = shop.example.com\n' : '') + (a.includes('-issuer') ? 'issuer=C = US, O = Let\'s Encrypt, CN = R11\n' : '') + (a.includes('-dates') || a.includes('-enddate') ? (a.includes('-enddate') ? certDates(c.m.flags.certFile).split('\n')[1] + '\n' : certDates(c.m.flags.certFile)) : '')); }
        if (a[0] === 's_client') { const exp = c.m.flags.served < '2026-11-30'; return R(`CONNECTED(00000003)\ndepth=0 CN = shop.example.com\n${exp ? 'verify error:num=10:certificate has expired\n' : ''}---\nCertificate chain\n 0 s:CN = shop.example.com\n   i:C = US, O = Let's Encrypt, CN = R11\n   ${certDates(c.m.flags.served).replace('\n', '\n   ')}---\nVerify return code: ${exp ? '10 (certificate has expired)' : '0 (ok)'}\n`); }
        return R('', 'openssl: this lab supports "openssl x509 -in FILE -noout -dates" and "openssl s_client -connect HOST:443"', 1);
      },
      certbot: (c, a) => {
        if (c.user !== 'root') return R('', 'The following error was encountered:\n[Errno 13] Permission denied: \'/var/log/letsencrypt/.certbot.lock\'\nEither run as root, or set --config-dir, --work-dir, and --logs-dir to writeable paths. (try sudo)', 1);
        if (a[0] === 'certificates') { const exp = c.m.flags.certFile < '2026-11-30'; return R(`Saving debug log to /var/log/letsencrypt/letsencrypt.log\n\n- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -\nFound the following certs:\n  Certificate Name: shop.example.com\n    Domains: shop.example.com\n    Expiry Date: ${c.m.flags.certFile === '2026-11-29' ? '2026-11-29 02:12:03+00:00 (INVALID: EXPIRED)' : '2027-02-28 03:19:59+00:00 (VALID: 89 days)'}\n    Certificate Path: /etc/letsencrypt/live/shop.example.com/fullchain.pem\n    Private Key Path: /etc/letsencrypt/live/shop.example.com/privkey.pem\n- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -\n`); }
        if (a[0] === 'renew') {
          const dry = a.includes('--dry-run');
          const reach = c.m.services.nginx.active === 'active' && c.m.ufwAllows('203.0.113.250', 80);
          const acme = /acme-challenge/.test(c.m.flags.nginxLive || '');
          const head = 'Saving debug log to /var/log/letsencrypt/letsencrypt.log\n\n- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -\nProcessing /etc/letsencrypt/renewal/shop.example.com.conf\n- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -\n' + (dry ? 'Simulating renewal of an existing certificate for shop.example.com\n' : 'Renewing an existing certificate for shop.example.com\n');
          if (!reach || !acme) return R(head, `\nCertbot failed to authenticate some domains (authenticator: webroot). The Certificate Authority reported these problems:\n  Domain: shop.example.com\n  Type:   connection\n  Detail: ${c.m.ip}: Fetching http://shop.example.com/.well-known/acme-challenge/x7KqP2…: ${!reach ? 'Timeout during connect (likely firewall problem)' : '404'}\n\nHint: The Certificate Authority failed to download the temporary challenge files created by Certbot. Ensure that the listed domains serve their content from the provided --webroot-path/-w and that files created there can be downloaded from the internet.\n\nFailed to renew certificate shop.example.com with error: Some challenges have failed.`, 1);
          if (dry) return R(head + '\n- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -\nCongratulations, all simulated renewals succeeded:\n  /etc/letsencrypt/live/shop.example.com/fullchain.pem (success)\n');
          c.m.flags.certFile = '2027-02-28';
          return R(head + '\n- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -\nCongratulations, all renewals succeeded:\n  /etc/letsencrypt/live/shop.example.com/fullchain.pem (success)\n- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -\nNOTE: no deploy hook is configured, so running services keep the old certificate until they reload.\n');
        }
        return R('', 'certbot: this lab supports "certbot certificates" and "certbot renew [--dry-run]"', 1);
      },
    };
  },
  questions: [{ text: 'On what date did the certificate expire? (YYYY-MM-DD)', answers: ['2026-11-29', 'nov 29', '29 nov', '2026/11/29', 'november 29'] }],
  objectives: [
    { text: 'HTTPS serves a valid certificate (renewed and reloaded)', check: m => m.flags.served > '2026-11-30' && m.services.nginx.active === 'active' },
    { text: 'Let’s Encrypt can reach port 80 to validate renewals', check: m => m.ufwAllows('203.0.113.250', 80) },
    { text: 'Automatic renewal is enabled and running', check: m => m.services['certbot.timer'].enabled && m.services['certbot.timer'].active === 'active' },
  ],
  hints: [
    'Confirm it: <code>curl https://localhost</code>, then <code>sudo certbot certificates</code> or <code>openssl x509 -in /etc/letsencrypt/live/shop.example.com/fullchain.pem -noout -dates</code>.',
    'Try a renewal and read the error: <code>sudo certbot renew --dry-run</code>. Let’s Encrypt checks a file over plain HTTP on port 80. Now look at <code>sudo ufw status</code>.',
    '<code>sudo ufw allow 80/tcp</code> (port 80 only redirects to HTTPS and serves challenge files), then <code>sudo certbot renew</code>, then <code>sudo systemctl reload nginx</code> so nginx serves the new file.',
    'Renewal stopped because its timer is off: <code>sudo systemctl enable --now certbot.timer</code>.',
  ],
  learned: [
    '<b>Automatic only works while all its parts do.</b> Renewal needed the timer, nginx serving challenge files, and port 80 reachable. A firewall “hardening” in September broke it silently; the 90-day certificate simply ran out.',
    '<b>Port 80 is not insecure by itself.</b> Here it only redirects to HTTPS and answers ACME challenges.',
    '<b>Renewed is not served.</b> nginx keeps the old certificate in memory until it reloads. A deploy hook (<code>--deploy-hook "systemctl reload nginx"</code>) makes that automatic.',
    '<b>Monitor expiry from outside.</b> A check that alerts 14 days before expiry turns an outage into a routine ticket.',
  ],
},
{
  id: 'oom', track: 'sys', no: 'INC-2068', sev: 'P1', level: 'Advanced', minutes: 20,
  title: 'Billing service keeps dying', host: 'app-03', from: 'Finance · invoices not sent',
  summary: 'The billing app restarts every few minutes and nobody can tell why.',
  ticket: ['Invoices stopped going out overnight. The billing service on app-03 starts, runs for a couple of minutes, then disappears and systemd restarts it.', 'Its logs show nothing useful. Find what is killing it and keep it running. The server was recently resized to save money.'],
  setup(m) {
    m.hostname = 'app-03'; m.write('/etc/hostname', 'app-03\n');
    m.users.billing = { uid: 1006, groups: ['billing'], home: '/opt/billing', shell: '/usr/sbin/nologin' };
    m.mem = { total: '3.8Gi', used: '3.6Gi', free: '96Mi', cache: '110Mi', avail: '140Mi', swap: '0B' };
    m.write('/etc/default/billing', '# Options for the billing service\nJAVA_OPTS="-Xms6g -Xmx6g -XX:+UseG1GC"\nBILLING_PORT=8080\n');
    m.write('/etc/systemd/system/billing.service', '[Unit]\nDescription=Billing service\n\n[Service]\nUser=billing\nEnvironmentFile=/etc/default/billing\nExecStart=/usr/bin/java $JAVA_OPTS -jar /opt/billing/billing.jar\nRestart=always\n\n[Install]\nWantedBy=multi-user.target\n');
    m.write('/opt/billing/billing.jar', '', { owner: 'billing', group: 'billing', size: 84 * M });
    m.write('/var/log/cloud-resize.txt', 'Nov 29 21:00 instance type changed: m-large (16 GiB) -> m-small (4 GiB) to reduce cost\n');
    const heap = mm => { const t = /-Xmx(\d+)([mMgG])/.exec(mm.read('/etc/default/billing') || ''); return t ? +t[1] * (/g/i.test(t[2]) ? 1024 : 1) : 4096; };
    const kern = mm => { const t = 40000 + mm.minute * 61; mm.kernelLog.push(`[${t}.112094] java invoked oom-killer: gfp_mask=0x140cca(GFP_HIGHUSER_MOVABLE|__GFP_COMP), order=0, oom_score_adj=0`, `[${t}.112410] Out of memory: Killed process ${mm.services.billing.pid} (java) total-vm:7340032kB, anon-rss:3804112kB, file-rss:0kB, shmem-rss:0kB, UID:1006 pgtables:7744kB oom_score_adj:0`); };
    m.kernelLog = ['[    0.000000] Linux version 6.1.0-27-amd64', '[    0.000000] Memory: 3891204K/4193784K available', '[38211.554102] java invoked oom-killer: gfp_mask=0x140cca(GFP_HIGHUSER_MOVABLE|__GFP_COMP), order=0, oom_score_adj=0', '[38211.554390] Out of memory: Killed process 3311 (java) total-vm:7340032kB, anon-rss:3790220kB, file-rss:0kB, shmem-rss:0kB, UID:1006 pgtables:7712kB oom_score_adj:0', '[38420.004811] java invoked oom-killer: gfp_mask=0x140cca(GFP_HIGHUSER_MOVABLE|__GFP_COMP), order=0, oom_score_adj=0', '[38420.005126] Out of memory: Killed process 3477 (java) total-vm:7340032kB, anon-rss:3801884kB, file-rss:0kB, shmem-rss:0kB, UID:1006 pgtables:7740kB oom_score_adj:0'];
    const s = m.service('billing', { desc: 'Billing service', user: 'billing', cmd: 'java -Xms6g -Xmx6g -XX:+UseG1GC -jar /opt/billing/billing.jar', procName: 'java', cpu: 42, mem: 93.8, restartOnKill: true, listen: [{ proto: 'tcp', addr: '0.0.0.0', port: 8080 }],
      check: mm => { const o = /JAVA_OPTS="([^"]*)"/.exec(mm.read('/etc/default/billing') || '')?.[1] || ''; mm.services.billing.cmd = `java ${o} -jar /opt/billing/billing.jar`; mm.services.billing.mem = Math.min(95, heap(mm) / 3891 * 100 * 0.62 + 8); return null; },
      onStart: mm => { mm.flags.started = mm.minute; mm.flags.heap = heap(mm); mm.flags.okSince = mm.flags.heap <= 3072 ? mm.minute : null; } });
    for (const l of ['Started billing.service - Billing service.', 'INFO  Billing worker ready, 1,204 invoices queued', 'billing.service: Main process exited, code=killed, status=9/KILL', "billing.service: Failed with result 'signal'.", 'billing.service: Scheduled restart job, restart counter is at 37.', 'Started billing.service - Billing service.']) m.log('billing', l);
    m.flags.heap = 6144; m.flags.started = 0; m.flags.restarts = 37;
    m.onTick = mm => {
      const b = mm.services.billing;
      if (b.active === 'active' && mm.flags.heap > 3072 && mm.minute - mm.flags.started >= 2) {
        kern(mm); mm.flags.restarts++;
        mm.log('billing', 'billing.service: Main process exited, code=killed, status=9/KILL'); mm.log('billing', `billing.service: Scheduled restart job, restart counter is at ${mm.flags.restarts}.`);
        mm.killPid(b.pid, true); b.active = 'inactive'; b.pid = null; mm.startService('billing');
      }
      const p = mm.procByPid(b.pid); if (p) p.mem = b.mem;
      mm.mem.used = mm.flags.heap > 3072 ? '3.6Gi' : '2.4Gi'; mm.mem.avail = mm.flags.heap > 3072 ? '140Mi' : '1.2Gi';
    };
  },
  questions: [{ text: 'Which process does the kernel keep killing?', answers: ['java', 'billing', 'java (billing)'] }],
  objectives: [
    { text: 'The Java heap fits in this server’s memory (-Xmx 3g or less)', check: m => (() => { const t = /-Xmx(\d+)([mMgG])/.exec(m.read('/etc/default/billing') || ''); return t && +t[1] * (/g/i.test(t[2]) ? 1024 : 1) <= 3072; })() },
    { text: 'billing is running with the new setting', check: m => m.services.billing.active === 'active' && m.flags.heap <= 3072 },
    { text: 'It has stayed up for a few minutes without being killed', check: m => m.services.billing.active === 'active' && m.flags.okSince != null && m.minute - m.flags.okSince >= 3 },
  ],
  hints: [
    'The service log only says it was killed (<code>journalctl -u billing</code>). Who kills processes without asking? Read the kernel’s log: <code>sudo dmesg</code> or <code>journalctl -k</code>.',
    '<code>free -h</code> shows the memory this server has. <code>cat /var/log/cloud-resize.txt</code> shows what changed. Now compare with <code>ps aux --sort=-%mem | head</code>.',
    'The heap size comes from <code>/etc/default/billing</code>. A JVM needs heap plus some overhead, so on a 4 GiB box with no swap, use around 2.5–3 GB: <code>sudo nano /etc/default/billing</code> and set <code>-Xms2g -Xmx2560m</code>.',
    'Apply it with <code>sudo systemctl restart billing</code>, then watch it for a few commands with <code>systemctl status billing</code>.',
  ],
  learned: [
    '<b>Silent kills come from the kernel.</b> When a process vanishes with signal 9 and no error of its own, check <code>dmesg</code> for the OOM killer first.',
    '<b>Config travels; hardware doesn’t.</b> A 6 GB heap was fine on 16 GiB. The resize kept the setting and halved the cost, then the oom-killer made up the difference.',
    '<b>Size the JVM to the box.</b> Heap plus metaspace, threads and the OS must fit in RAM. Leave headroom, or add swap so pressure slows things down instead of killing them.',
    '<b>Restart=always hides crashes.</b> systemd restarted billing 37 times. Alert on restart counts, not just on “service down”.',
  ],
},
{
  id: 'backups', track: 'sys', no: 'INC-2072', sev: 'P2', level: 'Intermediate', minutes: 20,
  title: 'Backups say OK. Are they?', host: 'db-01', from: 'Audit · quarterly restore test',
  summary: 'The nightly database backup reports success, but the files look suspiciously small.',
  ticket: ['During a restore test, the auditor picked last night’s dump and it was <b>empty</b>. The backup log says “backup OK” every night.', 'Find out how long backups have really been failing, fix them, take a good backup now, and make sure a failure can never again be reported as success.'],
  setup(m) {
    m.hostname = 'db-01'; m.write('/etc/hostname', 'db-01\n');
    m.users.backup = { uid: 34, groups: ['backup'], home: '/var/lib/backup', shell: '/bin/sh' };
    m.users.postgres = { uid: 105, groups: ['postgres'], home: '/var/lib/postgresql', shell: '/bin/bash' };
    m.mkdir('/var/lib/backup', { owner: 'backup', group: 'backup', mode: 0o750 });
    m.write('/var/lib/backup/.pgpass', 'db-01:5432:shop:backup_ro:S9x!vR2#kLm8\n', { owner: 'backup', group: 'backup', mode: 0o644 });
    m.write('/usr/local/bin/backup.sh', '#!/bin/sh\n# Nightly database dump\nOUT=/var/backups/pg/shop-$(date +%F).sql.gz\npg_dump -h db-01 -U backup_ro shop | gzip > "$OUT" || true\necho "$(date) backup OK: $OUT"\n', { mode: 0o755 });
    m.crontabs.backup = '# m h  dom mon dow   command\n30 1 * * * /usr/local/bin/backup.sh >> /var/log/backup.log 2>&1\n';
    m.mkdir('/var/backups/pg', { owner: 'backup', group: 'backup', mode: 0o750 });
    const log = [];
    for (let d = 10; d <= 30; d++) {
      const ds = `2026-11-${two(d)}`, good = d <= 18;
      m.write(`/var/backups/pg/shop-${ds}.sql.gz`, '', { owner: 'backup', group: 'backup', size: good ? 1.38 * G + d * 3 * M : 20 });
      if (!good) log.push(`WARNING: password file "/var/lib/backup/.pgpass" has group or world access; permissions should be u=rw (0600) or less`, `pg_dump: error: connection to server at "db-01" (10.0.5.10), port 5432 failed: fe_sendauth: no password supplied`);
      log.push(`${['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'][(d + 0) % 7]} Nov ${d} 01:30:0${d % 10} UTC 2026 backup OK: /var/backups/pg/shop-${ds}.sql.gz`);
    }
    m.write('/var/log/backup.log', log.join('\n') + '\n', { owner: 'backup', group: 'adm', mode: 0o640 });
    m.write('/var/log/apt/history.log', 'Start-Date: 2026-11-18  14:02:11\nCommandline: ansible-playbook baseline.yml (task: "normalise home directory permissions")\nEnd-Date: 2026-11-18  14:02:40\n', { group: 'adm', mode: 0o640 });
    m.service('postgresql', { desc: 'PostgreSQL RDBMS', user: 'postgres', cmd: 'postgres -D /var/lib/postgresql/16/main', procName: 'postgres', cpu: 2, mem: 8, listen: [{ proto: 'tcp', addr: '0.0.0.0', port: 5432 }] });
    const run = c => {
      if (c.user !== 'backup' && c.user !== 'root') return R('', `sh: 4: cannot create /var/backups/pg/shop-2026-11-30.sql.gz: Permission denied\npg_dump: error: could not open "/var/lib/backup/.pgpass": Permission denied (run it as the backup user: sudo -u backup /usr/local/bin/backup.sh)`, 2);
      const script = c.m.read('/usr/local/bin/backup.sh') || '';
      const strict = /set -e|set -o pipefail|pipefail/.test(script) || !/\|\|\s*true/.test(script);
      const pg = c.m.node('/var/lib/backup/.pgpass'); const ok = pg && !(pg.mode & 0o077) && pg.owner === 'backup';
      const out = '/var/backups/pg/shop-2026-11-30.sql.gz';
      if (!ok) {
        c.m.write(out, '', { owner: 'backup', group: 'backup', size: 20 });
        const e = pg ? 'WARNING: password file "/var/lib/backup/.pgpass" has group or world access; permissions should be u=rw (0600) or less\npg_dump: error: connection to server at "db-01" (10.0.5.10), port 5432 failed: fe_sendauth: no password supplied' : 'pg_dump: error: connection to server at "db-01" (10.0.5.10), port 5432 failed: fe_sendauth: no password supplied';
        if (strict) { c.m.flags.failedLoudly = true; return R('', e + '\nbackup FAILED (exit 1)', 1); }
        return R(`Mon Nov 30 03:20:11 UTC 2026 backup OK: ${out}\n`, e, 0);
      }
      c.m.write(out, '', { owner: 'backup', group: 'backup', size: 1.41 * G }); c.m.flags.goodToday = true;
      return R(`Mon Nov 30 03:20:44 UTC 2026 backup OK: ${out}\n`);
    };
    m.cmds = { '/usr/local/bin/backup.sh': run, 'backup.sh': run };
    m.cmds['backup.sh'].help = 'the backup script';
  },
  questions: [{ text: 'What is the date of the last good backup? (YYYY-MM-DD)', answers: ['2026-11-18', 'nov 18', '18 nov', '2026/11/18'] }],
  objectives: [
    { text: 'The password file is private to the backup user again (0600)', check: m => { const n = m.node('/var/lib/backup/.pgpass'); return n && !(n.mode & 0o077) && n.owner === 'backup'; } },
    { text: 'A real, non-empty backup exists for today', check: m => m.size('/var/backups/pg/shop-2026-11-30.sql.gz') > 1 * G },
    { text: 'The script now fails loudly when pg_dump fails', check: m => { const s = m.read('/usr/local/bin/backup.sh') || ''; return /set -e|pipefail/.test(s) || !/\|\|\s*true/.test(s); } },
  ],
  hints: [
    '<code>sudo ls -lh /var/backups/pg</code>: look at the sizes. A compressed dump of an empty stream is about 20 bytes.',
    'Read the log the cron job writes: <code>sudo tail -n 20 /var/log/backup.log</code>. The real error is printed right above each “backup OK”.',
    '<code>ls -la /var/lib/backup</code> shows the password file mode. PostgreSQL ignores a <code>.pgpass</code> that others can read: <code>sudo chmod 600 /var/lib/backup/.pgpass</code>. (<code>/var/log/apt/history.log</code> shows what changed it on the 18th.)',
    'Look at the script: <code>cat /usr/local/bin/backup.sh</code>. The <code>|| true</code> swallows every failure. Remove it and add <code>set -eo pipefail</code> after the first line (sudo nano), then run it as the backup user: <code>sudo -u backup /usr/local/bin/backup.sh</code>.',
  ],
  learned: [
    '<b>A backup you haven’t restored is a hope.</b> Twelve nights of 20-byte files passed every check except the only one that matters: restoring.',
    '<b>Errors hide above success messages.</b> <code>|| true</code> and a pipe into gzip made a failed dump look like a success.',
    '<b>Strict scripts.</b> <code>set -eo pipefail</code> makes a shell script stop at the first failure, including failures inside pipes.',
    '<b>Monitor size and age, not exit codes.</b> Alert when today’s dump is missing or far smaller than yesterday’s. Here, a “permissions tidy-up” on the 18th broke the password file silently.',
  ],
},
// ═══════════════════════════════════════ SECURITY
{
  id: 'sudo-esc', track: 'sec', no: 'SEC-0967', sev: 'P2', level: 'Intermediate', minutes: 20,
  title: 'The intern can become root', host: 'build-01', from: 'Internal audit',
  summary: 'An audit says the intern account can get a root shell two different ways.',
  ticket: ['The auditors report: “the <code>intern</code> account on build-01 can obtain a root shell. We found at least two paths.” They attached a line from <code>/var/log/auth.log</code> showing intern running <code>/bin/bash</code> as root.', 'Close every path to root for intern without breaking the legitimate deploy rule, and make sure sudo’s configuration is still valid.'],
  setup(m) {
    m.hostname = 'build-01'; m.write('/etc/hostname', 'build-01\n');
    m.users.intern = { uid: 1010, groups: ['intern', 'developers'], home: '/home/intern', shell: '/bin/bash' };
    m.users.deploy = { uid: 1002, groups: ['deploy'], home: '/home/deploy', shell: '/bin/bash' };
    m.mkdir('/home/intern', { owner: 'intern', group: 'intern' });
    m.write('/etc/sudoers', '# /etc/sudoers: edit with visudo\nDefaults\tenv_reset\nDefaults\tsecure_path="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"\n\nroot\tALL=(ALL:ALL) ALL\n%sudo\tALL=(ALL:ALL) ALL\n\n@includedir /etc/sudoers.d\n', { mode: 0o440 });
    m.mkdir('/etc/sudoers.d', { mode: 0o750 });
    m.write('/etc/sudoers.d/50-deploy', '# CI deploys restart the shop, nothing else\ndeploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart shop\n', { mode: 0o440 });
    m.write('/etc/sudoers.d/90-intern', '# temporary - for the build cache cleanup task (Sept)\nintern ALL=(ALL) NOPASSWD: ALL\n', { mode: 0o440 });
    m.write('/etc/sudoers.d/README', '# Files in this directory are read by sudo.\n');
    for (const b of ['/usr/bin/passwd', '/usr/bin/sudo', '/usr/bin/su', '/usr/bin/mount', '/usr/bin/umount', '/usr/bin/chsh', '/usr/lib/openssh/ssh-keysign']) { const n = m.write(b, '\x7fELF', { mode: 0o4755, size: 60 * 1024 }); n.kind = 'ELF 64-bit LSB pie executable, x86-64, dynamically linked'; }
    const lv = m.write('/usr/local/bin/logview', '\x7fELF', { mode: 0o4755, size: 18 * 1024 }); lv.kind = 'ELF 64-bit LSB executable, x86-64 (wrapper that runs: less /var/log/syslog)';
    m.write('/var/log/auth.log', 'Nov 29 16:02:11 build-01 sudo:   intern : TTY=pts/2 ; PWD=/home/intern ; USER=root ; COMMAND=/bin/bash\nNov 29 16:10:44 build-01 sudo:   deploy : TTY=unknown ; PWD=/home/deploy ; USER=root ; COMMAND=/usr/bin/systemctl restart shop\n', { group: 'adm', mode: 0o640 });
    m.write('/home/intern/.bash_history', 'sudo -l\nsudo bash\nwhoami\nexit\nfind / -perm -4000 -type f 2>/dev/null\nlogview\n!/bin/sh\nid\n', { owner: 'intern', group: 'intern', mode: 0o600 });
    m.service('shop', { desc: 'Shop', user: 'www-data', cmd: 'node /srv/shop/server.js', procName: 'node', listen: [{ proto: 'tcp', addr: '127.0.0.1', port: 3000 }] });
    m.cmds = { visudo: (c, a) => {
      if (!a.includes('-c')) return R('', 'visudo: use "visudo -c" to check; edit files with sudo nano in this lab', 1);
      if (c.user !== 'root') return R('', 'visudo: /etc/sudoers: Permission denied (try sudo)', 1);
      const files = ['/etc/sudoers', ...c.m.children('/etc/sudoers.d')]; const out = [];
      for (const f of files) { const bad = (c.m.read(f) || '').split('\n').findIndex(l => { const t = l.trim(); return t && !t.startsWith('#') && !/^(Defaults\b|@include|#include|%?[\w.-]+\s+\S+\s*=)/.test(t); }); if (bad >= 0) return R(out.join('\n') + '\n', `${f}:${bad + 1}:${1}: syntax error\n${(c.m.read(f) || '').split('\n')[bad]}\n^`, 1); out.push(`${f}: parsed OK`); }
      return R(out.join('\n') + '\n');
    } };
  },
  questions: [
    { text: 'Which file gives intern full sudo rights?', answers: ['/etc/sudoers.d/90-intern', '90-intern'] },
    { text: 'Which program has a SUID bit it should not have?', answers: ['/usr/local/bin/logview', 'logview'] },
  ],
  objectives: [
    { text: 'intern can no longer use sudo', check: m => /not allowed/.test(m.sudoRules('intern')) },
    { text: 'logview no longer runs as root (SUID removed or file deleted)', check: m => { const n = m.node('/usr/local/bin/logview'); return !n || !(n.mode & 0o4000); } },
    { text: 'The deploy rule still works, and every sudoers file still parses', check: m => /restart shop/.test(m.sudoRules('deploy')) && ['/etc/sudoers', ...m.children('/etc/sudoers.d')].every(f => (m.read(f) || '').split('\n').every(l => { const t = l.trim(); return !t || t.startsWith('#') || /^(Defaults\b|@include|#include|%?[\w.-]+\s+\S+\s*=)/.test(t); })) },
  ],
  hints: [
    'What can intern do with sudo? <code>sudo -l -U intern</code>. It names the file the rule comes from.',
    'Remove that file: <code>sudo rm /etc/sudoers.d/90-intern</code>. Leave <code>50-deploy</code> alone: it is narrow and expected.',
    'The second path: programs that always run as their owner. <code>find / -perm -4000 -type f</code> lists SUID files. Which one is not a standard system tool? (<code>file</code> on it says what it does.)',
    '<code>sudo chmod u-s /usr/local/bin/logview</code>, then check everything with <code>sudo visudo -c</code>.',
  ],
  learned: [
    '<b>“Temporary” access is permanent until removed.</b> A September cleanup task left a NOPASSWD ALL rule that nobody revisited.',
    '<b>SUID + a pager = root shell.</b> <code>less</code>, <code>vim</code>, <code>find</code> and many others can start a shell. Running them SUID root gives that shell to anyone (see GTFOBins).',
    '<b>Narrow sudo rules are fine.</b> deploy may run exactly one command. That is what least privilege looks like.',
    '<b>Validate before you log out.</b> A syntax error in sudoers can lock every admin out of sudo. <code>visudo -c</code> checks it first.',
  ],
},
{
  id: 'ransomware', track: 'sec', no: 'SEC-0980', sev: 'P1', level: 'Advanced', minutes: 30,
  title: 'Files renamed .locked on the file server', host: 'files-02', from: 'Several staff · helpdesk calls',
  summary: 'Shared files are turning into .locked with a ransom note. It is still happening.',
  ticket: ['Calls are coming in: files on the company share now end in <b>.locked</b> and every folder has a <code>README_RESTORE.txt</code> asking for payment. People are watching new files change as they look.', 'Contain it, evict it, restore from last night’s snapshot (<code>/srv/.snapshots/2026-11-29</code>), and bring the share back. Do not pay, and do not restore while it is still encrypting.'],
  setup(m) {
    m.hostname = 'files-02'; m.write('/etc/hostname', 'files-02\n');
    m.users['svc-scan'] = { uid: 1100, groups: ['svc-scan', 'staff'], home: '/home/svc-scan', shell: '/bin/bash' };
    m.mkdir('/home/svc-scan', { owner: 'svc-scan', group: 'svc-scan' });
    const files = { finance: ['q3-budget.xlsx', 'invoices-nov.csv', 'payroll-2026.xlsx', 'audit-notes.docx'], sales: ['pipeline.xlsx', 'acme-contract.pdf', 'pricing-2027.xlsx', 'leads.csv'], hr: ['handbook.pdf', 'org-chart.pptx', 'reviews-h2.docx', 'holidays.xlsx'] };
    m.mkdir('/srv/share', { owner: 'root', group: 'staff', mode: 0o2775 });
    m.mkdir('/srv/.snapshots/2026-11-29', { mode: 0o555 });
    for (const [d, fs] of Object.entries(files)) {
      m.mkdir(`/srv/share/${d}`, { owner: 'root', group: 'staff', mode: 0o2775 });
      fs.forEach((f, i) => { const body = `${d}/${f} — original content #${i + 1}\n`; m.write(`/srv/share/${d}/${f}`, body, { owner: 'svc-scan', group: 'staff', size: (180 + i * 90) * 1024 }); m.write(`/srv/.snapshots/2026-11-29/${d}/${f}`, body, { owner: 'root', group: 'staff', size: (180 + i * 90) * 1024 }); });
    }
    m.snapshotFiles = Object.entries(files).flatMap(([d, fs]) => fs.map(f => `${d}/${f}`));
    const note = 'YOUR FILES ARE ENCRYPTED.\nTo restore them, send 2.5 BTC to the address below within 72 hours.\nDo not rename or move files.\n';
    const lock = mm => { const next = mm.snapshotFiles.map(f => '/srv/share/' + f).find(p => mm.node(p)); if (!next) return false; const n = mm.node(next); mm.fs.delete(next); mm.write(next + '.locked', 'Salted__' + Math.random().toString(36).slice(2), { owner: 'svc-scan', group: 'staff', size: n.size ?? 1024 }); const dir = next.replace(/\/[^/]+$/, ''); if (!mm.node(dir + '/README_RESTORE.txt')) mm.write(dir + '/README_RESTORE.txt', note, { owner: 'svc-scan', group: 'staff' }); return true; };
    for (let i = 0; i < 6; i++) lock(m);
    m.mkdir('/tmp/.x', { owner: 'svc-scan', group: 'svc-scan' });
    const bin = m.write('/tmp/.x/svc-update', '\x7fELF', { owner: 'svc-scan', group: 'svc-scan', mode: 0o755, size: 3.1 * M }); bin.kind = 'ELF 64-bit LSB executable, x86-64, statically linked, stripped';
    const spawn = mm => mm.spawn({ user: 'svc-scan', cmd: '/tmp/.x/svc-update --path /srv/share --ext .locked', cpu: 86, mem: 1.2, start: '02:51', time: '18:22', stat: 'R', tag: 'crypt' });
    spawn(m);
    m.crontabs['svc-scan'] = '# m h  dom mon dow   command\n*/5 * * * * /tmp/.x/svc-update --path /srv/share --ext .locked >/dev/null 2>&1\n';
    m.write('/var/log/auth.log', 'Nov 30 02:47:02 files-02 sshd[8812]: Accepted password for svc-scan from 10.0.6.77 port 50211 ssh2\nNov 30 02:47:02 files-02 sshd[8812]: pam_unix(sshd:session): session opened for user svc-scan(uid=1100)\nNov 30 02:58:40 files-02 sshd[9921]: Accepted publickey for admin from 10.0.5.99 port 51022 ssh2\n', { group: 'adm', mode: 0o640 });
    m.lastLog.unshift('svc-scan pts/1        10.0.6.77        Mon Nov 30 02:47   still logged in');
    m.sessions.push({ user: 'svc-scan', tty: 'pts/1', from: '10.0.6.77', at: '02:47' });
    m.service('smbd', { desc: 'Samba SMB Daemon', cmd: '/usr/sbin/smbd --foreground --no-process-group', procName: 'smbd', listen: [{ proto: 'tcp', addr: '0.0.0.0', port: 445 }] });
    m.onTick = mm => {
      if (mm.procs.some(p => p.tag === 'crypt')) { lock(mm); lock(mm); }
      else if (/svc-update/.test(mm.crontabs['svc-scan'] || '') && mm.node('/tmp/.x/svc-update') && mm.minute % 5 === 0) spawn(mm);
    };
  },
  questions: [
    { text: 'Which account is running the encryption?', answers: ['svc-scan'] },
    { text: 'From which IP address did that account log in?', answers: ['10.0.6.77'] },
  ],
  objectives: [
    { text: 'Encryption stopped, and the cron job and binary that restart it are gone', check: m => !m.procs.some(p => p.tag === 'crypt') && !/svc-update/.test(m.crontabs['svc-scan'] || '') && !m.node('/tmp/.x/svc-update') },
    { text: 'svc-scan is locked', check: m => !!m.users['svc-scan'].locked },
    { text: 'Every file is restored from the snapshot, and no .locked files or ransom notes remain', check: m => m.snapshotFiles.every(f => m.read('/srv/share/' + f) === m.read('/srv/.snapshots/2026-11-29/' + f)) && ![...m.fs.keys()].some(k => k.startsWith('/srv/share/') && (/\.locked$/.test(k) || /README_RESTORE/.test(k))) },
    { text: 'The share is back online (smbd running)', check: m => m.services.smbd.active === 'active' },
  ],
  hints: [
    'Contain first. <code>top</code> shows what is busy; <code>who</code> and <code>sudo grep Accepted /var/log/auth.log</code> show who is logged in and from where. Stopping <code>smbd</code> also stops clients syncing encrypted files.',
    'Kill it and everything that brings it back: <code>sudo pkill -f svc-update</code>, <code>sudo crontab -u svc-scan -r</code>, <code>sudo rm -r /tmp/.x</code>, <code>sudo passwd -l svc-scan</code>.',
    'Restore once nothing is encrypting: <code>sudo rsync -a /srv/.snapshots/2026-11-29/ /srv/share/</code> (the trailing slashes copy the contents).',
    'Clean up: <code>sudo find /srv/share -name "*.locked" -delete</code> and the same for <code>README_RESTORE.txt</code>, check with <code>find /srv/share</code>, then <code>sudo systemctl start smbd</code>.',
  ],
  learned: [
    '<b>Contain, eradicate, recover: in that order.</b> Restoring while the encryptor still runs just gives it fresh files.',
    '<b>Persistence again.</b> A cron job restarted the binary every five minutes; killing the process alone would have lasted until the next tick.',
    '<b>Snapshots save the day</b>, but only if the attacker cannot delete them. Keep them read-only and ideally on separate storage.',
    '<b>The server was the victim, not the source.</b> svc-scan logged in from 10.0.6.77. That workstation, and every password svc-scan had, are next: isolate the PC, rotate credentials, and find how the service account’s password leaked.',
  ],
},
// ═══════════════════════════════════════ NETWORK
{
  id: 'slow-link', track: 'net', no: 'NET-0322', sev: 'P3', level: 'Beginner', minutes: 15,
  title: 'File copies crawl on nas-01', host: 'nas-01', from: 'Video team',
  summary: 'Copies to the NAS run at 2 MB/s on a gigabit network.',
  ticket: ['“Copying our footage to the NAS takes all day. It used to be fast.” The NAS has a gigabit port, plugged into a gigabit switch.', 'Find out why the link is slow, fix it now, and make sure it stays fixed after the next reboot.'],
  setup(m) {
    m.hostname = 'nas-01'; m.write('/etc/hostname', 'nas-01\n');
    m.link = { speed: 100, duplex: 'Half', autoneg: false, up: true };
    m.write('/etc/systemd/network/10-eth0.link', '[Match]\nMACAddress=52:54:00:3a:1c:7e\n\n[Link]\n# forced while troubleshooting the old switch, March\nAutoNegotiation=no\nSpeed=100\nDuplex=half\n');
    m.service('smbd', { desc: 'Samba SMB Daemon', cmd: '/usr/sbin/smbd --foreground', procName: 'smbd', listen: [{ proto: 'tcp', addr: '0.0.0.0', port: 445 }] });
    const L = () => m.link;
    m.cmds = {
      ethtool: (c, a) => {
        if (a[0] === '-s') {
          if (c.user !== 'root') return R('', 'Cannot set new settings: Operation not permitted (try sudo)', 1);
          const kv = {}; for (let i = 2; i < a.length; i += 2) kv[a[i]] = a[i + 1];
          if (kv.autoneg === 'on') { Object.assign(L(), { autoneg: true, speed: 1000, duplex: 'Full', up: true }); return R(); }
          if (kv.autoneg === 'off' || kv.speed || kv.duplex) { const sp = +(kv.speed || L().speed), dp = kv.duplex ? kv.duplex[0].toUpperCase() + kv.duplex.slice(1) : L().duplex; Object.assign(L(), { autoneg: false, speed: sp, duplex: dp, up: sp !== 1000 }); return R(sp === 1000 ? '' : ''); }
          return R('', 'ethtool: bad command line argument(s)', 1);
        }
        const l = L();
        return R(`Settings for eth0:\n\tSupported link modes:   10baseT/Half 10baseT/Full\n\t                        100baseT/Half 100baseT/Full\n\t                        1000baseT/Full\n\tAdvertised auto-negotiation: ${l.autoneg ? 'Yes' : 'No'}\n\tSpeed: ${l.up ? l.speed + 'Mb/s' : 'Unknown!'}\n\tDuplex: ${l.up ? l.duplex : 'Unknown! (255)'}\n\tAuto-negotiation: ${l.autoneg ? 'on' : 'off'}\n\tPort: Twisted Pair\n\tLink detected: ${l.up ? 'yes' : 'no'}\n${!l.up ? '\t(1000BASE-T requires auto-negotiation; forcing it leaves the link down)\n' : ''}`);
      },
      ip: (c, a) => {
        if (a[0] === '-s' && /^l/.test(a[1] || '')) { const bad = L().duplex === 'Half'; return R(`2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state ${L().up ? 'UP' : 'DOWN'}\n    link/ether 52:54:00:3a:1c:7e\n    RX:  bytes  packets errors dropped  missed   mcast\n    8817262311 6120933 ${bad ? ' 48211' : '      0'}       0       0       0\n    TX:  bytes  packets errors dropped carrier collsns\n    9921034112 7004211       0       0       0 ${bad ? ' 391004' : '      0'}\n${bad ? '    (late collisions and CRC errors: classic sign of a duplex mismatch)\n' : ''}`); }
        return CMDS.ip(c, a);
      },
      iperf3: (c, a) => { if (!a.includes('-c')) return R('', 'iperf3: use "iperf3 -c HOST" to test throughput to another server', 1); const l = L(); if (!l.up) return R('', 'iperf3: error - unable to connect to server: No route to host', 1); const mb = l.speed === 1000 && l.duplex === 'Full' ? 941 : l.duplex === 'Half' ? 18.4 : 94.1; return R(`Connecting to host ${a[a.indexOf('-c') + 1]}, port 5201\n[ ID] Interval           Transfer     Bitrate         Retr\n[  5]   0.00-10.00  sec  ${(mb * 10 / 8).toFixed(1)} MBytes  ${mb} Mbits/sec  ${l.duplex === 'Half' ? 4211 : 0}             sender\n`); },
    };
    m.cmds.ethtool.help = 'link speed and duplex: ethtool eth0, ethtool -s eth0 autoneg on';
    m.cmds.iperf3.help = 'throughput test: iperf3 -c 10.0.5.24';
  },
  questions: [{ text: 'What duplex was the link running at?', answers: ['half', 'half duplex', 'half-duplex'] }],
  objectives: [
    { text: 'eth0 is running at 1000 Mb/s, full duplex', check: m => m.link.up && m.link.speed === 1000 && m.link.duplex === 'Full' },
    { text: 'The boot-time config no longer forces 100 Mb/s half duplex', check: m => { const t = (m.read('/etc/systemd/network/10-eth0.link') || '').split('\n').filter(l => !l.trim().startsWith('#')).join('\n'); return !/AutoNegotiation\s*=\s*no/i.test(t) && !/Speed\s*=\s*100\b/i.test(t) && !/Duplex\s*=\s*half/i.test(t); } },
  ],
  hints: [
    'Measure first: <code>iperf3 -c 10.0.5.24</code>. Then ask the NIC what it negotiated: <code>ethtool eth0</code>.',
    '<code>ip -s link</code> shows thousands of errors and collisions. The switch auto-negotiates; this side is forced. When one side is forced, the other falls back to half duplex, and they disagree.',
    'Let both sides negotiate: <code>sudo ethtool -s eth0 autoneg on</code>. (Forcing 1000 without auto-negotiation does not work: gigabit over copper requires it.)',
    'Make it stick: the forced setting lives in <code>/etc/systemd/network/10-eth0.link</code>. Change it to <code>AutoNegotiation=yes</code> and remove the Speed and Duplex lines (sudo nano).',
  ],
  learned: [
    '<b>Duplex mismatch is the classic slow link.</b> One side forced, the other auto: it still works, just at a fraction of the speed with constant errors.',
    '<b>Leave auto-negotiation on.</b> Forcing speed was a fix for old hardware in the 1990s; today it mostly causes this ticket.',
    '<b>Errors tell you the layer.</b> Late collisions and CRC errors are a physical/link-layer problem. No amount of tuning higher up would have helped.',
    '<b>Persist the fix.</b> A runtime ethtool change is lost at reboot if a config file forces the old values back.',
  ],
},
{
  id: 'dns-zone', track: 'net', no: 'NET-0330', sev: 'P2', level: 'Intermediate', minutes: 20,
  title: 'The intranet moved, DNS didn’t', host: 'ns1', from: 'Platform team',
  summary: 'The intranet is on a new server. Update the internal DNS zone so everyone finds it.',
  ticket: ['The intranet moved to a new server at <b>10.0.5.60</b> last night. The old one (10.0.5.21) is being switched off at noon.', 'Update the <code>corp.internal</code> zone on ns1 so <code>intranet.corp.internal</code> points at the new server, on <b>both</b> name servers. ns2 (10.0.5.3) is a secondary that copies the zone from ns1.'],
  setup(m) {
    m.hostname = 'ns1'; m.ip = '10.0.5.2'; m.net.ifaces[0].ip = '10.0.5.2'; m.write('/etc/hostname', 'ns1\n');
    m.write('/etc/resolv.conf', 'nameserver 127.0.0.1\nsearch corp.internal\n');
    const zone = `$TTL 3600
@        IN  SOA ns1.corp.internal. hostmaster.corp.internal. (
             2026111801 ; serial (YYYYMMDDnn)
             3600       ; refresh
             900        ; retry
             1209600    ; expire
             300 )      ; negative cache TTL
@        IN  NS    ns1.corp.internal.
@        IN  NS    ns2.corp.internal.
ns1      IN  A     10.0.5.2
ns2      IN  A     10.0.5.3
intranet IN  A     10.0.5.21
wiki     IN  CNAME intranet
mail     IN  A     10.0.5.30
@        IN  MX 10 mail.corp.internal.
`;
    m.write('/etc/bind/db.corp.internal', zone, { group: 'bind' });
    m.write('/etc/bind/named.conf.local', 'zone "corp.internal" {\n    type master;\n    file "/etc/bind/db.corp.internal";\n    allow-transfer { 10.0.5.3; };\n    also-notify { 10.0.5.3; };\n};\n');
    m.service('named', { desc: 'BIND Domain Name Server', user: 'bind', cmd: '/usr/sbin/named -f -u bind', procName: 'named', listen: [{ proto: 'tcp', addr: '0.0.0.0', port: 53 }] });
    const parse = text => {
      const recs = {}; let serial = null, err = null; const ls = text.split('\n');
      const body = text.replace(/;[^\n]*/g, '');
      const soa = /SOA[\s\S]*?\(\s*(\S+)/.exec(body); serial = soa ? soa[1] : null;
      if (!soa || !/^\d{1,10}$/.test(serial) || +serial > 4294967295) err = { line: ls.findIndex(l => /serial/.test(l)) + 1, msg: `${serial ?? 'SOA'}: bad serial` };
      ls.forEach((l, i) => {
        if (err) return; const t = l.replace(/;.*/, '').trim(); if (!t || t.startsWith('$') || /SOA|^\d+\s*\)?$|^\)/.test(t) || /^\d+\s/.test(t)) return;
        const mm = /^(\S+)\s+(?:\d+\s+)?IN\s+(A|CNAME|NS|MX|TXT)\s+(.+)$/i.exec(t);
        if (!mm) { err = { line: i + 1, msg: 'unknown RR type or bad syntax' }; return; }
        const [, name, type, data] = mm;
        if (type.toUpperCase() === 'A' && !/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(data.trim()) || (type.toUpperCase() === 'A' && data.trim().split('.').some(x => +x > 255))) { err = { line: i + 1, msg: `near '${data.trim()}': bad dotted quad` }; return; }
        (recs[name.toLowerCase()] ||= []).push({ type: type.toUpperCase(), data: data.trim() });
      });
      return { recs, serial: serial && +serial, err };
    };
    m.zone = { ns1: parse(zone), ns2: parse(zone) };
    m.parseZone = parse;
    const lookup = (z, name, depth = 0) => {
      const short = name.toLowerCase().replace(/\.$/, '').replace(/\.corp\.internal$/, '').replace(/^corp\.internal$/, '@');
      const r = z.recs[short] || []; const a = r.find(x => x.type === 'A'); const cn = r.find(x => x.type === 'CNAME');
      if (a) return [{ name: name.replace(/\.?$/, '.'), type: 'A', data: a.data }];
      if (cn && depth < 5) { const tgt = cn.data.includes('.') ? cn.data : cn.data + '.corp.internal'; return [{ name: name.replace(/\.?$/, '.'), type: 'CNAME', data: tgt.replace(/\.?$/, '.') }, ...lookup(z, tgt, depth + 1)]; }
      return [];
    };
    const dig = (c, a) => {
      const server = (a.find(x => x.startsWith('@')) || '@127.0.0.1').slice(1); const short = a.includes('+short');
      let name = a.filter(x => !x.startsWith('@') && !x.startsWith('+') && !/^(A|CNAME|MX|NS|SOA)$/i.test(x))[0]; if (!name) return R('', 'usage: dig [@server] NAME [+short]', 1);
      if (!/\.corp\.internal\.?$/.test(name) && !/\./.test(name)) name += '.corp.internal';
      const z = /^(10\.0\.5\.3|ns2(\.corp\.internal)?)$/.test(server) ? m.zone.ns2 : m.zone.ns1;
      if (a.some(x => /^SOA$/i.test(x))) return R(short ? `ns1.corp.internal. hostmaster.corp.internal. ${z.serial} 3600 900 1209600 300\n` : `;; ANSWER SECTION:\ncorp.internal.\t3600\tIN\tSOA\tns1.corp.internal. hostmaster.corp.internal. ${z.serial} 3600 900 1209600 300\n\n;; SERVER: ${server}#53\n`);
      const ans = lookup(z, name);
      if (short) return R(join(ans.map(x => x.data)));
      return R(`; <<>> DiG 9.18.28 <<>> @${server} ${name}\n;; ->>HEADER<<- opcode: QUERY, status: ${ans.length ? 'NOERROR' : 'NXDOMAIN'}\n\n;; ANSWER SECTION:\n${ans.map(x => `${x.name}\t3600\tIN\t${x.type}\t${x.data}`).join('\n')}\n\n;; SERVER: ${server}#53(${server}) (UDP)\n`);
    };
    m.cmds = {
      dig, host: (c, a) => dig(c, [...a, '+short']), nslookup: (c, a) => { const r = dig(c, [...a.filter(x => !/^\d/.test(x)).concat(a.filter(x => /^\d/.test(x)).map(x => '@' + x)), '+short']); return R(`Server:\t\t${a.find(x => /^\d/.test(x)) || '127.0.0.1'}\n\nName:\t${a.find(x => !/^\d/.test(x))}\n${lines(r.out).map(l => /^\d/.test(l) ? `Address: ${l}` : `canonical name = ${l}`).join('\n')}\n`); },
      'named-checkzone': (c, a) => { const [zn, f] = a; if (!f) return R('', 'usage: named-checkzone ZONE FILE', 1); const t = c.m.read(c.m.abs(f)); if (t == null) return R('', `zone ${zn}/IN: loading from master file ${f} failed: file not found`, 1); const p = parse(t); if (p.err) return R('', `dns_rdata_fromtext: ${f}:${p.err.line}: ${p.err.msg}\nzone ${zn}/IN: loading from master file ${f} failed: ${p.err.msg.replace(/^near '[^']*': /, '')}\nzone ${zn}/IN: not loaded due to errors.`, 1); return R(`zone ${zn}/IN: loaded serial ${p.serial}\nOK\n`); },
      rndc: (c, a) => {
        if (c.user !== 'root') return R('', 'rndc: neither /etc/bind/rndc.conf nor /etc/bind/rndc.key was found (permission denied: try sudo)', 1);
        if (a[0] !== 'reload') return R('', 'rndc: this lab supports "rndc reload"', 1);
        const p = parse(c.m.read('/etc/bind/db.corp.internal') || '');
        if (p.err) { c.m.log('named', `zone corp.internal/IN: loading from master file failed: ${p.err.msg}`); return R('', `rndc: 'reload' failed: ${p.err.msg.replace(/^near '[^']*': /, '')}`, 1); }
        const old = c.m.zone.ns1.serial; c.m.zone.ns1 = p;
        c.m.log('named', `zone corp.internal/IN: loaded serial ${p.serial}`);
        if (p.serial > c.m.zone.ns2.serial) { c.m.zone.ns2 = parse(c.m.read('/etc/bind/db.corp.internal')); c.m.log('named', `zone corp.internal/IN: sending notifies (serial ${p.serial})`); c.m.log('named', `client @0x7f 10.0.5.3#51811: transfer of 'corp.internal/IN': AXFR-style IXFR ended`); }
        else c.m.log('named', `zone corp.internal/IN: serial ${p.serial} not newer than ${old}: secondaries will not transfer`);
        return R('server reload successful\n');
      },
    };
    m.cmds['named-checkzone'].help = 'check a zone file: named-checkzone corp.internal /etc/bind/db.corp.internal';
    m.cmds.rndc.help = 'reload BIND: rndc reload';
  },
  questions: [{ text: 'After your change, what IP address does wiki.corp.internal resolve to?', answers: ['10.0.5.60'] }],
  objectives: [
    { text: 'The zone file is valid', check: m => { const t = m.read('/etc/bind/db.corp.internal') || ''; return !m.parseZone(t).err && /intranet\s+IN\s+A\s+10\.0\.5\.60/.test(t); } },
    { text: 'ns1 answers 10.0.5.60 for intranet.corp.internal', check: m => (m.zone.ns1.recs.intranet || []).some(r => r.type === 'A' && r.data === '10.0.5.60') },
    { text: 'ns2 answers 10.0.5.60 too', check: m => (m.zone.ns2.recs.intranet || []).some(r => r.type === 'A' && r.data === '10.0.5.60') },
  ],
  hints: [
    'See what each server says now: <code>dig intranet.corp.internal</code> and <code>dig @10.0.5.3 intranet.corp.internal</code>. Then read the zone: <code>cat /etc/bind/db.corp.internal</code>.',
    'Change the intranet A record to <code>10.0.5.60</code> with <code>sudo nano /etc/bind/db.corp.internal</code>, and check it with <code>named-checkzone corp.internal /etc/bind/db.corp.internal</code>.',
    'Apply it: <code>sudo rndc reload</code>. ns1 is right now. Ask ns2 again: secondaries only copy the zone when the serial number goes up (<code>journalctl -u named</code>).',
    'Bump the serial (format YYYYMMDDnn, so <code>2026113001</code>), check, and reload again. Both servers should now agree.',
  ],
  learned: [
    '<b>The serial is how secondaries know.</b> Edit a zone without increasing its serial and the primary changes while every secondary keeps the old answer, so half your users see each version.',
    '<b>Check before reload.</b> <code>named-checkzone</code> catches typos (a 10.0.5.600 would take the zone down) before they reach the running server.',
    '<b>CNAMEs follow automatically.</b> wiki is an alias for intranet, so it moved too without being touched.',
    '<b>Mind the TTL.</b> Clients cache the old answer for up to an hour (3600 s). Lowering the TTL a day before a planned move makes the switch near-instant.',
  ],
},
{
  id: 'dup-ip', track: 'net', no: 'NET-0337', sev: 'P2', level: 'Intermediate', minutes: 20,
  title: 'The print server keeps vanishing', host: 'print-01', from: 'Office manager',
  summary: 'print-01 drops off the network for minutes at a time, then comes back.',
  ticket: ['Since Thursday, <b>print-01 (10.0.5.50)</b> disappears for a few minutes, then comes back. Nothing in its own logs. Facilities installed new IP cameras on Thursday.', 'Find the cause and move print-01 to an address that is genuinely free. The address plan is in <code>/srv/ipam.csv</code>; static addresses must stay outside the DHCP pool (.100–.199).'],
  setup(m) {
    m.hostname = 'print-01'; m.ip = '10.0.5.50'; m.net.ifaces[0].ip = '10.0.5.50'; m.net.routes[0].src = '10.0.5.50';
    m.write('/etc/hostname', 'print-01\n'); m.write('/etc/hosts', '127.0.0.1 localhost\n10.0.5.50 print-01\n');
    m.write('/etc/netplan/01-netcfg.yaml', 'network:\n  version: 2\n  ethernets:\n    eth0:\n      addresses: [10.0.5.50/24]\n      routes:\n        - to: default\n          via: 10.0.5.1\n      nameservers:\n        addresses: [10.0.5.1]\n', { mode: 0o600 });
    m.write('/srv/ipam.csv', 'ip,hostname,owner,notes\n10.0.5.1,gw,network,router\n10.0.5.2,ns1,platform,\n10.0.5.3,ns2,platform,\n10.0.5.10,db-01,platform,\n10.0.5.21,web-02,web,\n10.0.5.24,web-01,web,\n10.0.5.30,mail,platform,\n10.0.5.40,api-01,web,\n10.0.5.50,print-01,office,\n10.0.5.51,,,free\n10.0.5.52,,,free\n10.0.5.53,,,free\n10.0.5.100-199,dhcp-pool,network,DHCP\n', { owner: 'admin', group: 'admin' });
    m.lanDevices = { '10.0.5.1': '00:1a:2b:3c:4d:01', '10.0.5.2': '52:54:00:aa:00:02', '10.0.5.3': '52:54:00:aa:00:03', '10.0.5.10': '52:54:00:aa:00:10', '10.0.5.21': '52:54:00:aa:00:21', '10.0.5.24': '52:54:00:aa:00:24', '10.0.5.30': '52:54:00:aa:00:30', '10.0.5.40': '52:54:00:aa:00:40', '10.0.5.50': '3c:ef:8c:12:9a:01', '10.0.5.51': '3c:ef:8c:12:9a:02' };
    Object.keys(m.lanDevices).forEach(ip => { m.net.lan[ip] = 'host'; });
    m.syslog.push('Nov 28 10:14:22 print-01 kernel: [ 9921.44] eth0: link up', 'Nov 30 08:02:11 print-01 cupsd[612]: client 10.0.5.77 timed out');
    m.service('cups', { desc: 'CUPS Scheduler', cmd: '/usr/sbin/cupsd -l', procName: 'cupsd', listen: [{ proto: 'tcp', addr: '0.0.0.0', port: 631 }] });
    m.cmds = {
      arping: (c, a) => {
        const ip = a.filter(x => /^\d+\.\d+\.\d+\.\d+$/.test(x)).pop(); if (!ip) return R('', 'usage: arping [-D] -I eth0 IP', 2);
        if (c.user !== 'root') return R('', 'arping: socket: Operation not permitted (try sudo)', 2);
        const mac = c.m.lanDevices[ip];
        return mac ? R(`ARPING ${ip} from ${a.includes('-D') ? '0.0.0.0' : c.m.ip} eth0\nUnicast reply from ${ip} [${mac.toUpperCase()}]  0.812ms\nSent 3 probes (1 broadcast(s))\nReceived 1 response(s)\n`, '', 1) : R(`ARPING ${ip} from 0.0.0.0 eth0\nSent 3 probes (3 broadcast(s))\nReceived 0 response(s)\n`);
      },
    };
    m.cmds.arping.help = 'who answers for an IP: sudo arping -D -I eth0 10.0.5.50';
  },
  questions: [{ text: 'What is the MAC address of the device using print-01’s address?', answers: ['3c:ef:8c:12:9a:01', '3C:EF:8C:12:9A:01', '3c-ef-8c-12-9a-01'] }],
  objectives: [
    { text: 'print-01 now uses an address nothing else answers on, outside the DHCP pool', check: m => { const last = +m.ip.split('.')[3]; return m.ip !== '10.0.5.50' && !m.lanDevices[m.ip] && /^10\.0\.5\./.test(m.ip) && last > 1 && last < 100; } },
    { text: 'The new address is in netplan, so it survives a reboot', check: m => (m.read('/etc/netplan/01-netcfg.yaml') || '').includes(`addresses: [${m.ip}/24]`) && m.ip !== '10.0.5.50' },
    { text: 'The address plan shows print-01 at its new address', check: m => (m.read('/srv/ipam.csv') || '').split('\n').some(l => l.startsWith(m.ip + ',print-01')) && m.ip !== '10.0.5.50' },
  ],
  hints: [
    'Ask the network who else answers for your own address: <code>sudo arping -D -I eth0 10.0.5.50</code>. A reply means someone else has it.',
    'The MAC prefix (3c:ef:8c) belongs to a camera maker: Thursday’s install used a static IP that was already taken.',
    '<code>cat /srv/ipam.csv</code> lists free addresses, but spreadsheets go stale. Check each candidate with <code>sudo arping -D -I eth0 10.0.5.51</code> before using it.',
    'Change <code>addresses: [10.0.5.50/24]</code> in <code>/etc/netplan/01-netcfg.yaml</code> (sudo nano), run <code>sudo netplan apply</code>, then update <code>/srv/ipam.csv</code> so the plan matches reality.',
  ],
  learned: [
    '<b>Intermittent + “nothing in the logs” suggests an IP conflict.</b> Two devices answering ARP for one address win and lose traffic in turns.',
    '<b>arping -D is the duplicate check.</b> Run it before assigning any static address, even one the spreadsheet calls free: here .51 was taken by an undocumented camera too.',
    '<b>Keep statics and DHCP apart</b>, and keep the address plan honest. Update it in the same change, or the next person repeats Thursday.',
    '<b>Follow up:</b> the cameras should get DHCP reservations, so the address plan lives in one place.',
  ],
},
];
OpsCases.CASES.push(...MORE);

// Five levels of five. Each level opens once you have solved five more cases in total.
OpsCases.LEVELS = [
  { name: 'First shift', ids: ['disk-full', 'it-lockout', 'phish', 'no-internet', 'nginx-down'] },
  { name: 'Finding your feet', ids: ['it-printer', 'ssh-brute', 'slow-link', 'it-newstarter', 'permissions'] },
  { name: 'On call', ids: ['it-share', 'leaky-web', 'dns-zone', 'backups', 'sqli-logs'] },
  { name: 'Senior', ids: ['it-mailbox', 'runaway', 'dup-ip', 'sudo-esc', 'tls-expired'] },
  { name: 'Incident lead', ids: ['it-bitlocker', 'port-closed', 'oom', 'break-in', 'ransomware'] },
];
OpsCases.levelOf = id => OpsCases.LEVELS.findIndex(l => l.ids.includes(id));
OpsCases.unlockedLevels = () => Math.min(OpsCases.LEVELS.length, 1 + Math.floor(OpsCases.solved().length / 5));
OpsCases.isUnlocked = id => OpsCases.levelOf(id) < OpsCases.unlockedLevels();
})();
