# Ops Lab

Learn networking, Linux administration and security by fixing real incidents on simulated servers.
Everything runs in the browser: no backend, no build step, no dependencies.

**Live:** <https://obanex.github.io/network-lab/>

## What's inside

**Cases.** Eleven incidents, each a simulated Debian host with something wrong. You get a ticket and a
terminal; the checklist is evaluated against the machine's live state after every command, so a fix
only counts if it actually works.

| Track | Cases |
| --- | --- |
| Sysadmin | Disk full (with a deleted-but-open log), nginx won't start (plus a stray Apache on port 80), deploy permission errors without `chmod 777`, a cron job piling up runaway processes |
| Security | SSH brute force (with real ufw rule ordering and a lockout trap), a cryptominer break-in with cron and SSH-key persistence, secrets served from the web root, SQL injection reconstructed from access logs, phishing header analysis and Postfix blocking |
| Network | Missing default route and dead DNS (runtime and netplan fixes), an API bound to localhost behind a firewall |

**Field guides.** Seventeen short, practical topics across the three tracks, each with key ideas,
commands to know, common mistakes and links to the cases that practise them.

**Network hardware.** Eight devices drawn front and rear with numbered, clickable parts and per-port
tooltips, plus a lesson for each, a find-the-part quiz, a T568B crimping drill and a comparison table.

**Workbench.** Cable devices together, set addresses and ping. ARP, MAC learning, routing, DHCP and
NAT are animated hop by hop, with four guided missions and a free build.

## The simulated shell

`term.js` implements a small Linux host: a virtual filesystem with owners and modes, users and groups,
`sudo`, processes, systemd-style services and journals, cron, ufw (first match wins, like the real one),
routing, DNS and an nginx config checker. The shell supports pipes, redirects, `&&`, `;`, globbing, tab
completion and history, and around 70 commands including `grep`, `awk`, `sort | uniq -c`, `df`, `du`,
`lsof +L1`, `systemctl`, `journalctl`, `ss`, `ip`, `curl`, `ufw`, `crontab` and an in-page `nano`.

## Run it

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Layout and styles (dark and light themes) |
| `shell.js` | Routing, home board, track pages, field-guide reader |
| `term.js` | The simulated host, shell and terminal UI |
| `cases.js` | Case definitions (setup, objectives, hints, debrief) and the case view |
| `guides.js` | Field-guide content |
| `data.js` | Network device catalogue |
| `app.js` | Device viewer, lesson, quiz, crimping drill, comparison table |
| `bench.js` | Workbench topology editor and IPv4/Ethernet simulation |

To add a case, add an entry to `CASES` in `cases.js`: a `setup(m)` that builds the machine, a list of
`objectives` with `check(m)` functions, optional `questions`, `hints` and a `learned` debrief.

## Scope

Hosts, logs, IPs and keys are fictional. Addresses come from ranges reserved for documentation
(RFC 5737) and private ranges; example domains use `.example`. Progress is stored only in your browser.
