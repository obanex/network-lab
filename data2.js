// Ops Knight hardware for the IT Support, Sysadmin and Security tracks, plus per-track comparison columns
// and reference tables. Devices use the same drawing primitives as the network catalogue in data.js.
DEVICES.forEach(d => { d.track ||= 'net'; });

const TRACK_COMPARE = {
  net: { cols: [['layer', 'OSI layer'], ['ports', 'Ports'], ['speed', 'Fastest link'], ['poe', 'PoE'], ['config', 'Configured with'], ['price', 'Typical price']], note: 'Prices are typical US street prices and vary by brand and seller. Layer 1 is the cable and signal, 2 is Ethernet frames and MAC addresses, 3 is IP and routing, 4–7 cover ports, sessions and applications.' },
  it: { cols: [['role', 'What it does'], ['ports', 'Key ports'], ['power', 'Powered by'], ['tickets', 'Most common tickets'], ['price', 'Typical price']], note: 'Prices are typical US street prices for business models.' },
  sys: { cols: [['space', 'Rack space'], ['ports', 'Key ports'], ['power', 'Power'], ['manage', 'Managed with'], ['price', 'Typical price']], note: 'Prices are typical US street prices; servers and NAS units are priced without disks.' },
  sec: { cols: [['protects', 'Protects against'], ['iface', 'Interface'], ['power', 'Powered by'], ['manage', 'Managed with'], ['price', 'Typical price']], note: 'Prices are typical US street prices; HSMs vary hugely with certification level and licences.' },
};
const REF_TABLES = {
  it: { title: 'Connectors you will meet at a desk', cols: ['Connector', 'Carries', 'Typical maximum', 'Watch out for'], rows: [
    ['USB-C / Thunderbolt 4', 'Data, video and power, all in one cable', '40 Gbps, up to 100 W charging (240 W with newer cables)', 'Same plug, very different abilities: check the logo and the cable'],
    ['HDMI 2.1', 'Video and audio', '48 Gbps, 4K at 120 Hz', 'Older cables silently cap resolution'],
    ['DisplayPort 1.4', 'Video, plus daisy-chaining monitors (MST)', '32.4 Gbps, 4K at 120 Hz', 'Some docks only drive two screens over DP'],
    ['USB-A (3.2 Gen 1)', 'Data, low power', '5 Gbps, 4.5 W', 'Blue tongue = USB 3; black = USB 2 (480 Mbps)'],
    ['RJ45', 'Ethernet, and PoE for phones and access points', '1–10 Gbps, PoE+ 30 W', 'Phones often pass the network on to the PC behind them'],
    ['3.5 mm TRRS', 'Analogue headset audio and mic', '—', 'Older 3-ring plugs give sound but no microphone'],
    ['RJ9 / RJ22', 'Phone handset or headset', '—', 'Looks like a tiny network plug; it is not one'],
  ] },
  sys: { title: 'RAID levels side by side', cols: ['Level', 'Minimum disks', 'Usable space (n disks)', 'Survives', 'Good for'], rows: [
    ['RAID 0', '2', 'All of it (n)', 'No failures', 'Scratch space you can lose'],
    ['RAID 1', '2', 'One disk’s worth', 'All but one disk', 'Boot disks, small servers'],
    ['RAID 5', '3', 'n − 1 disks', 'One disk', 'Read-heavy storage; risky with large disks during long rebuilds'],
    ['RAID 6', '4', 'n − 2 disks', 'Any two disks', 'Large file and backup storage'],
    ['RAID 10', '4', 'Half (n ÷ 2)', 'One disk per mirror pair', 'Databases and VMs: fast writes, fast rebuilds'],
  ], foot: 'RAID protects against a disk dying. It is not a backup: deletions, ransomware and corruption are copied to every disk instantly.' },
  sec: { title: 'Sign-in methods compared', cols: ['Method', 'Resists phishing', 'Main weakness', 'Typical cost'], rows: [
    ['Password only', 'No', 'Reused, guessed or phished', 'Free'],
    ['SMS code', 'No', 'SIM swaps and real-time phishing proxies', 'Per-message cost'],
    ['Authenticator app (TOTP)', 'No', 'A phishing page can relay the code within its 30 seconds', 'Free'],
    ['Push approval', 'Partly', 'MFA fatigue: users approve prompts they didn’t start (number matching helps)', 'Included in most identity plans'],
    ['Security key or passkey (FIDO2)', 'Yes', 'Losing the key without a backup method', '$25–80 per key, passkeys free'],
  ], foot: 'FIDO2 keys and passkeys check the website’s real address before they answer, so a lookalike site gets nothing.' },
};

