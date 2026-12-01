// Ops Knight drills for the IT Support, Sysadmin and Security tracks.
(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const f = n => Math.round(n * 100) / 100;

// ═══════════════════════════════════════ IT · name that connector
const CONNECTORS = [
  { name: 'RJ45 (Ethernet)', shapes: [{ t: 'rj45', x: 0, y: 0, n: 1 }], note: 'Eight contacts and a latch notch: network cables, and PoE for phones and access points.' },
  { name: 'RJ11 (phone line)', shapes: [{ t: 'rj11', x: 0, y: 0 }], note: 'Narrower than RJ45, with four contacts: analogue phone lines and fax.' },
  { name: 'USB-A', shapes: [{ t: 'usb', x: 0, y: 0, blue: true }], note: 'The classic rectangle. A blue tongue means USB 3 (5 Gbps or more).' },
  { name: 'USB-C', shapes: [{ t: 'usbc', x: 0, y: 0 }], note: 'Small, oval and reversible. It may carry data, video, charging or Thunderbolt, depending on the port.' },
  { name: 'HDMI', shapes: [{ t: 'hdmi', x: 0, y: 0 }], note: 'Wide with both lower corners cut: TVs, projectors and single monitors.' },
  { name: 'DisplayPort', shapes: [{ t: 'dp', x: 0, y: 0 }], note: 'Only one corner cut. Common on docks and business monitors; supports daisy-chaining.' },
  { name: 'VGA (DE-15)', shapes: [{ t: 'dsub', x: 0, y: 0, pins: 15 }], note: 'Fifteen pins in three rows: old analogue video, still on servers and projectors.' },
  { name: 'Serial (DE-9)', shapes: [{ t: 'dsub', x: 0, y: 0, pins: 9 }], note: 'Nine pins in two rows: console access to servers and network gear.' },
  { name: 'USB-B', shapes: [{ t: 'usbb', x: 0, y: 0 }], note: 'Square with the top corners bevelled: printers and some audio interfaces.' },
  { name: '3.5 mm audio jack', shapes: [{ t: 'audio', x: 0, y: 0 }], note: 'Round headset socket. Four-ring (TRRS) plugs carry the microphone too.' },
  { name: 'DC barrel jack', shapes: [{ t: 'dc', x: 0, y: 0 }], note: 'Round socket with a centre pin: power from an external adapter.' },
  { name: 'SFP cage', shapes: [{ t: 'sfp', x: 0, y: 0, n: 1, names: [''] }], note: 'An empty metal slot for a pluggable fibre or copper module.' },
  { name: 'C13 power socket', shapes: [{ t: 'outlet', x: 0, y: 0, n: 1 }], note: 'The rack-power socket on PDUs and UPSs; your server’s power cable ends in a C14 plug that fits it.' },
];
function mountConnectors(root) {
  let order = [], i = 0, score = 0, picked = null;
  const start = () => { order = shuffle(CONNECTORS).slice(0, 10); i = 0; score = 0; picked = null; render(); };
  const render = () => {
    if (i >= order.length) { root.innerHTML = `<p class="drill-big">${score} of ${order.length}</p><p>${score === order.length ? 'Every connector, first time.' : 'Run it again: the order changes every time.'}</p><button type="button" class="btn" data-a="again">Play again</button>`; return; }
    const c = order[i], v = NetLab.drawShapes(c.shapes), b = v.bounds, p = 3;
    const opts = shuffle([c, ...shuffle(CONNECTORS.filter(x => x !== c)).slice(0, 3)]);
    root.innerHTML = `<p class="kick">Connector ${i + 1} of ${order.length} · score ${score}</p>
      <div class="conn-art"><svg viewBox="${f(b.x - p)} ${f(b.y - p)} ${f(b.w + p * 2)} ${f(b.h + p * 2)}" role="img" aria-label="A connector to identify">${v.svg.replace(/<g class="hits">[\s\S]*<\/g>$/, '')}</svg></div>
      <div class="opts">${opts.map(o => `<button type="button" class="opt${picked ? (o === c ? ' right' : o.name === picked ? ' wrong' : '') : ''}" data-o="${esc(o.name)}"${picked ? ' disabled' : ''}>${esc(o.name)}</button>`).join('')}</div>
      ${picked ? `<p class="drill-note ${picked === c.name ? 'good' : 'bad'}"><b>${picked === c.name ? 'Right.' : `That’s a ${esc(c.name)}.`}</b> ${esc(c.note)}</p><button type="button" class="btn" data-a="next">${i + 1 < order.length ? 'Next connector' : 'See your score'}</button>` : ''}`;
  };
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.o && !picked) { picked = b.dataset.o; if (picked === order[i].name) score++; render(); }
    if (b.dataset.a === 'next') { i++; picked = null; render(); }
    if (b.dataset.a === 'again') start();
  });
  start();
}

