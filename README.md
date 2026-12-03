# Ops Lab

*A [Franex Solutions](https://franexsolutions.com) project.*

Learn IT support, Linux administration, networking and security by fixing real incidents on simulated machines.
Everything runs in the browser: no backend, no build step, no dependencies.

**Live:** <https://opslab.franexsolutions.com/>

## What's inside

**Learn Linux.** A command-line course for complete beginners: 36 short lessons in nine modules (first
steps, files and folders, text and pipes, users and permissions, processes and services, around the
system, shell skills, an admin toolkit, and shell scripting up to a backup that cron runs nightly). Each lesson explains one idea, lists the commands, and gives you tasks in a real terminal that
tick themselves as you work. Stuck? *Show me* reveals the command and *Type it* fills it in. A cheat sheet
collects every command on one page, and the course ends by pointing you at the Sysadmin cases.

**Cases.** Forty incidents, each a simulated machine with something wrong. You get a ticket and a
terminal; the checklist is evaluated against the machine's live state after every command, so a fix
only counts if it actually works. There are **40 cases, ten per track**, in **eight levels of five**: every five you solve, in any
track, unlocks the next level.

| Track | Cases |
| --- | --- |
| IT Support | Repeated lockouts from a phone, a jammed print queue, a new starter (without copying admin rights), read-only share access, a full mailbox, a BitLocker recovery call that needs the caller verified |
| Sysadmin | Disk full with a deleted-but-open log, nginx won't start, deploy permissions, a runaway cron job, an expired TLS certificate, an OOM crash loop, backups that silently failed |
| Network | Missing route and dead DNS, an API bound to localhost, a duplex mismatch, a DNS zone change that never reached the secondary, a duplicate IP |
| Security | SSH brute force, a cryptominer break-in, secrets in the web root, SQL injection in logs, phishing headers, privilege escalation, live ransomware |

**Field guides.** Thirty-one short, practical topics across the four tracks, each with key ideas,
commands to know, common mistakes and links to the cases that practise them.

**Every track has the same six tabs:** Cases, Hardware, Workbench, Field guide, Drills and Compare.

| Track | Hardware | Workbench | Drill | Reference table |
| --- | --- | --- | --- | --- |
| IT Support | Laptop, dock, printer, desk phone | Ticket triage with the impact × urgency matrix | Name that connector | Desk connectors |
| Sysadmin | Rack server, UPS, PDU, NAS | A Linux sandbox with practice tasks | chmod trainer | RAID levels |
| Network | Eight network devices | Cable devices and watch ARP, routing, DHCP and NAT | Crimp a T568B cable | — |
| Security | Security key, IP camera, badge reader, HSM | Firewall rule lab (first match wins) | Spot the phish | Sign-in methods |

Hardware is drawn front and rear with numbered, clickable parts and per-port tooltips, each with a
lesson, and every track has a find-the-part quiz.

**Guided or on your own.** Every case has an optional step-by-step guide. Choose *Guide me step by step*
and the ticket shows one step at a time: what to do and why, the command (with a *Type it* button), what
to look for in the output, and for file edits the exact change to make. A step moves on by itself when you
run its command or save the edit; Back and Next step move freely, and *I'll take it from here* switches back
to solving it yourself. Guided solves earn one star, so there is still a reason to come back and solve it alone.

**Certificates.** Finish the Linux course, or solve every case in a track, and you earn a certificate:
Linux Command Line, IT Support, Sysadmin, Network and Security, plus the Ops Lab certificate for all
40 cases and the whole course. Add your name and download it as an A4 PDF or a PNG (or print it). Each
shows the completion date, your stats and a certificate ID. The date travels with your progress; the
name stays on your device.

**Pick up where you left off.** A case in progress is saved as you work: leave, reload or close the
tab, and the machine is rebuilt exactly as you left it (commands, edited files, hints). Reset starts over.

**Stars and achievements.** Each solve is scored by hints used: none earns three stars, one or two earns
two, a guided solve one. Your best result per case is kept, with time and commands. Twenty achievements reward milestones
such as a no-hint P1, finishing a track, beating a case's time estimate, or finishing the Linux course.

**Works on phones.** On touch screens the terminal gets a key row with Tab, arrows and the symbols phone
keyboards hide (`| / - ~ * > $`), plus Ctrl+C.

**Learn Photography.** A 12-lesson course on a simulated camera (`#photo`). Learners change aperture, shutter
speed, ISO, focal length, white balance, focus and framing, then take the shot: exposure follows the real EV maths,
depth of field the thin-lens circle of confusion, and motion blur, camera shake, noise and colour casts are drawn from
the settings. Tasks are checked against each photo, from metering and depth of field to the rule of thirds and the
histogram. Finishing it earns the Photography Fundamentals certificate.

**Welcome page.** First-time visitors land on a welcome page that explains what Ops Lab is, shows what a
case looks like and lets them pick where to start (the Linux course or any of the four tracks). On the website,
picking a start offers a free account first, with a link to skip it; after signing up they go straight to the case
or lesson they picked. Returning learners go to the incident board, which also lives at `#board`; the welcome page
is always at `#welcome`.

**Profile.** `#profile` shows your photo and display name, a summary of everything earned, stars by track,
your badges and certificates, and account settings: change password, sync, progress codes and sign out. The name
and a small photo are kept with your progress, so they follow your account (or your Claude account inside the
artifact). The display name greets you on the board and pre-fills your certificates.

**Accounts.** On the website, learners can create a free account with an email and password (Supabase).
Their progress (solved cases, stars, achievements, lessons and certificates) is saved to the account and
merges with whatever is on the device when they sign in, so it follows them to any browser. Each
learner's row is protected by row-level security: only they can read or change it.

**Progress across devices.** In the Claude artifact, progress is saved to your Claude account
automatically. Anywhere, the Progress button gives a short code (like `OPS-A000-07Y`) and a sync link;
enter the code or open the link on another device and the solved cases merge. (Codes carry solved cases only; finished Linux lessons sync through the Claude account.)

**Themes.** A light, colourful design: white cards on a tinted page, with a header band in each track's colour. Four palettes in the Theme menu: Sky, Mint, Lilac and Peach.

## The simulated shell

`term.js` implements a small Linux host: a virtual filesystem with owners and modes, users and groups,
`sudo`, processes, systemd-style services and journals, cron, ufw (first match wins, like the real one),
routing, DNS and an nginx config checker. The shell supports pipes, redirects, `&&`, `;`, globbing, tab
completion, history, variables and `export`, `$(command)` and `$((math))`, brace expansion, aliases, exit
codes, `if`/`for`/`while`, scripts with arguments that run in their own child shell, symbolic links, and
around 100 commands including `grep`, `awk`, `sort | uniq -c`, `df`, `du`,
`lsof +L1`, `tree`, `tar`, `gzip`, `apt`, `useradd`, `systemctl`, `journalctl`, `ss`, `ip`, `curl`, `ufw`, `crontab`, `rsync` and an in-page `nano`.

IT Support cases run in a helpdesk console instead (`itdesk.js`): PowerShell-style cmdlets such as
`Get-ADUser`, `Unlock-ADAccount`, `Get-PrintJob`, `Add-ADGroupMember`, `Get-MailboxStatistics` and
`Get-EventLog` over a simulated directory, print server, file share and mailbox.

## Run it

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Layout and styles (four light palettes) |
| `shell.js` | Routing, home board, track pages, field-guide reader |
| `welcome.js` | The welcome page for new visitors and its sign-up-then-start flow |
| `profile.js` | The Profile page: photo, display name, stars, badges, certificates and account settings |
| `linux-lessons.js` | The Linux course: modules, lessons, task checks and the cheat sheet |
| `linux.js` | The course page, the lesson screen and the home-page banner |
| `photo-lessons.js` | Photography scenes, the camera maths (exposure, depth of field, motion) and the 12 lessons |
| `photo.js` | The simulated camera, the photography course page and lesson screen |
| `accounts.js` | Sign up, sign in, password reset and account sync with Supabase (public site only) |
| `progress.js`, `sync.js` | Solved cases, best scores, achievements and finished lessons; progress codes, sync links and Claude account sync |
| `achieve.js` | Achievement rules, unlock toasts and the achievements grid |
| `certs.js` | Certificate rules, the certificate drawing, and the PNG and PDF downloads |
| `term.js` | The simulated host, shell and terminal UI |
| `cases.js` | First case batch, the case view and shared case helpers |
| `itdesk.js` | Helpdesk console (cmdlets over a simulated directory) and the IT Support cases |
| `cases2.js` | Second case batch |
| `cases3.js` | Third case batch (ten per track) and the eight unlockable levels |
| `walkthroughs.js` | The step-by-step guide for every case |
| `guides.js`, `guides2.js` | Field-guide content |
| `data.js`, `data2.js` | Device catalogues, per-track compare columns and reference tables |
| `app.js` | Device viewer, lesson, quiz, crimping drill, comparison table |
| `bench.js` | Network workbench: topology editor and IPv4/Ethernet simulation |
| `workbench2.js` | Triage desk, Linux sandbox and firewall lab |
| `drills.js` | Connector, chmod and phishing drills |

To add a Linux lesson, add an entry to `LESSONS` in `linux-lessons.js`: an optional `setup(m)`, the `intro`, `keys` and `recap`, and `tasks` that each have a `check(s)` (it sees the machine, the line just run and its output) or `answers` for a question.

To add a case, push an entry onto `OpsCases.CASES` and add its id to a level in `cases3.js`: a `setup(m)` that builds the machine, a list of
`objectives` with `check(m)` functions, optional `questions`, `hints` and a `learned` debrief.

## Scope

Hosts, logs, IPs and keys are fictional. Addresses come from ranges reserved for documentation
(RFC 5737) and private ranges; example domains use `.example`. Progress is stored in your browser (and your Claude account inside the artifact); a progress code records only which cases are solved.

---

© 2026 [Franex Solutions](https://franexsolutions.com). All rights reserved.
