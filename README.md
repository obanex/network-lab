# Network Lab

An interactive, browser-only lab for learning networking hardware and the basics of IPv4.

- **Rack and panel viewer** – eight common devices (home Wi-Fi router, fiber ONT, unmanaged switch,
  24-port PoE+ managed switch, ceiling access point, branch router, firewall, Cat6 patch panel) drawn
  front and rear with numbered, clickable parts and per-port tooltips.
- **Workbench** – drag devices onto a mat, cable port to port, set addresses and ping. ARP, MAC
  learning, routing, default gateways, DHCP and NAT are animated hop by hop and logged to a console.
  Four guided missions plus a free build.
- **Lesson** – specs, parts, strengths and pitfalls, ports, a first-commands snippet and facts per device.
- **Practice** – a "find the part" quiz and a T568B cable-crimping drill.
- **Compare** – all eight devices side by side.

## Run it

No build step and no dependencies. Serve the folder with any static server:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Page layout, styles (light and dark themes) |
| `data.js` | The device catalogue: drawings, parts, lessons, comparison rows |
| `app.js` | Rack selector, panel renderer and viewer, lesson, quiz, crimping drill, compare table |
| `bench.js` | Workbench: topology editor and the IPv4/Ethernet simulation |

To add a device, add an entry to `DEVICES` in `data.js`. Drawings are built from the primitives in
`PRIM` in `app.js` (ports, LEDs, vents, fans and so on), so no image files are needed.

## Scope

The workbench models IPv4 over Ethernet with ARP, MAC learning, static routes, DHCP and NAT. It does
not model IPv6, VLANs or dynamic routing protocols. Device drawings are generic composites, not
any specific product. `203.0.113.0/24` is a range reserved for documentation (RFC 5737).