// ═══════════════════════════════════════ SYSADMIN · chmod trainer
const MODES = [0o644, 0o640, 0o600, 0o755, 0o750, 0o700, 0o775, 0o664, 0o444, 0o711, 0o770, 0o660, 0o400, 0o751];
const sym = m => [6, 3, 0].map(s => ((m >> s) & 4 ? 'r' : '-') + ((m >> s) & 2 ? 'w' : '-') + ((m >> s) & 1 ? 'x' : '-')).join('');
const MEANING = { 0o644: 'a normal file: owner edits, everyone reads', 0o640: 'config with secrets: owner edits, group reads, others nothing', 0o600: 'private keys and password files', 0o755: 'programs and public directories', 0o750: 'a directory for one team', 0o700: 'a private directory such as ~/.ssh', 0o775: 'a shared team directory', 0o664: 'a file a team edits together', 0o444: 'read-only for everyone', 0o711: 'a home directory others can pass through but not list', 0o770: 'a team directory hidden from others', 0o660: 'a team file hidden from others', 0o400: 'read-only, owner only (some SSH keys)', 0o751: 'a directory others can enter by exact path only' };
function mountChmod(root) {
  let rounds = [], i = 0, score = 0, answered = null;
  const start = () => { rounds = shuffle(MODES).slice(0, 8).map((m, k) => ({ m, dir: k % 2 ? 'oct' : 'sym' })); i = 0; score = 0; answered = null; render(); };
  const render = () => {
    if (i >= rounds.length) { root.innerHTML = `<p class="drill-big">${score} of ${rounds.length}</p><p>${score === rounds.length ? 'Fluent in octal.' : 'r = 4, w = 2, x = 1, added up for owner, group and others.'}</p><button type="button" class="btn" data-a="again">Again</button>`; return; }
    const r = rounds[i], oct = r.m.toString(8);
    const prompt = r.dir === 'sym' ? `What is <code class="big">${sym(r.m)}</code> in octal?` : `Write <code class="big">${oct}</code> as rwx letters (9 characters).`;
    root.innerHTML = `<p class="kick">Round ${i + 1} of ${rounds.length} · score ${score}</p><p class="drill-q">${prompt}</p>
      <form class="drill-form" id="chmod-form"><label class="vh" for="chmod-in">Your answer</label><input id="chmod-in" autocomplete="off" spellcheck="false" ${answered ? 'disabled' : ''} placeholder="${r.dir === 'sym' ? 'e.g. 750' : 'e.g. rwxr-x---'}"><button type="submit" class="btn" ${answered ? 'disabled' : ''}>Check</button></form>
      ${answered ? `<p class="drill-note ${answered === 'ok' ? 'good' : 'bad'}"><b>${answered === 'ok' ? 'Right.' : 'Not quite.'}</b> ${sym(r.m)} = ${oct}: ${MEANING[r.m]}. <span class="mono">${[6, 3, 0].map((s, k) => `${['owner', 'group', 'others'][k]} ${(r.m >> s) & 7}`).join(' · ')}</span></p><button type="button" class="btn" data-a="next">${i + 1 < rounds.length ? 'Next' : 'See your score'}</button>` : ''}`;
    $('#chmod-form', root).addEventListener('submit', e => {
      e.preventDefault(); const v = $('#chmod-in', root).value.trim().replace(/^-/, '');
      const ok = r.dir === 'sym' ? v.replace(/^0+(?=\d{3})/, '') === oct : v === sym(r.m);
      answered = ok ? 'ok' : 'no'; if (ok) score++; render();
    });
    if (!answered) $('#chmod-in', root).focus({ preventScroll: true });
  };
  root.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'next') { i++; answered = null; render(); } if (b.dataset.a === 'again') start(); });
  start();
}