DEVICES.push(
// ═══════════════════════════════════════ IT SUPPORT · desk kit
{
  id: 'laptop', track: 'it', name: 'Business laptop', short: 'Laptop', level: 'Beginner',
  eyebrow: 'Endpoint · 14-inch', tagline: 'Where most helpdesk tickets begin',
  intro: 'A business laptop is the device people bring to the helpdesk most. Most of its problems are not hardware at all, but knowing its ports, lights and quirks turns “it won’t charge” or “the screen won’t show” into a two-minute fix.',
  stats: [['Screen', '14″ 1920×1200'], ['CPU', '8–12 cores'], ['RAM', '16–32 GB'], ['Storage', '512 GB NVMe'], ['Charging', 'USB-C 65 W'], ['Price', '≈ $900–1,800']],
  specs: [['Ports (left)', '2 × Thunderbolt 4 / USB-C (charging, video, data), HDMI 2.1, USB-A, headset jack'], ['Ports (right)', 'Gigabit Ethernet (drop-jaw), microSD reader, USB-A, security slot'], ['Security', 'TPM 2.0, BitLocker or FileVault, fingerprint or face sign-in'], ['Wireless', 'Wi-Fi 6E, Bluetooth 5.3'], ['Battery', '≈ 57 Wh, 8–12 hours of office use'], ['Management', 'Intune, Group Policy or similar; vendor BIOS tools']],
  parts: [
    { n: 1, name: 'Thunderbolt / USB-C ports', cat: 'mgmt', q: 'the USB-C ports that also charge it', desc: 'Charge the laptop, drive monitors and connect a dock, all through one cable. If a laptop “won’t charge”, try the other port and a known-good charger before anything else.' },
    { n: 2, name: 'HDMI port', cat: 'mgmt', q: 'the HDMI port', desc: 'For a projector or single monitor. Meeting-room problems are usually the input selected on the screen, not the laptop.' },
    { n: 3, name: 'USB-A ports', cat: 'mgmt', q: 'the full-size USB ports', desc: 'For mice, keyboards and USB sticks. Blocked USB storage is often a security policy, not a fault.' },
    { n: 4, name: 'Headset jack', cat: 'mgmt', q: 'the headset jack', desc: 'A 3.5 mm combo jack for headphones and microphone. “Nobody can hear me” is often the wrong input device selected in the call app.' },
    { n: 5, name: 'Ethernet port', cat: 'eth', q: 'the Ethernet port', desc: 'A fold-out jaw that takes a normal network cable. Plug in when Wi-Fi misbehaves: it tells you instantly whether the problem is wireless.' },
    { n: 6, name: 'microSD reader', cat: 'mgmt', q: 'the card reader', desc: 'Reads camera cards. Often disabled by policy on secure builds.' },
    { n: 7, name: 'Security slot', cat: 'passive', q: 'the security lock slot', desc: 'For a cable lock on a desk or at a conference stand.' },
    { n: 8, name: 'Power and charge LEDs', cat: 'status', q: 'the power light', desc: 'White steady: on. Amber: charging or a battery warning. Blinking patterns are documented per model and often point straight at the faulty part.' },
    { n: 9, name: 'Air vents', cat: 'passive', q: 'the air vents', desc: 'Blocked vents (a lap, a duvet, a bag) make laptops hot, loud and slow. Thermal throttling is a common “my laptop is slow” cause.' },
  ],
  strengths: ['One USB-C cable can charge it and run two monitors through a dock', 'TPM-backed disk encryption protects data if it is lost', 'Built-in Ethernet makes network troubleshooting easy', 'Managed centrally: settings, apps and updates arrive by policy'],
  pitfalls: ['Not every USB-C port charges or carries video: check the icons beside them', 'BIOS updates can trigger a BitLocker recovery screen if it isn’t suspended first', 'Docks and cables have their own firmware and limits', 'Batteries wear: below about 80% of design capacity, users notice'],
  ports: [{ cat: 'mgmt', title: 'USB-C and Thunderbolt', text: 'The lightning-bolt icon means Thunderbolt: 40 Gbps, two 4K screens, docks and fast storage. A plain USB-C port may only do data.' }, { cat: 'eth', title: 'Ethernet', text: 'Always faster and more stable than Wi-Fi, and the first thing to try when “the internet is slow”.' }, { cat: 'status', title: 'Lights', text: 'Charge and power LEDs answer “is it charging?” and “is it really off?” before you open a ticket.' }],
  code: { lang: 'PowerShell · on the laptop', title: 'Five checks for the most common laptop tickets', text: `# Battery health: creates an HTML report in the current folder
powercfg /batteryreport

# Is BitLocker on, and is it suspended?
manage-bde -status C:

# Which Wi-Fi network and signal strength?
netsh wlan show interfaces

# Recent crashes and unexpected shutdowns
Get-WinEvent -FilterHashtable @{LogName='System'; Id=41,6008} -MaxEvents 5

# Pending updates and the last reboot
(Get-CimInstance Win32_OperatingSystem).LastBootUpTime` },
  uses: ['Everyday office and hybrid work', 'Conference rooms with a single cable to the screen', 'Field staff who need Ethernet on site', 'Learning BitLocker, battery and driver troubleshooting'],
  facts: ['“Have you tried turning it off and on again?” works because modern laptops often sleep instead of shutting down: a real restart clears memory and drivers that a lid-close never does.', 'USB-C is only the plug shape. USB 2, USB 3, Thunderbolt and charging are separate abilities that may or may not be behind it.', 'A TPM chip stores encryption keys so the disk only unlocks on that exact machine, in that exact boot state.'],
  compare: { role: 'The user’s computer', ports: 'USB-C/TB4, HDMI, USB-A, RJ45, audio', power: 'USB-C charger 65 W', tickets: 'Slow, won’t charge, no screen, BitLocker', price: '≈ $900–1,800' },
  views: {
    front: { label: 'Left side', shapes: [
      { t: 'body', x: 0, y: 0, w: 300, h: 16, r: 3, tone: 'steel' },
      { t: 'usbc', p: 1, x: 12, y: 6.6, n: 2, pitch: 13, tip: 'Thunderbolt 4 / USB-C · charging, video, data', label: 'TB4 ⚡', labelBelow: true },
      { t: 'hdmi', p: 2, x: 44, y: 5.4, label: 'HDMI', labelBelow: true },
      { t: 'usb', p: 3, x: 66, y: 5.5, blue: true, tip: 'USB-A 3.2 · 5 Gbps' },
      { t: 'audio', p: 4, x: 90, y: 8 },
      { t: 'leds', p: 8, x: 104, y: 8, gap: 9, items: [['PWR', 'on'], ['CHG', 'amber']] },
      { t: 'vent', p: 9, x: 230, y: 4, w: 58, h: 8, dir: 'v' },
    ] },
    rear: { label: 'Right side', shapes: [
      { t: 'body', x: 0, y: 0, w: 300, h: 16, r: 3, tone: 'steel' },
      { t: 'vent', p: 9, x: 12, y: 4, w: 58, h: 8, dir: 'v' },
      { t: 'sd', p: 6, x: 170, y: 7, w: 14, label: 'microSD' },
      { t: 'usb', p: 3, x: 196, y: 5.5, blue: true, tip: 'USB-A 3.2 · 5 Gbps' },
      { t: 'rj45', p: 5, x: 222, y: 2.5, n: 1, tip: 'Gigabit Ethernet (fold-out jaw)', leds: true },
      { t: 'lock', p: 7, x: 280, y: 8 },
    ] },
  },
},
{
  id: 'dock', track: 'it', name: 'USB-C docking station', short: 'Dock', level: 'Beginner',
  eyebrow: 'Desk · Thunderbolt 4', tagline: 'One cable from laptop to the whole desk',
  intro: 'A dock turns one USB-C cable into power, two or three monitors, wired network, keyboard, mouse and headset. When “my screens don’t work” or “no network at my desk” comes in, the dock is usually the first suspect: it has its own power, firmware and limits.',
  stats: [['Upstream', 'Thunderbolt 4'], ['Charging', 'up to 100 W'], ['Screens', '2 × 4K'], ['Network', '2.5 GbE'], ['USB', '4 ports'], ['Price', '≈ $150–300']],
  specs: [['Host link', 'One Thunderbolt 4 / USB4 cable to the laptop (40 Gbps)'], ['Video', '2 × DisplayPort 1.4 + 1 × HDMI 2.0; two 4K screens at 60 Hz'], ['Network', '2.5 Gb Ethernet, MAC address pass-through supported'], ['USB', '2 × USB-A and 1 × USB-C front, 2 × USB-A rear'], ['Power', '180 W external brick; up to 100 W delivered to the laptop'], ['Firmware', 'Updated by the vendor’s tool or Windows Update']],
  parts: [
    { n: 1, name: 'Power button', cat: 'control', q: 'the power button', desc: 'Often also wakes and powers the laptop. A dock that is off looks exactly like broken monitors.' },
    { n: 2, name: 'Front USB-C port', cat: 'mgmt', q: 'the front USB-C port', desc: 'For phones and USB-C accessories. It is not the laptop connection.' },
    { n: 3, name: 'Front USB-A port', cat: 'mgmt', q: 'the front USB-A port', desc: 'For USB sticks and headset dongles.' },
    { n: 4, name: 'Headset jack', cat: 'mgmt', q: 'the headset jack', desc: 'Appears in Windows as a separate USB audio device, a common reason calls use the wrong microphone.' },
    { n: 5, name: 'DC power input', cat: 'power', q: 'where the power brick plugs in', desc: 'The dock needs its own power to charge the laptop. An underpowered brick gives “slow charger” warnings.' },
    { n: 6, name: 'DisplayPort outputs', cat: 'mgmt', q: 'the DisplayPort outputs', desc: 'For monitors. Use DisplayPort cables directly where possible; adapters are a frequent source of flicker.' },
    { n: 7, name: 'HDMI output', cat: 'mgmt', q: 'the HDMI output', desc: 'For a third screen or a TV. Check the dock’s manual: some only drive two screens at once across all outputs.' },
    { n: 8, name: 'Ethernet port', cat: 'eth', q: 'the Ethernet port', desc: 'Wired network for the laptop. With MAC pass-through, the network sees the laptop’s address rather than the dock’s.' },
    { n: 9, name: 'Rear USB-A ports', cat: 'mgmt', q: 'the rear USB ports', desc: 'For the keyboard and mouse that live on the desk.' },
    { n: 10, name: 'Host Thunderbolt port', cat: 'mgmt', q: 'the port that goes to the laptop', desc: 'The single cable to the laptop. A cheap or too-long cable here causes most dock problems.' },
    { n: 11, name: 'Security slot', cat: 'passive', q: 'the security slot', desc: 'Locks the dock to the desk in shared offices.' },
  ],
  strengths: ['Hot-desking: plug in one cable and the whole desk works', 'Charges the laptop and drives multiple screens at once', 'Wired network at every desk without extra adapters', 'Firmware updates fix most compatibility issues'],
  pitfalls: ['The host cable matters: use the one supplied, at the length supplied', 'Outdated dock firmware causes flicker, dropped USB and no-network issues', 'Not every laptop USB-C port supports docks: use the Thunderbolt one', 'Screens not waking after sleep is a classic dock-firmware symptom'],
  ports: [{ cat: 'mgmt', title: 'Host link', text: 'Everything flows through one Thunderbolt cable. Reseat it, then try another cable, before blaming the screens.' }, { cat: 'mgmt', title: 'Video outputs', text: 'DP and HDMI share the dock’s video budget; the manual says how many screens at what resolution.' }, { cat: 'power', title: 'Power', text: 'The brick feeds the dock and the laptop; a smaller replacement brick causes slow-charging warnings.' }],
  code: { lang: 'PowerShell · on the laptop', title: 'Checking a dock from Windows', text: `# Is the dock's network adapter there, and at what speed?
Get-NetAdapter | Format-Table Name, InterfaceDescription, Status, LinkSpeed

# Which monitors does Windows see?
Get-CimInstance -Namespace root\\wmi -ClassName WmiMonitorBasicDisplayParams

# USB devices that failed to start (bad cable or firmware)
Get-PnpDevice -PresentOnly | Where-Object Status -ne 'OK'` },
  uses: ['Hot desks and shared offices', 'Two- and three-screen setups', 'Wired network for laptops without an Ethernet port', 'Conference rooms with a single cable'],
  facts: ['Thunderbolt 4 and USB4 docks tunnel PCI Express, DisplayPort and USB through one cable at the same time.', 'MAC address pass-through lets a dock borrow the laptop’s own network identity, so network access rules follow the person, not the dock.'],
  compare: { role: 'Connects a laptop to a desk', ports: 'TB4 host, 2× DP, HDMI, RJ45, USB', power: '180 W brick', tickets: 'Screens blank, no network, slow charging', price: '≈ $150–300' },
  views: {
    front: { label: 'Front', shapes: [
      { t: 'body', x: 0, y: 0, w: 120, h: 26, r: 4, tone: 'dark' },
      { t: 'btn', p: 1, x: 14, y: 12, label: 'POWER' },
      { t: 'usbc', p: 2, x: 30, y: 11.2, tip: 'USB-C 3.2 · data and 15 W charging' },
      { t: 'usb', p: 3, x: 48, y: 10.5, blue: true },
      { t: 'audio', p: 4, x: 72, y: 13 },
      { t: 'text', x: 84, y: 15, s: 'TB4 DOCK', size: 3.6, weight: 700 },
    ] },
    rear: { label: 'Rear', shapes: [
      { t: 'body', x: 0, y: 0, w: 200, h: 26, r: 4, tone: 'dark' },
      { t: 'dc', p: 5, x: 14, y: 13, label: '20V' },
      { t: 'dp', p: 6, x: 28, y: 10.5, n: 2, pitch: 21, label: 'DP 1 · DP 2', labelBelow: true },
      { t: 'hdmi', p: 7, x: 74, y: 10.6, label: 'HDMI', labelBelow: true },
      { t: 'rj45', p: 8, x: 98, y: 7.5, n: 1, tip: '2.5 Gb Ethernet', leds: true },
      { t: 'usb', p: 9, x: 120, y: 10.5, blue: true },
      { t: 'usb', p: 9, x: 136, y: 10.5, blue: true },
      { t: 'usbc', p: 10, x: 158, y: 11.2, tip: 'Thunderbolt 4 host · to the laptop', label: 'TO LAPTOP ⚡', labelBelow: true },
      { t: 'lock', p: 11, x: 188, y: 13 },
    ] },
  },
},
{
  id: 'printer', track: 'it', name: 'Office laser multifunction printer', short: 'Printer', level: 'Beginner',
  eyebrow: 'Shared device · print, scan, copy', tagline: 'Everyone’s favourite ticket',
  intro: 'A multifunction printer (MFP) prints, scans, copies and sometimes faxes, shared by a whole floor through a print server. Most “printer” tickets are queue, driver or network problems; the rest are paper, toner and the occasional real jam.',
  stats: [['Speed', '45 pages/min'], ['Duplex', 'Automatic'], ['Paper', '550 + 100 sheets'], ['Network', '1 GbE + Wi-Fi'], ['Duty', '150k pages/month'], ['Price', '≈ $600–2,500']],
  specs: [['Functions', 'Print, scan to email/folder, copy, fax'], ['Connections', 'Gigabit Ethernet, USB-B (direct), front USB for walk-up printing, fax line'], ['Languages', 'PCL 6, PostScript 3, PDF direct'], ['Security', 'Secure print release, disk encryption, admin password, 802.1X'], ['Management', 'Embedded web server at its IP address, SNMP, vendor fleet tools'], ['Power', '100–240 V AC; 600–900 W while printing']],
  parts: [
    { n: 1, name: 'Touch display', cat: 'status', q: 'the display', desc: 'Shows status, error codes and the release queue for secure printing. Read the exact error code before guessing.' },
    { n: 2, name: 'Keypad', cat: 'control', q: 'the keypad', desc: 'For copy counts, fax numbers and PIN-based secure release.' },
    { n: 3, name: 'Power button', cat: 'control', q: 'the power button', desc: 'A full restart clears many firmware hangs. It does nothing for jobs stuck on the print server.' },
    { n: 4, name: 'Walk-up USB port', cat: 'mgmt', q: 'the walk-up USB port', desc: 'Print from or scan to a USB stick. Often disabled for data-loss reasons.' },
    { n: 5, name: 'Paper tray', cat: 'passive', q: 'the paper tray', desc: 'Most jams come from damp, curled or overfilled paper, or guides not set to the paper size.' },
    { n: 6, name: 'Output bin', cat: 'passive', q: 'the output bin', desc: 'Where pages arrive. A full bin stops the printer with a sensor error.' },
    { n: 7, name: 'Power inlet', cat: 'power', q: 'the power inlet', desc: 'Laser printers draw a large current spike while the fuser heats. Avoid small UPS units and power strips.' },
    { n: 8, name: 'Rear power switch', cat: 'control', q: 'the rear power switch', desc: 'A hard power-off, for when the front button is unresponsive.' },
    { n: 9, name: 'Ethernet port', cat: 'eth', q: 'the network port', desc: 'Give printers a fixed IP or a DHCP reservation, or the print server loses them when the address changes.' },
    { n: 10, name: 'USB-B port', cat: 'mgmt', q: 'the USB-B port', desc: 'Direct connection to one computer. Rare in offices, handy for setup.' },
    { n: 11, name: 'Fax line port', cat: 'eth', q: 'the fax port', desc: 'An RJ11 phone-line socket. Still used in healthcare and legal offices.' },
    { n: 12, name: 'Duplex unit', cat: 'passive', q: 'the duplex unit', desc: 'Flips pages for double-sided printing. A rear jam often hides here.' },
  ],
  strengths: ['One device serves a whole floor', 'Secure print release stops confidential pages sitting in the tray', 'Scan-to-email and scan-to-folder replace separate scanners', 'Fleet tools report toner and faults before users notice'],
  pitfalls: ['Changing IP addresses break printing for everyone: use a reservation', 'Driver mismatches cause garbled pages or missing trays', 'Scan-to-email breaks quietly when mail server passwords or TLS settings change', 'MFPs keep copies of scanned documents on disk: wipe before disposal'],
  ports: [{ cat: 'eth', title: 'Network and fax', text: 'Ethernet to the print server; RJ11 to a phone line for fax.' }, { cat: 'mgmt', title: 'USB', text: 'USB-B for a direct PC connection, front USB-A for walk-up printing and scanning.' }, { cat: 'status', title: 'Display', text: 'The error code on the display is the most useful line in any printer ticket.' }],
  code: { lang: 'PowerShell · print server', title: 'Finding a printer that “disappeared”', text: `# Which port and IP does the queue use?
Get-Printer -Name PRN-2F-01 | Select-Object Name, PortName, DriverName, PrinterStatus
Get-PrinterPort -Name IP_10.0.20.31

# Is the printer answering on the network? (9100 = raw printing)
Test-NetConnection 10.0.20.31 -Port 9100

# Jobs waiting in the queue
Get-PrintJob -PrinterName PRN-2F-01` },
  uses: ['Shared office printing and copying', 'Scanning paper into email and shared folders', 'Secure printing for HR and finance', 'Fax in healthcare and legal offices'],
  facts: ['Laser printers fuse toner onto paper at about 200 °C. That heating spike is why they shouldn’t share a small UPS with computers.', 'Many colour laser printers print tiny yellow tracking dots that encode the printer’s serial number and the time.'],
  compare: { role: 'Shared print, scan, copy', ports: 'RJ45, USB-B, front USB-A, RJ11 fax', power: 'Mains, 600–900 W printing', tickets: 'Stuck queue, jams, scan-to-email', price: '≈ $600–2,500' },
  views: {
    front: { label: 'Front', shapes: [
      { t: 'body', x: 0, y: 0, w: 220, h: 150, r: 6, tone: 'white' },
      { t: 'panel', p: 6, x: 14, y: 16, w: 92, h: 10, cls: 'd-hole', r: 1, tip: 'Output bin' },
      { t: 'panel', x: 112, y: 8, w: 100, h: 82, cls: 'd-body-dark', r: 4 },
      { t: 'lcd', p: 1, x: 118, y: 14, w: 60, h: 28, lines: ['Ready', 'Tray 1: A4', 'Toner 64%'] },
      { t: 'keypad', p: 2, x: 120, y: 48, cols: 3, rows: 4, pitch: 9.5, pitchY: 9 },
      { t: 'btn', p: 3, x: 198, y: 20, label: 'POWER', r: 3.4 },
      { t: 'usb', p: 4, x: 186, y: 62, tip: 'Walk-up USB · print from and scan to a stick' },
      { t: 'panel', p: 5, x: 14, y: 104, w: 192, h: 34, cls: 'd-tray', r: 2, tip: 'Paper tray · 550 sheets' },
      { t: 'panel', x: 90, y: 116, w: 40, h: 5, cls: 'd-hole', r: 2.5 },
      { t: 'text', x: 16, y: 44, s: 'MFP 4500', size: 6, weight: 700, ink: 'dark' },
    ] },
    rear: { label: 'Rear', shapes: [
      { t: 'body', x: 0, y: 0, w: 220, h: 150, r: 6, tone: 'white' },
      { t: 'rj45', p: 9, x: 120, y: 20, n: 1, tip: 'Gigabit Ethernet', ink: 'dark', leds: true, label: 'LAN' },
      { t: 'usbb', p: 10, x: 146, y: 21, label: 'USB', ink: 'dark' },
      { t: 'rj11', p: 11, x: 170, y: 22, label: 'LINE', ink: 'dark' },
      { t: 'panel', p: 12, x: 40, y: 48, w: 140, h: 42, cls: 'd-plate', r: 3, tip: 'Duplex unit', lines: ['DUPLEX UNIT'], center: true },
      { t: 'iec', p: 7, x: 22, y: 112 },
      { t: 'rocker', p: 8, x: 60, y: 120, label: 'I / O', ink: 'dark' },
      { t: 'vent', x: 90, y: 108, w: 110, h: 28, dir: 'v' },
    ] },
  },
},
{
  id: 'phone', track: 'it', name: 'Desk IP phone', short: 'Desk phone', level: 'Beginner',
  eyebrow: 'Voice · SIP over PoE', tagline: 'A small computer that happens to have a handset',
  intro: 'A desk IP phone is a small network device: it gets an address by DHCP, power over Ethernet from the switch, and its configuration from a provisioning server. It usually sits between the wall jack and the PC, passing the network through.',
  stats: [['Lines', '4–6'], ['Screen', '3.5″ colour'], ['Network', '2 × GbE'], ['Power', 'PoE · 4–6 W'], ['Codec', 'G.722 HD'], ['Price', '≈ $100–300']],
  specs: [['Protocol', 'SIP to a cloud or on-site phone system'], ['Network', 'NET port (to the wall, PoE in) and PC port (pass-through to the computer)'], ['VLANs', 'Voice VLAN learned by LLDP or DHCP option, so voice traffic gets priority'], ['Audio', 'Handset, speakerphone, RJ9 headset and Bluetooth/USB headset options'], ['Provisioning', 'Downloads its config from a server at boot (by MAC address)'], ['Power', 'PoE (802.3af) or optional 5 V adapter']],
  parts: [
    { n: 1, name: 'Handset', cat: 'passive', q: 'the handset', desc: 'Connects through a coiled cable to the handset port. “No dial tone” is often just that cable in the headset port.' },
    { n: 2, name: 'Display', cat: 'status', q: 'the display', desc: 'Shows line status and the phone’s IP. “No service” or “Registering” points at network or account problems.' },
    { n: 3, name: 'Line keys', cat: 'control', q: 'the line keys', desc: 'Programmable keys for lines, speed dials and colleague presence.' },
    { n: 4, name: 'Dial pad', cat: 'control', q: 'the dial pad', desc: 'Numbers, plus access to the admin menu with a code.' },
    { n: 5, name: 'Message light', cat: 'status', q: 'the message waiting light', desc: 'Blinks for voicemail. Users often call because it won’t stop: the voicemail needs listening to, or marking read.' },
    { n: 6, name: 'NET port (PoE)', cat: 'eth', q: 'the port that goes to the wall', desc: 'From the wall jack. Powers the phone and carries both voice and the PC’s traffic.' },
    { n: 7, name: 'PC port', cat: 'eth', q: 'the port for the computer', desc: 'Passes the network on to the desk PC. Swap NET and PC by mistake and both stop working.' },
    { n: 8, name: 'Handset port', cat: 'eth', q: 'the handset port', desc: 'RJ9 socket for the handset cord. Looks like a tiny network port.' },
    { n: 9, name: 'Headset port', cat: 'eth', q: 'the headset port', desc: 'RJ9 for corded headsets. Some need a mode change in the phone’s settings.' },
    { n: 10, name: 'DC power jack', cat: 'power', q: 'the power adapter jack', desc: 'Only needed where the switch port has no PoE.' },
  ],
  strengths: ['One cable to the desk: power, voice and the PC’s network', 'Moves with the person: log in at any desk', 'Voice VLANs and QoS keep calls clear on a busy network', 'Configured centrally by provisioning'],
  pitfalls: ['NET and PC ports swapped: no phone and no PC', 'No PoE on the switch port: a dark phone', 'Firewalls and NAT that break SIP cause one-way audio', 'A daisy-chained PC is limited to the phone’s port speed'],
  ports: [{ cat: 'eth', title: 'NET and PC', text: 'The phone is a tiny two-port switch: NET goes to the wall, PC goes to the computer.' }, { cat: 'eth', title: 'Handset and headset', text: 'RJ9 sockets carry analogue audio, not network.' }, { cat: 'power', title: 'Power', text: 'PoE from the switch, or a small adapter where there is none.' }],
  code: { lang: 'Phone menu and switch CLI', title: 'Finding a phone that won’t register', text: `# On the phone: Menu > Status > Network
#   IP address   10.0.40.57      (169.254.x.x means no DHCP)
#   VLAN         40 (voice)      (learned by LLDP)

# On the switch it plugs into:
show power inline gigabitEthernet 1/0/12     ! is PoE delivered?
show lldp neighbors gigabitEthernet 1/0/12   ! does it see a phone?
show mac address-table interface gi1/0/12    ! phone MAC + PC MAC` },
  uses: ['Reception and front desks', 'Hot desks with log-in/log-out', 'Call centres with headsets', 'Meeting-room speakerphones'],
  facts: ['Wideband G.722 audio carries roughly twice the frequency range of an old phone line, which is why HD calls sound clearer.', 'Most IP phones find their phone system by asking DHCP for a provisioning server address (option 66) on first boot.'],
  compare: { role: 'Voice calls at the desk', ports: 'RJ45 NET + PC, RJ9 handset/headset', power: 'PoE from the switch', tickets: 'No service, one-way audio, no dial tone', price: '≈ $100–300' },
  views: {
    front: { label: 'Front', shapes: [
      { t: 'body', x: 0, y: 0, w: 200, h: 120, r: 8, tone: 'dark' },
      { t: 'panel', p: 1, x: 8, y: 8, w: 42, h: 104, cls: 'd-handset', r: 12, tip: 'Handset' },
      { t: 'lcd', p: 2, x: 60, y: 10, w: 96, h: 40, lines: ['Line 1  201  ✓', 'Line 2  Sales', '10:42   Mon 30'] },
      { t: 'keypad', p: 3, x: 162, y: 12, cols: 1, rows: 4, pitch: 26, pitchY: 9.5, kw: 24, labels: ['L1', 'L2', 'L3', 'L4'] },
      { t: 'leds', p: 5, x: 186, y: 64, gap: 0, items: [['MSG', 'red']] },
      { t: 'keypad', p: 4, x: 74, y: 58, cols: 3, rows: 4, pitch: 14, pitchY: 13 },
      { t: 'keypad', x: 122, y: 58, cols: 1, rows: 3, pitch: 26, pitchY: 13, kw: 24, labels: ['SPKR', 'HDST', 'MUTE'], tip: 'Speaker, headset and mute keys' },
    ] },
    rear: { label: 'Rear', shapes: [
      { t: 'body', x: 0, y: 0, w: 200, h: 120, r: 8, tone: 'dark' },
      { t: 'rj45', p: 6, x: 24, y: 20, n: 1, tip: 'NET · to the wall, PoE in', leds: true, label: 'NET ⚡' },
      { t: 'rj45', p: 7, x: 48, y: 20, n: 1, tip: 'PC · pass-through to the computer', leds: true, label: 'PC' },
      { t: 'rj11', p: 8, x: 78, y: 22, label: 'HANDSET' },
      { t: 'rj11', p: 9, x: 104, y: 22, label: 'HEADSET' },
      { t: 'dc', p: 10, x: 136, y: 26, label: '5V' },
      { t: 'panel', x: 40, y: 60, w: 120, h: 44, cls: 'd-plate', r: 4, lines: ['STAND / WALL MOUNT'], center: true },
    ] },
  },
},
// ═══════════════════════════════════════ SYSADMIN · server room
{
  id: 'server', track: 'sys', name: '1U rack server', short: 'Rack server', level: 'Intermediate',
  eyebrow: 'Compute · 1U · dual PSU', tagline: 'The box every service eventually runs on',
  intro: 'A rack server packs CPUs, memory, disks and redundant power into one rack unit. Everything a sysadmin does lands here eventually: installs, disk failures, firmware updates and the 3 a.m. “it won’t boot”. Its out-of-band management port lets you fix it without leaving your desk.',
  stats: [['CPU', '2 × 32 cores'], ['RAM', 'up to 2 TB'], ['Drives', '8 × 2.5″'], ['Network', '4 × 1 GbE'], ['Power', '2 × 800 W'], ['Price', '≈ $3,000–12,000']],
  specs: [['Form factor', '1U, 19-inch rack, sliding rails'], ['Storage', '8 hot-swap 2.5″ SAS/SATA/NVMe bays behind a RAID controller'], ['Network', '4 × 1 GbE onboard, PCIe slots for 10/25 GbE'], ['Management', 'Dedicated BMC port (IPMI/Redfish): remote console, power control, sensor logs'], ['Power', 'Two hot-swap supplies, each able to run the server alone'], ['Front panel', 'Power, system ID, USB and VGA for crash-cart access']],
  parts: [
    { n: 1, name: 'Rack ears', cat: 'passive', q: 'the rack ears', desc: 'Hold the server in the rack and carry the front buttons on some models.' },
    { n: 2, name: 'Hot-swap drive bays', cat: 'fiber', q: 'the drive bays', desc: 'Each disk slides out in a caddy. An amber LED marks a failed or predicted-failure disk: replace that one, while running, and let the RAID rebuild.' },
    { n: 3, name: 'Power button', cat: 'control', q: 'the power button', desc: 'A short press asks the OS to shut down cleanly; holding it forces power off. Prefer the BMC or the OS.' },
    { n: 4, name: 'System ID button', cat: 'status', q: 'the identify button', desc: 'Lights a blue LED front and back so the person in the data centre pulls the right server. Turn it on remotely before asking for hands.' },
    { n: 5, name: 'Front USB', cat: 'mgmt', q: 'the front USB port', desc: 'For a keyboard or install media at the rack.' },
    { n: 6, name: 'Front VGA', cat: 'mgmt', q: 'the front VGA port', desc: 'For a crash cart monitor when everything else fails.' },
    { n: 7, name: 'Pull-out info tag', cat: 'passive', q: 'the pull-out info tag', desc: 'Service tag, BMC default password and MAC addresses. Change that default password on day one.' },
    { n: 8, name: 'Status LCD', cat: 'status', q: 'the status display', desc: 'Shows hostname and error codes, such as a failed fan or a DIMM error.' },
    { n: 9, name: 'Redundant power supplies', cat: 'power', q: 'the two power supplies', desc: 'Plug each into a different PDU fed by a different circuit. One can fail or be swapped without downtime.' },
    { n: 10, name: 'Onboard network ports', cat: 'eth', q: 'the onboard network ports', desc: 'Usually bonded in pairs to different switches, so a cable or switch failure doesn’t take the server off the network.' },
    { n: 11, name: 'BMC management port', cat: 'mgmt', q: 'the out-of-band management port', desc: 'The baseboard management controller: remote console, power cycling and hardware logs even when the OS is dead. Keep it on a separate management network.' },
    { n: 12, name: 'Rear VGA', cat: 'mgmt', q: 'the rear VGA port', desc: 'Console output at the back of the rack.' },
    { n: 13, name: 'Serial port', cat: 'mgmt', q: 'the serial port', desc: 'A DE-9 serial console, still used for boot logs and network appliances.' },
    { n: 14, name: 'Rear USB', cat: 'mgmt', q: 'the rear USB ports', desc: 'Keyboards, install media, licence dongles.' },
    { n: 15, name: 'PCIe expansion slots', cat: 'fiber', q: 'the PCIe slots', desc: 'For faster network cards, HBAs and GPUs.' },
  ],
  strengths: ['Hot-swap disks and power supplies: most failures need no downtime', 'Out-of-band management reaches it when the OS cannot', 'Dense: dozens of cores in 1.75 inches of rack', 'Hardware sensors warn before parts fail'],
  pitfalls: ['Both PSUs on one circuit defeats the redundancy', 'BMC ports on the public network are a favourite attack target', 'Pulling the wrong disk from a degraded RAID loses data: use the ID and fault LEDs', 'Firmware drifts: BMC, BIOS, RAID and NIC firmware all need updating'],
  ports: [{ cat: 'fiber', title: 'Drive bays', text: 'Hot-swap caddies with activity (green) and fault (amber) LEDs.' }, { cat: 'eth', title: 'Network', text: 'Onboard ports plus PCIe cards; bond them across two switches.' }, { cat: 'mgmt', title: 'Out-of-band', text: 'The BMC port, VGA and serial: three ways in when the network or the OS is broken.' }],
  code: { lang: 'Linux · on the server and via the BMC', title: 'Checking server health', text: `# Hardware sensors and event log through IPMI
sudo ipmitool sdr type "Power Supply"
sudo ipmitool sel list | tail

# Disk health
sudo smartctl -H /dev/sda

# Light the identify LED for 60 seconds (for the data-centre tech)
sudo ipmitool chassis identify 60

# From your desk: power state through the BMC
ipmitool -I lanplus -H 10.0.99.21 -U admin -P '…' chassis power status` },
  uses: ['Virtualisation hosts', 'Databases and application servers', 'Kubernetes nodes', 'Learning out-of-band management and RAID'],
  facts: ['The BMC is a separate small computer inside the server, with its own CPU, network port and operating system. It runs whenever the server has power, even when “off”.', 'A rack unit (1U) is 1.75 inches (44.45 mm), a standard set by the EIA-310 specification.'],
  compare: { space: '1U', ports: '4× 1 GbE, BMC, VGA, serial, USB', power: '2 × 800 W hot-swap', manage: 'BMC (IPMI/Redfish), OS tools', price: '≈ $3,000–12,000' },
  views: {
    front: { label: 'Front', shapes: [
      { t: 'ears', p: 1, x: 0, w: RU_W, h: RU_H },
      { t: 'body', x: 16, y: 0, w: RU_W - 32, h: RU_H, r: 1.5, tone: 'steel' },
      { t: 'btn', p: 3, x: 28, y: 13, label: 'PWR', r: 3 },
      { t: 'btn', p: 4, x: 28, y: 31, label: 'ID', r: 2.4 },
      { t: 'usb', p: 5, x: 40, y: 8, tip: 'Front USB' },
      { t: 'dsub', p: 6, x: 44, y: 24, pins: 15 },
      { t: 'bay', p: 2, x: 120, y: 4, n: 8, cols: 4, pitch: [52, 18], w: 50, h: 16, fault: 5, tip: 'Bay {n} · 2.5″ hot-swap', start: 0 },
      { t: 'panel', p: 7, x: 334, y: 34, w: 24, h: 5, cls: 'd-label', r: 0.8, tip: 'Pull-out info tag' },
      { t: 'lcd', p: 8, x: 370, y: 8, w: 66, h: 16, lines: ['srv-db-02', 'No errors'] },
      { t: 'text', x: 370, y: 34, s: 'R1U', size: 4, weight: 700 },
    ] },
    rear: { label: 'Rear', shapes: [
      { t: 'body', x: 16, y: 0, w: RU_W - 32, h: RU_H, r: 1.5, tone: 'steel' },
      { t: 'rj45', p: 10, x: 28, y: 17, n: 4, pitch: [16, 0], tip: 'Onboard 1 GbE port {n}', leds: true, label: 'LOM 1–4' },
      { t: 'rj45', p: 11, x: 100, y: 17, n: 1, tip: 'BMC · out-of-band management', mgmt: true, leds: true, label: 'BMC' },
      { t: 'dsub', p: 12, x: 128, y: 18, pins: 15, label: 'VGA' },
      { t: 'dsub', p: 13, x: 162, y: 18.5, pins: 9, label: 'SERIAL' },
      { t: 'usb', p: 14, x: 190, y: 13, tip: 'Rear USB' },
      { t: 'usb', p: 14, x: 190, y: 24, tip: 'Rear USB' },
      { t: 'slot', p: 15, x: 214, y: 4, w: 92, h: 16, label: 'PCIe 1' },
      { t: 'slot', p: 15, x: 214, y: 24, w: 92, h: 16, label: 'PCIe 2' },
      { t: 'psu', p: 9, x: 316, y: 5, w: 70, h: 34 },
      { t: 'psu', p: 9, x: 390, y: 5, w: 70, h: 34 },
    ] },
  },
},
{
  id: 'ups', track: 'sys', name: '2U rack UPS', short: 'UPS', level: 'Beginner',
  eyebrow: 'Power · 3 kVA · line-interactive', tagline: 'Minutes of power that save hours of recovery',
  intro: 'An uninterruptible power supply keeps servers running through power cuts and smooths out spikes and sags. It doesn’t run things for hours: it buys enough minutes to ride out a blip or shut down cleanly, and its network card tells the servers when to do that.',
  stats: [['Capacity', '3000 VA / 2700 W'], ['Runtime', '≈ 7 min at full load'], ['Outlets', '8 × C13'], ['Input', 'C20, 230 V'], ['Height', '2U'], ['Price', '≈ $1,500–3,000']],
  specs: [['Topology', 'Line-interactive: regulates voltage without draining the battery'], ['Outputs', '8 × C13 in two switchable groups'], ['Batteries', 'Hot-swappable sealed lead-acid, 3–5 year life'], ['Management', 'Network card (SNMP, web, email alerts) and USB for one server'], ['Safety', 'EPO (emergency power off) terminal for data-centre kill switches'], ['Self-test', 'Scheduled battery tests, with a replace-battery alarm']],
  parts: [
    { n: 1, name: 'Rack ears', cat: 'passive', q: 'the rack ears', desc: 'A UPS is heavy: mount it low in the rack, on rails, not hanging from its ears.' },
    { n: 2, name: 'LCD display', cat: 'status', q: 'the display', desc: 'Load, battery charge, estimated runtime and alarms. Load over about 80% shortens runtime sharply.' },
    { n: 3, name: 'Control buttons', cat: 'control', q: 'the control buttons', desc: 'Power on/off and self-test. Turning a UPS off turns off everything plugged into it.' },
    { n: 4, name: 'Status LEDs', cat: 'status', q: 'the status lights', desc: 'Online, on battery, replace battery and overload. “Replace battery” means now, not next quarter.' },
    { n: 5, name: 'Front bezel and vents', cat: 'passive', q: 'the front bezel', desc: 'Cooling for the batteries and inverter. Heat ages batteries fast.' },
    { n: 6, name: 'Battery compartment', cat: 'power', q: 'the battery compartment', desc: 'Batteries slide out from the front for hot-swap replacement every few years.' },
    { n: 7, name: 'Outlet group 1', cat: 'power', q: 'outlet group 1', desc: 'C13 outlets that can be switched or shed separately. Put critical loads on the group that stays up longest.' },
    { n: 8, name: 'Outlet group 2', cat: 'power', q: 'outlet group 2', desc: 'Often configured to switch off early on battery, saving runtime for the critical group.' },
    { n: 9, name: 'Power input (C20)', cat: 'power', q: 'the power input', desc: 'A 16 A C20 inlet. Never plug a 3 kVA UPS into a normal power strip.' },
    { n: 10, name: 'Network management card', cat: 'mgmt', q: 'the network management card', desc: 'Sends alerts and tells servers to shut down when the battery runs low (SNMP or the vendor’s agent).' },
    { n: 11, name: 'USB port', cat: 'mgmt', q: 'the USB port', desc: 'Lets one directly connected server read battery status and shut itself down.' },
    { n: 12, name: 'EPO terminals', cat: 'control', q: 'the emergency power off terminals', desc: 'Wired to a big red button by the door. Pressing it drops power to every load instantly, which is the point.' },
    { n: 13, name: 'External battery connector', cat: 'power', q: 'the external battery connector', desc: 'Add battery packs for longer runtime.' },
  ],
  strengths: ['Rides through blips and brownouts invisibly', 'Gives servers time to shut down cleanly', 'Conditions dirty power that would otherwise stress PSUs', 'Network alerts tell you about power events you would otherwise never see'],
  pitfalls: ['Batteries wear out in 3–5 years, often silently: schedule self-tests', 'A UPS without shutdown software just delays the crash', 'Overloading it (printers, heaters) cuts runtime to seconds', 'Plugging both server PSUs into the same UPS removes power redundancy'],
  ports: [{ cat: 'power', title: 'Outlets and input', text: 'C13 outlets in groups, a C20 input, and an optional external battery connector.' }, { cat: 'mgmt', title: 'Management', text: 'Network card for alerts and orchestrated shutdowns; USB for a single server.' }, { cat: 'control', title: 'EPO', text: 'Emergency power off: wired to the room’s kill switch.' }],
  code: { lang: 'Linux · Network UPS Tools', title: 'Watching a UPS from a server', text: `# Battery charge, runtime and load
upsc rackups@10.0.99.40 battery.charge
upsc rackups@10.0.99.40 battery.runtime
upsc rackups@10.0.99.40 ups.load

# Run a quick battery self-test
upscmd -u admin rackups@10.0.99.40 test.battery.start.quick

# upsmon shuts this server down when the UPS reports "low battery"
sudo systemctl status nut-monitor` },
  uses: ['Server racks and network cabinets', 'Riding through short power cuts', 'Clean shutdown during longer outages', 'Protecting equipment from spikes and sags'],
  facts: ['VA (volt-amperes) and W (watts) differ because of power factor: a 3000 VA UPS here delivers 2700 W of real power.', 'Lead-acid UPS batteries lose roughly half their life for every 8–10 °C above 25 °C.'],
  compare: { space: '2U', ports: '8× C13, C20 in, network card, USB, EPO', power: 'Its own batteries', manage: 'Network card (SNMP, web), NUT', price: '≈ $1,500–3,000' },
  views: {
    front: { label: 'Front', shapes: [
      { t: 'ears', p: 1, x: 0, w: RU_W, h: RU_H * 2 },
      { t: 'body', x: 16, y: 0, w: RU_W - 32, h: RU_H * 2, r: 2, tone: 'dark' },
      { t: 'lcd', p: 2, x: 34, y: 16, w: 78, h: 30, lines: ['ONLINE  230V', 'LOAD 42%', 'RUNTIME 18 min'] },
      { t: 'keypad', p: 3, x: 34, y: 54, cols: 3, rows: 1, pitch: 26, pitchY: 10, kw: 24, labels: ['ON/OFF', 'TEST', 'ESC'] },
      { t: 'leds', p: 4, x: 130, y: 18, gap: 11, dir: 'v', items: [['ONLINE', 'on'], ['ON BATTERY', 'off'], ['REPLACE BATTERY', 'off'], ['OVERLOAD', 'off']] },
      { t: 'vent', p: 5, x: 200, y: 12, w: 160, h: 64, dir: 'v' },
      { t: 'panel', p: 6, x: 370, y: 12, w: 80, h: 64, cls: 'd-plate', r: 2, tip: 'Battery compartment', lines: ['BATTERY', 'HOT-SWAP'], center: true },
    ] },
    rear: { label: 'Rear', shapes: [
      { t: 'body', x: 16, y: 0, w: RU_W - 32, h: RU_H * 2, r: 2, tone: 'dark' },
      { t: 'outlet', p: 7, x: 34, y: 18, n: 4, pitch: [18, 0], tip: 'Group 1 · outlet {n} (C13)', label: 'GROUP 1', numbers: true },
      { t: 'outlet', p: 8, x: 34, y: 54, n: 4, pitch: [18, 0], start: 5, tip: 'Group 2 · outlet {n} (C13)', label: 'GROUP 2', numbers: true },
      { t: 'usb', p: 11, x: 130, y: 24, tip: 'USB · status for one server' },
      { t: 'terminal', p: 12, x: 130, y: 52, n: 2, label: 'EPO', labels: ['1', '2'] },
      { t: 'slot', p: 10, x: 180, y: 14, w: 74, h: 30, label: 'NMC' },
      { t: 'rj45', p: 10, x: 186, y: 24, n: 1, tip: 'Network management card', leds: true },
      { t: 'iec', p: 9, x: 290, y: 30, label: 'INPUT C20 16A' },
      { t: 'panel', p: 13, x: 340, y: 18, w: 104, h: 52, cls: 'd-plate', r: 2, tip: 'External battery connector', lines: ['EXT BATTERY', '48 V DC'], center: true },
    ] },
  },
},
{
  id: 'pdu', track: 'sys', name: 'Switched rack PDU', short: 'PDU', level: 'Intermediate',
  eyebrow: 'Power · metered and switched', tagline: 'A power strip you can log into',
  intro: 'A switched PDU distributes power inside a rack and lets you measure and control each outlet over the network. When a server hangs so hard its BMC is unreachable, power-cycling its outlet from your desk is the last remote option before a site visit.',
  stats: [['Outlets', '8 × C13'], ['Input', '16 A, 230 V'], ['Metering', 'Per outlet'], ['Switching', 'Per outlet'], ['Height', '1U'], ['Price', '≈ $600–1,500']],
  specs: [['Outlets', '8 × C13, each switchable and metered'], ['Input', 'Fixed C20 cord, 16 A'], ['Protection', 'Breaker per bank'], ['Management', 'Web, SSH, SNMP; per-outlet power-on delays'], ['Sensors', 'Optional temperature and humidity probes'], ['Mounting', '1U horizontal (vertical 0U models fit beside the rails)']],
  parts: [
    { n: 1, name: 'Rack ears', cat: 'passive', q: 'the rack ears', desc: 'Mount the PDU; vertical models mount in the rack’s side channel instead.' },
    { n: 2, name: 'C13 outlets', cat: 'power', q: 'the outlets', desc: 'Each can be switched off, on or cycled remotely. Label which server each feeds before you need to cycle one.' },
    { n: 3, name: 'Outlet LEDs', cat: 'status', q: 'the per-outlet lights', desc: 'Show which outlets are switched on.' },
    { n: 4, name: 'Current display', cat: 'status', q: 'the current display', desc: 'Total amps drawn. Keep each feed under about 80% of its rating so the other feed can take the load if one fails.' },
    { n: 5, name: 'Network port', cat: 'mgmt', q: 'the network management port', desc: 'Web, SSH and SNMP. Keep it on the management network.' },
    { n: 6, name: 'Serial console', cat: 'mgmt', q: 'the serial console port', desc: 'Initial setup and recovery.' },
    { n: 7, name: 'Breaker', cat: 'control', q: 'the breaker', desc: 'Trips on overload, cutting the whole bank. Find out why before resetting it.' },
    { n: 8, name: 'Input cord', cat: 'power', q: 'the input', desc: 'Feeds from the UPS or a building circuit. Racks usually get two PDUs on two different feeds.' },
    { n: 9, name: 'Ground point', cat: 'power', q: 'the grounding point', desc: 'Bonds the PDU to the rack earth.' },
  ],
  strengths: ['Remote power-cycle when everything else is unreachable', 'Per-outlet metering shows real power use and capacity', 'Staggered power-on avoids tripping breakers after an outage', 'Alerts before a feed is overloaded'],
  pitfalls: ['Cycling the wrong outlet takes down the wrong server: label outlets', 'Loading both feeds above 50% means losing one feed overloads the other', 'Default credentials on PDUs are a well-known attack path', 'A tripped breaker is a symptom: find the overload first'],
  ports: [{ cat: 'power', title: 'Outlets', text: 'C13 sockets, switched and metered one by one.' }, { cat: 'mgmt', title: 'Management', text: 'Network and serial, like any other appliance.' }, { cat: 'control', title: 'Breaker', text: 'Protection for the bank: it trips before the building’s does.' }],
  code: { lang: 'SSH and SNMP', title: 'Power-cycling a hung server from your desk', text: `# Which outlet feeds the server? (label it at install time!)
ssh admin@pdu-r12a  "olStatus all"

# Cycle outlet 3: off, wait, on
ssh admin@pdu-r12a  "olReboot 3"

# Read total current over SNMP (vendor MIB)
snmpget -v2c -c monitor pdu-r12a .1.3.6.1.4.1.318.1.1.12.2.3.1.1.2.1` },
  uses: ['Remote sites without staff', 'Power capacity planning', 'Staggered start-up after outages', 'Last-resort recovery of hung equipment'],
  facts: ['Two PDUs on two separate feeds, with each server’s two PSUs split across them, is called A+B power: either feed can fail without an outage.', 'C13 is the socket on the PDU; C14 is the matching plug on the server’s cable. C19/C20 are the bigger 16 A versions.'],
  compare: { space: '1U (or 0U vertical)', ports: '8× C13, network, serial', power: 'From the UPS or building feed', manage: 'Web, SSH, SNMP', price: '≈ $600–1,500' },
  views: {
    front: { label: 'Front', shapes: [
      { t: 'ears', p: 1, x: 0, w: RU_W, h: RU_H },
      { t: 'body', x: 16, y: 0, w: RU_W - 32, h: RU_H, r: 1.5, tone: 'dark' },
      { t: 'lcd', p: 4, x: 26, y: 8, w: 46, h: 16, lines: ['6.4 A', 'BANK 1'] },
      { t: 'rj45', p: 5, x: 82, y: 8, n: 1, tip: 'Network management', leds: true, label: 'NET' },
      { t: 'rj45', p: 6, x: 82, y: 26, n: 1, tip: 'Serial console (RJ45)', mgmt: true, label: 'SER', labelBelow: true },
      { t: 'outlet', p: 2, x: 120, y: 18, n: 8, pitch: [32, 0], tip: 'Outlet {n} · C13, switched and metered', leds: true, ledP: 3, numbers: true },
      { t: 'rocker', p: 7, x: 400, y: 22, label: 'BREAKER', big: true },
      { t: 'text', x: 418, y: 26, s: '16A', size: 3.6, weight: 700 },
    ] },
    rear: { label: 'Rear', shapes: [
      { t: 'body', x: 16, y: 0, w: RU_W - 32, h: RU_H, r: 1.5, tone: 'dark' },
      { t: 'plug', p: 8, x: 40, y: 12, w: 40, h: 20, tip: 'Input cord · C20, 16 A' },
      { t: 'text', x: 86, y: 25, s: 'INPUT 230V 16A', size: 3.4, weight: 700 },
      { t: 'lug', p: 9, x: 440, y: 22 },
      { t: 'vent', x: 150, y: 10, w: 220, h: 24, dir: 'v' },
    ] },
  },
},
{
  id: 'nas', track: 'sys', name: '4-bay NAS', short: 'NAS', level: 'Beginner',
  eyebrow: 'Storage · RAID · file shares', tagline: 'Shared storage for a small office',
  intro: 'A network-attached storage box is a small Linux server built for files: four disks in a RAID, shared over SMB and NFS, plus snapshots and backup jobs. In small offices it is often the file server, the backup target and the thing nobody has updated in three years.',
  stats: [['Bays', '4 × 3.5″'], ['RAID', '1, 5, 6, 10'], ['Network', '2 × 1 GbE'], ['Snapshots', 'Btrfs/ZFS'], ['Power', '≈ 30–45 W'], ['Price', '≈ $400–700']],
  specs: [['Drives', '4 hot-swap bays for 3.5″ or 2.5″ disks'], ['Protocols', 'SMB, NFS, iSCSI, rsync'], ['Protection', 'RAID plus copy-on-write snapshots'], ['Network', '2 × 1 GbE, link aggregation'], ['Management', 'Web interface, SSH, vendor app'], ['Power', '12 V DC external adapter']],
  parts: [
    { n: 1, name: 'Drive bays', cat: 'fiber', q: 'the drive bays', desc: 'Tool-less trays. When a disk fails, replace exactly the one with the amber LED, then let the rebuild finish before touching anything else.' },
    { n: 2, name: 'Status LEDs', cat: 'status', q: 'the status lights', desc: 'System status, network activity and per-disk health.' },
    { n: 3, name: 'Power button', cat: 'control', q: 'the power button', desc: 'A short press shuts down cleanly.' },
    { n: 4, name: 'Front USB port', cat: 'mgmt', q: 'the front USB port', desc: 'Plug in a camera card or drive and copy it to a share.' },
    { n: 5, name: 'Copy button', cat: 'control', q: 'the one-touch copy button', desc: 'Starts the USB copy without logging in.' },
    { n: 6, name: 'Cooling fans', cat: 'passive', q: 'the cooling fans', desc: 'Disks fail faster when hot. Dust here shortens disk life.' },
    { n: 7, name: 'Network ports', cat: 'eth', q: 'the network ports', desc: 'Two gigabit ports: use both to different switch ports for redundancy or bond them for throughput.' },
    { n: 8, name: 'Rear USB', cat: 'mgmt', q: 'the rear USB port', desc: 'For a USB backup drive or a UPS status cable.' },
    { n: 9, name: 'DC power input', cat: 'power', q: 'the power input', desc: 'From the external adapter, ideally through a UPS so writes aren’t cut off mid-way.' },
    { n: 10, name: 'Reset pinhole', cat: 'control', q: 'the reset pinhole', desc: 'A short press resets the admin password and network settings; a long press can reset more. Read the manual first.' },
    { n: 11, name: 'Security slot', cat: 'passive', q: 'the security slot', desc: 'Locks the NAS to a shelf in shared spaces.' },
  ],
  strengths: ['Cheap, quiet shared storage for small teams', 'Snapshots undo deletions and many ransomware attacks', 'RAID keeps it running through a disk failure', 'Doubles as a backup target for PCs and servers'],
  pitfalls: ['RAID is not a backup: snapshots and an off-site copy are separate jobs', 'Exposed to the internet, NAS boxes are frequent ransomware targets', 'Firmware updates get skipped for years', 'Mixing disk sizes or SMR disks causes slow, risky rebuilds'],
  ports: [{ cat: 'fiber', title: 'Drive bays', text: 'Four hot-swap bays with per-disk LEDs.' }, { cat: 'eth', title: 'Network', text: 'Two gigabit ports for redundancy or throughput.' }, { cat: 'mgmt', title: 'USB', text: 'Front copy port; rear port for a backup disk or UPS signalling.' }],
  code: { lang: 'SSH · Linux-based NAS', title: 'Checking the array and snapshots', text: `# RAID state and rebuild progress (mdadm-based NAS)
cat /proc/mdstat
sudo mdadm --detail /dev/md0

# Disk health
sudo smartctl -a /dev/sdb | grep -E "Reallocated|Pending|Result"

# Btrfs snapshots of the share
sudo btrfs subvolume list /volume1 | grep snapshot` },
  uses: ['Shared office files', 'Backup target for PCs and servers', 'Media and video storage', 'A home lab for RAID, NFS and SMB'],
  facts: ['A RAID rebuild reads every sector of every remaining disk. With large disks that can take more than a day, and a second failure during it loses a RAID 5 array.', 'Copy-on-write file systems make snapshots almost free: only changed blocks take extra space.'],
  compare: { space: 'Desktop (rack models: 1–2U)', ports: '2× 1 GbE, USB', power: '12 V adapter, ≈ 40 W', manage: 'Web interface, SSH', price: '≈ $400–700 (diskless)' },
  views: {
    front: { label: 'Front', shapes: [
      { t: 'body', x: 0, y: 0, w: 176, h: 160, r: 6, tone: 'dark' },
      { t: 'bay', p: 1, x: 10, y: 12, n: 4, cols: 4, pitch: [32, 0], w: 30, h: 124, fault: 2, tip: 'Bay {n} · 3.5″' },
      { t: 'leds', p: 2, x: 148, y: 16, gap: 9, dir: 'v', items: [['STATUS', 'on'], ['LAN', 'blink'], ['DISK 1', 'on'], ['DISK 2', 'on'], ['DISK 3', 'amber'], ['DISK 4', 'on']] },
      { t: 'btn', p: 3, x: 156, y: 116, label: 'POWER', r: 3.2 },
      { t: 'usb', p: 4, x: 142, y: 140, tip: 'Front USB · copy port' },
      { t: 'btn', p: 5, x: 22, y: 148, label: '', r: 2.2 },
      { t: 'text', x: 28, y: 149.5, s: 'COPY', size: 2.6, weight: 700 },
    ] },
    rear: { label: 'Rear', shapes: [
      { t: 'body', x: 0, y: 0, w: 176, h: 160, r: 6, tone: 'dark' },
      { t: 'fan', p: 6, x: 52, y: 56, r: 34 },
      { t: 'fan', p: 6, x: 124, y: 56, r: 34 },
      { t: 'rj45', p: 7, x: 24, y: 112, n: 2, pitch: [18, 0], tip: 'LAN {n} · 1 GbE', leds: true, label: 'LAN 1 · 2' },
      { t: 'usb', p: 8, x: 72, y: 115, tip: 'Rear USB' },
      { t: 'dc', p: 9, x: 104, y: 118, label: '12V' },
      { t: 'pin', p: 10, x: 124, y: 118, label: 'RESET' },
      { t: 'lock', p: 11, x: 148, y: 118 },
    ] },
  },
},
// ═══════════════════════════════════════ SECURITY
{
  id: 'seckey', track: 'sec', name: 'Hardware security key', short: 'Security key', level: 'Beginner',
  eyebrow: 'Authentication · FIDO2 / passkeys', tagline: 'The login method phishing can’t steal',
  intro: 'A hardware security key proves who you are with a private key that never leaves the device. Because it checks the real website address before it answers, a pixel-perfect phishing page gets nothing. It is the strongest everyday defence against account takeover.',
  stats: [['Standard', 'FIDO2 / WebAuthn'], ['Connect', 'USB-C + NFC'], ['Keys', '100 passkeys'], ['Battery', 'None'], ['Waterproof', 'IP68'], ['Price', '≈ $25–80']],
  specs: [['Protocols', 'FIDO2/WebAuthn (passkeys), FIDO U2F; many models add OTP and smart card (PIV)'], ['Connection', 'USB-C, plus NFC for phones'], ['User presence', 'Touch the sensor to approve each sign-in'], ['User verification', 'Optional PIN on the key itself'], ['Storage', 'Up to ~100 resident passkeys; unlimited non-resident credentials'], ['Recovery', 'Register two keys, keep the spare somewhere safe']],
  parts: [
    { n: 1, name: 'USB-C connector', cat: 'mgmt', q: 'the USB-C connector', desc: 'Plugs into a laptop or phone. No drivers: it identifies as a standard security key.' },
    { n: 2, name: 'Touch sensor', cat: 'control', q: 'the touch sensor', desc: 'You touch it to approve. Malware on the computer can’t press it for you.' },
    { n: 3, name: 'Status LED', cat: 'status', q: 'the status light', desc: 'Blinks when a site is waiting for your touch.' },
    { n: 4, name: 'Key ring hole', cat: 'passive', q: 'the key ring hole', desc: 'Keep it on your keys: a security key in a drawer protects nothing.' },
    { n: 5, name: 'NFC antenna', cat: 'wireless', q: 'the NFC area', desc: 'Tap it on a phone to sign in without plugging in.' },
    { n: 6, name: 'Model and serial', cat: 'passive', q: 'the serial number', desc: 'Helps IT revoke the right key when one is lost.' },
  ],
  strengths: ['Phishing-resistant: the key checks the site’s real address', 'Nothing to type, nothing to intercept', 'No battery, no network, no phone needed', 'One key works for many accounts'],
  pitfalls: ['Lose your only key and you’re locked out: register a spare', 'Not every old system supports FIDO2', 'Users must protect the key’s PIN like a card PIN', 'SMS or email fallback undoes the protection if attackers can use it'],
  ports: [{ cat: 'mgmt', title: 'USB-C', text: 'Plug in and touch: the computer passes the site’s request to the key.' }, { cat: 'wireless', title: 'NFC', text: 'Tap on a phone to sign in.' }, { cat: 'control', title: 'Touch', text: 'Proof that a human is present for each sign-in.' }],
  code: { lang: 'Terminal · open-source tools', title: 'Inspecting and managing a key', text: `# List FIDO devices and their capabilities (libfido2)
fido2-token -L
fido2-token -I /dev/hidraw4

# Vendor CLI example: list stored passkeys (prompts for PIN)
ykman fido credentials list

# SSH with a hardware-backed key: the private key never leaves the device
ssh-keygen -t ed25519-sk -O resident -C "laptop + key"` },
  uses: ['Admin and privileged accounts', 'Email and identity provider sign-in', 'SSH keys that can’t be copied', 'Protecting executives and finance staff from phishing'],
  facts: ['FIDO2 keys sign a challenge that includes the website’s origin. A lookalike domain produces a different origin, so the signature is useless to an attacker.', 'Google reported that after moving staff to security keys, none of its 85,000+ employees fell victim to a successful account phishing attack.'],
  compare: { protects: 'Phishing and password theft', iface: 'USB-C, NFC', power: 'Powered by the host', manage: 'Identity provider, vendor tool', price: '≈ $25–80' },
  views: {
    front: { label: 'Top', shapes: [
      { t: 'plug', p: 1, x: -10, y: 6, w: 11, h: 7, tip: 'USB-C connector' },
      { t: 'body', x: 0, y: 0, w: 54, h: 19, r: 4, tone: 'dark' },
      { t: 'contact', p: 2, x: 22, y: 9.5, r: 5.4 },
      { t: 'leds', p: 3, x: 34, y: 9.5, gap: 0, items: [['', 'blink']] },
      { t: 'hole', p: 4, x: 47, y: 9.5, r: 2.6, tip: 'Key ring hole' },
    ] },
    rear: { label: 'Bottom', shapes: [
      { t: 'plug', p: 1, x: -10, y: 6, w: 11, h: 7, tip: 'USB-C connector' },
      { t: 'body', x: 0, y: 0, w: 54, h: 19, r: 4, tone: 'dark' },
      { t: 'panel', p: 5, x: 6, y: 3, w: 30, h: 13, cls: 'd-nfc', r: 3, tip: 'NFC antenna', lines: ['NFC'], center: true, size: 3 },
      { t: 'panel', p: 6, x: 38, y: 4, w: 13, h: 11, cls: 'd-label', r: 1, tip: 'Model and serial', lines: ['5C', '#2291'], size: 2.2, ink: 'dark', center: true },
      { t: 'hole', p: 4, x: 47, y: 9.5, r: 2.6, tip: 'Key ring hole' },
    ] },
  },
},
{
  id: 'camera', track: 'sec', name: 'PoE IP dome camera', short: 'IP camera', level: 'Intermediate',
  eyebrow: 'Physical security · 4 MP · PoE', tagline: 'A security device that is also a network risk',
  intro: 'An IP camera records video to a network video recorder over Ethernet, powered by PoE. It protects a building, and it is also a small Linux computer on your network: cameras are among the most commonly hijacked devices when they keep default passwords or sit on the same network as everything else.',
  stats: [['Resolution', '4 MP'], ['Night vision', '30 m IR'], ['Rating', 'IP67 / IK10'], ['Power', 'PoE · 7 W'], ['Storage', 'microSD + NVR'], ['Price', '≈ $150–500']],
  specs: [['Video', '2560 × 1440 at 30 fps, H.265'], ['Night vision', 'Infrared LEDs with automatic day/night switch'], ['Network', 'Gigabit Ethernet with PoE (802.3af)'], ['Standards', 'ONVIF for recorder interoperability, RTSP streams'], ['Storage', 'microSD for edge recording when the network drops'], ['Housing', 'Vandal-resistant dome (IK10), weatherproof (IP67)']],
  parts: [
    { n: 1, name: 'Dome cover', cat: 'passive', q: 'the dome cover', desc: 'Vandal-resistant polycarbonate. Smudges and spider webs cause most “blurry at night” complaints.' },
    { n: 2, name: 'Lens and sensor', cat: 'status', q: 'the lens', desc: 'Sets the field of view. Wide lenses see more but identify faces at a shorter distance.' },
    { n: 3, name: 'Infrared LEDs', cat: 'wireless', q: 'the infrared LEDs', desc: 'Light the scene for night vision, invisible to people.' },
    { n: 4, name: 'Light sensor', cat: 'status', q: 'the light sensor', desc: 'Switches between colour day mode and infrared night mode.' },
    { n: 5, name: 'Microphone', cat: 'status', q: 'the microphone', desc: 'Recording audio is restricted by law in many places: often disabled.' },
    { n: 6, name: 'Mounting plate', cat: 'passive', q: 'the mounting plate', desc: 'Fix it high enough to be hard to reach, low enough to see faces.' },
    { n: 7, name: 'PoE network port', cat: 'eth', q: 'the network port', desc: 'Power and data on one cable. Put cameras on their own VLAN that can only reach the recorder.' },
    { n: 8, name: 'Reset button', cat: 'control', q: 'the reset button', desc: 'Restores factory defaults. Anyone with physical access can do this, which is why mounting height matters.' },
    { n: 9, name: 'microSD slot', cat: 'mgmt', q: 'the microSD slot', desc: 'Keeps recording locally when the network or recorder is down.' },
    { n: 10, name: 'Alarm I/O terminals', cat: 'control', q: 'the alarm terminals', desc: 'Connect door contacts or sirens to trigger recording or alarms.' },
  ],
  strengths: ['One cable for power and video', 'Records locally when the network fails', 'ONVIF works with most recorders', 'Infrared night vision without visible light'],
  pitfalls: ['Default passwords and old firmware make cameras easy to hijack', 'On a flat network a hacked camera can reach everything else', 'Cloud features can send video to servers you didn’t intend', 'Pointing into private spaces breaks privacy law'],
  ports: [{ cat: 'eth', title: 'PoE Ethernet', text: 'Power and video over one cable to a PoE switch.' }, { cat: 'mgmt', title: 'microSD', text: 'Edge recording as a fallback.' }, { cat: 'control', title: 'Alarm I/O', text: 'Wired inputs and outputs for doors and sirens.' }],
  code: { lang: 'Network checks', title: 'Auditing cameras on your network', text: `# Find devices listening on RTSP (554) and web (80/443)
nmap -p 80,443,554 --open 10.0.60.0/24

# Can the camera VLAN reach anything except the recorder? It shouldn't.
# (run from a host on the camera VLAN)
nc -zv 10.0.5.10 445    # file server: expect "timed out"
nc -zv 10.0.60.5 554    # recorder:    expect "succeeded"

# Firewall rule idea: cameras may only talk to the NVR
#   allow  10.0.60.0/24 -> 10.0.60.5  tcp/554,8000
#   deny   10.0.60.0/24 -> any` },
  uses: ['Entrances, car parks and loading docks', 'Server rooms and cash handling areas', 'Retail loss prevention', 'Verifying alarms remotely'],
  facts: ['The 2016 Mirai botnet took down major websites using hundreds of thousands of hijacked cameras and DVRs, most still using factory passwords.', 'To identify a face, guidance typically asks for around 250 pixels per metre at that distance; wide lenses run out of pixels quickly.'],
  compare: { protects: 'Theft and intrusion (physical)', iface: 'RJ45 PoE, microSD, alarm I/O', power: 'PoE from the switch', manage: 'Web UI, recorder (NVR), ONVIF', price: '≈ $150–500' },
  views: {
    front: { label: 'Face', shapes: [
      { t: 'disc', p: 1, cx: 100, cy: 100, r: 92 },
      { t: 'irring', p: 3, cx: 100, cy: 100, r: 44, n: 14, dot: 3 },
      { t: 'lens', p: 2, cx: 100, cy: 100, r: 26, tip: 'Lens and image sensor' },
      { t: 'hole', p: 4, x: 100, y: 160, r: 2.2, tip: 'Light sensor' },
      { t: 'hole', p: 5, x: 100, y: 40, r: 1.4, tip: 'Microphone' },
    ] },
    rear: { label: 'Back', shapes: [
      { t: 'disc', cx: 100, cy: 100, r: 92, back: true },
      { t: 'bracket', p: 6, cx: 100, cy: 100, r: 70 },
      { t: 'well', x: 64, y: 78, w: 72, h: 44 },
      { t: 'rj45', p: 7, x: 70, y: 86, n: 1, tip: 'Gigabit Ethernet · PoE in', ink: 'dark', leds: true, label: 'PoE' },
      { t: 'pin', p: 8, x: 96, y: 92, label: 'RESET', ink: 'dark' },
      { t: 'sd', p: 9, x: 110, y: 88, w: 12, label: 'SD', ink: 'dark' },
      { t: 'terminal', p: 10, x: 96, y: 104, n: 4, labels: ['IN', 'G', 'OUT', 'G'], ink: 'dark' },
    ] },
  },
},
{
  id: 'reader', track: 'sec', name: 'Door access reader', short: 'Badge reader', level: 'Intermediate',
  eyebrow: 'Physical access · card + PIN', tagline: 'Who walked through which door, and when',
  intro: 'A badge reader controls a door: it reads a card or phone, optionally asks for a PIN, and passes the identity to an access controller that decides whether to unlock. Its security depends on the card technology, the wiring behind it and who can reach that wiring.',
  stats: [['Cards', 'MIFARE DESFire EV3'], ['Mobile', 'NFC + Bluetooth'], ['PIN', '12-key pad'], ['Protocol', 'OSDP v2'], ['Rating', 'IP65 outdoor'], ['Price', '≈ $150–400']],
  specs: [['Card technology', '13.56 MHz secure cards (DESFire); legacy 125 kHz proximity optional'], ['Mobile credentials', 'Phone wallet badges over NFC and Bluetooth'], ['Wiring', 'OSDP over RS-485 (encrypted) or legacy Wiegand'], ['Multi-factor', 'Card plus PIN for sensitive rooms'], ['Tamper', 'Rear tamper switch reports removal from the wall'], ['Power', '12 V DC from the access controller']],
  parts: [
    { n: 1, name: 'Card reading area', cat: 'wireless', q: 'where you tap the card', desc: 'Reads cards and phones. Old 125 kHz proximity cards can be copied in seconds with cheap tools.' },
    { n: 2, name: 'Status LED', cat: 'status', q: 'the status light', desc: 'Green for granted, red for denied. Driven by the controller, not the reader.' },
    { n: 3, name: 'PIN keypad', cat: 'control', q: 'the PIN keypad', desc: 'A second factor: a stolen card alone doesn’t open the server room.' },
    { n: 4, name: 'Security screw', cat: 'passive', q: 'the security screw', desc: 'A tamper-resistant screw holds the reader to its back plate.' },
    { n: 5, name: 'Wiring terminals', cat: 'eth', q: 'the wiring terminals', desc: 'OSDP (RS-485) or Wiegand to the controller. Wiegand is unencrypted: anyone who reaches these wires can sniff or replay badges.' },
    { n: 6, name: 'Tamper switch', cat: 'control', q: 'the tamper switch', desc: 'Pressed by the wall when mounted. Prising the reader off releases it and raises an alarm.' },
    { n: 7, name: 'Mounting holes', cat: 'passive', q: 'the mounting holes', desc: 'Fix the back plate to the wall or a standard electrical box.' },
  ],
  strengths: ['Every door opening is logged against a person', 'Lost badges are revoked instantly, unlike keys', 'Card plus PIN for sensitive areas', 'Phones can carry badges'],
  pitfalls: ['125 kHz proximity cards are trivially cloned', 'Wiegand wiring is unencrypted and spoofable', 'Tailgating defeats any reader: people hold doors open', 'Leavers’ badges must be disabled the same day their account is'],
  ports: [{ cat: 'wireless', title: 'Card and phone', text: '13.56 MHz secure cards and mobile badges.' }, { cat: 'eth', title: 'Controller wiring', text: 'OSDP v2 with secure channel, or legacy Wiegand.' }, { cat: 'control', title: 'Tamper', text: 'Reports removal from the wall.' }],
  code: { lang: 'Access control audit', title: 'Questions to ask about any badge system', text: `Card technology   125 kHz prox?  -> replace with DESFire EV2/EV3
Reader wiring     Wiegand?       -> OSDP v2 with Secure Channel
Controller        default creds? -> change; firmware current?
Leavers           badge disabled with the account, same day?
Logs              door-held-open and forced-door alarms monitored?
Tailgating        sensitive doors: mantrap, turnstile or camera?` },
  uses: ['Office entrances and floors', 'Server rooms and comms cupboards (card + PIN)', 'Car parks and gates', 'Time and attendance'],
  facts: ['The Wiegand protocol dates from the 1980s and sends badge numbers in clear text; devices that sniff and replay them fit behind a reader.', 'OSDP (Open Supervised Device Protocol) adds encryption and supervision, so cutting or tampering with the wire raises an alarm.'],
  compare: { protects: 'Unauthorised physical entry', iface: 'NFC/BLE, OSDP or Wiegand', power: '12 V from the controller', manage: 'Access-control software', price: '≈ $150–400' },
  views: {
    front: { label: 'Front', shapes: [
      { t: 'body', x: 0, y: 0, w: 80, h: 150, r: 10, tone: 'dark' },
      { t: 'panel', p: 1, x: 10, y: 10, w: 60, h: 46, cls: 'd-cardzone', r: 6, tip: 'Card and phone reading area', lines: [')))', 'TAP HERE'], center: true, size: 4 },
      { t: 'leds', p: 2, x: 40, y: 64, gap: 0, items: [['', 'on']] },
      { t: 'keypad', p: 3, x: 15, y: 74, cols: 3, rows: 4, pitch: 17, pitchY: 15 },
      { t: 'screw', p: 4, x: 40, y: 143 },
    ] },
    rear: { label: 'Rear', shapes: [
      { t: 'body', x: 0, y: 0, w: 80, h: 150, r: 10, tone: 'dark' },
      { t: 'terminal', p: 5, x: 18, y: 40, n: 8, labels: ['+12', 'GND', 'A', 'B', 'D0', 'D1', 'LED', 'BZ'], label: 'OSDP / WIEGAND' },
      { t: 'btn', p: 6, x: 40, y: 90, label: 'TAMPER', r: 3 },
      { t: 'hole', p: 7, x: 40, y: 14, r: 2.6, tip: 'Mounting hole' },
      { t: 'hole', p: 7, x: 40, y: 130, r: 2.6, tip: 'Mounting hole' },
    ] },
  },
},
{
  id: 'hsm', track: 'sec', name: 'Network hardware security module', short: 'HSM', level: 'Advanced',
  eyebrow: 'Cryptography · FIPS 140-3 Level 3 · 1U', tagline: 'Where the most important keys live',
  intro: 'A hardware security module generates, stores and uses cryptographic keys inside tamper-resistant hardware, so the keys never exist in a server’s memory. Certificate authorities, payment systems and code signing rely on them. Administration needs several people with smart cards present at once.',
  stats: [['Certification', 'FIPS 140-3 L3'], ['RSA-2048', '≈ 10,000 sign/s'], ['Keys', 'Millions'], ['Quorum', 'M of N cards'], ['Power', '2 × hot-swap'], ['Price', '≈ $15,000–40,000']],
  specs: [['Purpose', 'Generate, store and use keys that must never leave hardware'], ['Interfaces', 'PKCS#11, Microsoft CNG/KSP, Java JCE, KMIP'], ['Tamper response', 'Opening or probing the case erases all key material'], ['Administration', 'Quorum of smart cards (for example 3 of 5) for sensitive operations'], ['Network', '2 × 1/10 GbE, separate management'], ['Backup', 'Encrypted key backup to another HSM or token']],
  parts: [
    { n: 1, name: 'Rack ears', cat: 'passive', q: 'the rack ears', desc: 'Mounted in a locked rack, in a locked room, with cameras: physical security is part of its certification.' },
    { n: 2, name: 'Status display', cat: 'status', q: 'the display', desc: 'Shows the HSM’s state: initialised, activated, or in a tamper alarm.' },
    { n: 3, name: 'Keypad', cat: 'control', q: 'the keypad', desc: 'PIN entry that never passes through a computer that could be compromised.' },
    { n: 4, name: 'Smart card slots', cat: 'mgmt', q: 'the smart card slots', desc: 'Administrators and operators insert their cards. Sensitive actions need several cards at once, so no single person can act alone.' },
    { n: 5, name: 'USB port', cat: 'mgmt', q: 'the USB port', desc: 'For a backup token or PIN-entry device. Usually disabled except during key ceremonies.' },
    { n: 6, name: 'Tamper-evident seal', cat: 'passive', q: 'the tamper-evident seal', desc: 'Shows if the case has been opened. Check it, and record that you did, at every audit.' },
    { n: 7, name: 'Status LEDs', cat: 'status', q: 'the status lights', desc: 'Power, ready, tamper and alarm.' },
    { n: 8, name: 'Redundant power supplies', cat: 'power', q: 'the power supplies', desc: 'Hot-swappable: losing the HSM stops signing, payments or certificate issuance.' },
    { n: 9, name: 'Network ports', cat: 'eth', q: 'the network ports', desc: 'Client traffic. Only the application servers that need signing should reach them.' },
    { n: 10, name: 'Serial console', cat: 'mgmt', q: 'the serial console', desc: 'Local administration during setup and recovery.' },
  ],
  strengths: ['Keys can be used but never extracted', 'Tamper response erases keys on physical attack', 'Quorum controls stop a single insider', 'Certified for regulated industries (payments, PKI)'],
  pitfalls: ['Lose the quorum cards and you lose the keys: plan backups and spares', 'Expensive, and usually needed in pairs for availability', 'Access to the HSM’s API is still access to use the keys: protect the servers that call it', 'Key ceremonies need careful, recorded procedures'],
  ports: [{ cat: 'eth', title: 'Client network', text: 'Applications call the HSM over the network through PKCS#11 or similar.' }, { cat: 'mgmt', title: 'Cards and console', text: 'Smart cards for quorum administration; serial for local setup.' }, { cat: 'passive', title: 'Seal', text: 'The tamper-evident seal is checked at every audit.' }],
  code: { lang: 'PKCS#11 tools', title: 'Using a key that never leaves the HSM', text: `# List keys on the HSM partition (prompts for the partition PIN)
pkcs11-tool --module /usr/lib/hsm/libpkcs11.so --login --list-objects

# Sign a file: the data goes in, the signature comes out, the key stays put
pkcs11-tool --module /usr/lib/hsm/libpkcs11.so --login \\
  --sign --mechanism SHA256-RSA-PKCS --id 01 \\
  --input-file release.tar.gz --output-file release.sig

# Verify anywhere with the public key
openssl dgst -sha256 -verify release.pub -signature release.sig release.tar.gz` },
  uses: ['Certificate authorities (root and issuing keys)', 'Payment PIN and card processing', 'Code and firmware signing', 'Database and disk encryption key management'],
  facts: ['FIPS 140-3 Level 3 requires tamper response: opening the case must make the keys unrecoverable.', 'A root CA key ceremony is usually filmed and witnessed, with every step read from a script and signed off.'],
  compare: { protects: 'Key theft and insider misuse', iface: 'Network (PKCS#11), smart cards', power: '2 × hot-swap PSU', manage: 'Quorum smart cards, vendor CLI', price: '≈ $15,000–40,000' },
  views: {
    front: { label: 'Front', shapes: [
      { t: 'ears', p: 1, x: 0, w: RU_W, h: RU_H },
      { t: 'body', x: 16, y: 0, w: RU_W - 32, h: RU_H, r: 1.5, tone: 'steel' },
      { t: 'lcd', p: 2, x: 26, y: 8, w: 58, h: 20, lines: ['hsm-01  ACTIVE', 'FIPS L3  OK'] },
      { t: 'keypad', p: 3, x: 94, y: 6, cols: 4, rows: 3, pitch: 9.5, pitchY: 10.5 },
      { t: 'slot2', p: 4, x: 146, y: 10, w: 52, label: 'ADMIN CARD' },
      { t: 'slot2', p: 4, x: 210, y: 10, w: 52, label: 'OPERATOR CARD' },
      { t: 'usb', p: 5, x: 276, y: 10 },
      { t: 'leds', p: 7, x: 300, y: 9, gap: 8.5, dir: 'v', items: [['PWR', 'on'], ['READY', 'on'], ['TAMPER', 'off'], ['ALARM', 'off']] },
      { t: 'sticker', p: 6, x: 400, y: 8, w: 48, h: 26, lines: ['TAMPER EVIDENT', 'VOID IF REMOVED', 'SN 7731-0042'] },
    ] },
    rear: { label: 'Rear', shapes: [
      { t: 'body', x: 16, y: 0, w: RU_W - 32, h: RU_H, r: 1.5, tone: 'steel' },
      { t: 'rj45', p: 9, x: 30, y: 17, n: 2, pitch: [16, 0], tip: 'Client network {n}', leds: true, label: 'NET 1 · 2' },
      { t: 'dsub', p: 10, x: 76, y: 18.5, pins: 9, label: 'CONSOLE' },
      { t: 'vent', x: 110, y: 9, w: 190, h: 26, dir: 'v' },
      { t: 'psu', p: 8, x: 316, y: 5, w: 70, h: 34 },
      { t: 'psu', p: 8, x: 390, y: 5, w: 70, h: 34 },
    ] },
  },
},
);
