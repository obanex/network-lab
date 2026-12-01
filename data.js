// Network Lab device catalogue.
// Geometry is in millimetres-ish units; each view is a list of drawing primitives (see app.js PRIM).
// `p` on a primitive ties it to a numbered part, so hotspots, the quiz and the lesson all share one list.

const CATS = {
  eth:      { label: 'Copper ports',          hint: 'RJ45 Ethernet and RJ11 phone jacks' },
  fiber:    { label: 'Fiber and SFP',          hint: 'Light-based links and pluggable optics' },
  power:    { label: 'Power',                  hint: 'Inlets, jacks, supplies and grounding' },
  mgmt:     { label: 'Management',             hint: 'Console, USB and out-of-band ports' },
  wireless: { label: 'Radio',                  hint: 'Antennas and the radome that hides them' },
  control:  { label: 'Buttons',                hint: 'Reset, WPS, mode and power switches' },
  status:   { label: 'Status lights',          hint: 'LEDs and displays that report health' },
  passive:  { label: 'Body and mounting',      hint: 'Ears, vents, fans, labels and brackets' },
};

const RU_W = 482, RU_H = 44; // a 19-inch, 1U front panel: 482.6 × 44.45 mm

const DEVICES = [
// ───────────────────────────────────────────── 1
{
  id: 'home', name: 'Home Wi-Fi router', short: 'Home router', level: 'Beginner',
  eyebrow: 'Consumer · Wi-Fi 6', tagline: 'The box that runs almost every home network',
  intro: 'One box doing five jobs. It routes between your home network and the internet, switches traffic between its four LAN ports, broadcasts Wi-Fi, hands every device an address with DHCP, and hides the whole house behind the single public address your provider gives you (NAT). Learn this one and you have met every idea on this page in miniature.',
  stats: [['Wi-Fi', '6 · AX3000'], ['WAN', '1 × 1 GbE'], ['LAN', '4 × 1 GbE'], ['Bands', '2.4 + 5 GHz'], ['Power', '12 V ⎓ 1.5 A'], ['Price', '≈ $60–150']],
  specs: [
    ['Role', 'Router, 4-port switch, Wi-Fi access point, DHCP server and NAT in one box'],
    ['Wi-Fi', '802.11ax (Wi-Fi 6): up to 574 Mbps on 2.4 GHz plus 2402 Mbps on 5 GHz, which is where "AX3000" comes from'],
    ['Wired ports', '1 WAN + 4 LAN, 10/100/1000 Mbps, auto-MDIX (any cable works)'],
    ['Default address', '192.168.1.1/24 on most models; 192.168.0.1 is the other common choice'],
    ['DHCP pool', 'Usually 192.168.1.100–199 with 24-hour leases'],
    ['Security', 'WPA3-Personal with WPA2 fallback; the built-in firewall drops unsolicited inbound traffic'],
    ['USB', '1 × USB 3.0 for sharing a drive or printer'],
    ['Management', 'Web page at the default address, or the maker’s phone app'],
    ['Power', '12 V DC adapter, 10–15 W in normal use'],
    ['Size', '≈ 26 × 14 × 4 cm without the antennas'],
  ],
  parts: [
    { n: 1, name: 'Wi-Fi antennas', cat: 'wireless', q: 'the antennas', desc: 'Four external antennas shared by the 2.4 GHz and 5 GHz radios. They radiate sideways in a doughnut shape, so pointing some straight up and some sideways covers more floors than aiming them all at the ceiling.' },
    { n: 2, name: 'Status LEDs', cat: 'status', q: 'the status lights', desc: 'Power, Internet, 2.4G, 5G, LAN and WPS. An Internet light that is off or amber means the router has no working connection on the WAN side: check the modem or ONT first.' },
    { n: 3, name: 'WAN port', cat: 'eth', q: 'the port that connects to the modem or ONT', desc: 'The "Internet" port, often yellow or blue. It goes to your provider’s modem or fiber ONT and gets the public address. Plug a computer in here by mistake and nothing on the LAN will work.' },
    { n: 4, name: 'LAN ports 1–4', cat: 'eth', q: 'the LAN ports for wired devices', desc: 'A built-in 4-port gigabit switch for desktops, consoles, a NAS or another switch. Everything here sits on the same network as the Wi-Fi clients.' },
    { n: 5, name: 'USB 3.0 port', cat: 'mgmt', q: 'the USB port', desc: 'Shares a hard drive or printer with the whole network. Some routers can also take a 4G/5G USB modem as a backup internet link.' },
    { n: 6, name: 'DC power jack', cat: 'power', q: 'where the power adapter plugs in', desc: '12 V from the wall adapter, centre pin positive. Use the original adapter: a weaker one causes random reboots under load.' },
    { n: 7, name: 'Power button', cat: 'control', q: 'the power button', desc: 'Turns the router off and on. "Turn it off for ten seconds" really does fix a lot of hung connections, because it forces a fresh connection to the provider.' },
    { n: 8, name: 'Reset pinhole', cat: 'control', q: 'the reset pinhole', desc: 'Hold it in with a paperclip for about 10 seconds to wipe every setting back to factory defaults, including the Wi-Fi name and password. A short press usually just reboots.' },
    { n: 9, name: 'WPS button', cat: 'control', q: 'the WPS button', desc: 'Wi-Fi Protected Setup: press it, then press the matching button on a printer or extender and they pair without typing the password. Turn WPS off in settings if you never use it.' },
    { n: 10, name: 'Ventilation grille', cat: 'passive', q: 'the ventilation grille', desc: 'Lets heat out. A router squeezed into a cabinet or behind a TV runs hot, slows down and drops Wi-Fi clients.' },
  ],
  strengths: [
    'Everything a home needs in one box, set up in ten minutes',
    'DHCP and NAT mean new devices just work with no manual addressing',
    'Built-in firewall blocks unsolicited connections from the internet',
    'Cheap, and replacing it is as easy as moving two cables',
  ],
  pitfalls: [
    'Placement matters more than antennas: put it high and central, not in a cupboard',
    'Two routers chained together create "double NAT", which breaks gaming and VPNs. Put the second one in access-point mode',
    'Change the default admin password and keep the firmware updated',
    'The 4 LAN ports are a switch, not a router. Devices on them share the same network as Wi-Fi',
  ],
  ports: [
    { cat: 'eth', title: 'WAN and LAN', text: 'WAN faces the internet and gets the public address. LAN 1–4 face your home and share the 192.168.1.0/24 network with Wi-Fi. A router always sits between two networks; this one sits between exactly two.' },
    { cat: 'wireless', title: 'Two radios', text: '2.4 GHz reaches further and passes walls better; 5 GHz is much faster but shorter-range. Most routers show both under one Wi-Fi name and steer devices between them.' },
    { cat: 'control', title: 'Reset, WPS, power', text: 'A long press on Reset wipes settings. WPS pairs devices with a button press. The power button is the polite way to reboot.' },
    { cat: 'status', title: 'Lights', text: 'Read them left to right when something breaks: power, internet, radios, wired. The first one that looks wrong tells you where the problem is.' },
  ],
  code: { lang: 'Terminal · macOS / Linux (Windows notes in comments)', title: 'Find the fault, one hop at a time', text:
`# 1. What address did the router give me?
ipconfig getifaddr en0          # Windows: ipconfig
#    169.254.x.x means DHCP failed: the router never answered.

# 2. Can I reach the router itself?
ping -c 4 192.168.1.1           # Windows: ping 192.168.1.1
#    No reply: the problem is Wi-Fi or the cable, not the internet.

# 3. Can I reach the internet by number?
ping -c 4 8.8.8.8
#    Router answers but this fails: check the WAN cable and the modem.

# 4. Can I reach it by name?
nslookup example.com
#    Numbers work but names fail: it is a DNS problem.` },
  uses: ['A whole-home network for laptops, phones and TVs', 'A small office with up to about 20 devices', 'A lab network to practise DHCP, NAT and port forwarding', 'A wired backbone for a games console or NAS', 'An extra access point, using its AP mode, in a larger house'],
  facts: [
    'The name Wi-Fi was invented by a branding agency in 1999. "Wireless Fidelity" was a slogan added afterwards; the name never stood for anything.',
    'Almost every home router uses the same private ranges set aside in RFC 1918 in 1996, which is why millions of homes all have a 192.168.1.1.',
    'NAT was proposed in 1994 as a short-term fix for running out of IPv4 addresses. It is still holding the internet together three decades later.',
  ],
  compare: { layer: 'L3 router + L2 switch + Wi-Fi', ports: '1 WAN + 4 LAN + Wi-Fi', speed: '1 GbE · Wi-Fi to 2.4 Gbps', poe: '—', config: 'Web page or app', price: '≈ $60–150' },
  views: {
    front: { label: 'Front', shapes: [
      { t: 'antenna', p: 1, xs: [22, 88, 172, 238], y: -66, h: 70 },
      { t: 'body', x: 0, y: 0, w: 260, h: 44, r: 7, tone: 'dark' },
      { t: 'text', x: 20, y: 27, s: 'AX3000', size: 6, weight: 700 },
      { t: 'leds', p: 2, x: 74, y: 22, gap: 20, items: [['POWER', 'on'], ['INTERNET', 'on'], ['2.4G', 'blink'], ['5G', 'blink'], ['LAN', 'on'], ['WPS', 'off']] },
      { t: 'vent', p: 10, x: 200, y: 13, w: 44, h: 20, dir: 'v' },
    ] },
    rear: { label: 'Rear', shapes: [
      { t: 'antenna', p: 1, xs: [22, 88, 172, 238], y: -66, h: 70 },
      { t: 'body', x: 0, y: 0, w: 260, h: 44, r: 7, tone: 'dark' },
      { t: 'dc', p: 6, x: 20, y: 24, label: '12V' },
      { t: 'rocker', p: 7, x: 38, y: 24, label: 'ON/OFF' },
      { t: 'usb', p: 5, x: 52, y: 21, label: 'USB 3.0', blue: true, tip: 'USB 3.0 · shares a drive or printer' },
      { t: 'rj45', p: 3, x: 80, y: 15, n: 1, band: 'wan', names: ['WAN'], tip: 'WAN · Internet port, 1 Gbps', label: 'WAN' },
      { t: 'rj45', p: 4, x: 104, y: 15, n: 4, pitch: [16, 0], tip: 'LAN {n} · 1 Gbps', label: 'LAN 1 · 2 · 3 · 4', leds: true },
      { t: 'btn', p: 9, x: 184, y: 23, label: 'WPS' },
      { t: 'pin', p: 8, x: 200, y: 23, label: 'RESET' },
      { t: 'vent', p: 10, x: 214, y: 12, w: 32, h: 22, dir: 'v' },
    ] },
  },
},
// ───────────────────────────────────────────── 2
{
  id: 'ont', name: 'Fiber ONT', short: 'Fiber ONT', level: 'Beginner',
  eyebrow: 'Provider edge · GPON', tagline: 'Where the light from your provider turns into Ethernet',
  intro: 'The Optical Network Terminal is the first box your fiber provider installs. A thin glass fiber comes in carrying pulses of light; Ethernet comes out. It shares one fiber from the street with up to 64 neighbours using an unpowered optical splitter, and it is managed entirely by the provider. Your router plugs into its LAN port.',
  stats: [['Standard', 'GPON'], ['Down', '2.488 Gbps'], ['Up', '1.244 Gbps'], ['Split', 'up to 1:64'], ['Light', '1490 / 1310 nm'], ['Cost', 'ISP-supplied']],
  specs: [
    ['Role', 'Converts the provider’s passive optical network into Ethernet for your router'],
    ['Standard', 'ITU-T G.984 GPON. XGS-PON units reach 10 Gbps both ways'],
    ['Line rate', '2.488 Gbps down, 1.244 Gbps up, shared by everyone on the same splitter'],
    ['Wavelengths', '1490 nm downstream, 1310 nm upstream, both on the same single fiber'],
    ['Fiber connector', 'SC/APC: green, with an 8° angled end face that reduces reflections'],
    ['Ethernet', '1 × 1 GbE LAN to your router'],
    ['Phone', '1 × RJ11 for a landline delivered over the internet (VoIP)'],
    ['Management', 'Remotely by the provider; you usually cannot log in'],
    ['Power', '12 V DC, about 5–8 W. Many installs add a small battery backup for the phone line'],
  ],
  parts: [
    { n: 1, name: 'Fiber port (SC/APC)', cat: 'fiber', q: 'where the fiber from the street plugs in', desc: 'The green connector. Green means APC, an angled polish; a blue UPC connector will not mate properly with it. Never look into a fiber or the port: the light is invisible infrared and can damage your eye.' },
    { n: 2, name: 'PON LED', cat: 'status', q: 'the PON light', desc: 'Steady when the ONT has registered with the provider’s equipment. Blinking means it sees light but has not been authorised yet, which is normal for a few minutes after a new install.' },
    { n: 3, name: 'LOS LED', cat: 'status', q: 'the loss-of-signal light', desc: 'Loss Of Signal. Red or blinking red means no light is arriving: the fiber is unplugged, bent too tightly or cut. This is the one light worth reading to your provider over the phone.' },
    { n: 4, name: 'Power, LAN and phone LEDs', cat: 'status', q: 'the power, LAN and phone lights', desc: 'Power on, LAN lit when your router is connected, Phone lit when the voice line is registered.' },
    { n: 5, name: 'LAN port', cat: 'eth', q: 'the Ethernet port for your router', desc: 'Goes to the WAN port of your router. Use a decent Cat5e or better cable; a damaged one drops the link to 100 Mbps.' },
    { n: 6, name: 'Phone port (RJ11)', cat: 'eth', q: 'the phone port', desc: 'A narrower 6-position jack for an ordinary home phone. The ONT turns the call into internet traffic.' },
    { n: 7, name: 'Reset pinhole', cat: 'control', q: 'the reset pinhole', desc: 'Resets the ONT, after which the provider pushes its configuration again. Only press it when support asks you to.' },
    { n: 8, name: 'Power button', cat: 'control', q: 'the power button', desc: 'A full power cycle makes the ONT register with the network again from scratch.' },
    { n: 9, name: 'DC power jack', cat: 'power', q: 'the power jack', desc: '12 V in, often from a battery backup unit so the phone keeps working in a power cut.' },
    { n: 10, name: 'Serial-number label', cat: 'passive', q: 'the serial-number label', desc: 'The GPON serial number printed here is how the provider recognises your ONT on the network. Swap the box and support needs the new number.' },
  ],
  strengths: ['Fiber carries gigabit speeds over kilometres without losing signal', 'Immune to electrical interference and lightning on the line', 'No configuration on your side: plug in and wait for the PON light', 'The street splitter needs no power at all, so the network is simple to maintain'],
  pitfalls: ['Never bend the fiber tighter than a coin; tight bends leak light and cause LOS', 'Do not unplug the fiber connector to "reset" it; use the power button', 'Do not stare into the port or the fiber end, even when nothing seems to be lit', 'Speed is shared with neighbours on the same splitter, so evenings can be slower'],
  ports: [
    { cat: 'fiber', title: 'PON fiber', text: 'One single-mode fiber carries both directions: downstream at 1490 nm and upstream at 1310 nm. Your ONT only reads frames addressed to it, even though the light reaches every home on the splitter.' },
    { cat: 'eth', title: 'LAN and phone', text: 'LAN is plain gigabit Ethernet for your router’s WAN port. The RJ11 phone port carries an ordinary analogue phone line generated inside the ONT.' },
    { cat: 'status', title: 'PON and LOS', text: 'These two lights describe the fiber. PON steady and LOS dark is healthy. LOS red points at the fiber itself.' },
  ],
  code: { lang: 'Terminal · macOS / Linux', title: 'Is it the fiber, the ONT or the router?', text:
`# The ONT has no login for you, so test around it.

# 1. Router up? (it sits between you and the ONT)
ping -c 4 192.168.1.1

# 2. Does traffic leave your house at all?
traceroute -n 8.8.8.8            # Windows: tracert -d 8.8.8.8
#    Hop 1 = your router. Hop 2 = the provider's first router.
#    Stops after hop 1: the router has no WAN link -> check the ONT lights.

# 3. Read the ONT lights:
#    PON steady, LOS off  -> fiber fine, look at the router or WAN cable
#    PON blinking         -> registering, wait 5 minutes
#    LOS red              -> no light: call the provider` },
  uses: ['Gigabit home internet over fiber-to-the-home', 'Small offices on a business fiber plan', 'Phone service delivered over the same fiber', 'Learning how passive optical networks share one fiber'],
  facts: [
    'Light in glass travels at about two thirds of its speed in a vacuum, about 5 microseconds per kilometre, which is why fiber latency is quoted per kilometre.',
    'The splitter in the street is just shaped glass. It has no power and no electronics, which is what "passive" in PON means.',
    'Each split halves the light, so a 1:64 splitter loses about 18 dB. That loss budget limits how far GPON can reach: roughly 20 km.',
  ],
  compare: { layer: 'L1 optical / L2', ports: '1 PON + 1 LAN + phone', speed: 'GPON 2.5 Gbps shared', poe: '—', config: 'Provider only', price: 'ISP-supplied' },
  views: {
    front: { label: 'Front', shapes: [
      { t: 'body', x: 0, y: 0, w: 170, h: 40, r: 6, tone: 'white' },
      { t: 'text', x: 14, y: 14, s: 'GPON ONT', size: 4.4, weight: 700, ink: 'dark' },
      { t: 'leds', p: 4, x: 22, y: 25, gap: 26, ink: 'dark', items: [['POWER', 'on']] },
      { t: 'leds', p: 2, x: 48, y: 25, gap: 26, ink: 'dark', items: [['PON', 'on']] },
      { t: 'leds', p: 3, x: 74, y: 25, gap: 26, ink: 'dark', items: [['LOS', 'off']] },
      { t: 'leds', p: 4, x: 100, y: 25, gap: 26, ink: 'dark', items: [['LAN', 'blink'], ['PHONE', 'on']] },
    ] },
    rear: { label: 'Rear', shapes: [
      { t: 'body', x: 0, y: 0, w: 170, h: 40, r: 6, tone: 'white' },
      { t: 'fiber', p: 1, x: 12, y: 11, label: 'PON' },
      { t: 'rj45', p: 5, x: 34, y: 14, n: 1, tip: 'LAN · Gigabit Ethernet to your router', label: 'LAN', ink: 'dark', leds: true },
      { t: 'rj11', p: 6, x: 56, y: 16, label: 'TEL', ink: 'dark' },
      { t: 'pin', p: 7, x: 78, y: 21, label: 'RESET', ink: 'dark' },
      { t: 'btn', p: 8, x: 92, y: 21, label: 'POWER', ink: 'dark' },
      { t: 'dc', p: 9, x: 108, y: 21, label: '12V', ink: 'dark' },
      { t: 'sticker', p: 10, x: 122, y: 7, w: 40, h: 26, lines: ['GPON SN', 'GPON4A3F91C2', 'MAC 3C:84:6A:91:0C:2E'] },
    ] },
  },
},
// ───────────────────────────────────────────── 3
{
  id: 'switch8', name: '8-port gigabit switch', short: 'Unmanaged switch', level: 'Beginner',
  eyebrow: 'Layer 2 · Unmanaged', tagline: 'More ports, zero settings',
  intro: 'A switch connects devices on the same network and sends each frame only to the port where its destination lives. It learns where everyone is by reading the source MAC address of every frame that arrives. This one is unmanaged: there is nothing to configure, which is exactly why every desk, TV cabinet and lab bench has one.',
  stats: [['Ports', '8 × RJ45'], ['Speed', '1 Gbps'], ['Capacity', '16 Gbps'], ['MAC table', '4K entries'], ['Power', '12 V ⎓ 0.5 A'], ['Price', '≈ $15–25']],
  specs: [
    ['Role', 'Connects devices within one network (layer 2)'],
    ['Ports', '8 × 10/100/1000 Mbps RJ45 with auto-MDIX'],
    ['Switching capacity', '16 Gbps: 8 ports × 1 Gbps × 2 directions, so it never becomes the bottleneck'],
    ['Forwarding', 'Store-and-forward: each frame is checked for errors before it is passed on'],
    ['MAC address table', 'About 4,000 entries, each forgotten after 300 seconds of silence'],
    ['Buffer', '≈ 1–2 Mbit shared'],
    ['Extras', 'Energy-Efficient Ethernet (802.3az) saves power on idle ports'],
    ['Power', '12 V DC adapter, ≈ 3–5 W'],
    ['Body', 'Metal case, fanless, wall-mountable'],
  ],
  parts: [
    { n: 1, name: 'RJ45 ports 1–8', cat: 'eth', q: 'the Ethernet ports', desc: 'Every port is equal: there is no "uplink" port. Plug your router into any of them and the rest of the devices into the others. Auto-MDIX means straight and crossover cables both work.' },
    { n: 2, name: 'Link/activity LEDs', cat: 'status', q: 'the per-port link lights', desc: 'Steady when a cable is connected and the link is up, flickering when frames pass. On many switches green means 1 Gbps and amber means it fell back to 100 Mbps, which usually means a damaged cable.' },
    { n: 3, name: 'Power LED', cat: 'status', q: 'the power light', desc: 'On when the switch has power. If it is lit but no port lights come on, check the cables before blaming the switch.' },
    { n: 4, name: 'DC power jack', cat: 'power', q: 'the power jack', desc: '12 V from a small adapter. Some models can instead be powered by PoE from an upstream switch.' },
    { n: 5, name: 'Security slot', cat: 'passive', q: 'the security lock slot', desc: 'A Kensington slot for a cable lock, so the switch cannot walk away from a classroom or office desk.' },
    { n: 6, name: 'Ventilation slots', cat: 'passive', q: 'the ventilation slots', desc: 'The switch has no fan; the metal case and these slots carry the heat away. Do not stack things on it.' },
  ],
  strengths: ['Nothing to set up and nothing to break', 'Silent, fanless and draws only a few watts', 'Full speed on every port at once', 'Turns one wall jack into eight'],
  pitfalls: ['Connecting two of its ports to each other, or to the same other switch twice, makes a loop that floods the network. Unmanaged switches cannot stop it', 'No VLANs: everything plugged in is on the same network', 'You cannot see errors or traffic, so diagnosing problems is guesswork', 'A cheap 100 Mbps model will cap a gigabit connection'],
  ports: [
    { cat: 'eth', title: 'Eight equal ports', text: 'Each port is its own collision domain running full duplex, so two devices can talk at full speed in both directions at the same time.' },
    { cat: 'status', title: 'Port lights', text: 'The quickest test of a cable: no light at all means no electrical link, so try another cable or port before anything else.' },
    { cat: 'power', title: 'Power', text: 'A small 12 V adapter. Keep the original; a weak adapter makes ports drop under load.' },
  ],
  code: { lang: 'Terminal · macOS and Linux', title: 'Did the link come up at full speed?', text:
`# An unmanaged switch has no settings, so check from the computer.

# macOS: what speed did the Ethernet link negotiate?
ifconfig en0 | grep media
#   media: autoselect (1000baseT <full-duplex>)   <- good
#   media: autoselect (100baseTX <full-duplex>)   <- bad cable?

# Linux:
ethtool eth0 | grep -E 'Speed|Duplex|Link'
#   Speed: 1000Mb/s   Duplex: Full   Link detected: yes

# Which devices has your computer talked to through the switch?
arp -a` },
  uses: ['Adding ports behind a home router', 'A desk with a computer, printer and dock', 'A classroom bench of lab computers', 'A TV cabinet with a console, TV and streaming box', 'A practice network for packet capture'],
  facts: [
    'A switch learns MAC addresses passively: it writes down the source address of each frame and the port it arrived on. Until it knows where a destination is, it floods the frame out of every other port.',
    'Ethernet was invented at Xerox PARC in 1973. The original ran at 2.94 Mbps over a single thick coaxial cable shared by every computer.',
    'Before switches, hubs repeated every frame to every port, so only one device could talk at a time.',
  ],
  compare: { layer: 'L2', ports: '8 × RJ45', speed: '1 GbE', poe: '—', config: 'None', price: '≈ $15–25' },
  views: {
    front: { label: 'Front', shapes: [
      { t: 'body', x: 0, y: 0, w: 170, h: 30, r: 3, tone: 'dark' },
      { t: 'text', x: 14, y: 7.2, s: '8-PORT GIGABIT SWITCH', size: 3.2, weight: 700 },
      { t: 'rj45', p: 1, x: 14, y: 11, n: 8, pitch: [15, 0], tip: 'Port {n} · 1 Gbps', leds: true, ledP: 2 },
      { t: 'leds', p: 3, x: 150, y: 14, gap: 0, items: [['PWR', 'on']] },
    ] },
    rear: { label: 'Rear', shapes: [
      { t: 'body', x: 0, y: 0, w: 170, h: 30, r: 3, tone: 'dark' },
      { t: 'dc', p: 4, x: 22, y: 15, label: '12V ⎓ 0.5A' },
      { t: 'vent', p: 6, x: 44, y: 7, w: 82, h: 16, dir: 'v' },
      { t: 'lock', p: 5, x: 146, y: 13.5 },
    ] },
  },
},
// ───────────────────────────────────────────── 4
{
  id: 'switch24', name: '24-port PoE+ managed switch', short: 'Managed switch', level: 'Intermediate',
  eyebrow: 'Layer 2 · Managed · 1U', tagline: 'The backbone of every office and school',
  intro: 'A managed switch does everything the unmanaged one does, then lets you control it. Split one physical switch into separate networks with VLANs, power cameras and access points over the Ethernet cable with PoE+, stop loops with Spanning Tree, and watch every port’s traffic and errors. It lives in a rack and you talk to it through a console cable or SSH.',
  stats: [['Ports', '24 + 4 SFP+'], ['PoE budget', '370 W'], ['Per port', '30 W (PoE+)'], ['Uplinks', '4 × 10 Gbps'], ['VLANs', '4,094'], ['Price', '≈ $300–700']],
  specs: [
    ['Role', 'Layer 2 switching with VLANs, PoE and monitoring; many models add basic static routing'],
    ['Access ports', '24 × 10/100/1000 RJ45, all with PoE+'],
    ['Uplinks', '4 × SFP+ cages for 1 or 10 Gbps fiber or copper modules'],
    ['PoE', '802.3at (PoE+): up to 30 W per port at the switch, 25.5 W at the device; 370 W total budget'],
    ['Switching capacity', '128 Gbps, non-blocking'],
    ['VLANs', '802.1Q, IDs 1–4094'],
    ['Loop protection', 'Rapid Spanning Tree (802.1w)'],
    ['Management', 'Console (RJ45, 9600 baud), SSH, web interface, SNMP'],
    ['Form factor', '1U, 19-inch rack mount'],
    ['Power', '100–240 V AC internal supply'],
  ],
  parts: [
    { n: 1, name: 'Rack ears', cat: 'passive', q: 'the rack ears', desc: 'Brackets that bolt the switch into a 19-inch rack. 1U means 1.75 inches (44.45 mm) of rack height.' },
    { n: 2, name: 'RJ45 PoE+ ports 1–24', cat: 'eth', q: 'the PoE+ access ports', desc: 'Where computers, phones, cameras and access points plug in. PoE+ sends up to 30 W down the same cable as the data, so an access point or camera needs no power socket of its own.' },
    { n: 3, name: 'Port LED panel', cat: 'status', q: 'the port status light panel', desc: 'One light per port. The Mode button switches what they show: link and speed, PoE in use, or duplex.' },
    { n: 4, name: 'SFP+ uplink slots 25–28', cat: 'fiber', q: 'the SFP+ uplink slots', desc: 'Empty cages for pluggable transceivers. Insert a fiber module to reach another building, or a direct-attach copper cable to a server in the same rack, at up to 10 Gbps.' },
    { n: 5, name: 'Console port', cat: 'mgmt', q: 'the console port', desc: 'A serial port in an RJ45 shape. Connect a laptop with a console cable at 9600 baud to configure the switch even when the network is broken. It is not an Ethernet port.' },
    { n: 6, name: 'USB port', cat: 'mgmt', q: 'the USB port', desc: 'For copying firmware and configuration backups on a USB stick.' },
    { n: 7, name: 'System LEDs', cat: 'status', q: 'the system lights', desc: 'SYS, FAN, PoE and LINK summarise the whole box. An amber FAN light needs attention before the switch overheats.' },
    { n: 8, name: 'Mode button', cat: 'control', q: 'the mode button', desc: 'Cycles the port LEDs between link/speed and PoE views. Handy for checking which ports are drawing power.' },
    { n: 9, name: 'Reset button', cat: 'control', q: 'the reset button', desc: 'Reboots the switch. Holding it longer restores factory defaults, which drops every VLAN and password, so most admins never touch it.' },
    { n: 10, name: 'AC power inlet', cat: 'power', q: 'the AC power inlet', desc: 'An IEC C14 inlet for the standard computer power cord. The 370 W PoE budget comes through here.' },
    { n: 11, name: 'Cooling fans', cat: 'passive', q: 'the cooling fans', desc: 'They pull air from front to back. Keep the rear of the rack clear; a PoE switch at full load gets hot.' },
    { n: 12, name: 'Ground lug', cat: 'power', q: 'the grounding point', desc: 'A screw for bonding the chassis to the rack’s earth bar. It protects against surges arriving on long cable runs.' },
  ],
  strengths: ['VLANs separate staff, guests, cameras and phones on one set of hardware', 'PoE+ powers access points, cameras and desk phones through the data cable', 'Spanning Tree stops accidental loops from taking down the network', 'Per-port counters show exactly which cable or device is misbehaving'],
  pitfalls: ['The console port is serial, not Ethernet. Plugging a network cable into it does nothing', 'A trunk port must carry the same allowed VLANs on both ends, or traffic silently disappears', 'Add up PoE draw: 24 cameras at 15 W need more than many budgets allow', 'Save the running configuration, or every change is lost at the next reboot'],
  ports: [
    { cat: 'eth', title: 'Access ports', text: 'Each one is usually assigned to a single VLAN, so a computer plugged into port 5 lands on the network you chose for that port.' },
    { cat: 'fiber', title: 'SFP+ uplinks', text: 'Trunk links that carry many VLANs at once up to the core or across to another switch. The module decides the medium: multimode fiber, single-mode fiber or copper.' },
    { cat: 'mgmt', title: 'Console and USB', text: 'The console is your way in when nothing else works. USB holds firmware and backups.' },
    { cat: 'power', title: 'Power and PoE', text: 'The internal supply feeds both the switch and the PoE budget shared by all 24 ports.' },
  ],
  code: { lang: 'Switch CLI · Cisco-style syntax, used by many vendors', title: 'Make a VLAN and put a port in it', text:
`switch> enable
switch# configure terminal
switch(config)# vlan 20
switch(config-vlan)# name CAMERAS
switch(config-vlan)# exit

! Port 5: a camera, on VLAN 20, powered by PoE
switch(config)# interface gigabitEthernet 1/0/5
switch(config-if)# switchport mode access
switch(config-if)# switchport access vlan 20
switch(config-if)# power inline auto
switch(config-if)# exit

! Uplink: carry VLANs 1, 10 and 20 to the router
switch(config)# interface tenGigabitEthernet 1/1/1
switch(config-if)# switchport mode trunk
switch(config-if)# switchport trunk allowed vlan 1,10,20
switch(config-if)# end

switch# show mac address-table
switch# copy running-config startup-config` },
  uses: ['An office floor with desk phones and computers', 'Powering ceiling access points and security cameras', 'Separating guest Wi-Fi from staff traffic with VLANs', 'A school lab with one VLAN per classroom', 'A home lab for practising enterprise networking'],
  facts: [
    'Spanning Tree was invented by Radia Perlman in 1985. She summed it up in a poem, "Algorhyme", that begins "I think that I shall never see a graph more lovely than a tree".',
    'A VLAN tag adds just 4 bytes to an Ethernet frame. The VLAN ID inside is 12 bits, which is why the limit is 4094 usable VLANs.',
    'Power over Ethernet was first standardised in 2003 at 15.4 W per port. Today’s 802.3bt can deliver up to 90 W, enough for a small display.',
  ],
  compare: { layer: 'L2 (some L3)', ports: '24 RJ45 + 4 SFP+', speed: '10 GbE uplinks', poe: 'PoE+ · 30 W', config: 'CLI, web, SNMP', price: '≈ $300–700' },
  views: {
    front: { label: 'Front', shapes: [
      { t: 'ears', p: 1, x: 0, w: RU_W, h: RU_H },
      { t: 'body', x: 16, y: 0, w: RU_W - 32, h: RU_H, r: 1.5, tone: 'dark' },
      { t: 'leds', p: 7, x: 26, y: 9, gap: 8.5, dir: 'v', items: [['SYS', 'on'], ['FAN', 'on'], ['PoE', 'on'], ['LINK', 'blink']] },
      { t: 'pin', p: 9, x: 52, y: 12, label: 'RST' },
      { t: 'btn', p: 8, x: 52, y: 29, label: 'MODE', r: 2.4 },
      { t: 'rj45', p: 5, x: 64, y: 9, n: 1, names: ['CONSOLE'], tip: 'Console · RS-232 serial, 9600 baud', label: 'CON', mgmt: true },
      { t: 'usb', p: 6, x: 64.5, y: 28, label: 'USB', tip: 'USB · firmware and config backups' },
      { t: 'rj45', p: 2, x: 94, y: 8, n: 24, cols: 12, pitch: [15, 17], group: 6, ggap: 5, tip: 'Port {n} · 1 Gbps, PoE+ 30 W', numbers: true, flip: true },
      { t: 'sfp', p: 4, x: 290, y: 10, n: 4, cols: 2, pitch: [19, 15], start: 25, tip: 'SFP+ {n} · 10 Gbps uplink' },
      { t: 'ledgrid', p: 3, x: 346, y: 11, cols: 14, rows: 2, pitch: 4.2 },
      { t: 'text', x: 346, y: 28, s: '24-PORT POE+ MANAGED', size: 3.6, weight: 700 },
      { t: 'text', x: 346, y: 33.5, s: 'GIGABIT · 4 × SFP+', size: 2.8 },
    ] },
    rear: { label: 'Rear', shapes: [
      { t: 'body', x: 16, y: 0, w: RU_W - 32, h: RU_H, r: 1.5, tone: 'dark' },
      { t: 'iec', p: 10, x: 34, y: 13, label: '100–240V~ 50/60Hz 6A' },
      { t: 'lug', p: 12, x: 78, y: 22 },
      { t: 'vent', x: 104, y: 9, w: 180, h: 26, dir: 'v' },
      { t: 'fan', p: 11, x: 318, y: 22, r: 15 },
      { t: 'fan', p: 11, x: 356, y: 22, r: 15 },
      { t: 'vent', x: 384, y: 9, w: 70, h: 26, dir: 'v' },
    ] },
  },
},
// ───────────────────────────────────────────── 5
{
  id: 'ap', name: 'Ceiling Wi-Fi 6 access point', short: 'Access point', level: 'Intermediate',
  eyebrow: 'Wireless · PoE powered', tagline: 'Wi-Fi coverage for a whole floor, powered by one cable',
  intro: 'An access point bridges Wi-Fi clients onto a wired network. Unlike a home router it does no routing and hands out no addresses: it simply turns radio frames into Ethernet frames and back. Several of them, managed together, give a building one seamless Wi-Fi name that phones roam across as you walk.',
  stats: [['Wi-Fi', '6 · 802.11ax'], ['Streams', '2×2 + 4×4'], ['Uplink', '2.5 GbE'], ['Power', 'PoE+ · 19 W'], ['Clients', '≈ 300'], ['Price', '≈ $100–250']],
  specs: [
    ['Role', 'Layer 2 bridge between Wi-Fi clients and the wired network'],
    ['Radios', '2.4 GHz 2×2 MIMO (574 Mbps) and 5 GHz 4×4 MIMO (up to 4.8 Gbps with 160 MHz channels)'],
    ['Antennas', 'Internal, under the white cover (the radome), mounted to radiate downwards'],
    ['Uplink', '1 × 2.5 GbE RJ45 with PoE input'],
    ['Power', '802.3at PoE+, about 19 W at full load; optional 12 V DC jack'],
    ['SSIDs', 'Up to 8 network names per radio, each on its own VLAN'],
    ['Security', 'WPA3-Personal and WPA3-Enterprise with 802.1X logins'],
    ['Management', 'Cloud or on-site controller, or the maker’s app'],
    ['Mounting', 'Ceiling or wall bracket with a locking screw'],
  ],
  parts: [
    { n: 1, name: 'Radome with internal antennas', cat: 'wireless', q: 'the cover that hides the antennas', desc: 'The white plastic cover is transparent to radio. The antennas behind it point their signal downwards, so a ceiling mount covers the room beneath it like a lamp.' },
    { n: 2, name: 'Status LED', cat: 'status', q: 'the status light', desc: 'Different colours mean different states: booting, connected to the controller, or a fault. Many installers turn it off in bedrooms and hotel rooms.' },
    { n: 3, name: 'PoE Ethernet port', cat: 'eth', q: 'the PoE Ethernet port', desc: 'One cable from a PoE switch brings both data and power. That is why access points can hang anywhere on a ceiling without an electrician.' },
    { n: 4, name: 'Reset pinhole', cat: 'control', q: 'the reset pinhole', desc: 'Restores factory settings so the AP can be adopted by a new controller.' },
    { n: 5, name: 'DC power jack', cat: 'power', q: 'the DC power jack', desc: 'An alternative to PoE for installs without a PoE switch. Use one or the other.' },
    { n: 6, name: 'Mounting bracket', cat: 'passive', q: 'the mounting bracket', desc: 'Screws to the ceiling; the AP twists onto it. The cable comes through the middle of the bracket.' },
    { n: 7, name: 'Locking screw', cat: 'passive', q: 'the locking screw', desc: 'Stops the AP being twisted off the bracket, which matters in schools and public spaces.' },
    { n: 8, name: 'MAC and serial label', cat: 'passive', q: 'the MAC and serial label', desc: 'The MAC address printed here is how you find this AP in the controller, the DHCP leases or the switch’s MAC table.' },
  ],
  strengths: ['One cable for data and power, so mounting is easy', 'Many APs share one Wi-Fi name and phones roam between them', 'No routing or DHCP to get wrong: it just bridges', 'Several SSIDs map to separate VLANs for staff, guests and devices'],
  pitfalls: ['Neighbouring APs on the same channel slow each other down; plan 2.4 GHz on channels 1, 6 and 11 only', 'Turning transmit power to maximum makes roaming worse, not better', 'Check the PoE class: a Wi-Fi 6 AP on an old 15.4 W port may disable radios', 'Mount it on the ceiling, not above it or inside a metal box'],
  ports: [
    { cat: 'eth', title: 'One uplink', text: 'A single 2.5 GbE port carries all client traffic, tagged with the right VLAN for each SSID, up to the switch.' },
    { cat: 'wireless', title: 'Radios', text: 'Two radios run at once: 2.4 GHz for range and older devices, 5 GHz for speed. MIMO uses several antennas to send separate data streams at the same time.' },
    { cat: 'power', title: 'PoE or DC', text: 'Powered from the switch over the data cable, or from a local adapter when there is no PoE.' },
  ],
  code: { lang: 'Terminal · macOS / Windows / Linux', title: 'Which access point am I on, and how good is it?', text:
`# macOS: signal, noise, channel and the AP you are joined to
sudo wdutil info | grep -E 'RSSI|Noise|Channel|BSSID'

# Windows:
netsh wlan show interfaces

# Linux:
nmcli -f IN-USE,BSSID,CHAN,SIGNAL,SSID dev wifi

# Reading RSSI (signal strength):
#   -30 to -60 dBm  excellent
#   -60 to -70 dBm  fine for video calls
#   below -75 dBm   expect drop-outs: you need a closer AP` },
  uses: ['Office and school Wi-Fi coverage', 'Hotels and cafés with a separate guest network', 'A large house wired with Ethernet to each floor', 'Warehouses, with outdoor or high-ceiling models', 'Learning roaming, channels and VLAN-tagged SSIDs'],
  facts: [
    'The first 802.11 standard, in 1997, topped out at 2 Mbps. A single Wi-Fi 6 radio today is more than two thousand times faster.',
    'Wi-Fi radios share the airtime: only one device on a channel transmits at a time, which is why one slow device can slow everyone down.',
    'Wi-Fi 6E and Wi-Fi 7 add the 6 GHz band, which has far more room for wide, interference-free channels.',
  ],
  compare: { layer: 'L2 bridge', ports: '1 RJ45 + 2 radios', speed: '2.5 GbE · Wi-Fi 5.4 Gbps', poe: 'Powered by PoE+', config: 'Controller or app', price: '≈ $100–250' },
  views: {
    front: { label: 'Face', shapes: [
      { t: 'disc', p: 1, cx: 110, cy: 110, r: 100 },
      { t: 'ringled', p: 2, cx: 110, cy: 110, r: 9 },
      { t: 'text', x: 110, y: 176, s: 'Wi-Fi 6', size: 6, weight: 600, ink: 'dark', anchor: 'middle', muted: true },
    ] },
    rear: { label: 'Mounting side', shapes: [
      { t: 'disc', cx: 110, cy: 110, r: 100, back: true },
      { t: 'bracket', p: 6, cx: 110, cy: 110, r: 72 },
      { t: 'well', x: 84, y: 88, w: 52, h: 30 },
      { t: 'pin', p: 4, x: 92, y: 103, label: 'RESET', ink: 'dark' },
      { t: 'rj45', p: 3, x: 103.5, y: 97, n: 1, tip: '2.5 GbE · PoE+ in', label: 'PoE', ink: 'dark', leds: true },
      { t: 'dc', p: 5, x: 128, y: 103, label: '12V', ink: 'dark' },
      { t: 'sticker', p: 8, x: 78, y: 128, w: 64, h: 22, lines: ['MAC 6C:3B:E5:12:A0:4F', 'S/N AP6K21088315'] },
      { t: 'screw', p: 7, x: 110, y: 199 },
    ] },
  },
},
// ───────────────────────────────────────────── 6
{
  id: 'router', name: 'Branch office router', short: 'Router', level: 'Intermediate',
  eyebrow: 'Layer 3 · 1U', tagline: 'It decides where every packet goes next',
  intro: 'A router joins different networks and forwards packets between them using a routing table: for every destination network, which interface and which next router to use. A branch router connects an office to the internet and to headquarters over VPN, often over two providers at once so one can fail without anyone noticing.',
  stats: [['Routing', '≈ 1.5 Mpps'], ['WAN', '2 GbE + 1 SFP'], ['LAN', '4 × GbE'], ['VPN', '≈ 500 Mbps'], ['Routes', '≈ 1 million'], ['Price', '≈ $400–2,000']],
  specs: [
    ['Role', 'Layer 3 forwarding between networks, plus NAT, VPN and basic firewalling'],
    ['WAN', '2 × 1 GbE RJ45 and 1 × SFP, for two internet providers or a fiber link'],
    ['LAN', '4-port gigabit switch module'],
    ['Routing protocols', 'Static routes, OSPF, BGP'],
    ['Services', 'NAT, IPsec VPN, DHCP, QoS for voice'],
    ['Management', 'RJ45 console, a separate management port, SSH, SNMP'],
    ['Expansion', 'One module slot for 4G/5G, extra ports or a voice card'],
    ['Form factor', '1U, 19-inch rack'],
    ['Power', '100–240 V AC with a rocker switch, ≈ 40–60 W'],
  ],
  parts: [
    { n: 1, name: 'Rack ears', cat: 'passive', q: 'the rack ears', desc: 'Bolt the router into a 19-inch rack, usually just above the switch it serves.' },
    { n: 2, name: 'WAN ports 0/0/0–1', cat: 'eth', q: 'the two copper WAN ports', desc: 'Each one can face a different internet provider. With two, the router fails over automatically when one provider goes down.' },
    { n: 3, name: 'SFP WAN slot', cat: 'fiber', q: 'the SFP slot for a fiber WAN link', desc: 'Takes a fiber transceiver for a provider’s fiber handoff or a link to another building.' },
    { n: 4, name: 'LAN switch ports', cat: 'eth', q: 'the LAN switch ports', desc: 'A small built-in switch for the office side. In bigger sites one of these connects to a managed switch instead.' },
    { n: 5, name: 'Console port', cat: 'mgmt', q: 'the console port', desc: 'Serial configuration access at 9600 baud. The first configuration of a brand-new router always starts here.' },
    { n: 6, name: 'Management port', cat: 'mgmt', q: 'the out-of-band management port', desc: 'An Ethernet port that is kept off the production network, so admins can still reach the router when a routing mistake cuts off everything else.' },
    { n: 7, name: 'USB port', cat: 'mgmt', q: 'the USB port', desc: 'Load firmware, copy configurations, or plug in a USB console cable.' },
    { n: 8, name: 'Status LEDs', cat: 'status', q: 'the status lights', desc: 'PWR, SYS, ALM (alarm) and VPN. ALM lit means a fault is logged: read it with "show logging".' },
    { n: 9, name: 'Expansion module slot', cat: 'passive', q: 'the expansion module slot', desc: 'Covered by a blank plate until you add a 4G/5G modem, more ports or a voice module.' },
    { n: 10, name: 'AC power inlet', cat: 'power', q: 'the power inlet', desc: 'A standard IEC C14 inlet for the computer-style power cord.' },
    { n: 11, name: 'Power switch', cat: 'control', q: 'the power switch', desc: 'A rocker switch. Save the configuration before you use it.' },
    { n: 12, name: 'Fans', cat: 'passive', q: 'the fans', desc: 'Pull air through the chassis. A failed fan raises an alarm long before anything overheats.' },
  ],
  strengths: ['Joins any number of networks and chooses the best path to each', 'Two providers with automatic failover', 'Encrypted VPN tunnels to headquarters or the cloud', 'Quality of Service keeps voice calls clear when the link is busy'],
  pitfalls: ['Every host needs the router as its default gateway, or it can only talk to its own subnet', 'Interfaces on many routers start shut down: "no shutdown" brings them up', 'Return traffic needs a route too: a one-way route is a classic outage', 'Lock down remote access: SSH only, with a strong password and an access list'],
  ports: [
    { cat: 'eth', title: 'WAN and LAN', text: 'Each routed interface is its own network with its own IP address. That address is the default gateway for the hosts on that network.' },
    { cat: 'fiber', title: 'SFP', text: 'Fiber handoffs from providers and links between buildings plug in here.' },
    { cat: 'mgmt', title: 'Console, MGMT and USB', text: 'Three separate ways in, so a mistake on the production network never locks you out completely.' },
  ],
  code: { lang: 'Router CLI · Cisco-style syntax', title: 'Two networks and a way to the internet', text:
`router> enable
router# configure terminal

! The office LAN: this address becomes the default gateway
router(config)# interface gigabitEthernet 0/1/0
router(config-if)# ip address 10.0.1.1 255.255.255.0
router(config-if)# ip nat inside
router(config-if)# no shutdown

! The internet side
router(config)# interface gigabitEthernet 0/0/0
router(config-if)# ip address 203.0.113.7 255.255.255.0
router(config-if)# ip nat outside
router(config-if)# no shutdown
router(config-if)# exit

! Anything not local goes to the provider
router(config)# ip route 0.0.0.0 0.0.0.0 203.0.113.1

! Hide the office behind the public address
router(config)# access-list 1 permit 10.0.1.0 0.0.0.255
router(config)# ip nat inside source list 1 interface gigabitEthernet 0/0/0 overload
router(config)# end

router# show ip interface brief
router# show ip route` },
  uses: ['Connecting a branch office to the internet and to headquarters', 'Dual-provider internet with failover', 'Site-to-site VPN between offices', 'Routing between VLANs in a small network', 'Practising static routes, OSPF and NAT'],
  facts: [
    'The first router was the IMP, a refrigerator-sized minicomputer installed at UCLA in 1969 as the first node of the ARPANET.',
    'A router decrements every packet’s TTL by one. When it hits zero the packet is dropped, which stops packets looping forever. Traceroute works by deliberately setting small TTLs.',
    'The internet’s global routing table has over a million IPv4 and IPv6 routes, exchanged between providers with BGP.',
  ],
  compare: { layer: 'L3', ports: '2 WAN + SFP + 4 LAN', speed: '1 GbE', poe: '—', config: 'CLI, SSH, web', price: '≈ $400–2,000' },
  views: {
    front: { label: 'Front', shapes: [
      { t: 'ears', p: 1, x: 0, w: RU_W, h: RU_H },
      { t: 'body', x: 16, y: 0, w: RU_W - 32, h: RU_H, r: 1.5, tone: 'steel' },
      { t: 'leds', p: 8, x: 26, y: 9, gap: 8.5, dir: 'v', items: [['PWR', 'on'], ['SYS', 'on'], ['ALM', 'off'], ['VPN', 'blink']] },
      { t: 'rj45', p: 5, x: 56, y: 9, n: 1, names: ['CONSOLE'], tip: 'Console · serial, 9600 baud', label: 'CON', mgmt: true },
      { t: 'usb', p: 7, x: 56.5, y: 28, label: 'USB', tip: 'USB · firmware, configs, USB console' },
      { t: 'rj45', p: 6, x: 80, y: 9, n: 1, names: ['MGMT'], tip: 'MGMT · out-of-band management', label: 'MGMT', leds: true },
      { t: 'rj45', p: 2, x: 120, y: 17, n: 2, pitch: [17, 0], start: 0, names: ['GE 0/0/0', 'GE 0/0/1'], tip: '{name} · WAN, 1 Gbps', label: 'WAN 0/0/0 · 0/0/1', leds: true, band: 'wan' },
      { t: 'sfp', p: 3, x: 162, y: 18, n: 1, names: ['GE 0/0/2'], tip: 'GE 0/0/2 · SFP WAN', label: 'SFP' },
      { t: 'rj45', p: 4, x: 200, y: 17, n: 4, pitch: [16, 0], start: 0, names: ['GE 0/1/0', 'GE 0/1/1', 'GE 0/1/2', 'GE 0/1/3'], tip: '{name} · LAN switch port', label: 'LAN 0/1/0–3', leds: true },
      { t: 'text', x: 300, y: 24, s: 'BRANCH SERVICES ROUTER', size: 4.2, weight: 700 },
      { t: 'text', x: 300, y: 30, s: 'GIGABIT · IPSEC · NAT', size: 2.8 },
    ] },
    rear: { label: 'Rear', shapes: [
      { t: 'body', x: 16, y: 0, w: RU_W - 32, h: RU_H, r: 1.5, tone: 'steel' },
      { t: 'iec', p: 10, x: 32, y: 13, label: '100–240V~ 1.5A' },
      { t: 'rocker', p: 11, x: 70, y: 22, label: 'I / O', big: true },
      { t: 'slot', p: 9, x: 104, y: 7, w: 130, h: 30, label: 'NIM' },
      { t: 'vent', x: 248, y: 9, w: 60, h: 26, dir: 'v' },
      { t: 'fan', p: 12, x: 340, y: 22, r: 14 },
      { t: 'fan', p: 12, x: 376, y: 22, r: 14 },
      { t: 'vent', x: 402, y: 9, w: 52, h: 26, dir: 'v' },
    ] },
  },
},
// ───────────────────────────────────────────── 7
{
  id: 'firewall', name: 'Next-generation firewall', short: 'Firewall', level: 'Advanced',
  eyebrow: 'Security · Layers 3–7 · 1U', tagline: 'Everything that crosses the border gets checked',
  intro: 'A firewall sits between zones of trust, usually the internet, your internal network and a DMZ for public servers, and decides which connections may cross. It remembers every connection it allowed (stateful inspection), so replies come back in while unsolicited traffic stays out. A "next-generation" firewall also recognises applications, scans for intrusions and can inspect encrypted traffic.',
  stats: [['Firewall', '10 Gbps'], ['Threat', '≈ 2 Gbps'], ['Sessions', '2 million'], ['Ports', '8 + 2 SFP+'], ['PSU', '2 × hot-swap'], ['Price', '≈ $500–3,000+']],
  specs: [
    ['Role', 'Stateful filtering between security zones, plus VPN, intrusion prevention and application control'],
    ['Data ports', '8 × 1 GbE RJ45 and 2 × 10 Gbps SFP+'],
    ['Dedicated ports', 'MGMT for administration and HA for a second firewall in standby'],
    ['Throughput', '≈ 10 Gbps plain firewalling, ≈ 2 Gbps with all threat inspection on'],
    ['Concurrent sessions', 'About 2 million'],
    ['VPN', 'IPsec site-to-site and SSL remote-access'],
    ['High availability', 'Active/standby pair that keeps sessions when one unit fails'],
    ['Power', '2 × hot-swappable AC supplies'],
    ['Subscriptions', 'Threat signatures and URL filtering are yearly licences'],
  ],
  parts: [
    { n: 1, name: 'Rack ears', cat: 'passive', q: 'the rack ears', desc: 'Mount the firewall in a 19-inch rack, usually between the router and the core switch.' },
    { n: 2, name: 'LCD panel', cat: 'status', q: 'the LCD panel', desc: 'Shows the hostname, HA role, CPU load and session count without logging in. Useful when standing in a noisy server room.' },
    { n: 3, name: 'Management port', cat: 'mgmt', q: 'the management port', desc: 'Admin access lives on its own port and network, never on the internet-facing side.' },
    { n: 4, name: 'HA port', cat: 'mgmt', q: 'the high-availability port', desc: 'A direct cable to the second firewall. They exchange heartbeats and the session table, so the standby can take over mid-download.' },
    { n: 5, name: 'Data ports 1–8', cat: 'eth', q: 'the copper data ports', desc: 'Each one is assigned to a zone: for example port 1 to the internet (untrust), port 2 to the office (trust), port 3 to the DMZ.' },
    { n: 6, name: 'SFP+ ports', cat: 'fiber', q: 'the SFP+ ports', desc: '10 Gbps links, typically to the core switch where most traffic lives.' },
    { n: 7, name: 'Console port', cat: 'mgmt', q: 'the console port', desc: 'Serial access for first setup and recovery.' },
    { n: 8, name: 'USB port', cat: 'mgmt', q: 'the USB port', desc: 'Bootstrap configuration and firmware images from a USB stick.' },
    { n: 9, name: 'Status LEDs', cat: 'status', q: 'the status lights', desc: 'PWR, STS (system), HA (active or passive) and ALM (alarm).' },
    { n: 10, name: 'Hot-swap power supplies', cat: 'power', q: 'the two hot-swap power supplies', desc: 'Two supplies, ideally on two different power circuits. Either one can be pulled and replaced while the firewall keeps running.' },
    { n: 11, name: 'Fan module', cat: 'passive', q: 'the fans', desc: 'Deep packet inspection is hard work for the processors, and these fans keep it cool.' },
  ],
  strengths: ['Stateful: replies are allowed back automatically, everything unsolicited is dropped', 'Zones make the policy readable: who may talk to whom, on which ports', 'Recognises applications, not just port numbers', 'A high-availability pair survives a hardware failure without dropping sessions'],
  pitfalls: ['Rules are checked top to bottom and the first match wins, so order matters', 'A broad "allow any" rule added for testing tends to stay forever', 'Inspection features cut throughput sharply. Size for the speed with everything turned on', 'Licences expire: without them the box still filters but stops learning new threats'],
  ports: [
    { cat: 'eth', title: 'Zoned data ports', text: 'A port, or a VLAN on a port, belongs to a zone. Policy is written between zones, never between individual cables.' },
    { cat: 'fiber', title: 'SFP+', text: 'High-speed links into the core where east-west traffic between internal zones flows.' },
    { cat: 'mgmt', title: 'MGMT, HA, console, USB', text: 'Administration and clustering get their own ports so they keep working when the data side is under attack or misconfigured.' },
    { cat: 'power', title: 'Redundant power', text: 'Two supplies, two circuits: a single failed power strip should never become an outage.' },
  ],
  code: { lang: 'nftables · Linux’s built-in firewall', title: 'A stateful firewall in twelve lines', text:
`table inet filter {
  chain input {
    type filter hook input priority 0; policy drop;

    ct state established,related accept   # replies to our own traffic
    ct state invalid drop
    iif lo accept                          # the machine talking to itself
    ip protocol icmp accept                # allow ping

    # SSH only from the office LAN
    ip saddr 10.0.1.0/24 tcp dport 22 accept

    # A public web server: anyone may reach ports 80 and 443
    tcp dport { 80, 443 } accept
  }
}

# Load it:   sudo nft -f firewall.nft
# Inspect:   sudo nft list ruleset` },
  uses: ['The edge of a company network, between the internet and the LAN', 'A DMZ for public web and mail servers', 'Remote-access VPN for staff working from home', 'Separating school admin systems from student networks', 'Learning rule design and stateful inspection'],
  facts: [
    'The term comes from building construction: a firewall is a wall designed to stop a fire spreading between parts of a building.',
    'The first packet-filtering firewalls were built in the late 1980s at DEC. Stateful inspection arrived in the early 1990s and is still the core of every firewall.',
    'Because most web traffic is now encrypted, next-generation firewalls can decrypt and re-encrypt it to look inside, which needs a certificate trusted by every client.',
  ],
  compare: { layer: 'L3–L7', ports: '8 RJ45 + 2 SFP+ + MGMT + HA', speed: '10 GbE', poe: '—', config: 'Web, CLI, central manager', price: '≈ $500–3,000 + licences' },
  views: {
    front: { label: 'Front', shapes: [
      { t: 'ears', p: 1, x: 0, w: RU_W, h: RU_H },
      { t: 'body', x: 16, y: 0, w: RU_W - 32, h: RU_H, r: 1.5, tone: 'dark' },
      { t: 'lcd', p: 2, x: 26, y: 7, w: 56, h: 18, lines: ['fw-01  ACTIVE', 'CPU 12%  S 41.2k'] },
      { t: 'leds', p: 9, x: 29, y: 33, gap: 14, items: [['PWR', 'on'], ['STS', 'on'], ['HA', 'blue'], ['ALM', 'off']] },
      { t: 'rj45', p: 3, x: 98, y: 7, n: 1, names: ['MGMT'], tip: 'MGMT · administration only', label: 'MGMT', leds: true },
      { t: 'rj45', p: 4, x: 98, y: 25, n: 1, names: ['HA'], tip: 'HA · heartbeat and session sync', leds: true, label: 'HA', labelBelow: true },
      { t: 'rj45', p: 7, x: 120, y: 7, n: 1, names: ['CONSOLE'], tip: 'Console · serial, 9600 baud', label: 'CON', mgmt: true },
      { t: 'usb', p: 8, x: 120.5, y: 28, label: 'USB', tip: 'USB · bootstrap and firmware', labelBelow: true },
      { t: 'rj45', p: 5, x: 150, y: 7, n: 8, cols: 4, pitch: [16, 18], tip: 'Port {n} · 1 GbE data', leds: true, numbers: true, flip: true },
      { t: 'sfp', p: 6, x: 222, y: 9, n: 2, cols: 1, pitch: [0, 15], start: 9, tip: 'SFP+ {n} · 10 Gbps' },
      { t: 'text', x: 300, y: 24, s: 'NEXT-GENERATION FIREWALL', size: 4.2, weight: 700 },
      { t: 'text', x: 300, y: 30, s: 'STATEFUL · IPS · VPN', size: 2.8 },
    ] },
    rear: { label: 'Rear', shapes: [
      { t: 'body', x: 16, y: 0, w: RU_W - 32, h: RU_H, r: 1.5, tone: 'dark' },
      { t: 'fan', p: 11, x: 46, y: 22, r: 14 },
      { t: 'fan', p: 11, x: 82, y: 22, r: 14 },
      { t: 'fan', p: 11, x: 118, y: 22, r: 14 },
      { t: 'vent', x: 146, y: 9, w: 150, h: 26, dir: 'v' },
      { t: 'psu', p: 10, x: 310, y: 5, w: 70, h: 34 },
      { t: 'psu', p: 10, x: 386, y: 5, w: 70, h: 34 },
    ] },
  },
},
// ───────────────────────────────────────────── 8
{
  id: 'patch', name: '24-port Cat6 patch panel', short: 'Patch panel', level: 'Beginner',
  eyebrow: 'Layer 1 · Passive · 1U', tagline: 'Where the building’s cables end neatly',
  intro: 'Every network jack in the walls of a building has a cable running back to a rack, and each of those cables ends on the back of a patch panel. The front gives you a neat row of numbered sockets; short patch cords then connect them to the switch. A patch panel has no electronics at all, but a bad termination here is behind a surprising number of "slow network" complaints.',
  stats: [['Jacks', '24 × RJ45'], ['Category', 'Cat6'], ['Bandwidth', '250 MHz'], ['Max run', '100 m'], ['Wiring', 'T568A / B'], ['Price', '≈ $20–60']],
  specs: [
    ['Role', 'Passive termination point for permanent building cabling'],
    ['Jacks', '24 × RJ45 keystone jacks in 4 groups of 6'],
    ['Category', 'Cat6, tested to 250 MHz'],
    ['Speed supported', '1 Gbps to 100 m; 10 Gbps to about 55 m (Cat6A for 10 Gbps to 100 m)'],
    ['Termination', '110-style IDC punch-down blocks on the rear'],
    ['Wiring standard', 'Colour-coded for T568A and T568B. Use the same one at both ends'],
    ['Channel length', '90 m permanent link plus up to 10 m of patch cords'],
    ['Form factor', '1U, 19-inch rack, with a rear cable support bar'],
    ['Power', 'None: it is copper and plastic'],
  ],
  parts: [
    { n: 1, name: 'Rack ears', cat: 'passive', q: 'the rack ears', desc: 'Mount the panel in the rack, usually directly above or below the switch, so the patch cords stay short.' },
    { n: 2, name: 'RJ45 jacks 1–24', cat: 'eth', q: 'the front jacks', desc: 'Each jack is permanently wired to one wall outlet somewhere in the building. Patch cords run from here to the switch.' },
    { n: 3, name: 'Port numbers', cat: 'passive', q: 'the port numbers', desc: 'Jack 14 here matches the label "14" on a wall plate in some office. Good labelling turns a two-hour hunt into a two-minute fix.' },
    { n: 4, name: 'Label strips', cat: 'passive', q: 'the write-on label strips', desc: 'Write the room and outlet name here, for example "R204-B".' },
    { n: 5, name: 'IDC punch-down blocks', cat: 'eth', q: 'the punch-down blocks on the back', desc: 'Each of the eight wires is pressed into a slot with a punch-down tool; the slot cuts through the insulation to make contact. No stripping needed.' },
    { n: 6, name: 'Colour-code labels', cat: 'passive', q: 'the wiring colour-code labels', desc: 'Show which coloured wire goes into which slot for T568A and T568B. Pick one standard for the whole building.' },
    { n: 7, name: 'Cable support bar', cat: 'passive', q: 'the cable support bar', desc: 'Holds the incoming cables with cable ties so their weight never pulls on the punch-downs.' },
    { n: 8, name: 'Grounding screw', cat: 'power', q: 'the grounding screw', desc: 'On shielded panels, bonds the cable shields to the rack ground. Unshielded panels often leave it unused.' },
  ],
  strengths: ['Permanent cabling never moves, so it lasts for decades', 'Rewiring a desk means moving a short patch cord, not pulling a new cable', 'Clear numbering makes faults easy to trace', 'No power, no firmware, nothing to fail on its own'],
  pitfalls: ['Untwist the pairs as little as possible, at most about 13 mm, or the link fails at gigabit speeds', 'Mixing T568A at one end and T568B at the other makes a crossover cable by accident', 'Do not exceed 100 m from switch to device including patch cords', 'Label both ends on the day you install, not later'],
  ports: [
    { cat: 'eth', title: 'Front jacks', text: 'Standard RJ45 sockets. Nothing here is a network port in the electronic sense: each jack is just a continuation of a cable in the wall.' },
    { cat: 'eth', title: 'Rear punch-downs', text: 'The building cable lands here, eight wires per jack, colour by colour.' },
    { cat: 'passive', title: 'Labels and support', text: 'Numbers, label strips and the support bar are what make a rack maintainable.' },
  ],
  code: { lang: 'Reference · TIA-568', title: 'The eight wires, in order', text:
`Pin  T568B (most common)     T568A
 1   white / orange          white / green
 2   orange                  green
 3   white / green           white / orange
 4   blue                    blue
 5   white / blue            white / blue
 6   green                   orange
 7   white / brown           white / brown
 8   brown                   brown

Gigabit and faster use all four pairs.
10/100 Mbps uses only pins 1, 2, 3 and 6.
Same standard at both ends = straight-through cable.
A at one end, B at the other = crossover cable.` },
  uses: ['Terminating every wall outlet of an office floor', 'A tidy home rack with ports for every room', 'School IT rooms with hundreds of drops', 'Learning to terminate and test cable', 'Keeping a lab rack re-patchable in seconds'],
  facts: [
    'RJ stands for Registered Jack, a naming system from the US phone network. The plug Ethernet uses is technically an 8P8C modular connector.',
    'The twists in each pair are what make Cat cables work: interference hits both wires of a pair equally, and the receiver cancels it out.',
    'Each pair has a slightly different number of twists per metre, so the pairs do not line up and interfere with each other.',
  ],
  compare: { layer: 'L1 passive', ports: '24 jacks', speed: 'Cat6: 1 GbE (10G to 55 m)', poe: 'Passes it through', config: 'None', price: '≈ $20–60' },
  views: {
    front: { label: 'Front', shapes: [
      { t: 'ears', p: 1, x: 0, w: RU_W, h: RU_H },
      { t: 'body', x: 16, y: 0, w: RU_W - 32, h: RU_H, r: 1.5, tone: 'dark' },
      { t: 'rj45', p: 2, x: 52, y: 14, n: 24, pitch: [15, 0], group: 6, ggap: 12, tip: 'Jack {n} · to wall outlet {n}', numbers: true, numP: 3, keystone: true },
      { t: 'labelstrip', p: 4, x: 50, y: 30, n: 4, w: 92, pitch: 102, words: ['R201-A … R203-B', 'R204-A … R206-B', 'R207-A … R209-B', 'AP-01 … AP-06'] },
      { t: 'text', x: 24, y: 23, s: 'CAT6', size: 4, weight: 700 },
    ] },
    rear: { label: 'Rear', shapes: [
      { t: 'body', x: 16, y: 0, w: RU_W - 32, h: RU_H, r: 1.5, tone: 'dark' },
      { t: 'screw', p: 8, x: 30, y: 18, label: '⏚' },
      { t: 'idc', p: 5, x: 52, y: 6, n: 24, pitch: 15, group: 6, ggap: 12, codeP: 6 },
      { t: 'bar', p: 7, x: 26, y: 35, w: 430, h: 5 },
    ] },
  },
},
];

// T568B order, used by the crimping exercise.
const T568B = [
  { id: 'wo', name: 'white / orange', base: 'orange', stripe: true },
  { id: 'o',  name: 'orange',         base: 'orange' },
  { id: 'wg', name: 'white / green',  base: 'green', stripe: true },
  { id: 'b',  name: 'blue',           base: 'blue' },
  { id: 'wb', name: 'white / blue',   base: 'blue', stripe: true },
  { id: 'g',  name: 'green',          base: 'green' },
  { id: 'wn', name: 'white / brown',  base: 'brown', stripe: true },
  { id: 'n',  name: 'brown',          base: 'brown' },
];