// ═══════════════════════════════════════ SECURITY · spot the phish
const MAILS = [
  { from: 'IT Service Desk <it-support@corp.example>', subj: 'Planned maintenance Saturday 22:00–23:00', link: 'https://status.corp.example/maint/1182', phish: false, why: 'Your own domain, no request for credentials, a link to your own status page.' },
  { from: 'Microsoft 365 <no-reply@rnicrosoft-support.com>', subj: 'Password expires today: keep your current password', link: 'https://login.microsoftonline.com.keep-pass.example/', phish: true, why: '“rn” posing as “m”, urgency, and a link whose real domain is keep-pass.example.' },
  { from: 'DocuSign via Acme Legal <dse@docusign.net>', subj: 'Please sign: Acme services renewal 2027', link: 'https://www.docusign.net/Signing/?ti=8f2e…', phish: false, why: 'A real e-signature domain, an expected contract, and the link stays on docusign.net. When unsure, confirm with Acme by phone.' },
  { from: 'CEO Dana Ortiz <dana.ortiz.ceo@freemail.example>', subj: 'Quick favour, are you at your desk?', link: '(no link)', phish: true, why: 'An executive’s name on a personal free-mail address, a vague urgent request: the opening of gift-card and payment-diversion fraud.' },
  { from: 'Payroll <payroll@corp.example>', subj: 'Your November payslip is available', link: 'https://hr.corp.example/payslips', phish: false, why: 'Internal sender, expected timing, link to the internal HR system you already use.' },
  { from: 'Accounts <accounts@acme-supplies.example>', subj: 'URGENT: our bank details have changed, update before paying', link: '(attachment: new_bank_details.pdf.html)', phish: true, why: 'Changed bank details plus urgency is invoice fraud; and “.pdf.html” is a web page, not a PDF. Verify by calling a number you already have.' },
  { from: 'GitHub <noreply@github.com>', subj: '[corp/shop] A new SSH key was added to your account', link: 'https://github.com/settings/keys', phish: false, why: 'Real domain and a real security notice. If you did not add the key, act on it, but go to github.com yourself rather than through the email.' },
  { from: 'DHL Express <delivery@dhl-parcel-redelivery.example>', subj: 'Your parcel is held: pay £1.99 customs fee', link: 'https://dhl-parcel-redelivery.example/pay', phish: true, why: 'A lookalike delivery domain asking for a small payment: it is after your card details.' },
  { from: 'Zoom <no-reply@zoom.us>', subj: 'Dana Ortiz has invited you to a meeting', link: 'https://corp-example.zoom.us/j/8812299', phish: false, why: 'Zoom’s real domain with your company’s Zoom subdomain, and an expected kind of invitation.' },
  { from: 'SharePoint <sharepoint@corp-example.sharepointonline.example>', subj: 'Kim shared “Q4 Bonus Plan.xlsx” with you', link: 'https://corp-example.sharepointonline.example/login', phish: true, why: 'Looks like SharePoint, but the real domain is sharepointonline.example, and it leads to a login page. Tempting file names are the bait.' },
];
function mountPhish(root) {
  let order = [], i = 0, score = 0, pick = null;
  const start = () => { order = shuffle(MAILS); i = 0; score = 0; pick = null; render(); };
  const render = () => {
    if (i >= order.length) { root.innerHTML = `<p class="drill-big">${score} of ${order.length}</p><p>${score === order.length ? 'Not one got past you.' : 'Check the real domain, the request, and the pressure.'}</p><button type="button" class="btn" data-a="again">Again</button>`; return; }
    const m = order[i];
    root.innerHTML = `<p class="kick">Email ${i + 1} of ${order.length} · score ${score}</p>
      <div class="mail"><p><span>From</span><b>${esc(m.from)}</b></p><p><span>Subject</span>${esc(m.subj)}</p><p><span>Link</span><code>${esc(m.link)}</code></p></div>
      <div class="opts two"><button type="button" class="opt${pick ? (!m.phish ? ' right' : pick === 'legit' ? ' wrong' : '') : ''}" data-p="legit"${pick ? ' disabled' : ''}>Looks legitimate</button><button type="button" class="opt${pick ? (m.phish ? ' right' : pick === 'phish' ? ' wrong' : '') : ''}" data-p="phish"${pick ? ' disabled' : ''}>Phishing or fraud</button></div>
      ${pick ? `<p class="drill-note ${(pick === 'phish') === m.phish ? 'good' : 'bad'}"><b>${(pick === 'phish') === m.phish ? 'Right.' : 'Not this time.'}</b> ${esc(m.why)}</p><button type="button" class="btn" data-a="next">${i + 1 < order.length ? 'Next email' : 'See your score'}</button>` : ''}`;
  };
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.p && !pick) { pick = b.dataset.p; if ((pick === 'phish') === order[i].phish) score++; render(); }
    if (b.dataset.a === 'next') { i++; pick = null; render(); }
    if (b.dataset.a === 'again') start();
  });
  start();
}

const DRILLS = {
  it: { kick: 'Recognition · a couple of minutes', title: 'Name that connector', text: 'Ten connectors drawn from the hardware on this site. Pick the right name; each answer explains where you will meet it.', mount: mountConnectors },
  sys: { kick: 'Arithmetic · a couple of minutes', title: 'chmod trainer', text: 'Turn permission letters into octal and back, the way you read them in ls -l and write them with chmod.', mount: mountChmod },
  sec: { kick: 'Judgement · a few minutes', title: 'Spot the phish', text: 'Ten emails, sender, subject and link. Decide which ones are safe, and see what gives the others away.', mount: mountPhish },
};
let current = null;
window.OpsDrills = {
  mount(track, el) {
    const d = DRILLS[track]; if (!d) return;
    if (current === track && el.childElementCount) return;
    current = track;
    el.innerHTML = `<p class="kick">${d.kick}</p><h3>${d.title}</h3><p>${d.text}</p><div class="drill-body"></div>`;
    d.mount($('.drill-body', el));
  },
};
})();
