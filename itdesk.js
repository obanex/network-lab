// Ops Knight IT Support: a helpdesk console with PowerShell-style cmdlets over a simulated directory
// (users, groups, lockout events), print queues, file shares, mailboxes and BitLocker keys.
(() => {
const { R, pad, join, lines } = OpsTerm;

// ── Helpers ──────────────────────────────────────────────────────────────────
// PowerShell-style parameters: -Name value, -Switch, -Param:value. Names are case-insensitive.
function psArgs(args) {
  const named = {}, pos = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (/^-[A-Za-z]/.test(a)) {
      const colon = a.indexOf(':');
      if (colon > 0) { named[a.slice(1, colon).toLowerCase()] = a.slice(colon + 1); continue; }
      const nx = args[i + 1];
      if (nx !== undefined && !/^-[A-Za-z]/.test(nx)) { named[a.slice(1).toLowerCase()] = nx; i++; } else named[a.slice(1).toLowerCase()] = true;
    } else pos.push(a);
  }
  return { named, pos };
}
const truthy = v => v === true || /^\$?true$/i.test(String(v));
const sam = s => String(s || '').replace(/^.*\\/, '').replace(/@.*$/, '').toLowerCase();
const fmtList = objs => objs.map(o => { const w = Math.max(...Object.keys(o).map(k => k.length)); return Object.entries(o).map(([k, v]) => `${k.padEnd(w)} : ${String(v).replace(/\n/g, '\n' + ' '.repeat(w + 3))}`).join('\n'); }).join('\n\n') + '\n';
const fmtTable = (rows, cols) => { if (!rows.length) return ''; const w = cols.map(c => Math.max(c.length, ...rows.map(r => String(r[c] ?? '').length))); return join(['', cols.map((c, i) => c.padEnd(w[i])).join(' '), w.map(n => '-'.repeat(n)).join(' '), ...rows.map(r => cols.map((c, i) => String(r[c] ?? '').padEnd(w[i])).join(' ')), '']); };
const psErr = (cmd, msg) => R('', `${cmd} : ${msg}\n    + CategoryInfo          : ObjectNotFound\n    + FullyQualifiedErrorId : ${cmd}`, 1);
// A secure-string argument written as  (ConvertTo-SecureString "Pass" -AsPlainText -Force)  arrives as
// the opening token followed by the password; a plain -NewPassword "Pass" is accepted too.
const secret = (named, pos, key) => { const v = named[key]; if (v === undefined || v === true) return null; return /^\(?ConvertTo-SecureString$/i.test(String(v)) ? pos[0] ?? null : String(v).replace(/^\(|\)$/g, ''); };
const complex = p => p.length >= 12 && [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(r => r.test(p)).length >= 3;

function desk(m, o = {}) {
  m.ps = true; m.hostname = o.host || 'HELPDESK-01'; m.psCwd = 'C:\\Users\\it.admin';
  m.ad = { users: {}, groups: {}, computers: {}, events: [] };
  m.win = { services: { Spooler: { name: 'Spooler', display: 'Print Spooler', status: 'Running' }, W32Time: { name: 'W32Time', display: 'Windows Time', status: 'Running' } } };
  m.cmds = {};
  m.cmdHelp = [];
  const reg = (names, help, fn) => { for (const n of [].concat(names)) m.cmds[n.toLowerCase()] = fn; m.cmdHelp.push([[].concat(names)[0], help]); };
  m.reg = reg;
  const userOf = id => m.ad.users[sam(id)] || Object.values(m.ad.users).find(u => u.name.toLowerCase() === String(id).toLowerCase());
  m.userOf = userOf;
  m.memberOf = s => Object.entries(m.ad.groups).filter(([, g]) => g.members.has(s)).map(([n]) => n);
  const dn = u => `CN=${u.name},OU=${u.ou},OU=Staff,DC=corp,DC=example`;
  const notFound = (cmd, id) => psErr(cmd, `Cannot find an object with identity: '${id}' under: 'DC=corp,DC=example'.`);
  const PROPS = u => ({ AccountExpirationDate: u.expires || '', BadLogonCount: u.badCount, Department: u.dept, Description: u.desc || '', EmailAddress: u.mail, Enabled: u.enabled ? 'True' : 'False', LastBadPasswordAttempt: u.lastBad || '', LastLogonDate: u.lastLogon || '', LockedOut: u.lockedOut ? 'True' : 'False', Manager: u.manager ? dn(userOf(u.manager) || { name: u.manager, ou: 'Staff' }) : '', MemberOf: '{' + m.memberOf(u.sam).map(g => `CN=${g},OU=Groups,DC=corp,DC=example`).join(', ') + '}', MobilePhone: u.mobile || '', PasswordExpired: u.pwdExpired ? 'True' : 'False', PasswordLastSet: u.pwdLastSet || '', Title: u.title });

  reg('Get-ADUser', 'show a user: Get-ADUser jdoe -Properties *', (c, a) => {
    const { named, pos } = psArgs(a);
    if (named.filter) { const rows = Object.values(m.ad.users).map(u => ({ Name: u.name, SamAccountName: u.sam, Enabled: u.enabled ? 'True' : 'False', Department: u.dept })); return R(fmtTable(rows, ['Name', 'SamAccountName', 'Enabled', 'Department'])); }
    const id = named.identity || pos[0]; if (!id) return psErr('Get-ADUser', 'Supply -Identity, or -Filter * to list everyone.');
    const u = userOf(id); if (!u) return notFound('Get-ADUser', id);
    const base = { DistinguishedName: dn(u), Enabled: u.enabled ? 'True' : 'False', GivenName: u.given, Name: u.name, ObjectClass: 'user', SamAccountName: u.sam, Surname: u.surname, UserPrincipalName: `${u.sam}@corp.example` };
    const want = named.properties; const all = PROPS(u);
    if (want === '*') return R(fmtList([{ ...base, ...all }]));
    if (want) { const extra = {}; String(want).split(',').map(s => s.trim()).forEach(k => { const key = Object.keys(all).find(x => x.toLowerCase() === k.toLowerCase()); if (key) extra[key] = all[key]; }); return R(fmtList([{ ...base, ...extra }])); }
    return R(fmtList([base]));
  });
  reg('Search-ADAccount', 'find accounts: -LockedOut, -AccountDisabled, -PasswordExpired', (c, a) => {
    const { named } = psArgs(a);
    const pickers = { lockedout: u => u.lockedOut, accountdisabled: u => !u.enabled, passwordexpired: u => u.pwdExpired };
    const k = Object.keys(pickers).find(x => named[x]); if (!k) return psErr('Search-ADAccount', 'Use -LockedOut, -AccountDisabled or -PasswordExpired.');
    const hits = Object.values(m.ad.users).filter(pickers[k]);
    return R(hits.length ? fmtList(hits.map(u => ({ Name: u.name, SamAccountName: u.sam, Description: u.desc || '', Enabled: u.enabled ? 'True' : 'False', LockedOut: u.lockedOut ? 'True' : 'False', PasswordExpired: u.pwdExpired ? 'True' : 'False', LastLogonDate: u.lastLogon || '' }))) : '');
  });
  const identities = (named, pos, stdin) => { const ids = [named.identity || pos[0]].filter(Boolean); if (!ids.length && stdin) for (const l of lines(stdin)) { const mm = /^SamAccountName\s*:\s*(\S+)/.exec(l); if (mm) ids.push(mm[1]); } return ids; };
  reg('Unlock-ADAccount', 'unlock an account: Unlock-ADAccount jdoe', (c, a, stdin) => {
    const { named, pos } = psArgs(a); const ids = identities(named, pos, stdin);
    if (!ids.length) return psErr('Unlock-ADAccount', 'Supply -Identity.');
    for (const id of ids) { const u = userOf(id); if (!u) return notFound('Unlock-ADAccount', id); u.lockedOut = false; u.badCount = 0; u.unlockedAt = m.minute; }
    return R();
  });
  reg('Set-ADAccountPassword', 'reset: Set-ADAccountPassword jdoe -Reset -NewPassword (ConvertTo-SecureString "…" -AsPlainText -Force)', (c, a) => {
    const { named, pos } = psArgs(a); const id = named.identity || (/^\(?ConvertTo/i.test(String(named.newpassword)) ? pos.slice(1)[0] && pos[0] : pos[0]);
    const u = userOf(named.identity || pos.find(p => userOf(p)) || ''); if (!u) return notFound('Set-ADAccountPassword', id || '');
    if (!named.reset) return psErr('Set-ADAccountPassword', 'Use -Reset to set a new password without knowing the old one.');
    const p = secret(named, pos.filter(x => !userOf(x)), 'newpassword');
    if (!p) return psErr('Set-ADAccountPassword', 'Cannot process argument because the value of argument "NewPassword" is null. Use -NewPassword (ConvertTo-SecureString "Temp-Passw0rd!" -AsPlainText -Force).');
    if (!complex(p)) return psErr('Set-ADAccountPassword', 'The password does not meet the length, complexity, or history requirement of the domain. (12+ characters, three of: lower, upper, digit, symbol)');
    u.hasPwd = true; u.pwdExpired = false; u.pwdLastSet = '2026-11-30 08:47'; u.resetAt = m.minute; m.flags.reset = { ...(m.flags.reset || {}), [u.sam]: true };
    return R();
  });
  reg('Set-ADUser', 'change a user: Set-ADUser jdoe -ChangePasswordAtLogon $true -Title "…"', (c, a) => {
    const { named, pos } = psArgs(a); const id = named.identity || pos[0]; const u = userOf(id || ''); if (!u) return notFound('Set-ADUser', id || '');
    if ('changepasswordatlogon' in named) u.mustChange = truthy(named.changepasswordatlogon);
    for (const [k, f] of [['title', 'title'], ['department', 'dept'], ['description', 'desc'], ['mobilephone', 'mobile']]) if (k in named) u[f] = named[k];
    if ('manager' in named) { const mgr = userOf(named.manager); if (!mgr) return notFound('Set-ADUser', named.manager); u.manager = mgr.sam; }
    if ('enabled' in named) u.enabled = truthy(named.enabled);
    return R();
  });
  reg(['Enable-ADAccount', 'Disable-ADAccount'], 'turn an account on or off', function () {});
  m.cmds['enable-adaccount'] = (c, a) => { const { named, pos } = psArgs(a); const u = userOf(named.identity || pos[0] || ''); if (!u) return notFound('Enable-ADAccount', pos[0] || ''); if (!u.hasPwd) return psErr('Enable-ADAccount', 'The password does not meet the length, complexity, or history requirement of the domain. (Set a password first.)'); u.enabled = true; return R(); };
  m.cmds['disable-adaccount'] = (c, a) => { const { named, pos } = psArgs(a); const u = userOf(named.identity || pos[0] || ''); if (!u) return notFound('Disable-ADAccount', pos[0] || ''); u.enabled = false; return R(); };
  reg('New-ADUser', 'create: New-ADUser -Name "First Last" -SamAccountName flast -Path "OU=Dept,OU=Staff,…"', (c, a) => {
    const { named, pos } = psArgs(a);
    const name = named.name || pos[0]; if (!name || name === true) return psErr('New-ADUser', 'The -Name parameter is required.');
    const s = sam(named.samaccountname || name.replace(/\s+/g, '.'));
    if (m.ad.users[s]) return psErr('New-ADUser', `The specified account already exists: ${s}`);
    const ou = /OU=([^,]+)/i.exec(named.path || '')?.[1] || 'Users';
    const pw = secret(named, pos.filter(x => x !== name), 'accountpassword');
    if (pw && !complex(pw)) return psErr('New-ADUser', 'The password does not meet the length, complexity, or history requirement of the domain.');
    const enabled = truthy(named.enabled);
    if (enabled && !pw) return psErr('New-ADUser', 'The password does not meet the length, complexity, or history requirement of the domain. (An enabled account needs -AccountPassword.)');
    const mgr = named.manager ? userOf(named.manager) : null;
    if (named.manager && !mgr) return notFound('New-ADUser', named.manager);
    m.ad.users[s] = { sam: s, name, given: named.givenname || name.split(' ')[0], surname: named.surname || name.split(' ').slice(1).join(' '), enabled, hasPwd: !!pw, lockedOut: false, pwdExpired: false, badCount: 0, mustChange: truthy(named.changepasswordatlogon), ou, dept: named.department || '', title: named.title || '', manager: mgr?.sam || '', mail: `${s}@corp.example`, created: true };
    m.ad.groups['Domain Users']?.members.add(s);
    return R();
  });
  reg('Get-ADGroupMember', 'who is in a group: Get-ADGroupMember Finance-RO', (c, a) => {
    const { named, pos } = psArgs(a); const id = named.identity || pos[0]; const g = m.ad.groups[Object.keys(m.ad.groups).find(k => k.toLowerCase() === String(id).toLowerCase())];
    if (!g) return notFound('Get-ADGroupMember', id); return R(fmtTable([...g.members].map(s2 => ({ name: m.ad.users[s2]?.name || s2, SamAccountName: s2, objectClass: 'user' })), ['name', 'SamAccountName', 'objectClass']));
  });
  reg('Get-ADPrincipalGroupMembership', 'a user\'s groups: Get-ADPrincipalGroupMembership jdoe', (c, a) => {
    const { named, pos } = psArgs(a); const u = userOf(named.identity || pos[0] || ''); if (!u) return notFound('Get-ADPrincipalGroupMembership', pos[0] || '');
    return R(fmtTable(m.memberOf(u.sam).map(g => ({ name: g, GroupScope: m.ad.groups[g].scope || 'Global', description: m.ad.groups[g].desc || '' })), ['name', 'GroupScope', 'description']));
  });
  const groupName = id => Object.keys(m.ad.groups).find(k => k.toLowerCase() === String(id).toLowerCase());
  reg(['Add-ADGroupMember', 'Remove-ADGroupMember'], 'Add-ADGroupMember GROUP -Members user1,user2', function () {});
  const memb = add => (c, a) => {
    const { named, pos } = psArgs(a); const gid = named.identity || pos[0], g = groupName(gid); if (!g) return notFound(add ? 'Add-ADGroupMember' : 'Remove-ADGroupMember', gid);
    const ms = String(named.members || pos[1] || '').split(',').map(x => x.trim()).filter(Boolean); if (!ms.length) return psErr('Add-ADGroupMember', 'Supply -Members.');
    for (const x of ms) { const u = userOf(x); if (!u) return notFound('Add-ADGroupMember', x); add ? m.ad.groups[g].members.add(u.sam) : m.ad.groups[g].members.delete(u.sam); }
    return R();
  };
  m.cmds['add-adgroupmember'] = memb(true); m.cmds['remove-adgroupmember'] = memb(false);
  reg('Add-ADPrincipalGroupMembership', 'Add-ADPrincipalGroupMembership jdoe -MemberOf GroupA,GroupB', (c, a) => {
    const { named, pos } = psArgs(a); const u = userOf(named.identity || pos[0] || ''); if (!u) return notFound('Add-ADPrincipalGroupMembership', pos[0] || '');
    for (const x of String(named.memberof || '').split(',').map(s => s.trim()).filter(Boolean)) { const g = groupName(x); if (!g) return notFound('Add-ADPrincipalGroupMembership', x); m.ad.groups[g].members.add(u.sam); }
    return R();
  });
  reg('Get-ADGroup', 'list groups: Get-ADGroup -Filter *', (c, a) => {
    const { named, pos } = psArgs(a);
    if (named.filter) return R(fmtTable(Object.entries(m.ad.groups).map(([n, g]) => ({ Name: n, GroupScope: g.scope || 'Global', Description: g.desc || '' })), ['Name', 'GroupScope', 'Description']));
    const g = groupName(named.identity || pos[0]); if (!g) return notFound('Get-ADGroup', pos[0]);
    return R(fmtList([{ Name: g, GroupScope: m.ad.groups[g].scope || 'Global', Description: m.ad.groups[g].desc || '', Members: m.ad.groups[g].members.size }]));
  });
  reg('Get-ADComputer', 'show a computer: Get-ADComputer LT-0412 -Properties *', (c, a) => {
    const { named, pos } = psArgs(a); const id = String(named.identity || pos[0] || '').toUpperCase(); const pc = m.ad.computers[id]; if (!pc) return notFound('Get-ADComputer', id);
    return R(fmtList([{ Name: id, DNSHostName: `${id.toLowerCase()}.corp.example`, Enabled: 'True', OperatingSystem: pc.os || 'Windows 11 Enterprise', ManagedBy: pc.owner ? `CN=${m.ad.users[pc.owner].name},OU=${m.ad.users[pc.owner].ou},OU=Staff,DC=corp,DC=example` : '', LastLogonDate: pc.lastLogon || '' }]));
  });
  reg('Get-EventLog', 'events: Get-EventLog -LogName Security -InstanceId 4740 -Newest 5', (c, a) => {
    const { named } = psArgs(a); let ev = m.ad.events.filter(e => !named.instanceid || String(e.id) === String(named.instanceid));
    if (named.newest) ev = ev.slice(-+named.newest);
    if (!ev.length) return R('', 'Get-EventLog : No matches found', 1);
    return R(fmtList(ev.slice().reverse().map((e, i) => ({ Index: 88213 - i, TimeGenerated: e.time, EntryType: e.type || 'SuccessAudit', InstanceId: e.id, Message: e.msg }))));
  });
  reg('Get-Service', 'service state: Get-Service Spooler', (c, a) => { const { pos, named } = psArgs(a); const want = named.name || pos[0]; const rows = Object.values(m.win.services).filter(s => !want || s.name.toLowerCase() === String(want).toLowerCase()); return R(fmtTable(rows.map(s => ({ Status: s.status, Name: s.name, DisplayName: s.display })), ['Status', 'Name', 'DisplayName'])); });
  const svcCmd = verb => (c, a) => { const { pos, named } = psArgs(a); const n = Object.keys(m.win.services).find(k => k.toLowerCase() === String(named.name || pos[0]).toLowerCase()); if (!n) return psErr(verb, `Cannot find any service with service name '${named.name || pos[0]}'.`); const s = m.win.services[n]; if (verb !== 'Stop-Service') { s.status = 'Running'; s.onRestart?.(m, verb); } else s.status = 'Stopped'; return R(verb === 'Restart-Service' ? `WARNING: Waiting for service '${s.display} (${s.name})' to start...\n` : ''); };
  reg(['Restart-Service', 'Start-Service', 'Stop-Service'], 'Restart-Service Spooler', function () {});
  m.cmds['restart-service'] = svcCmd('Restart-Service'); m.cmds['start-service'] = svcCmd('Start-Service'); m.cmds['stop-service'] = svcCmd('Stop-Service');
  // Formatting cmdlets pass their input through unchanged.
  for (const n of ['format-list', 'fl', 'format-table', 'ft', 'select-object', 'select', 'out-host', 'out-string', 'sort-object']) m.cmds[n] = (c, a, stdin) => R(stdin);
  m.cmds['select-string'] = (c, a, stdin) => OpsTerm.CMDS.grep(c, ['-i', ...a.filter(x => !/^-pattern$/i.test(x))], stdin);
  m.cmds.whoami = () => R('corp\\it.admin\n');
  m.cmds.hostname = () => R(m.hostname + '\n');
  m.cmds['get-command'] = () => R(join(m.cmdHelp.map(([n]) => n)));
  m.cmds['get-help'] = () => R(m.helpText);
  m.cmds.help = m.cmds['get-help'];
  Object.defineProperty(m, 'helpText', { get: () => `Helpdesk console on ${m.hostname} (domain corp.example). Commands for this ticket:\n\n${m.cmdHelp.map(([n, h]) => `  ${n.padEnd(32)} ${h}`).join('\n')}\n\n  Lab:  objectives · hint · submit ANSWER · cls\n\nParameters work like PowerShell: -Identity jdoe, -Switch, -Param:value. Output can be piped to\nSelect-String to filter. Names are not case-sensitive.\n` });
  return m;
}
const evLock = (user, caller, time) => ({ id: 4740, time, msg: `A user account was locked out.\n\nSubject:\n  Account Name:   DC01$\n\nAccount That Was Locked Out:\n  Account Name:   ${user}\n\nAdditional Information:\n  Caller Computer Name:   ${caller}` });
const evFail = (user, ws, ip, time) => ({ id: 4625, type: 'FailureAudit', time, msg: `An account failed to log on.\n\nAccount For Which Logon Failed:\n  Account Name:   ${user}\n\nFailure Information:\n  Failure Reason: Unknown user name or bad password.\n\nNetwork Information:\n  Workstation Name: ${ws}\n  Source Network Address: ${ip}` });
const person = (s, name, ou, extra = {}) => ({ sam: s, name, given: name.split(' ')[0], surname: name.split(' ').slice(1).join(' '), enabled: true, hasPwd: true, lockedOut: false, pwdExpired: false, badCount: 0, mustChange: false, ou, dept: ou, title: '', manager: '', mail: `${s}@corp.example`, pwdLastSet: '2026-09-14 10:02', lastLogon: '2026-11-29 17:31', ...extra });
const groups = (m, spec) => { for (const [g, desc, members] of spec) m.ad.groups[g] = { desc, members: new Set(members) }; };
const STAFF = [['pshah', 'Priya Shah', 'Finance'], ['mtorres', 'Marco Torres', 'Sales'], ['asmith', 'Alex Smith', 'Marketing'], ['dortiz', 'Dana Ortiz', 'Marketing'], ['tbrooks', 'Taylor Brooks', 'Sales'], ['kchen', 'Kim Chen', 'Finance'], ['jmorales', 'Jordan Morales', 'Engineering'], ['rhughes', 'Robin Hughes', 'Finance'], ['dkim', 'Dae Kim', 'Sales']];
function staff(m) {
  for (const [s, n, ou] of STAFF) m.ad.users[s] = person(s, n, ou);
  groups(m, [['Domain Users', 'All domain users', STAFF.map(x => x[0])], ['IT-Admins', 'Helpdesk and server administrators', []], ['VPN-Users', 'Remote access', ['pshah', 'asmith', 'dortiz', 'jmorales', 'tbrooks']]]);
}

// ── Cases ───────────────────────────────────────────────────────────────────
const IT = [
{
  id: 'it-lockout', track: 'it', no: 'HD-1001', sev: 'P2', level: 'Beginner', minutes: 15,
  title: 'Locked out every Monday', host: 'HELPDESK-01', from: 'Priya Shah · Finance · phone',
  summary: 'Priya changed her password on Friday and keeps getting locked out.',
  ticket: ['“I changed my password on Friday like the reminder said. This morning I’m locked out, and when you unlocked me at 8:30 it happened again ten minutes later.” — Priya Shah, Finance', 'She knows her new password. Find what is locking her out, get her back in, and stop it happening again.'],
  setup(m) {
    desk(m); staff(m);
    groups(m, [['Finance-All', 'Finance department', ['pshah', 'kchen', 'rhughes']]]);
    const u = m.ad.users.pshah; Object.assign(u, { lockedOut: true, badCount: 5, lastBad: '2026-11-30 08:41:07', pwdLastSet: '2026-11-28 16:12', mobile: '+1 555 0119', title: 'Accounts Payable Specialist' });
    m.ad.users.kchen.lockedOut = false;
    const ev = []; for (const t of ['07:58:12', '08:41:07']) { for (let i = 0; i < 5; i++) ev.push(evFail('pshah', 'EXCH01', '10.0.10.25', `30/11/2026 ${t.slice(0, 6)}${String(+t.slice(6) - 5 + i).padStart(2, '0')}`)); ev.push(evLock('pshah', 'EXCH01', `30/11/2026 ${t}`)); }
    m.ad.events = ev;
    m.devices = [{ user: 'pshah', id: 'ApplF4K9Q2W7XN', name: 'iPhone 15', type: 'iPhone', os: 'iOS 18.1', agent: 'Apple-iPhone15C2/2201.1', firstSync: '2025-03-04 09:12', lastAttempt: '2026-11-30 08:41:05', lastSuccess: '2026-11-28 16:10:44', state: 'Allowed' }, { user: 'pshah', id: 'WIN3J7HQ0', name: 'Outlook for Windows', type: 'Outlook', os: 'Windows 11', agent: 'Outlook/16.0', firstSync: '2024-11-01 10:00', lastAttempt: '2026-11-30 08:36:12', lastSuccess: '2026-11-30 08:36:12', state: 'Allowed' }];
    m.reg('Get-MobileDevice', 'phones syncing a mailbox: Get-MobileDevice -Mailbox jdoe', (c, a) => { const { named, pos } = psArgs(a); const s = sam(named.mailbox || named.identity || pos[0]); const d = m.devices.filter(x => x.user === s); return R(d.length ? fmtList(d.map(x => ({ FriendlyName: x.name, DeviceId: x.id, DeviceType: x.type, DeviceOS: x.os, DeviceUserAgent: x.agent, FirstSyncTime: x.firstSync, LastSyncAttemptTime: x.lastAttempt, LastSuccessSync: x.lastSuccess, DeviceAccessState: x.state }))) : ''); });
    m.reg('Set-CASMailbox', 'block a device: Set-CASMailbox jdoe -ActiveSyncBlockedDeviceIDs DEVICEID', (c, a) => { const { named, pos } = psArgs(a); const s = sam(named.identity || pos[0]); if (!m.ad.users[s]) return psErr('Set-CASMailbox', `The operation couldn't be performed because object '${named.identity || pos[0]}' couldn't be found.`); if (named.activesyncblockeddeviceids) { const d = m.devices.find(x => x.user === s && x.id.toLowerCase() === String(named.activesyncblockeddeviceids).toLowerCase()); if (!d) return psErr('Set-CASMailbox', `Device ID '${named.activesyncblockeddeviceids}' was not found for ${s}.`); d.state = 'Blocked'; } if ('activesyncenabled' in named && !truthy(named.activesyncenabled)) m.devices.filter(x => x.user === s && x.type !== 'Outlook').forEach(x => { x.state = 'Blocked'; }); return R(); });
    m.reg('Remove-MobileDevice', 'remove a phone partnership: Remove-MobileDevice -Identity DEVICEID', (c, a) => { const { named, pos } = psArgs(a); const id = String(named.identity || pos[0] || ''); const d = m.devices.find(x => id.toLowerCase().includes(x.id.toLowerCase())); if (!d) return psErr('Remove-MobileDevice', `The operation couldn't be performed because object '${id}' couldn't be found.`); d.state = 'Removed'; return R(); });
    // The phone keeps retrying the old password: five failures lock the account again a few minutes after each unlock.
    m.onTick = mm => { const ph = mm.devices[0], u = mm.ad.users.pshah; if (ph.state === 'Allowed' && !u.lockedOut && mm.minute - (u.unlockedAt ?? 0) >= 3) { u.lockedOut = true; u.badCount = 5; u.lastBad = '2026-11-30 08:' + (47 + mm.minute % 10); for (let i = 0; i < 5; i++) mm.ad.events.push(evFail('pshah', 'EXCH01', '10.0.10.25', `30/11/2026 08:${47 + mm.minute % 10}:0${i}`)); mm.ad.events.push(evLock('pshah', 'EXCH01', `30/11/2026 08:${47 + mm.minute % 10}:05`)); } };
  },
  questions: [
    { text: 'Which computer name is recorded as the caller in the lockout events?', answers: ['exch01'] },
    { text: 'Which of Priya’s devices is still using the old password?', answers: ['iphone', 'iphone 15', 'applf4k9q2w7xn', 'her iphone', 'phone'] },
  ],
  objectives: [
    { text: 'Priya’s account is unlocked, and stays unlocked', check: m => !m.ad.users.pshah.lockedOut && m.devices[0].state !== 'Allowed' },
    { text: 'The phone can no longer lock her out until she updates it', check: m => m.devices[0].state !== 'Allowed' },
    { text: 'Her password was not reset: she already knows the new one', check: m => !m.flags.reset?.pshah },
  ],
  hints: [
    'Start with the account: <code>Get-ADUser pshah -Properties LockedOut,BadLogonCount,LastBadPasswordAttempt,PasswordLastSet</code>. Her password changed on Friday afternoon.',
    'Lockouts are logged as event 4740 on the domain controller: <code>Get-EventLog -LogName Security -InstanceId 4740</code>. Look at “Caller Computer Name”.',
    'EXCH01 is the mail server. Something is syncing mail with the old password: <code>Get-MobileDevice -Mailbox pshah</code>. Which device’s last <i>successful</i> sync was before her password change?',
    'Block that device until she updates it: <code>Set-CASMailbox pshah -ActiveSyncBlockedDeviceIDs ApplF4K9Q2W7XN</code>, then <code>Unlock-ADAccount pshah</code>. Unlocking first just starts the cycle again.',
  ],
  learned: [
    '<b>Repeated lockouts are almost never the user.</b> After a password change, phones, tablets, mapped drives and saved Wi-Fi keep trying the old one in the background.',
    '<b>Event 4740 names the caller.</b> When it is the mail server, the culprit is a device syncing mail; when it is a workstation, look for saved credentials or a stale session there.',
    '<b>Unlock last.</b> Stop the source first, or the account is locked again before the user reaches their desk.',
    '<b>Don’t reset what isn’t broken.</b> A reset would have meant a new password to type into the same phone, and would not have fixed anything.',
  ],
},
{
  id: 'it-printer', track: 'it', no: 'HD-1004', sev: 'P2', level: 'Beginner', minutes: 15,
  title: 'The second-floor printer is stuck', host: 'HELPDESK-01', from: 'Reception · walk-up',
  summary: 'Nobody on the second floor can print; jobs pile up in the queue.',
  ticket: ['“The printer on the second floor has been stuck since nine. Seven people have sent things and nothing comes out. We turned it off and on.”', 'Find what is blocking the queue, clear it without losing everyone else’s jobs, and get PRN-2F-01 printing again.'],
  setup(m) {
    desk(m); staff(m);
    m.printers = {
      'PRN-2F-01': { driver: 'HP Universal Printing PCL 6', port: 'IP_10.0.20.31', status: 'Error', jobs: [] },
      'PRN-3F-01': { driver: 'HP Universal Printing PCL 6', port: 'IP_10.0.30.31', status: 'Normal', jobs: [] },
    };
    const J = (id, user, doc, pages, size, status) => ({ id, user, doc, pages, size, status, time: `30/11/2026 09:${String(id * 3 % 60).padStart(2, '0')}` });
    m.printers['PRN-2F-01'].jobs = [J(14, 'mtorres', 'Q4_Sales_Deck_FINAL_v7.pdf', 912, '1.84 GB', 'Error, Printing'), J(15, 'kchen', 'Invoice_2291.pdf', 2, '182 KB', 'Spooling'), J(16, 'dortiz', 'Campaign brief.docx', 6, '1.1 MB', 'Spooling'), J(17, 'pshah', 'AP run 30-11.xlsx', 4, '230 KB', 'Spooling'), J(18, 'tbrooks', 'Contract - Acme.pdf', 12, '2.3 MB', 'Spooling'), J(19, 'rhughes', 'Board pack.pdf', 40, '8.9 MB', 'Spooling'), J(20, 'asmith', 'Flyer A5.pdf', 1, '3.2 MB', 'Spooling')];
    const p2 = m.printers['PRN-2F-01'];
    m.win.services.Spooler.onRestart = mm => {
      // A restart releases jobs marked for deletion; the jammed job itself comes back if it was never deleted.
      p2.jobs = p2.jobs.filter(j => !/Deleting/.test(j.status));
      p2.jobs.forEach(j => { if (j.id === 14) j.status = 'Error, Printing'; });
      p2.status = p2.jobs.some(j => j.id === 14) ? 'Error' : 'Normal';
      mm.flags.spoolerRestarted = true;
    };
    m.reg('Get-Printer', 'list printers: Get-Printer', (c, a) => { const { named, pos } = psArgs(a); const want = String(named.name || pos[0] || '').toUpperCase(); return R(fmtTable(Object.entries(m.printers).filter(([n]) => !want || n === want).map(([n, p]) => ({ Name: n, ComputerName: 'PRINT01', Type: 'Local', DriverName: p.driver, PortName: p.port, PrinterStatus: p.status, JobCount: p.jobs.length })), ['Name', 'PrinterStatus', 'JobCount', 'DriverName', 'PortName'])); });
    m.reg('Get-PrintJob', 'queue: Get-PrintJob -PrinterName PRN-2F-01', (c, a) => { const { named, pos } = psArgs(a); const p = m.printers[String(named.printername || pos[0] || '').toUpperCase()]; if (!p) return psErr('Get-PrintJob', 'The specified printer was not found. Use -PrinterName.'); return R(fmtTable(p.jobs.map(j => ({ Id: j.id, UserName: j.user, DocumentName: j.doc, TotalPages: j.pages, Size: j.size, SubmittedTime: j.time, JobStatus: j.status })), ['Id', 'UserName', 'DocumentName', 'TotalPages', 'Size', 'SubmittedTime', 'JobStatus'])); });
    m.reg('Remove-PrintJob', 'delete one job: Remove-PrintJob -PrinterName PRN-2F-01 -ID 14', (c, a) => { const { named } = psArgs(a); const p = m.printers[String(named.printername || '').toUpperCase()]; if (!p) return psErr('Remove-PrintJob', 'Use -PrinterName and -ID.'); const j = p.jobs.find(x => x.id === +named.id); if (!j) return psErr('Remove-PrintJob', `Job ${named.id} was not found on ${named.printername}.`); if (j.id === 14) { j.status = 'Error, Deleting'; return R('WARNING: The job is marked for deletion but the spooler is still holding it.\n'); } p.jobs = p.jobs.filter(x => x !== j); m.flags.removedOthers = (m.flags.removedOthers || 0) + 1; return R(); });
    m.onTick = mm => { if (m.win.services.Spooler.status === 'Running' && !p2.jobs.some(j => j.id === 14) && p2.jobs.length) { p2.jobs.shift(); m.flags.printed = (m.flags.printed || 0) + 1; } if (!p2.jobs.length) p2.status = 'Normal'; };
  },
  questions: [{ text: 'Who sent the job that jammed the queue?', answers: ['mtorres', 'marco torres', 'marco'] }],
  objectives: [
    { text: 'The 912-page job is gone from the queue', check: m => !m.printers['PRN-2F-01'].jobs.some(j => j.id === 14) },
    { text: 'Everyone else’s jobs were printed, not deleted', check: m => !m.flags.removedOthers && (m.flags.printed || 0) >= 6 },
    { text: 'PRN-2F-01 is back to Normal and the spooler is running', check: m => m.printers['PRN-2F-01'].status === 'Normal' && m.win.services.Spooler.status === 'Running' },
  ],
  hints: [
    '<code>Get-Printer</code> shows which printer is in error, and <code>Get-PrintJob -PrinterName PRN-2F-01</code> shows the queue. The job at the front blocks everything behind it.',
    'Delete only the jammed job: <code>Remove-PrintJob -PrinterName PRN-2F-01 -ID 14</code>.',
    'A job stuck in “Deleting” is held by the Print Spooler service. <code>Restart-Service Spooler</code> releases it. (Restarting before deleting just brings the same job back.)',
    'Then give it a moment: run <code>Get-PrintJob -PrinterName PRN-2F-01</code> a few times and watch the queue drain.',
  ],
  learned: [
    '<b>One bad job blocks the queue.</b> Print queues are first-in, first-out: a corrupt or enormous job at the front stops everything behind it.',
    '<b>Delete the one job, not the queue.</b> Clearing the whole queue makes seven people resend their work and lose track of what printed.',
    '<b>Jobs stuck in “Deleting” live in the spooler.</b> Restarting the Print Spooler releases them; turning the printer off and on does not touch the server queue at all.',
    '<b>Follow up with the sender.</b> A 912-page, 1.8 GB PDF will jam it again. Ask Marco to print a range, or send it to the print room.',
  ],
},
{
  id: 'it-newstarter', track: 'it', no: 'HD-1009', sev: 'P3', level: 'Beginner', minutes: 20,
  title: 'New starter needs an account by 9 a.m.', host: 'HELPDESK-01', from: 'HR · onboarding form',
  summary: 'Create an account for a new marketing coordinator, with the right access and nothing more.',
  ticket: ['<b>Onboarding form</b><br>Name: <b>Linh Nguyen</b><br>Role: Marketing Coordinator · Department: Marketing<br>Manager: Dana Ortiz<br>Start: Monday 1 December<br>Access: “same as Alex Smith”', 'Naming standard: first initial + surname, lower case (Jane Doe → <code>jdoe</code>). Accounts go in <code>OU=Marketing,OU=Staff,DC=corp,DC=example</code>. New accounts must change their password at first sign-in.'],
  setup(m) {
    desk(m); staff(m);
    Object.assign(m.ad.users.asmith, { title: 'Content Marketing Manager', desc: 'Moved from IT support to Marketing, March 2026', manager: 'dortiz' });
    Object.assign(m.ad.users.dortiz, { title: 'Head of Marketing' });
    groups(m, [['Marketing-All', 'Marketing department', ['asmith', 'dortiz']], ['Marketing-Drive-RW', 'Edit access to \\\\files01\\Marketing', ['asmith', 'dortiz']], ['M365-BusinessStandard', 'Microsoft 365 licence group', STAFF.map(x => x[0])]]);
    m.ad.groups['IT-Admins'].members.add('asmith');
    m.ad.groups['IT-Admins'].desc = 'Helpdesk and server administrators (full admin on all PCs)';
  },
  questions: [{ text: 'Which of Alex’s groups should Linh NOT get?', answers: ['it-admins'] }],
  objectives: [
    { text: 'Account lnguyen exists in the Marketing OU with department, title and manager set', check: m => { const u = m.ad.users.lnguyen; return !!u && u.ou.toLowerCase() === 'marketing' && /marketing/i.test(u.dept) && /coordinator/i.test(u.title) && u.manager === 'dortiz'; } },
    { text: 'It is enabled and must change its password at first sign-in', check: m => { const u = m.ad.users.lnguyen; return !!u && u.enabled && u.hasPwd && u.mustChange; } },
    { text: 'Linh has Alex’s marketing, VPN and licence groups', check: m => ['Marketing-All', 'Marketing-Drive-RW', 'VPN-Users', 'M365-BusinessStandard'].every(g => m.ad.groups[g].members.has('lnguyen')) },
    { text: 'Linh has no admin rights', check: m => !!m.ad.users.lnguyen && !m.ad.groups['IT-Admins'].members.has('lnguyen') },
  ],
  hints: [
    'Look at the template first: <code>Get-ADPrincipalGroupMembership asmith</code> and <code>Get-ADUser asmith -Properties Description,Title</code>. Does every group make sense for a coordinator?',
    'Create the account: <code>New-ADUser -Name "Linh Nguyen" -GivenName Linh -Surname Nguyen -SamAccountName lnguyen -Path "OU=Marketing,OU=Staff,DC=corp,DC=example" -Department Marketing -Title "Marketing Coordinator" -Manager dortiz</code>',
    'Give it a temporary password, force a change and enable it: <code>Set-ADAccountPassword lnguyen -Reset -NewPassword (ConvertTo-SecureString "Welcome-2026-Linh!" -AsPlainText -Force)</code>, <code>Set-ADUser lnguyen -ChangePasswordAtLogon $true</code>, <code>Enable-ADAccount lnguyen</code>.',
    'Add the groups that fit the role, leaving out IT-Admins: <code>Add-ADPrincipalGroupMembership lnguyen -MemberOf Marketing-All,Marketing-Drive-RW,VPN-Users,M365-BusinessStandard</code>.',
  ],
  learned: [
    '<b>“Same as X” copies X’s history too.</b> Alex moved from IT to Marketing and kept admin rights. Copying blindly would have given a new coordinator admin on every PC.',
    '<b>Access by role, not by person.</b> Role groups (Marketing-All, Marketing-Drive-RW) make onboarding a checklist and offboarding a single removal.',
    '<b>Naming standards matter.</b> Predictable usernames and the right OU mean group policies, scripts and audits all just work.',
    '<b>Follow up:</b> raise a ticket to remove IT-Admins from Alex too. Privilege creep is how ordinary accounts become dangerous.',
  ],
},
{
  id: 'it-share', track: 'it', no: 'HD-1013', sev: 'P3', level: 'Intermediate', minutes: 15,
  title: 'Access to the Finance share', host: 'HELPDESK-01', from: 'Taylor Brooks · Sales · portal',
  summary: 'Sales needs to read the Finance reports folder. Approved: read-only.',
  ticket: ['“I need to open the quarterly reports on <code>\\\\files01\\Finance</code>. I get ‘Access denied’.” — Taylor Brooks, Sales', '<b>Approval</b> from Rob Hughes (Finance manager): <i>“Yes, read-only is fine. Taylor must not be able to change anything.”</i> Grant exactly that, the way the share is designed to be managed.'],
  setup(m) {
    desk(m); staff(m);
    groups(m, [['Finance-RW', 'Modify access to \\\\files01\\Finance', ['pshah', 'kchen', 'rhughes']], ['Finance-RO', 'Read-only access to \\\\files01\\Finance', ['dkim']], ['Sales-All', 'Sales department', ['mtorres', 'tbrooks', 'dkim']]]);
    m.shareAcl = ['CORP\\Domain Admins:(OI)(CI)(F)', 'CORP\\Finance-RW:(OI)(CI)(M)', 'CORP\\Finance-RO:(OI)(CI)(RX)', 'NT AUTHORITY\\SYSTEM:(OI)(CI)(F)'];
    m.reg('Get-SmbShare', 'shares on the file server: Get-SmbShare -CimSession files01', () => R(fmtTable([{ Name: 'Finance', ScopeName: '*', Path: 'D:\\Shares\\Finance', Description: 'Finance team' }, { Name: 'Marketing', ScopeName: '*', Path: 'D:\\Shares\\Marketing', Description: 'Marketing team' }, { Name: 'Sales', ScopeName: '*', Path: 'D:\\Shares\\Sales', Description: 'Sales team' }], ['Name', 'ScopeName', 'Path', 'Description'])));
    m.reg('Get-SmbShareAccess', 'share permissions: Get-SmbShareAccess -Name Finance -CimSession files01', (c, a) => { const { named, pos } = psArgs(a); if (!/^finance$/i.test(named.name || pos[0] || '')) return psErr('Get-SmbShareAccess', 'Use -Name Finance.'); return R(fmtTable([{ Name: 'Finance', AccountName: 'Everyone', AccessControlType: 'Allow', AccessRight: 'Full' }], ['Name', 'AccountName', 'AccessControlType', 'AccessRight'])); });
    m.reg('icacls', 'folder (NTFS) permissions: icacls \\\\files01\\Finance', (c, a) => {
      const path = a[0] || ''; if (!/finance/i.test(path)) return R('', `${path}: The system cannot find the file specified.\nSuccessfully processed 0 files; Failed processing 1 files`, 1);
      const gi = a.findIndex(x => /^\/grant/i.test(x)), ri = a.findIndex(x => /^\/remove/i.test(x));
      if (gi > 0) { const ent = a[gi + 1] || ''; m.shareAcl.push(ent.replace(/^(?!CORP\\)/i, 'CORP\\')); m.flags.directAce = /tbrooks/i.test(ent) || m.flags.directAce; return R('processed file: \\\\files01\\Finance\nSuccessfully processed 1 files; Failed processing 0 files\n'); }
      if (ri > 0) { const who = (a[ri + 1] || '').toLowerCase(); m.shareAcl = m.shareAcl.filter(e => !e.toLowerCase().startsWith(who.includes('\\') ? who : 'corp\\' + who)); if (/tbrooks/i.test(who)) m.flags.directAce = false; return R('processed file: \\\\files01\\Finance\nSuccessfully processed 1 files; Failed processing 0 files\n'); }
      return R(`\\\\files01\\Finance ${m.shareAcl.join('\n                  ')}\n\nSuccessfully processed 1 files; Failed processing 0 files\n`);
    });
  },
  questions: [
    { text: 'Which group grants read-only access to the Finance folder?', answers: ['finance-ro', 'corp\\finance-ro'] },
    { text: 'What must Taylor do before the new access works?', answers: ['log off', 'logoff', 'sign out', 'log out', 'logout', 'sign out and back in', 'log off and on', 'restart', 'reboot', 'sign off'] },
  ],
  objectives: [
    { text: 'Taylor is in the read-only group', check: m => m.ad.groups['Finance-RO'].members.has('tbrooks') },
    { text: 'Taylor cannot change Finance files', check: m => !m.ad.groups['Finance-RW'].members.has('tbrooks') && !m.shareAcl.some(e => /tbrooks/i.test(e) && /\((M|F|W)\)|\(OI\)\(CI\)\((M|F)\)/.test(e)) },
    { text: 'Access is granted through groups, not by adding Taylor to the folder directly', check: m => !m.shareAcl.some(e => /tbrooks/i.test(e)) },
  ],
  hints: [
    'Two layers decide access: the share permissions (<code>Get-SmbShareAccess -Name Finance</code>) and the folder’s NTFS permissions (<code>icacls \\\\files01\\Finance</code>). The stricter one wins.',
    'The NTFS list shows two Finance groups. <b>(M)</b> means modify; <b>(RX)</b> means read and execute.',
    '<code>Add-ADGroupMember Finance-RO -Members tbrooks</code>. Check with <code>Get-ADGroupMember Finance-RO</code>.',
    'Group membership is read when you sign in, as part of the Kerberos ticket. Taylor needs to sign out and back in (or lock and unlock is not enough).',
  ],
  learned: [
    '<b>Share plus NTFS.</b> A share often says “Everyone: Full” and lets NTFS do the real work. Effective access is the more restrictive of the two.',
    '<b>Grant through groups.</b> Adding a person straight onto a folder works today and becomes an unexplained permission in two years. Groups document <i>why</i> someone has access.',
    '<b>Read the approval literally.</b> “Read-only” means the RO group, even when RW would also “make it work”.',
    '<b>Tokens refresh at sign-in.</b> New groups do not apply until the user signs out and back in. Saying so saves a second ticket.',
  ],
},
{
  id: 'it-mailbox', track: 'it', no: 'HD-1017', sev: 'P2', level: 'Intermediate', minutes: 20,
  title: 'Mailbox full: cannot send', host: 'HELPDESK-01', from: 'Dae Kim · Sales · email from phone',
  summary: 'A salesperson can’t send email: the mailbox is at its 50 GB limit.',
  ticket: ['“Outlook says my mailbox is full and I can’t send anything. I have a client proposal due today!” — Dae Kim, Sales', 'The licence allows <b>50 GB</b> per mailbox and an unlimited archive. Get Dae sending again today, in a way that does not just happen again next month. Do not delete the user’s mail.'],
  setup(m) {
    desk(m); staff(m);
    m.mbx = { dkim: { quota: 50, archive: false, policy: 'Default MRM Policy', folders: [{ name: 'Inbox', items: 48211, gb: 11.2, oldGb: 6.1 }, { name: 'Sent Items', items: 31455, gb: 29.8, oldGb: 22.4 }, { name: 'Deleted Items', items: 9120, gb: 6.3, oldGb: 0 }, { name: 'Clients', items: 7740, gb: 2.1, oldGb: 1.2 }, { name: 'Calendar', items: 3311, gb: 0.4, oldGb: 0 }], archiveGb: 0 } };
    const mb = () => m.mbx.dkim, size = () => +mb().folders.reduce((t, f) => t + f.gb, 0).toFixed(1);
    m.mbxSize = size;
    const status = () => size() >= 49.0 ? 'ProhibitSend' : size() >= 45 ? 'IssueWarning' : 'BelowLimit';
    const need = (c, a) => { const { named, pos } = psArgs(a); const s = sam(named.identity || pos[0]); return m.mbx[s] ? s : null; };
    m.reg('Get-Mailbox', 'mailbox settings: Get-Mailbox dkim', (c, a) => { if (!need(c, a)) return psErr('Get-Mailbox', 'The operation couldn\'t be performed because the mailbox couldn\'t be found.'); return R(fmtList([{ DisplayName: 'Dae Kim', PrimarySmtpAddress: 'dkim@corp.example', MailboxPlan: 'BusinessStandard (50 GB)', ArchiveStatus: mb().archive ? 'Active' : 'None', RetentionPolicy: mb().policy, IssueWarningQuota: '45 GB', ProhibitSendQuota: '49 GB', ProhibitSendReceiveQuota: '50 GB' }])); });
    m.reg('Get-MailboxStatistics', 'size and status: Get-MailboxStatistics dkim', (c, a) => { const { named } = psArgs(a); if (!need(c, a)) return psErr('Get-MailboxStatistics', 'Mailbox not found.'); if (named.archive) return R(mb().archive ? fmtList([{ DisplayName: 'Online Archive - Dae Kim', TotalItemSize: mb().archiveGb.toFixed(1) + ' GB' }]) : '', mb().archive ? '' : 'Get-MailboxStatistics : The archive mailbox does not exist.'); return R(fmtList([{ DisplayName: 'Dae Kim', ItemCount: mb().folders.reduce((t, f) => t + f.items, 0), TotalItemSize: size() + ' GB', StorageLimitStatus: status() }])); });
    m.reg('Get-MailboxFolderStatistics', 'size per folder: Get-MailboxFolderStatistics dkim', (c, a) => { if (!need(c, a)) return psErr('Get-MailboxFolderStatistics', 'Mailbox not found.'); return R(fmtTable(mb().folders.map(f => ({ Name: f.name, ItemsInFolder: f.items, FolderSize: f.gb.toFixed(1) + ' GB', OlderThan2Years: f.oldGb.toFixed(1) + ' GB' })), ['Name', 'ItemsInFolder', 'FolderSize', 'OlderThan2Years'])); });
    m.reg('Get-RetentionPolicy', 'retention policies: Get-RetentionPolicy', () => R(fmtList([{ Name: 'Default MRM Policy', RetentionPolicyTagLinks: '{Default 2 year move to archive, Recoverable Items 14 days move to archive, Junk Email 30 days delete}' }, { Name: 'Legal Hold - Keep All', RetentionPolicyTagLinks: '{Never delete}' }])));
    m.reg('Enable-Mailbox', 'turn on the online archive: Enable-Mailbox dkim -Archive', (c, a) => { const { named } = psArgs(a); if (!need(c, a)) return psErr('Enable-Mailbox', 'Mailbox not found.'); if (!named.archive) return psErr('Enable-Mailbox', 'This mailbox already exists. Did you mean -Archive?'); mb().archive = true; return R(fmtList([{ Name: 'dkim', ArchiveStatus: 'Active', ArchiveQuota: '1.5 TB (auto-expanding)' }])); });
    m.reg('Set-Mailbox', 'change quota or policy: Set-Mailbox dkim -RetentionPolicy "…"', (c, a) => { const { named } = psArgs(a); if (!need(c, a)) return psErr('Set-Mailbox', 'Mailbox not found.'); if (named.prohibitsendquota || named.prohibitsendreceivequota) return psErr('Set-Mailbox', 'The value of ProhibitSendReceiveQuota can\'t exceed the mailbox plan maximum of 50 GB.'); if (named.retentionpolicy) mb().policy = named.retentionpolicy; return R(); });
    m.reg('Start-ManagedFolderAssistant', 'apply retention now: Start-ManagedFolderAssistant dkim', (c, a) => { if (!need(c, a)) return psErr('Start-ManagedFolderAssistant', 'Mailbox not found.'); if (mb().archive && /Default MRM/i.test(mb().policy)) { for (const f of mb().folders) { mb().archiveGb += f.oldGb; f.gb = +(f.gb - f.oldGb).toFixed(1); f.items = Math.round(f.items * (1 - f.oldGb / Math.max(f.gb + f.oldGb, 0.1))); f.oldGb = 0; } m.flags.mfa = true; } return R(); });
    m.reg('Remove-MailboxFolderContent', 'not allowed in this ticket', () => psErr('Remove-MailboxFolderContent', 'Blocked: the ticket says not to delete the user\'s mail.'));
  },
  questions: [{ text: 'Which folder is using the most space?', answers: ['sent items', 'sent'] }],
  objectives: [
    { text: 'Dae has an online archive', check: m => m.mbx.dkim.archive },
    { text: 'Old mail moved to the archive by the retention policy, nothing deleted', check: m => !!m.flags.mfa && m.mbx.dkim.archiveGb > 25 },
    { text: 'The mailbox is under the 45 GB warning level, so Dae can send', check: m => m.mbxSize() < 45 },
  ],
  hints: [
    '<code>Get-MailboxStatistics dkim</code> shows the size and why sending is blocked. <code>Get-MailboxFolderStatistics dkim</code> shows where the space went.',
    'The quota can’t go above the licence (try it). The archive can: <code>Enable-Mailbox dkim -Archive</code>.',
    'The <i>Default MRM Policy</i> already moves mail older than two years to the archive (<code>Get-RetentionPolicy</code>), but it runs on its own schedule. Run it now: <code>Start-ManagedFolderAssistant dkim</code>.',
    'Check again with <code>Get-MailboxStatistics dkim</code>. StorageLimitStatus should read BelowLimit.',
  ],
  learned: [
    '<b>Find where the space went.</b> Most of Dae’s mailbox was years of Sent Items with attachments, not the inbox.',
    '<b>Archive, don’t delete.</b> An online archive keeps everything searchable in Outlook while freeing the primary mailbox. It is part of most business licences.',
    '<b>Policies do the housekeeping.</b> The retention policy keeps moving old mail every week, so this ticket does not come back next month.',
    '<b>Quotas have a ceiling.</b> A licence maximum can’t be raised with a command; that is a licensing decision, not a helpdesk one.',
  ],
},
{
  id: 'it-bitlocker', track: 'it', no: 'HD-1022', sev: 'P2', level: 'Intermediate', minutes: 20,
  title: 'BitLocker recovery screen', host: 'HELPDESK-01', from: 'Inbound phone call',
  summary: 'A caller’s laptop asks for a BitLocker recovery key after a BIOS update.',
  ticket: ['A caller says: “This is Jordan Morales from Engineering. My laptop, <b>LT-0412</b>, shows a blue BitLocker recovery screen after last night’s BIOS update. Key ID starts with <b>4F2A1C3E</b>. Can you read me the key?” The call came from <b>+1 555 0188</b>.', 'Policy: verify the caller before giving out a recovery key, read out only the key that matches the Key ID, and rotate the key afterwards because it has been disclosed.'],
  setup(m) {
    desk(m); staff(m);
    Object.assign(m.ad.users.jmorales, { title: 'Firmware Engineer', mobile: '+1 555 0142', manager: 'dortiz' });
    m.ad.computers = { 'LT-0412': { owner: 'jmorales', os: 'Windows 11 Enterprise 24H2', lastLogon: '2026-11-29 18:02' }, 'LT-0388': { owner: 'tbrooks', os: 'Windows 11 Enterprise 24H2', lastLogon: '2026-11-30 08:15' } };
    m.keys = { 'LT-0412': [{ id: '9B7E04D2-6C1A-4E7F-A0B3-2D5E8C1F7A90', date: '2025-02-11 14:22', pwd: '602184-117392-450813-298364-071159-337623-519002-641938' }, { id: '4F2A1C3E-8B5D-4A9F-B7E2-1C6D0E3F9A21', date: '2026-06-03 09:41', pwd: '214753-603217-118866-492801-735504-090112-388259-617324' }], 'LT-0388': [{ id: '4F2A9D10-1E2B-4C3D-9F8E-7A6B5C4D3E2F', date: '2026-05-20 11:03', pwd: '501927-284466-733018-120985-668241-947305-052271-386614' }] };
    m.reg('Get-BitLockerRecoveryKey', 'helpdesk module: Get-BitLockerRecoveryKey -ComputerName LT-0412', (c, a) => { const { named, pos } = psArgs(a); const pc = String(named.computername || pos[0] || '').toUpperCase(); const ks = m.keys[pc]; if (!ks) return psErr('Get-BitLockerRecoveryKey', `No recovery information stored in the directory for '${pc}'.`); m.flags.viewedKeys = true; return R(fmtList(ks.map(k => ({ ComputerName: pc, KeyId: k.id, Created: k.date, RecoveryPassword: k.pwd })))); });
    m.reg('Invoke-CallBack', 'call a user back on their directory number: Invoke-CallBack jordan.m…', (c, a) => { const { named, pos } = psArgs(a); const u = m.userOf(named.identity || pos[0] || ''); if (!u) return psErr('Invoke-CallBack', 'User not found.'); if (!u.mobile) return psErr('Invoke-CallBack', 'No phone number on record.'); if (u.sam !== 'jmorales') return R(`Calling ${u.name} on ${u.mobile} … they did not call the helpdesk today.\n`); m.flags.verified = true; return R(`Calling Jordan Morales on ${u.mobile} (directory number) …\nJordan answers: “Yes, that was me calling from the lab phone. I’m in front of LT-0412 now.\nThe Key ID on screen is 4F2A1C3E-8B5D-4A9F-B7E2-1C6D0E3F9A21.”\n`); });
    m.reg('Invoke-BitLockerKeyRotation', 'helpdesk module: issue a new recovery password: Invoke-BitLockerKeyRotation -ComputerName LT-0412', (c, a) => { const { named, pos } = psArgs(a); const pc = String(named.computername || pos[0] || '').toUpperCase(); if (!m.keys[pc]) return psErr('Invoke-BitLockerKeyRotation', `Unknown device '${pc}'.`); if (!m.flags.keyGiven) return R('WARNING: The device is still at the recovery screen. Give the user the key first; rotation runs once Windows is back up.\n'); m.flags.rotated = pc; return R(`Rotation requested for ${pc}. A new recovery password was generated and backed up; the disclosed one is no longer valid.\n`); });
  },
  questions: [{ text: 'Read out the correct recovery password (submit all 48 digits)', answers: ['214753-603217-118866-492801-735504-090112-388259-617324'], wrong: { '602184-117392-450813-298364-071159-337623-519002-641938': 'That is LT-0412’s older key (ID 9B7E…). It does not match the Key ID on Jordan’s screen.', '501927-284466-733018-120985-668241-947305-052271-386614': 'That key belongs to LT-0388, a different laptop. Its ID also starts with 4F2A, which is why the full ID matters.' }, before: m => m.flags.verified ? null : 'Hold on: you have not verified the caller yet. The call came from a number that is not in the directory.', onCorrect: m => { m.flags.keyGiven = true; } }],
  objectives: [
    { text: 'You verified the caller by calling back on the number in the directory', check: m => !!m.flags.verified },
    { text: 'The disclosed key was rotated once the laptop was unlocked', check: m => m.flags.rotated === 'LT-0412' },
  ],
  hints: [
    'Check who is on record: <code>Get-ADUser jmorales -Properties MobilePhone,Title</code>. Is +1 555 0188 their number?',
    'Do not trust the inbound number. Call back on the directory number: <code>Invoke-CallBack jmorales</code>. Ask them to read the full Key ID.',
    '<code>Get-BitLockerRecoveryKey -ComputerName LT-0412</code> lists every key stored for that laptop. Match the full Key ID, not just the first characters, then <code>submit</code> the recovery password.',
    'A key read over the phone is no longer secret: <code>Invoke-BitLockerKeyRotation -ComputerName LT-0412</code>.',
  ],
  learned: [
    '<b>Verify before you disclose.</b> A recovery key unlocks every file on the disk. Calling back on a known number defeats the most common social-engineering trick: “I’m calling from another phone”.',
    '<b>Match the full Key ID.</b> Devices collect several keys over time (reimages, TPM resets), and IDs from different laptops can share a prefix.',
    '<b>Rotate after disclosure.</b> Once a key has been spoken aloud, treat it as known. Modern management tools rotate it automatically after use.',
    '<b>Why it happened:</b> firmware updates change TPM measurements. Suspending BitLocker for one reboot before a BIOS update avoids the recovery screen entirely.',
  ],
},
];
OpsCases.CASES.push(...IT);
window.OpsDesk = { desk, psArgs, staff, person, groups, fmtList, fmtTable, psErr, sam, truthy, secret, complex };
})();
