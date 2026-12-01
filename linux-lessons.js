// Ops Knight · Learn Linux: 36 short lessons in nine modules. Each lesson explains one idea, then gives
// tasks that are checked against a simulated machine as you type. A task's `check` sees the machine (m),
// the line you just ran, and its output; `answers` marks a question you answer with "submit ANSWER".
(() => {
const { G, M } = OpsTerm;
const H = '/home/admin';
const own = { owner: 'admin', group: 'admin' };
// Folders the lesson creates under home belong to admin, parents included.
const dir = (m, p, o = {}) => { const up = []; for (let x = OpsTerm.dirname(p); !m.node(x); x = OpsTerm.dirname(x)) up.unshift(x); up.forEach(x => m.mkdir(x, { ...own })); return m.mkdir(p, { ...own, ...o }); };
const put = (m, p, text, o = {}) => { if (!m.node(OpsTerm.dirname(p))) dir(m, OpsTerm.dirname(p)); return m.write(p, text, { ...own, ...o }); };
const isF = (m, p) => m.node(p)?.type === 'f';
const isD = (m, p) => m.node(p)?.type === 'd';
const L = s => (s.out || '').split('\n').filter(x => x !== '');
const cmd = (s, re) => re.test(s.line.trim().replace(/\s+/g, ' '));
const sameLines = (s, want) => { const got = L(s); return got.length === want.length && got.every((x, i) => x === want[i]); };

// Every lesson starts from the same home folder, plus whatever the lesson adds.
function home(m) {
  m.hostname = 'penguin';
  m.write('/etc/hostname', 'penguin\n');
  m.write('/etc/hosts', `127.0.0.1 localhost\n${m.ip} penguin\n`);
  for (const d of ['Documents', 'Downloads', 'Pictures', 'Music']) dir(m, `${H}/${d}`);
  put(m, `${H}/notes.txt`, 'Things to learn:\n- moving around\n- files\n- permissions\n');
  put(m, `${H}/.profile`, '# ~/.profile: runs when you log in\n');
  put(m, `${H}/Documents/cv.txt`, 'Curriculum vitae\n');
  put(m, `${H}/Pictures/cat.jpg`, '', { size: 2.1 * M });
}

// Generated data for the reading and searching lessons.
const SERVER_LOG = Array.from({ length: 50 }, (_, i) => `03:${String(Math.floor(i / 6)).padStart(2, '0')}:${String(i * 7 % 60).padStart(2, '0')} GET /page/${i + 1} 200`);
const APP_LOG = [
  '03:00:01 INFO  app started on port 8080', '03:00:04 INFO  connected to database', '03:01:12 INFO  GET /orders 200',
  '03:01:15 WARN  slow query: 2300 ms', '03:02:40 ERROR payment service returned 502', '03:02:41 INFO  retrying payment',
  '03:02:44 ERROR payment retry failed: Timeout after 5s', '03:03:00 INFO  GET /health 200', '03:04:10 WARN  disk 81% full',
  '03:05:22 INFO  GET /orders 200', '03:06:31 WARN  cache miss rate 40%', '03:07:02 ERROR could not send email: connection timeout',
  '03:08:15 INFO  user login ok', '03:09:30 INFO  GET /cart 200', '03:10:45 WARN  TIMEOUT waiting for queue',
  '03:11:00 INFO  GET /health 200', '03:12:12 ERROR disk write failed', '03:13:40 INFO  GET /orders 200',
];
const VISITS = (() => { const c = [['203.0.113.7', 9], ['198.51.100.23', 5], ['192.0.2.44', 3], ['10.0.5.99', 2], ['203.0.113.250', 1]]; const all = c.flatMap(([ip, n]) => Array(n).fill(ip)); const out = []; let k = 7; while (all.length) { k = (k * 31 + 11) % 97; out.push(all.splice(k % all.length, 1)[0]); } return out; })();
const AUTH_LOG = [
  'Nov 30 02:51:10 penguin sshd[901]: Accepted publickey for admin from 10.0.5.99 port 50122',
  ...[11, 14, 17, 20, 23, 26, 29].map((s, i) => `Nov 30 03:0${i}:${s} penguin sshd[9${40 + i}]: Failed password for ${['root', 'admin', 'test', 'root', 'oracle', 'root', 'ubuntu'][i]} from 198.51.100.77 port ${41000 + i * 17} ssh2`),
  'Nov 30 03:09:02 penguin sshd[960]: Accepted publickey for admin from 10.0.5.99 port 50190',
];

const MODULES = [
  { id: 'start', name: 'First steps', blurb: 'Open a terminal, read the prompt and find your way around the file tree.' },
  { id: 'files', name: 'Files and folders', blurb: 'Create, copy, move, delete and read files without a mouse.' },
  { id: 'text', name: 'Text and pipes', blurb: 'Search, sort and count, chain commands together and save the results.' },
  { id: 'perm', name: 'Users and permissions', blurb: 'Who owns what, what rwx means, chmod, chown and sudo.' },
  { id: 'proc', name: 'Processes and services', blurb: 'See what is running, stop what misbehaves, manage services and read their logs.' },
  { id: 'sys', name: 'Around the system', blurb: 'Disk space, finding files, the network and scheduled jobs.' },
  { id: 'shell', name: 'Shell skills', blurb: 'Wildcards, quoting, variables, aliases and exit codes: the habits that make the shell fast.' },
  { id: 'admin', name: 'Admin toolkit', blurb: 'Install software, manage accounts, pack archives and use links like a working admin.' },
  { id: 'script', name: 'Shell scripting', blurb: 'Turn commands into scripts: arguments, decisions, loops and a backup that runs itself.' },
];

const LESSONS = [
  // ── 1 · First steps ──────────────────────────────────────────────────────
  { id: 'hello', mod: 'start', mins: 3, title: 'Meet the shell',
    intro: [
      'The terminal is a conversation in text. You type a <b>command</b>, press Enter, and the computer answers. The program listening to you is the <b>shell</b>; on most Linux machines it is called bash.',
      'Look at the prompt: <code>admin@penguin:~$</code>. It says who you are (<b>admin</b>), which machine you are on (<b>penguin</b>) and where you are (<b>~</b>, short for your home folder). The <code>$</code> means you are a normal user; it turns into <code>#</code> when you are root, the all-powerful administrator.',
      'Commands are case-sensitive, and most are short English-ish words: <code>whoami</code> is literally “who am I?”.',
    ],
    keys: [['whoami', 'the user you are logged in as'], ['hostname', 'the name of this machine'], ['uname -a', 'which kernel and system it runs'], ['echo TEXT', 'print text back'], ['clear', 'wipe the screen (Ctrl+L does the same)']],
    tasks: [
      { text: 'Ask the machine who you are.', show: 'whoami', check: s => cmd(s, /^whoami$/) && /admin/.test(s.out) },
      { text: 'Ask for the machine’s name.', show: 'hostname', check: s => cmd(s, /^hostname$/) },
      { text: 'Find out which kernel it runs, with all the details.', show: 'uname -a', check: s => cmd(s, /^uname -a$/) },
      { text: 'Make the computer say <code>Hello, Linux</code>.', show: 'echo "Hello, Linux"', check: s => cmd(s, /^echo /) && /hello,? linux/i.test(s.out) },
    ],
    recap: ['The prompt shows user@host:folder and ends in $ (or # for root).', 'A command is a word, sometimes followed by options like <code>-a</code> and arguments.'] },

  { id: 'moving', mod: 'start', mins: 4, title: 'Where am I? Moving around',
    intro: [
      'Everything in Linux lives in one big tree of folders (also called directories) that starts at <code>/</code>, the root. Your own files are in <code>/home/admin</code>, written <code>~</code> for short.',
      '<code>pwd</code> prints the folder you are in. <code>ls</code> lists what is there; folders are shown with a trailing <code>/</code>. <code>cd</code> moves you somewhere else.',
      'Names starting with a dot, like <code>.profile</code>, are hidden. <code>ls -a</code> shows them too. Options like <code>-a</code> change how a command behaves.',
    ],
    keys: [['pwd', 'print working directory: where you are'], ['ls', 'list the current folder'], ['ls -a', 'include hidden files'], ['ls -l', 'long format: sizes, owners, dates'], ['cd FOLDER', 'go into a folder'], ['cd ..', 'go up one level'], ['cd', 'go back home from anywhere']],
    tasks: [
      { text: 'Print the folder you are in right now.', show: 'pwd', check: s => cmd(s, /^pwd$/) },
      { text: 'List what is in your home folder.', show: 'ls', check: s => cmd(s, /^ls\b/) && /Documents/.test(s.out) },
      { text: 'List it again, hidden files included.', show: 'ls -a', check: s => cmd(s, /^ls -\w*a/) && /\.profile/.test(s.out) },
      { text: 'Go into the Documents folder.', show: 'cd Documents', check: s => s.m.cwd === `${H}/Documents` },
      { text: 'Climb back up to your home folder with <code>cd ..</code>.', show: 'cd ..', check: s => cmd(s, /^cd \.\.\/?$/) && s.m.cwd === H },
    ],
    recap: ['<code>pwd</code> where am I, <code>ls</code> what is here, <code>cd</code> go there.', '<code>..</code> means the folder above; hidden files start with a dot.'] },

  { id: 'paths', mod: 'start', mins: 4, title: 'Absolute and relative paths',
    intro: [
      'A <b>path</b> is the address of a file. An <b>absolute</b> path starts with <code>/</code> and works from anywhere: <code>/var/log</code> is always the same folder.',
      'A <b>relative</b> path starts from where you are now. From <code>/var/log</code>, <code>../lib</code> means “up one, then into lib”, which is <code>/var/lib</code>. A single dot <code>.</code> means “here”.',
      'The shell keeps handy values in <b>variables</b>. <code>$HOME</code> holds your home folder, <code>$USER</code> your name. <code>echo</code> prints them.',
    ],
    keys: [['cd /var/log', 'absolute: works from anywhere'], ['cd ../lib', 'relative: up one, then into lib'], ['cd ~ (or just cd)', 'home'], ['ls /etc', 'list a folder without going there'], ['echo $HOME', 'print a variable']],
    tasks: [
      { text: 'Jump to <code>/var/log</code> using an absolute path.', show: 'cd /var/log', check: s => s.m.cwd === '/var/log' && cmd(s, /^cd \/var\/log\/?$/) },
      { text: 'From there, get to <code>/var/lib</code> with a relative path.', show: 'cd ../lib', check: s => s.m.cwd === '/var/lib' && cmd(s, /^cd \.\.\/lib\/?$/) },
      { text: 'List <code>/etc</code> without leaving the folder you are in.', show: 'ls /etc', check: s => cmd(s, /^ls( -\w+)* \/etc\/?$/) && s.m.cwd !== '/etc' && /hostname/.test(s.out) },
      { text: 'Print the path of your home folder using the <code>$HOME</code> variable.', show: 'echo $HOME', check: s => cmd(s, /^echo .*\$\{?HOME/) && s.out.includes(H) },
      { text: 'Go home with a single short command.', show: 'cd', check: s => cmd(s, /^cd( ~\/?)?$/) && s.m.cwd === H },
    ],
    recap: ['Absolute paths start with /. Relative paths start from the current folder.', '<code>.</code> is here, <code>..</code> is up, <code>~</code> is home.'] },

  { id: 'help', mod: 'start', mins: 3, title: 'Getting help, saving keystrokes',
    intro: [
      'Nobody remembers every option. <code>man ls</code> opens the manual for <code>ls</code> (on a real system, press <code>q</code> to leave it). Most commands also accept <code>--help</code>.',
      '<b>Tab</b> completes names for you: type <code>cd /usr/b</code> and press Tab. Press it twice to see every match. <b>↑</b> brings back your last command so you can edit and rerun it, and <code>history</code> lists everything you have typed.',
      '<b>Ctrl+C</b> cancels the line you are typing, or stops a command that is running. On a phone, the key row under the terminal has Tab, the arrows and ^C.',
    ],
    keys: [['help', 'commands available in this lab'], ['man COMMAND', 'the manual for a command'], ['type COMMAND', 'is it a program or built into the shell?'], ['history', 'what you have typed so far'], ['Tab · ↑ · Ctrl+C', 'complete · previous command · cancel']],
    tasks: [
      { text: 'List the commands you can use here.', show: 'help', check: s => cmd(s, /^help$/) },
      { text: 'Read the manual entry for <code>ls</code>.', show: 'man ls', check: s => cmd(s, /^man ls$/) },
      { text: 'Type <code>cd /usr/b</code>, press <b>Tab</b> to finish the name, then Enter.', show: 'cd /usr/bin', check: s => s.m.cwd === '/usr/bin' },
      { text: 'Ask the shell whether <code>cd</code> is a program or a built-in.', show: 'type cd', check: s => cmd(s, /^type (\S+ )*cd\b/) },
      { text: 'Show your command history.', show: 'history', check: s => cmd(s, /^history\b/) },
    ],
    recap: ['<code>man</code> and <code>--help</code> explain any command.', 'Tab completes, ↑ repeats, Ctrl+C cancels: they save more time than any trick.'] },

  // ── 2 · Files and folders ────────────────────────────────────────────────
  { id: 'make', mod: 'files', mins: 4, title: 'Make files and folders',
    intro: [
      '<code>mkdir NAME</code> makes a directory. To make several levels at once, add <code>-p</code> (parents): <code>mkdir -p a/b/c</code> creates all three, and does not complain if some already exist.',
      '<code>touch FILE</code> creates an empty file (or updates the time on an existing one). You will fill files with text in later lessons.',
      '<code>tree</code> draws a folder and everything under it, which is the easiest way to check your work.',
    ],
    keys: [['mkdir projects', 'make one folder'], ['mkdir -p a/b/c', 'make a whole chain of folders'], ['touch todo.txt', 'create an empty file'], ['tree projects', 'draw what is inside'], ['ls -l', 'list with details']],
    tasks: [
      { text: 'Create a folder called <code>projects</code> in your home folder.', show: 'mkdir projects', check: s => isD(s.m, `${H}/projects`) },
      { text: 'Create an empty file <code>todo.txt</code> inside <code>projects</code>.', show: 'touch projects/todo.txt', check: s => isF(s.m, `${H}/projects/todo.txt`) },
      { text: 'Create <code>projects/site/css</code> in one command.', show: 'mkdir -p projects/site/css', check: s => isD(s.m, `${H}/projects/site/css`) },
      { text: 'Draw the <code>projects</code> folder with <code>tree</code>.', show: 'tree projects', check: s => cmd(s, /^tree\b/) && /todo\.txt/.test(s.out) && /css/.test(s.out) },
    ],
    recap: ['<code>mkdir -p</code> builds a whole path in one go.', '<code>touch</code> makes empty files; <code>tree</code> shows the result.'] },

  { id: 'copy', mod: 'files', mins: 5, title: 'Copy, move and rename',
    intro: [
      '<code>cp SOURCE DEST</code> copies. To copy a folder and everything in it, add <code>-r</code> (recursive).',
      '<code>mv SOURCE DEST</code> moves. Linux has no separate rename command: renaming is just moving a file to a new name in the same folder.',
      'If DEST is an existing folder, the file goes inside it and keeps its name. If not, DEST becomes the new name. Careful: both commands silently replace a file that already has that name.',
    ],
    setup(m) { put(m, `${H}/report.txt`, 'Q4 report\nSales up 12%\n'); dir(m, `${H}/archive`); dir(m, `${H}/photos`); put(m, `${H}/photos/beach.jpg`, '', { size: 3.2 * M }); put(m, `${H}/photos/hike.jpg`, '', { size: 2.7 * M }); },
    keys: [['cp a.txt b.txt', 'copy a file'], ['cp -r photos archive/', 'copy a folder and its contents'], ['mv a.txt b.txt', 'rename'], ['mv b.txt archive/', 'move into a folder']],
    tasks: [
      { text: 'Copy <code>report.txt</code> to a new file called <code>report-old.txt</code>.', show: 'cp report.txt report-old.txt', check: s => isF(s.m, `${H}/report-old.txt`) || isF(s.m, `${H}/archive/report-old.txt`) },
      { text: 'Rename <code>report.txt</code> to <code>report-2026.txt</code>.', show: 'mv report.txt report-2026.txt', check: s => isF(s.m, `${H}/report-2026.txt`) && !s.m.node(`${H}/report.txt`) },
      { text: 'Move <code>report-old.txt</code> into the <code>archive</code> folder.', show: 'mv report-old.txt archive/', check: s => isF(s.m, `${H}/archive/report-old.txt`) && !s.m.node(`${H}/report-old.txt`) },
      { text: 'Copy the whole <code>photos</code> folder into <code>archive</code>, keeping the original.', show: 'cp -r photos archive/', check: s => isF(s.m, `${H}/archive/photos/beach.jpg`) && isF(s.m, `${H}/photos/beach.jpg`) },
    ],
    recap: ['<code>cp</code> copies, <code>mv</code> moves and renames.', 'Folders need <code>cp -r</code>. Neither command asks before overwriting.'] },

  { id: 'delete', mod: 'files', mins: 4, title: 'Delete safely',
    intro: [
      'There is no recycle bin in the terminal. <code>rm FILE</code> deletes a file for good. <code>rm -r FOLDER</code> deletes a folder and everything inside it. <code>rmdir</code> only removes a folder that is already empty, which makes it a safe choice.',
      '<b>Wildcards</b> match many names at once: <code>*.tmp</code> means “every name ending in .tmp”. Before you delete with a wildcard, run <code>ls</code> with the same pattern to see exactly what it matches.',
    ],
    setup(m) { put(m, `${H}/draft.txt`, 'an old draft\n'); dir(m, `${H}/scratch`); for (const n of ['a.tmp', 'b.tmp', 'c.tmp']) put(m, `${H}/scratch/${n}`, 'temp\n'); put(m, `${H}/scratch/keep.txt`, 'keep me\n'); dir(m, `${H}/empty`); dir(m, `${H}/old-site/css`); put(m, `${H}/old-site/index.html`, '<h1>old</h1>\n'); put(m, `${H}/old-site/css/style.css`, 'body{}\n'); },
    keys: [['rm file.txt', 'delete a file'], ['ls scratch/*.tmp', 'preview what a wildcard matches'], ['rm scratch/*.tmp', 'delete everything that matches'], ['rmdir empty', 'remove an empty folder'], ['rm -r folder', 'remove a folder and its contents']],
    tasks: [
      { text: 'Delete <code>draft.txt</code>.', show: 'rm draft.txt', check: s => !s.m.node(`${H}/draft.txt`) },
      { text: 'Preview which <code>.tmp</code> files are in <code>scratch</code>.', show: 'ls scratch/*.tmp', check: s => cmd(s, /^ls .*\*\.tmp/) && /a\.tmp/.test(s.out) },
      { text: 'Delete every <code>.tmp</code> file in <code>scratch</code> but keep <code>keep.txt</code>.', show: 'rm scratch/*.tmp', check: s => ['a', 'b', 'c'].every(x => !s.m.node(`${H}/scratch/${x}.tmp`)) && isF(s.m, `${H}/scratch/keep.txt`) },
      { text: 'Remove the empty folder <code>empty</code> with <code>rmdir</code>.', show: 'rmdir empty', check: s => !s.m.node(`${H}/empty`) },
      { text: 'Remove <code>old-site</code> and everything in it.', show: 'rm -r old-site', check: s => !s.m.node(`${H}/old-site`) },
    ],
    recap: ['Deleted means gone. Preview wildcards with <code>ls</code> first.', '<code>rmdir</code> is safe because it refuses non-empty folders; <code>rm -r</code> is not.'] },

  { id: 'read', mod: 'files', mins: 4, title: 'Read files',
    intro: [
      '<code>cat FILE</code> prints a whole file. That is fine for short files; for long ones use <code>less FILE</code>, which lets you scroll (q to quit).',
      '<code>head</code> shows the first 10 lines and <code>tail</code> the last 10. Add <code>-n 5</code> for a different number. <code>tail</code> is how you read the newest entries in a log.',
      '<code>wc -l FILE</code> counts lines (wc means word count; without -l it shows lines, words and bytes).',
    ],
    setup(m) { put(m, `${H}/poem.txt`, 'The server hums at night,\nthe logs scroll out of sight,\none typo in a config file\nand nothing works till light.\n'); put(m, `${H}/server.log`, SERVER_LOG.join('\n') + '\n'); },
    keys: [['cat poem.txt', 'print a whole file'], ['head -n 5 server.log', 'first 5 lines'], ['tail -n 3 server.log', 'last 3 lines'], ['wc -l server.log', 'count the lines'], ['less server.log', 'scroll through a long file']],
    tasks: [
      { text: 'Print <code>poem.txt</code>.', show: 'cat poem.txt', check: s => /typo in a config/.test(s.out) },
      { text: 'Show only the first 5 lines of <code>server.log</code>.', show: 'head -n 5 server.log', check: s => sameLines(s, SERVER_LOG.slice(0, 5)) },
      { text: 'Show only the last 3 lines of <code>server.log</code>.', show: 'tail -n 3 server.log', check: s => sameLines(s, SERVER_LOG.slice(-3)) },
      { text: 'Count how many lines <code>server.log</code> has.', show: 'wc -l server.log', check: s => cmd(s, /\bwc\b/) && /\b50\b/.test(s.out) },
    ],
    recap: ['<code>cat</code> for short files, <code>less</code> for long ones.', '<code>head</code> and <code>tail</code> show the start and end; <code>wc -l</code> counts lines.'] },

  // ── 3 · Text and pipes ───────────────────────────────────────────────────
  { id: 'grep', mod: 'text', mins: 5, title: 'Search with grep',
    intro: [
      '<code>grep PATTERN FILE</code> prints only the lines that contain the pattern. It is the command you will use most when reading logs.',
      'Useful options: <code>-i</code> ignores upper and lower case, <code>-v</code> inverts (lines that do <em>not</em> match), <code>-c</code> counts matches instead of printing them, <code>-n</code> adds line numbers, <code>-r</code> searches every file in a folder.',
      'Put the pattern in quotes if it contains spaces: <code>grep "slow query" app.log</code>.',
    ],
    setup(m) { put(m, `${H}/app.log`, APP_LOG.join('\n') + '\n'); },
    keys: [['grep ERROR app.log', 'lines containing ERROR'], ['grep -i timeout app.log', 'ignore case'], ['grep -c WARN app.log', 'count matching lines'], ['grep -v INFO app.log', 'lines that do not match'], ['grep -rn TODO ~/projects', 'search a whole folder, with line numbers']],
    tasks: [
      { text: 'Show only the <code>ERROR</code> lines in <code>app.log</code>.', show: 'grep ERROR app.log', check: s => cmd(s, /grep/) && sameLines(s, APP_LOG.filter(l => l.includes('ERROR'))) },
      { text: 'Find every line mentioning a timeout, whatever its case.', show: 'grep -i timeout app.log', check: s => cmd(s, /grep/) && sameLines(s, APP_LOG.filter(l => /timeout/i.test(l))) },
      { text: 'Count the <code>WARN</code> lines without printing them.', show: 'grep -c WARN app.log', check: s => cmd(s, /grep/) && s.out.trim() === String(APP_LOG.filter(l => l.includes('WARN')).length) },
      { text: 'Show every line that is <em>not</em> <code>INFO</code>.', show: 'grep -v INFO app.log', check: s => sameLines(s, APP_LOG.filter(l => !l.includes('INFO'))) },
    ],
    recap: ['<code>grep</code> filters lines; <code>-i -v -c -n -r</code> cover most needs.', 'Quote patterns that contain spaces or symbols.'] },

  { id: 'pipes', mod: 'text', mins: 5, title: 'Pipes: chain commands',
    intro: [
      'The pipe <code>|</code> sends the output of one command into the next one. Small tools that each do one thing become powerful when chained.',
      '<code>sort</code> sorts lines, <code>uniq</code> collapses repeated neighbouring lines (so sort first), <code>uniq -c</code> counts them, <code>sort -rn</code> sorts numbers biggest first and <code>head</code> keeps the top.',
      '<code>visits.txt</code> holds one visitor IP address per line. Who visits most? Build the answer one pipe at a time.',
    ],
    setup(m) { put(m, `${H}/visits.txt`, VISITS.join('\n') + '\n'); },
    keys: [['cat visits.txt | wc -l', 'count lines through a pipe'], ['sort visits.txt', 'sort lines'], ['sort visits.txt | uniq', 'each line once'], ['sort visits.txt | uniq -c | sort -rn', 'count each, biggest first'], ['… | head -1', 'keep only the top line']],
    tasks: [
      { text: 'Count the visits by piping <code>cat</code> into <code>wc -l</code>.', show: 'cat visits.txt | wc -l', check: s => cmd(s, /\|/) && s.out.trim() === String(VISITS.length) },
      { text: 'Print the list sorted.', show: 'sort visits.txt', check: s => sameLines(s, [...VISITS].sort()) },
      { text: 'Print each IP address only once.', show: 'sort visits.txt | uniq', check: s => sameLines(s, [...new Set(VISITS)].sort()) },
      { text: 'Count visits per IP, busiest first, with <code>uniq -c</code> and <code>sort -rn</code>.', show: 'sort visits.txt | uniq -c | sort -rn', check: s => cmd(s, /uniq -c/) && /^\s*9 203\.0\.113\.7$/.test(L(s)[0] || '') },
      { text: 'Which IP visited most?', answers: ['203.0.113.7'] },
    ],
    recap: ['<code>|</code> feeds one command’s output into the next.', '<code>sort | uniq -c | sort -rn | head</code> answers “what is most common?” for any list.'] },

  { id: 'redirect', mod: 'text', mins: 5, title: 'Save output to files',
    intro: [
      '<code>&gt;</code> sends output into a file instead of the screen. It <b>replaces</b> whatever the file held. <code>&gt;&gt;</code> <b>appends</b> to the end instead, which is what you want for logs and lists.',
      'Commands have two output streams: normal output and errors. <code>2&gt;/dev/null</code> throws the errors away (<code>/dev/null</code> is a bin that swallows anything). That is handy when a search across the whole disk prints dozens of “Permission denied” lines.',
    ],
    keys: [['ls /etc > etc-list.txt', 'save output (replaces the file)'], ['echo "more" >> notes.txt', 'append a line'], ['find / -name x 2>/dev/null', 'hide error messages'], ['cat a.txt b.txt > both.txt', 'join files into one']],
    tasks: [
      { text: 'Save the list of files in <code>/etc</code> to <code>etc-list.txt</code> in your home folder.', show: 'ls /etc > etc-list.txt', check: s => /hostname/.test(s.m.read(`${H}/etc-list.txt`) || '') },
      { text: 'Write the line <code>hello linux</code> into a new file <code>greeting.txt</code>.', show: 'echo "hello linux" > greeting.txt', check: s => /^hello linux\n?$/i.test(s.m.read(`${H}/greeting.txt`) || '') || /^hello linux\ngoodbye\n?$/i.test(s.m.read(`${H}/greeting.txt`) || '') },
      { text: 'Add a second line <code>goodbye</code> without losing the first.', show: 'echo "goodbye" >> greeting.txt', check: s => /^hello linux\ngoodbye\n?$/i.test(s.m.read(`${H}/greeting.txt`) || '') },
      { text: 'Search the whole disk for files named <code>hostname</code>, hiding the “Permission denied” errors.', show: 'find / -name hostname 2>/dev/null', check: s => cmd(s, /2>\s?\/dev\/null/) && /\/etc\/hostname/.test(s.out) && !s.err },
    ],
    recap: ['<code>&gt;</code> replaces, <code>&gt;&gt;</code> appends. Mixing them up is a classic way to wipe a file.', '<code>2&gt;/dev/null</code> hides errors, so only real results are left.'] },

  { id: 'edit', mod: 'text', mins: 5, title: 'Edit files',
    intro: [
      '<code>nano FILE</code> opens a simple text editor. Here it opens the lab editor: change the text, then press <b>Ctrl+S</b> or the Save button. In real nano, Ctrl+O saves and Ctrl+X exits.',
      'For quick changes you do not even need to open the file. <code>sed -i \'s/old/new/\' FILE</code> replaces the first “old” on each line with “new”, in place. Admins use it in scripts all the time.',
      'And <code>cat -n</code> prints a file with line numbers, which helps when an error says “line 3”.',
    ],
    setup(m) { put(m, `${H}/config.ini`, 'port = 8080\nmode = debug\nname = demo\n'); },
    keys: [['nano config.ini', 'open in the editor'], ["sed -i 's/8080/9090/' config.ini", 'replace text in place'], ['echo "x = 1" >> config.ini', 'add a line at the end'], ['cat -n config.ini', 'print with line numbers']],
    tasks: [
      { text: 'Open <code>config.ini</code> in nano, change <code>mode = debug</code> to <code>mode = production</code>, and save.', show: 'nano config.ini', check: s => /^mode\s*=\s*production\s*$/m.test(s.m.read(`${H}/config.ini`) || '') },
      { text: 'Change the port from 8080 to 9090 with <code>sed -i</code>, without opening the file.', show: "sed -i 's/8080/9090/' config.ini", check: s => /^port\s*=\s*9090\s*$/m.test(s.m.read(`${H}/config.ini`) || '') },
      { text: 'Add <code>owner = admin</code> as the last line, using <code>echo</code> and <code>&gt;&gt;</code>.', show: 'echo "owner = admin" >> config.ini', check: s => /owner\s*=\s*admin\s*$/.test((s.m.read(`${H}/config.ini`) || '').trimEnd()) && /^port/.test(s.m.read(`${H}/config.ini`) || '') },
      { text: 'Print the file with line numbers.', show: 'cat -n config.ini', check: s => cmd(s, /^cat -n/) && /1\s+port/.test(s.out) },
    ],
    recap: ['nano for hand edits, <code>sed -i</code> for quick replacements.', 'Check your edit afterwards with <code>cat</code>.'] },

  // ── 4 · Users and permissions ────────────────────────────────────────────
  { id: 'users', mod: 'perm', mins: 4, title: 'Users and groups',
    intro: [
      'Every file and every running program belongs to a <b>user</b>. Users are also in <b>groups</b>, which is how a team shares access. <code>id</code> shows your user ID (uid) and groups.',
      'Accounts are listed in <code>/etc/passwd</code>, one per line, with fields separated by colons: name, password placeholder, uid, gid, comment, home, shell. <code>cut -d: -f1</code> keeps just the first field.',
      '<b>root</b> (uid 0) can do anything. Normal admins work as themselves and put <code>sudo</code> in front of a single command that needs root. That way mistakes are smaller and every sudo is logged.',
    ],
    setup(m) { m.users.alice = { uid: 1001, groups: ['alice', 'staff'], home: '/home/alice', shell: '/bin/bash' }; m.mkdir('/home/alice', { owner: 'alice', group: 'alice', mode: 0o750 }); },
    keys: [['id', 'your uid and groups'], ['id alice', 'someone else’s'], ['groups', 'just the group names'], ['cut -d: -f1 /etc/passwd', 'every account name'], ['sudo COMMAND', 'run one command as root']],
    tasks: [
      { text: 'Show your user ID and groups.', show: 'id', check: s => cmd(s, /^id$/) },
      { text: 'What is alice’s user ID (uid)?', answers: ['1001'] },
      { text: 'List only the account names from <code>/etc/passwd</code>.', show: 'cut -d: -f1 /etc/passwd', check: s => { const l = L(s); return l.includes('root') && l.includes('alice') && l.every(x => !x.includes(':')); } },
      { text: 'Try <code>cat /etc/shadow</code> (password hashes), then read it properly with sudo.', show: 'sudo cat /etc/shadow', check: s => cmd(s, /^sudo cat \/etc\/shadow$/) && /^root:/.test(s.out) },
    ],
    recap: ['Everything belongs to a user and a group; <code>id</code> shows yours.', 'Use <code>sudo</code> for one command at a time rather than staying root.'] },

  { id: 'perms', mod: 'perm', mins: 5, title: 'Read permissions',
    intro: [
      '<code>ls -l</code> starts each line with something like <code>-rwxr-x---</code>. The first character is the type (<code>d</code> for a folder, <code>-</code> for a file). Then come three groups of three: what the <b>owner</b> can do, what the <b>group</b> can do, and what <b>others</b> (everyone else) can do.',
      '<code>r</code> read, <code>w</code> write, <code>x</code> execute (run it, or for a folder, enter it). A dash means “not allowed”.',
      'Each group is also a number: r=4, w=2, x=1, added up. <code>rwx</code> = 7, <code>r-x</code> = 5, <code>rw-</code> = 6, <code>---</code> = 0. So <code>rwxr-xr-x</code> is <b>755</b> and <code>rw-r--r--</code> is <b>644</b>.',
    ],
    setup(m) { m.users.alice = { uid: 1001, groups: ['alice', 'staff'], home: '/home/alice', shell: '/bin/bash' }; dir(m, `${H}/perms`); put(m, `${H}/perms/public.txt`, 'anyone may read this\n', { mode: 0o644 }); put(m, `${H}/perms/private.txt`, 'only me\n', { mode: 0o600 }); put(m, `${H}/perms/run.sh`, '#!/bin/bash\necho run\n', { mode: 0o755 }); m.mkdir(`${H}/perms/shared`, { owner: 'admin', group: 'staff', mode: 0o770 }); },
    keys: [['ls -l perms', 'show permissions'], ['-rw-r--r--  = 644', 'owner writes, everyone reads'], ['-rw-------  = 600', 'owner only'], ['-rwxr-xr-x  = 755', 'everyone can run it'], ['drwxrwx---  = 770', 'owner and group only']],
    tasks: [
      { text: 'List the <code>perms</code> folder with permissions.', show: 'ls -l perms', check: s => cmd(s, /^ls -\w*l/) && /private\.txt/.test(s.out) },
      { text: 'What are <code>private.txt</code>’s permissions as a number?', answers: ['600', '0600'] },
      { text: 'Can other users read <code>public.txt</code>? (yes or no)', answers: ['yes', 'y'], wrong: { no: 'Look at the last three characters: r-- means others can read.' } },
      { text: 'Which file in <code>perms</code> can everyone run?', answers: ['run.sh', './run.sh', 'perms/run.sh'] },
      { text: 'Which group owns the <code>shared</code> folder?', answers: ['staff'] },
    ],
    recap: ['Three groups of rwx: owner, group, others.', 'r=4 w=2 x=1. 644 for normal files, 600 for secrets, 755 for programs and folders.'] },

  { id: 'chmod', mod: 'perm', mins: 5, title: 'Change permissions with chmod',
    intro: [
      '<code>chmod</code> changes permissions. The numeric form sets everything at once: <code>chmod 600 diary.txt</code>. The symbolic form changes one thing: <code>u+x</code> adds execute for the user (owner), <code>g-w</code> removes write from the group, <code>o-r</code> removes read from others.',
      'A <b>script</b> is a text file of commands. The first line, <code>#!/bin/bash</code>, says which program should run it. To run it you type its path, like <code>./hello.sh</code> (the <code>./</code> means “in this folder”). That only works once it is executable.',
    ],
    setup(m) { put(m, `${H}/hello.sh`, '#!/bin/bash\n# A tiny script\necho "Hello from a script!"\necho "You are $USER, working in $PWD"\n', { mode: 0o644 }); put(m, `${H}/diary.txt`, 'Dear diary, today I learned chmod.\n', { mode: 0o644 }); },
    keys: [['chmod u+x hello.sh', 'add execute for the owner'], ['chmod 755 hello.sh', 'rwxr-xr-x'], ['chmod 600 diary.txt', 'rw------- (private)'], ['chmod o-r file', 'take read away from others'], ['./hello.sh', 'run a script in this folder']],
    tasks: [
      { text: 'Try to run <code>./hello.sh</code>. It should be refused.', show: './hello.sh', check: s => cmd(s, /hello\.sh/) && /Permission denied/.test(s.err) },
      { text: 'Make <code>hello.sh</code> executable for yourself.', show: 'chmod u+x hello.sh', check: s => !!(s.m.node(`${H}/hello.sh`)?.mode & 0o100) },
      { text: 'Run it.', show: './hello.sh', check: s => /Hello from a script!/.test(s.out) },
      { text: 'Make <code>diary.txt</code> readable and writable by you only.', show: 'chmod 600 diary.txt', check: s => (s.m.node(`${H}/diary.txt`)?.mode & 0o777) === 0o600 },
    ],
    recap: ['<code>chmod 600</code> to make a file private; <code>chmod +x</code> to make a script runnable.', 'Run a script by its path: <code>./script.sh</code>.'] },

  { id: 'sudo', mod: 'perm', mins: 5, title: 'Ownership and sudo',
    intro: [
      'System folders like <code>/srv</code> and <code>/etc</code> belong to root, so a normal user cannot change them. When you get “Permission denied” on a system file, the fix is usually <code>sudo</code>, not chmod 777.',
      '<code>chown USER:GROUP PATH</code> changes who owns something. Add <code>-R</code> to do a whole folder. Web servers on Debian run as the user <b>www-data</b>, so the files they must write to belong to www-data.',
    ],
    setup(m) { m.mkdir('/srv/site', { mode: 0o755 }); m.write('/srv/site/index.html', '<h1>Welcome</h1>\n'); m.mkdir('/srv/site/uploads'); },
    keys: [['touch /srv/site/x', 'fails: root owns /srv/site'], ['sudo touch /srv/site/x', 'works'], ['sudo chown -R www-data:www-data /srv/site', 'give a folder to the web server'], ['ls -l /srv/site', 'check owners']],
    tasks: [
      { text: 'Try to create <code>/srv/site/new.html</code> as yourself, and see it refused.', show: 'touch /srv/site/new.html', check: s => cmd(s, /\/srv\/site/) && /Permission denied/.test(s.err) },
      { text: 'Create it with sudo.', show: 'sudo touch /srv/site/new.html', check: s => isF(s.m, '/srv/site/new.html') },
      { text: 'Give <code>/srv/site</code> and everything in it to user and group <code>www-data</code>.', show: 'sudo chown -R www-data:www-data /srv/site', check: s => [...s.m.fs].filter(([k]) => k === '/srv/site' || k.startsWith('/srv/site/')).every(([, n]) => n.owner === 'www-data' && n.group === 'www-data') },
      { text: 'Check the new owners with <code>ls -l</code>.', show: 'ls -l /srv/site', check: s => cmd(s, /^ls -\w*l/) && /www-data/.test(s.out) },
    ],
    recap: ['“Permission denied” on a system path means you need sudo, not looser permissions.', '<code>chown -R user:group</code> hands a folder to a service account.'] },

  // ── 5 · Processes and services ───────────────────────────────────────────
  { id: 'ps', mod: 'proc', mins: 4, title: 'See what is running',
    intro: [
      'Every running program is a <b>process</b> with a number, its <b>PID</b>. <code>ps aux</code> lists them all: the user it runs as, the PID, how much CPU and memory it uses, and the command.',
      'The list is long, so pipe it into <code>grep</code> to find one program. <code>top</code> shows the busiest processes first; on a real machine it refreshes live until you press q.',
    ],
    setup(m) {
      m.spawn({ pid: 640, cmd: 'nginx: master process /usr/sbin/nginx', cpu: 0, mem: 0.2 });
      m.spawn({ pid: 641, user: 'www-data', cmd: 'nginx: worker process', cpu: 0.4, mem: 0.6 });
      m.spawn({ pid: 642, user: 'www-data', cmd: 'nginx: worker process', cpu: 0.3, mem: 0.6 });
      m.spawn({ pid: 720, user: 'postgres', cmd: '/usr/lib/postgresql/15/bin/postgres -D /var/lib/postgresql/15/main', cpu: 1.1, mem: 4.8 });
      m.spawn({ pid: 4242, user: 'admin', cmd: 'python3 worker.py --queue emails', cpu: 6.5, mem: 2.1, tty: 'pts/0' });
    },
    keys: [['ps aux', 'every process'], ['ps aux | grep worker', 'find one'], ['top', 'busiest first'], ['ps aux --sort=-%mem | head', 'biggest memory users']],
    tasks: [
      { text: 'List every process.', show: 'ps aux', check: s => cmd(s, /^ps\b/) && /COMMAND|CMD/.test(s.out) },
      { text: 'Use <code>ps</code> and <code>grep</code> together to find <code>worker.py</code>.', show: 'ps aux | grep worker', check: s => cmd(s, /^ps\b.*\| ?grep/) && /worker\.py/.test(s.out) },
      { text: 'What is the PID of <code>worker.py</code>?', answers: ['4242'] },
      { text: 'Which user runs the nginx worker processes?', answers: ['www-data'] },
      { text: 'Show the busiest processes with <code>top</code>.', show: 'top', check: s => cmd(s, /^h?top\b/) },
    ],
    recap: ['Every process has a PID and runs as a user.', '<code>ps aux | grep NAME</code> finds one; <code>top</code> shows who is busiest.'] },

  { id: 'kill', mod: 'proc', mins: 4, title: 'Stop a process',
    intro: [
      '<code>kill PID</code> asks a process to stop. It sends a polite signal (TERM) so the program can tidy up. If it ignores you, <code>kill -9 PID</code> ends it without asking; use that as a last resort.',
      '<code>pkill NAME</code> stops processes by name instead of number. You can only stop your own processes; other users’ (including root’s) need sudo, and that is deliberate.',
      'Someone left two programs running on penguin. One is eating a whole CPU core.',
    ],
    setup(m) {
      m.load = [1.02, 0.98, 0.71];
      m.spawn({ pid: 4100, cmd: '/bin/bash /usr/local/bin/nightly-backup.sh', cpu: 0.2, mem: 0.3 });
      m.spawn({ pid: 5150, user: 'admin', cmd: 'yes', cpu: 99.1, mem: 0.1, stat: 'R', tty: 'pts/1', onKill: mm => { mm.load = [0.12, 0.6, 0.6]; } });
      m.spawn({ pid: 5151, user: 'admin', cmd: 'sleep 9999', cpu: 0, mem: 0.1, tty: 'pts/1' });
    },
    keys: [['top', 'find the busy one'], ['kill 5150', 'ask it to stop'], ['kill -9 5150', 'force it'], ['pkill sleep', 'stop by name']],
    tasks: [
      { text: 'Find the process using the most CPU.', show: 'top', check: s => cmd(s, /^(h?top|ps .*sort)/) && /5150/.test(s.out) },
      { text: 'Stop it by its PID.', show: 'kill 5150', check: s => !s.m.procByPid(5150) },
      { text: 'Stop the <code>sleep</code> process by name.', show: 'pkill sleep', check: s => !s.m.procByPid(5151) && cmd(s, /^(sudo )?(pkill|killall)\b/) },
      { text: 'Try to stop root’s backup job (PID 4100) without sudo, and see why you can’t.', show: 'kill 4100', check: s => cmd(s, /^kill .*4100/) && /not permitted/.test(s.err) },
    ],
    recap: ['<code>kill PID</code> first; <code>kill -9</code> only if it will not stop.', 'You can stop your own processes; anyone else’s needs sudo.'] },

  { id: 'services', mod: 'proc', mins: 5, title: 'Services with systemctl',
    intro: [
      'A <b>service</b> (or daemon) is a program that runs in the background: a web server, a database, SSH. On modern Linux, <b>systemd</b> starts and watches them, and <code>systemctl</code> is how you talk to it.',
      '<code>start</code> and <code>stop</code> act right now. <code>enable</code> makes a service start automatically at boot; that is a separate switch, and forgetting it is why things “mysteriously” stop after a reboot.',
      'Changing a service needs root, so those commands start with sudo. Checking status does not.',
    ],
    setup(m) { m.service('nginx', { desc: 'A high performance web server and a reverse proxy server', active: 'inactive', enabled: false, cmd: 'nginx: master process /usr/sbin/nginx', listen: [{ proto: 'tcp', addr: '0.0.0.0', port: 80 }] }); },
    keys: [['systemctl status nginx', 'is it running? enabled?'], ['sudo systemctl start nginx', 'start now'], ['sudo systemctl enable nginx', 'start at every boot'], ['sudo systemctl restart nginx', 'stop and start'], ['ss -tln', 'which ports are listening']],
    tasks: [
      { text: 'Check the status of <code>nginx</code>.', show: 'systemctl status nginx', check: s => cmd(s, /systemctl status nginx/) },
      { text: 'Start nginx.', show: 'sudo systemctl start nginx', check: s => s.m.services.nginx.active === 'active' },
      { text: 'Make it start automatically at boot.', show: 'sudo systemctl enable nginx', check: s => s.m.services.nginx.enabled },
      { text: 'Confirm something is now listening on port 80.', show: 'ss -tln', check: s => cmd(s, /^(sudo )?(ss|netstat)\b/) && /:80\b/.test(s.out) },
    ],
    recap: ['<code>status</code> to look, <code>start/stop/restart</code> for now, <code>enable</code> for after a reboot.', 'After starting a network service, check that it is actually listening.'] },

  { id: 'logs', mod: 'proc', mins: 5, title: 'Read the logs',
    intro: [
      'When something breaks, the answer is almost always in a log. Classic text logs live in <code>/var/log</code>: <code>syslog</code> for the system, <code>auth.log</code> for logins and sudo.',
      'Services managed by systemd also log to the <b>journal</b>. <code>journalctl -u NAME</code> shows one service’s messages; add <code>-n 20</code> for just the last 20.',
      'The <code>app</code> service on penguin failed to start this morning. Find out why, then check who has been trying to log in.',
    ],
    setup(m) {
      const s = m.service('app', { desc: 'Order processing app', active: 'failed', enabled: true });
      s.logs = ['Nov 30 03:02:11 penguin systemd[1]: Starting app.service - Order processing app...', 'Nov 30 03:02:11 penguin app[812]: Loading configuration', 'Nov 30 03:02:11 penguin app[812]: Error: cannot open /etc/app/app.conf: No such file or directory', 'Nov 30 03:02:11 penguin systemd[1]: app.service: Main process exited, code=exited, status=1/FAILURE', "Nov 30 03:02:11 penguin systemd[1]: app.service: Failed with result 'exit-code'."];
      m.write('/var/log/syslog', ['Nov 30 03:00:01 penguin CRON[700]: (root) CMD (/usr/local/bin/nightly-backup.sh)', 'Nov 30 03:01:40 penguin systemd[1]: Started ssh.service - OpenBSD Secure Shell server.', ...s.logs].join('\n') + '\n', { group: 'adm', mode: 0o640 });
      m.write('/var/log/auth.log', AUTH_LOG.join('\n') + '\n', { group: 'adm', mode: 0o640 });
    },
    keys: [['tail /var/log/syslog', 'newest system messages'], ['journalctl -u app', 'one service’s log'], ['grep "Failed password" /var/log/auth.log', 'failed logins'], ['tail -f FILE', 'follow a log live (Ctrl+C to stop)']],
    tasks: [
      { text: 'Look at the end of <code>/var/log/syslog</code>.', show: 'tail /var/log/syslog', check: s => cmd(s, /^(sudo )?tail\b.*\/var\/log\/syslog/) },
      { text: 'Read the <code>app</code> service’s own log with journalctl.', show: 'journalctl -u app', check: s => cmd(s, /journalctl .*-u ?app/) && /app\.conf/.test(s.out) },
      { text: 'Which file is the app missing? (full path)', answers: ['/etc/app/app.conf'] },
      { text: 'Count the “Failed password” lines in <code>/var/log/auth.log</code>.', show: 'grep -c "Failed password" /var/log/auth.log', check: s => cmd(s, /grep/) && s.out.trim() === '7' },
      { text: 'Which IP address are those failed logins coming from?', answers: ['198.51.100.77'] },
    ],
    recap: ['Logs first: <code>/var/log</code> and <code>journalctl -u SERVICE</code>.', 'grep and count to turn a wall of log lines into an answer.'] },

  // ── 6 · Around the system ────────────────────────────────────────────────
  { id: 'disk', mod: 'sys', mins: 5, title: 'Disk space',
    intro: [
      '<code>df -h</code> shows how full each disk is (<code>-h</code> means human sizes like 12G instead of raw bytes). The line mounted on <code>/</code> is the main disk.',
      '<code>du</code> shows what is using the space. <code>du -sh FOLDER</code> gives one total; <code>du -h --max-depth=1 FOLDER</code> lists each subfolder, so you can walk down to the culprit.',
    ],
    setup(m) { put(m, `${H}/Downloads/debian-12.iso`, '', { size: 3.9 * G }); put(m, `${H}/Downloads/setup.deb`, '', { size: 84 * M }); dir(m, `${H}/Videos`); put(m, `${H}/Videos/holiday.mp4`, '', { size: 1.2 * G }); put(m, `${H}/Music/album.flac`, '', { size: 410 * M }); },
    keys: [['df -h', 'how full is each disk'], ['du -sh ~', 'total size of a folder'], ['du -h --max-depth=1 ~', 'size of each subfolder'], ['ls -lhS', 'files biggest first']],
    tasks: [
      { text: 'Check how full the disks are, in human sizes.', show: 'df -h', check: s => cmd(s, /^df -\w*h/) },
      { text: 'Get the total size of your home folder.', show: 'du -sh ~', check: s => cmd(s, /^(sudo )?du -\w*s/) },
      { text: 'Which folder in your home uses the most space?', answers: ['downloads', '~/downloads', '/home/admin/downloads', 'downloads/'] },
      { text: 'Delete the ISO file to free the space.', show: 'rm Downloads/debian-12.iso', check: s => !s.m.node(`${H}/Downloads/debian-12.iso`) },
    ],
    recap: ['<code>df -h</code>: is the disk full? <code>du</code>: what is filling it?', 'Walk down with <code>--max-depth=1</code> until you find the big folder.'] },

  { id: 'find', mod: 'sys', mins: 5, title: 'Find files',
    intro: [
      '<code>find WHERE TESTS</code> walks a folder tree and prints what matches. <code>-name "*.txt"</code> matches names (quote wildcards so the shell leaves them for find), <code>-type d</code> or <code>-type f</code> picks folders or files, <code>-size +100M</code> finds big files.',
      'Add <code>-delete</code> at the end to delete what it found. Always run the search once without it first.',
    ],
    setup(m) {
      for (const d of ['work/2025', 'work/2026/q1', 'work/notes', 'work/old']) dir(m, `${H}/${d}`);
      put(m, `${H}/work/2025/report.pdf`, '', { size: 1.4 * M }); put(m, `${H}/work/2026/q1/budget.csv`, 'item,cost\n');
      put(m, `${H}/work/notes/meeting.txt`, 'Agenda\n'); put(m, `${H}/work/notes/ideas.txt`, 'Learn find\n');
      for (const n of ['report.pdf.bak', 'budget.csv.bak', 'old.bak']) put(m, `${H}/work/old/${n}`, 'backup\n');
      m.write('/var/log/old-debug.log', '', { size: 640 * M }); m.write('/var/log/kern.log', 'kernel\n');
    },
    keys: [['find ~/work -name "*.txt"', 'by name'], ['find ~/work -type d', 'folders only'], ['find /var -size +100M', 'files over 100 MB'], ['find ~/work -name "*.bak" -delete', 'delete what matches']],
    tasks: [
      { text: 'Find every <code>.txt</code> file under <code>~/work</code>.', show: 'find ~/work -name "*.txt"', check: s => cmd(s, /^find .*-i?name/) && /meeting\.txt/.test(s.out) && /ideas\.txt/.test(s.out) },
      { text: 'List only the folders under <code>~/work</code>.', show: 'find ~/work -type d', check: s => cmd(s, /-type d/) && /q1/.test(s.out) && !/\.txt/.test(s.out) },
      { text: 'Find files bigger than 100 MB under <code>/var</code>.', show: 'find /var -size +100M', check: s => cmd(s, /-size \+/) && /old-debug\.log/.test(s.out) },
      { text: 'Delete every <code>.bak</code> file under <code>~/work</code> with one find command.', show: 'find ~/work -name "*.bak" -delete', check: s => cmd(s, /^find .*-delete/) && ![...s.m.fs.keys()].some(k => k.startsWith(`${H}/work/`) && k.endsWith('.bak')) },
    ],
    recap: ['<code>find</code> = where + tests: <code>-name</code>, <code>-type</code>, <code>-size</code>.', 'Search first, add <code>-delete</code> second.'] },

  { id: 'net', mod: 'sys', mins: 5, title: 'Network basics',
    intro: [
      '<code>ip a</code> shows your network interfaces and addresses; <code>lo</code> is the loopback (the machine talking to itself), <code>eth0</code> is the real network card. <code>ip route</code> shows where traffic goes; the <b>default</b> route points at your gateway, the router to everything else.',
      '<code>ping HOST</code> checks something answers. <code>nslookup NAME</code> (or <code>dig</code>) asks DNS for a name’s IP address. <code>ss -tln</code> lists the ports this machine is listening on.',
    ],
    keys: [['ip a', 'your addresses'], ['ip route', 'routes and the default gateway'], ['ping -c 4 10.0.5.1', 'does it answer?'], ['nslookup example.com', 'name → IP address'], ['ss -tln', 'listening TCP ports']],
    tasks: [
      { text: 'Show your IP addresses.', show: 'ip a', check: s => cmd(s, /^ip (a|addr|address)\b/) && /10\.0\.5\.24/.test(s.out) },
      { text: 'What is the default gateway’s address?', show: 'ip route', answers: ['10.0.5.1'] },
      { text: 'Ping the gateway.', show: 'ping -c 4 10.0.5.1', check: s => cmd(s, /^ping .*10\.0\.5\.1/) && /bytes from/.test(s.out) },
      { text: 'Look up the IP address of <code>example.com</code>.', show: 'nslookup example.com', check: s => /203\.0\.113\.80/.test(s.out) },
      { text: 'List the ports this machine is listening on.', show: 'ss -tln', check: s => cmd(s, /^(sudo )?(ss|netstat)\b/) && /:22\b/.test(s.out) },
    ],
    recap: ['<code>ip a</code> and <code>ip route</code>: who am I and how do I get out?', '<code>ping</code>, <code>nslookup</code> and <code>ss</code> answer most first questions about a network problem.'] },

  { id: 'cron', mod: 'sys', mins: 5, title: 'Schedule jobs with cron',
    intro: [
      '<b>cron</b> runs commands on a schedule. Each user has a <b>crontab</b>: <code>crontab -l</code> lists it, <code>crontab -e</code> edits it.',
      'Each line is five time fields, then the command: <b>minute hour day-of-month month day-of-week</b>. <code>*</code> means “every”, and <code>*/15</code> means “every 15”. So <code>30 2 * * * /home/admin/backup.sh</code> runs at 02:30 every day.',
      'Cron runs with a bare environment, so always use full paths like <code>/home/admin/backup.sh</code>, not <code>~/backup.sh</code> or <code>./backup.sh</code>.',
    ],
    setup(m) { put(m, `${H}/backup.sh`, '#!/bin/bash\necho "backup done"\n', { mode: 0o755 }); put(m, `${H}/cleanup.sh`, '#!/bin/bash\necho "cleaned"\n', { mode: 0o755 }); },
    keys: [['crontab -l', 'list your jobs'], ['crontab -e', 'edit them'], ['30 2 * * * CMD', 'every day at 02:30'], ['*/15 * * * * CMD', 'every 15 minutes'], ['0 9 * * 1 CMD', 'Mondays at 09:00']],
    tasks: [
      { text: 'List your crontab. It is empty for now.', show: 'crontab -l', check: s => cmd(s, /^crontab -l/) },
      { text: 'Add a job that runs <code>/home/admin/backup.sh</code> every day at 02:30.', show: 'crontab -e', check: s => /^\s*30\s+0?2\s+\*\s+\*\s+\*\s+\/home\/admin\/backup\.sh\s*$/m.test(s.m.crontabs.admin || '') },
      { text: 'Add a second job that runs <code>/home/admin/cleanup.sh</code> every 15 minutes.', show: 'crontab -e', check: s => /^\s*\*\/15\s+\*\s+\*\s+\*\s+\*\s+\/home\/admin\/cleanup\.sh\s*$/m.test(s.m.crontabs.admin || '') },
      { text: 'Check both jobs are installed.', show: 'crontab -l', check: s => cmd(s, /^crontab -l/) && /backup\.sh/.test(s.out) && /cleanup\.sh/.test(s.out) },
    ],
    recap: ['minute hour day month weekday, then the command.', 'Use full paths in cron jobs: cron does not know your folder.'] },

  // ── 7 · Shell skills ─────────────────────────────────────────────────────
  { id: 'globs', mod: 'shell', mins: 5, title: 'Wildcards, braces and quotes',
    intro: [
      'The shell rewrites your command before it runs. <b>Wildcards</b> match file names: <code>*</code> means any characters, <code>?</code> exactly one, <code>[12]</code> one of the listed characters. <code>ls *.txt</code> becomes <code>ls a.txt b.txt</code> before ls even starts.',
      '<b>Braces</b> generate words: <code>mkdir -p site/{css,js,img}</code> makes three folders, and <code>{1..5}</code> counts from 1 to 5.',
      '<b>Quotes</b> switch that off. Spaces split words, so a file called <code>my notes.txt</code> needs quotes. Double quotes still expand variables (<code>"$HOME"</code>); single quotes keep everything exactly as typed (<code>\'$HOME\'</code>).',
    ],
    setup(m) { dir(m, `${H}/photos`); for (const n of ['photo1.jpg', 'photo2.jpg', 'photo3.jpg', 'photo12.jpg', 'cover.png']) put(m, `${H}/photos/${n}`, '', { size: 1.8 * M }); put(m, `${H}/photos/list.txt`, 'holiday photos\n'); },
    keys: [['ls photos/*.jpg', 'every .jpg'], ['ls photos/photo?.jpg', 'photo plus exactly one character'], ['ls photos/photo[12].jpg', 'photo1 or photo2'], ['mkdir -p site/{css,js,img}', 'three folders at once'], ['touch "my notes.txt"', 'a name with a space'], ["echo '$HOME' \"$HOME\"", 'literal, then expanded']],
    tasks: [
      { text: 'List only the <code>.jpg</code> files in <code>photos</code>.', show: 'ls photos/*.jpg', check: s => cmd(s, /^ls .*\*\.jpg/) && /photo12\.jpg/.test(s.out) && !/list\.txt|cover/.test(s.out) },
      { text: 'List the photos with a one-digit number, so <code>photo12.jpg</code> is left out.', show: 'ls photos/photo?.jpg', check: s => cmd(s, /^ls .*photo(\?|\[)/) && /photo1\.jpg/.test(s.out) && /photo3\.jpg/.test(s.out) && !/photo12/.test(s.out) },
      { text: 'Create <code>site/css</code>, <code>site/js</code> and <code>site/img</code> with one mkdir and braces.', show: 'mkdir -p site/{css,js,img}', check: s => cmd(s, /\{.*,.*\}/) && ['css', 'js', 'img'].every(d => isD(s.m, `${H}/site/${d}`)) },
      { text: 'Create a file called <code>my notes.txt</code>, space included.', show: 'touch "my notes.txt"', check: s => isF(s.m, `${H}/my notes.txt`) },
      { text: 'Print the literal text <code>$HOME</code>, not the path of your home folder.', show: "echo '$HOME'", check: s => s.out.trim() === '$HOME' },
    ],
    recap: ['<code>* ? [..]</code> match file names; <code>{a,b}</code> and <code>{1..5}</code> generate words.', 'Quote names with spaces. Double quotes expand <code>$VARS</code>, single quotes keep text exactly.'] },

  { id: 'vars', mod: 'shell', mins: 5, title: 'Variables and the environment',
    intro: [
      'A <b>variable</b> stores a value: <code>CITY=Lagos</code>, with no spaces around <code>=</code> (with spaces, bash thinks CITY is a command). Read it with <code>$CITY</code>, inside double quotes when you use it: <code>echo "I live in $CITY"</code>.',
      '<code>$(command)</code> captures a command’s output, so <code>TODAY=$(date +%F)</code> stores today’s date. You will see that in almost every backup script.',
      'Plain variables stay inside your shell. <code>export</code> passes one on to the programs and scripts you start; those exported variables are the <b>environment</b>, which <code>env</code> lists. The most important one is <code>$PATH</code>, the folders searched for commands.',
    ],
    setup(m) { put(m, `${H}/show-env.sh`, '#!/bin/bash\n# Prints what a separate program can see\necho "The script sees GREETING=$GREETING"\n', { mode: 0o755 }); },
    keys: [['CITY=Lagos', 'set a variable (no spaces)'], ['echo "I live in $CITY"', 'use it'], ['TODAY=$(date +%F)', 'store a command’s output'], ['export GREETING=hi', 'pass it on to programs'], ['env · echo $PATH', 'the environment · where commands are found']],
    tasks: [
      { text: 'Set <code>CITY</code> to the name of your city, then print it in a sentence with echo.', show: 'CITY=Lagos', check: s => !!s.m.vars.CITY && cmd(s, /^echo .*\$\{?CITY/) && s.out.includes(s.m.vars.CITY) },
      { text: 'Store today’s date in <code>TODAY</code> using <code>$(date +%F)</code>, then print it.', show: 'TODAY=$(date +%F)', check: s => s.m.vars.TODAY === '2026-11-30' && cmd(s, /^echo .*\$\{?TODAY/) && /2026-11-30/.test(s.out) },
      { text: 'Print your <code>PATH</code>.', show: 'echo $PATH', check: s => cmd(s, /\$\{?PATH/) && /\/usr\/bin/.test(s.out) },
      { text: 'Set <code>GREETING=hi</code> (no export) and run <code>./show-env.sh</code>. The script can’t see it.', show: 'GREETING=hi', check: s => cmd(s, /show-env\.sh/) && /GREETING=\s*$/m.test(s.out) && !!s.m.vars.GREETING },
      { text: 'Export it and run the script again.', show: 'export GREETING', check: s => cmd(s, /show-env\.sh/) && /GREETING=\S+/.test(s.out) },
    ],
    recap: ['<code>NAME=value</code> with no spaces; read it as <code>"$NAME"</code>.', '<code>$(command)</code> captures output; <code>export</code> hands a variable to the programs you start.'] },

  { id: 'alias', mod: 'shell', mins: 4, title: 'Aliases and .bashrc',
    intro: [
      'An <b>alias</b> is a shortcut you define: <code>alias ll=\'ls -la\'</code> makes <code>ll</code> run <code>ls -la</code>. <code>alias</code> on its own lists them, and <code>unalias</code> removes one.',
      'Aliases disappear when you log out. To keep one, add the same line to <code>~/.bashrc</code>, the file bash runs every time it starts. <code>source ~/.bashrc</code> reloads it in the shell you already have open.',
    ],
    setup(m) { put(m, `${H}/.bashrc`, '# ~/.bashrc: runs for every new shell\nexport EDITOR=nano\n'); },
    keys: [["alias ll='ls -la'", 'make a shortcut'], ['alias', 'list your shortcuts'], ['unalias ll', 'remove one'], ["echo \"alias ll='ls -la'\" >> ~/.bashrc", 'keep it for next time'], ['source ~/.bashrc', 'reload the file now']],
    tasks: [
      { text: 'Try <code>ll</code>. On this machine it doesn’t exist yet.', show: 'll', check: s => cmd(s, /^ll\b/) && /command not found/.test(s.err) },
      { text: 'Create <code>ll</code> as an alias for <code>ls -la</code>, then use it.', show: "alias ll='ls -la'", check: s => /\bls\b/.test(s.m.aliases.ll || '') && cmd(s, /^ll\b/) && /\.bashrc/.test(s.out) },
      { text: 'Make it permanent: append the alias line to <code>~/.bashrc</code>.', show: "echo \"alias ll='ls -la'\" >> ~/.bashrc", check: s => /^\s*alias ll=/m.test(s.m.read(`${H}/.bashrc`) || '') },
      { text: 'Add an alias <code>ports</code> for <code>ss -tln</code> to <code>~/.bashrc</code>, load it with <code>source</code>, and run <code>ports</code>.', show: "echo \"alias ports='ss -tln'\" >> ~/.bashrc", check: s => cmd(s, /^ports\b/) && /:22\b/.test(s.out) && /alias ports=/.test(s.m.read(`${H}/.bashrc`) || '') },
      { text: 'List all your aliases.', show: 'alias', check: s => cmd(s, /^alias$/) && /ll=/.test(s.out) },
    ],
    recap: ['<code>alias NAME=\'COMMAND\'</code> makes a shortcut; <code>alias</code> lists them.', 'Put aliases in <code>~/.bashrc</code> to keep them; <code>source</code> it to reload.'] },

  { id: 'exitcodes', mod: 'shell', mins: 5, title: 'Exit codes and chaining',
    intro: [
      'Every command finishes with an <b>exit code</b>: <code>0</code> means success, anything else means something went wrong. <code>$?</code> holds the code of the command that just ran.',
      'You can chain commands on it. <code>a && b</code> runs b only if a succeeded; <code>a || b</code> runs b only if a failed; <code>a ; b</code> runs both whatever happens.',
      '<code>grep -q</code> prints nothing and only sets the exit code, which makes it perfect for checks: <code>grep -q admin /etc/passwd && echo "admin exists"</code>.',
    ],
    keys: [['echo $?', 'exit code of the last command'], ['mkdir backup && cp notes.txt backup/', 'the second only if the first worked'], ['ls /nope || echo "not there"', 'the second only if the first failed'], ['grep -q WORD FILE', 'silent search: just the exit code'], ['cmd1 ; cmd2', 'both, whatever happens']],
    tasks: [
      { text: 'Run a command that fails, such as <code>ls /nope</code>, then print its exit code.', show: 'echo $?', check: s => cmd(s, /echo \$\?$/) && /^[1-9]\d*$/.test(L(s).pop() || '') },
      { text: 'Now print the exit code of a command that worked.', show: 'echo $?', check: s => cmd(s, /echo \$\?$/) && (L(s).pop() || '') === '0' },
      { text: 'In one line, make a <code>backup</code> folder and, only if that worked, copy <code>notes.txt</code> into it.', show: 'mkdir -p backup && cp notes.txt backup/', check: s => cmd(s, /&&/) && isF(s.m, `${H}/backup/notes.txt`) },
      { text: 'Print <code>admin exists</code> only if <code>grep -q</code> finds admin in <code>/etc/passwd</code>.', show: 'grep -q admin /etc/passwd && echo "admin exists"', check: s => cmd(s, /grep -\w*q.*&&/) && /admin exists/.test(s.out) },
      { text: 'Print <code>no such folder</code> when <code>cd /nowhere</code> fails, using <code>||</code>.', show: 'cd /nowhere || echo "no such folder"', check: s => cmd(s, /\|\|/) && /no such folder/i.test(s.out) },
    ],
    recap: ['0 means success; <code>$?</code> shows the last exit code.', '<code>&&</code> continues on success, <code>||</code> on failure. <code>grep -q</code> is the classic test.'] },

  // ── 8 · Admin toolkit ────────────────────────────────────────────────────
  { id: 'apt', mod: 'admin', mins: 5, title: 'Install software with apt',
    intro: [
      'Debian and Ubuntu install software with <b>apt</b>, from the distribution’s package repositories. Installing changes the system, so it needs sudo.',
      '<code>sudo apt update</code> downloads the latest list of available packages. It installs nothing; it refreshes the catalogue, and you run it before installing. Then <code>sudo apt install NAME</code> installs a package (several names at once work too), and <code>apt search WORD</code> helps you find one.',
      'When a command says “command not found”, the program usually just isn’t installed yet.',
    ],
    setup(m) { m.apt = { updated: false, installed: new Set(['curl', 'nano']) }; m.missing.add('htop'); m.missing.add('tree'); },
    keys: [['sudo apt update', 'refresh the package lists'], ['apt search WORD', 'find a package'], ['apt show NAME', 'details about one'], ['sudo apt install NAME', 'install it'], ['sudo apt remove NAME', 'uninstall it']],
    tasks: [
      { text: 'Try to run <code>htop</code>.', show: 'htop', check: s => cmd(s, /^htop\b/) && /command not found/.test(s.err) },
      { text: 'Refresh the package lists.', show: 'sudo apt update', check: s => s.m.apt.updated },
      { text: 'Install htop, then run it.', show: 'sudo apt install htop', check: s => s.m.apt.installed.has('htop') && cmd(s, /^htop\b/) && /PID/.test(s.out) },
      { text: 'Search the packages for one with “cow” in it.', show: 'apt search cow', check: s => cmd(s, /^(sudo )?apt(-cache)? search/) && /cowsay/.test(s.out) },
      { text: 'Install <code>cowsay</code> and make the cow say <code>hello</code>.', show: 'sudo apt install cowsay', check: s => /< hello >/.test(s.out) },
    ],
    recap: ['<code>sudo apt update</code>, then <code>sudo apt install NAME</code>.', '“command not found” often just means “not installed”.'] },

  { id: 'accounts', mod: 'admin', mins: 6, title: 'Manage users and groups',
    intro: [
      '<code>sudo useradd -m -s /bin/bash NAME</code> creates an account: <code>-m</code> makes its home folder and <code>-s</code> sets its login shell. Debian’s friendlier <code>adduser NAME</code> does the same and asks for a password; <code>sudo passwd NAME</code> sets one later.',
      'Groups give several people the same access. <code>sudo groupadd NAME</code> creates a group, and <code>sudo usermod -aG GROUP USER</code> adds someone to it. The <code>-a</code> (append) matters: without it, <code>-G</code> <b>replaces</b> all of that user’s other groups.',
      'When someone leaves, <code>sudo userdel -r NAME</code> removes the account and its home folder.',
    ],
    setup(m) { m.users.temp = { uid: 1001, groups: ['temp'], home: '/home/temp', shell: '/bin/bash' }; m.mkdir('/home/temp', { owner: 'temp', group: 'temp', mode: 0o750 }); m.write('/home/temp/.bashrc', '# ~/.bashrc\n', { owner: 'temp', group: 'temp' }); m.write('/etc/group', m.groupFile()); },
    keys: [['sudo useradd -m -s /bin/bash bob', 'new account with a home folder'], ['sudo groupadd developers', 'new group'], ['sudo usermod -aG developers bob', 'add to a group (keep the others)'], ['id bob · getent group developers', 'check membership'], ['sudo userdel -r temp', 'remove an account and its home']],
    tasks: [
      { text: 'Create an account <code>bob</code> with a home folder and bash as its shell.', show: 'sudo useradd -m -s /bin/bash bob', check: s => s.m.users.bob?.shell === '/bin/bash' && isD(s.m, '/home/bob') },
      { text: 'Create a group called <code>developers</code>.', show: 'sudo groupadd developers', check: s => s.m.groupExists('developers') },
      { text: 'Add bob to developers, keeping his other groups.', show: 'sudo usermod -aG developers bob', check: s => (s.m.users.bob?.groups || []).includes('developers') && s.m.users.bob.groups[0] === 'bob' },
      { text: 'Check bob’s groups.', show: 'id bob', check: s => cmd(s, /^(id|groups) bob\b/) && /developers/.test(s.out) },
      { text: 'Remove the old <code>temp</code> account and its home folder.', show: 'sudo userdel -r temp', check: s => !s.m.users.temp && !s.m.node('/home/temp') },
    ],
    recap: ['<code>useradd -m -s /bin/bash</code> to create, <code>userdel -r</code> to remove.', 'Always <code>usermod -aG</code>: forgetting <code>-a</code> silently drops the user’s other groups.'] },

  { id: 'archives', mod: 'admin', mins: 5, title: 'Archives with tar and gzip',
    intro: [
      '<code>tar</code> packs many files into one archive: the usual way to back up or move a folder. The letters say what to do: <b>c</b>reate, e<b>x</b>tract or lis<b>t</b>; <b>z</b> compresses with gzip; <b>f</b> names the archive file; <b>v</b> lists each file as it goes.',
      'So <code>tar -czf site.tar.gz website</code> packs the website folder, <code>tar -tzf site.tar.gz</code> lists what is inside, and <code>tar -xzf site.tar.gz -C restore</code> unpacks it into <code>restore</code>.',
      '<code>gzip FILE</code> compresses one file into <code>FILE.gz</code>, which is handy for old logs (compare the sizes with <code>ls -lh</code>). <code>zcat</code> reads it without unpacking, and <code>gunzip</code> restores it.',
    ],
    setup(m) { dir(m, `${H}/website/css`); put(m, `${H}/website/index.html`, '<h1>Penguin Bakery</h1>\n'); put(m, `${H}/website/about.html`, '<p>Fresh bread since 2009.</p>\n'); put(m, `${H}/website/css/style.css`, 'body { font-family: sans-serif; }\n'); put(m, `${H}/big.log`, SERVER_LOG.join('\n') + '\n', { size: 48 * M }); },
    keys: [['tar -czf site.tar.gz website', 'create a compressed archive'], ['tar -tzf site.tar.gz', 'list what is inside'], ['tar -xzf site.tar.gz -C restore', 'unpack into a folder'], ['gzip big.log', 'compress one file'], ['zcat big.log.gz | tail', 'read it without unpacking']],
    tasks: [
      { text: 'Pack the <code>website</code> folder into <code>site.tar.gz</code>.', show: 'tar -czf site.tar.gz website', check: s => { const n = s.m.node(`${H}/site.tar.gz`); return !!n?.gz && n.tar.some(e => e.name === 'website/index.html'); } },
      { text: 'List the archive’s contents without unpacking it.', show: 'tar -tzf site.tar.gz', check: s => cmd(s, /^tar -?\w*t/) && /website\/css\/style\.css/.test(s.out) },
      { text: 'Unpack it into a new folder called <code>restore</code>.', show: 'mkdir restore && tar -xzf site.tar.gz -C restore', check: s => isF(s.m, `${H}/restore/website/index.html`) },
      { text: 'Compress <code>big.log</code> with gzip.', show: 'gzip big.log', check: s => isF(s.m, `${H}/big.log.gz`) && !s.m.node(`${H}/big.log`) },
      { text: 'Show the last 3 lines of the compressed log without unpacking it.', show: 'zcat big.log.gz | tail -n 3', check: s => cmd(s, /zcat/) && sameLines(s, SERVER_LOG.slice(-3)) },
    ],
    recap: ['<code>tar -czf</code> to pack, <code>-tzf</code> to look, <code>-xzf</code> to unpack.', '<code>gzip</code> and <code>zcat</code> for single files such as old logs.'] },

  { id: 'links', mod: 'admin', mins: 5, title: 'Symbolic links',
    intro: [
      'A <b>symbolic link</b> is a signpost: a tiny file that points to another path. Open the link and you get the target. <code>ln -s TARGET LINKNAME</code> makes one, and <code>ls -l</code> shows it as <code>current -> releases/v2</code>.',
      'Admins use links everywhere. A <code>current</code> link can point at the live release, so switching versions just means moving the link. On Debian, nginx serves the sites linked into <code>/etc/nginx/sites-enabled/</code> from <code>sites-available/</code>: you enable a site by creating a link and disable it by deleting one.',
      'Deleting a link (<code>rm current</code>) removes only the signpost, never the target.',
    ],
    setup(m) {
      for (const v of ['1', '2']) { dir(m, `${H}/releases/v${v}`); put(m, `${H}/releases/v${v}/VERSION`, `${v}.0\n`); }
      m.write('/etc/nginx/sites-available/blog', 'server { listen 80; server_name blog.example; }\n'); m.write('/etc/nginx/sites-available/shop', 'server { listen 80; server_name shop.example; }\n');
      m.mkdir('/etc/nginx/sites-enabled'); m.fs.set('/etc/nginx/sites-enabled/shop', { type: 'l', target: '/etc/nginx/sites-available/shop', mode: 0o777, owner: 'root', group: 'root' });
    },
    keys: [['ln -s releases/v2 current', 'make a link called current'], ['ls -l', 'links show as name -> target'], ['readlink current', 'where a link points'], ['sudo ln -s /etc/nginx/sites-available/blog /etc/nginx/sites-enabled/', 'enable a site'], ['rm current', 'remove the link only']],
    tasks: [
      { text: 'Create a link <code>current</code> in your home folder that points to <code>releases/v2</code>.', show: 'ln -s releases/v2 current', check: s => s.m.node(`${H}/current`)?.type === 'l' && s.m.abs(`${H}/current`) === `${H}/releases/v2` },
      { text: 'Look at it with <code>ls -l</code>.', show: 'ls -l', check: s => cmd(s, /^ls -\w*l/) && /current -> /.test(s.out) },
      { text: 'Read <code>current/VERSION</code> through the link.', show: 'cat current/VERSION', check: s => cmd(s, /current/) && s.out.trim() === '2.0' },
      { text: 'Enable the <code>blog</code> site: link it into <code>/etc/nginx/sites-enabled/</code>.', show: 'sudo ln -s /etc/nginx/sites-available/blog /etc/nginx/sites-enabled/', check: s => s.m.node('/etc/nginx/sites-enabled/blog')?.type === 'l' && s.m.abs('/etc/nginx/sites-enabled/blog') === '/etc/nginx/sites-available/blog' },
      { text: 'Delete the <code>current</code> link, and check that <code>releases/v2</code> is still there.', show: 'rm current', check: s => cmd(s, /^(rm|unlink) .*current/) && !s.m.node(`${H}/current`) && isF(s.m, `${H}/releases/v2/VERSION`) },
    ],
    recap: ['<code>ln -s TARGET NAME</code>; <code>ls -l</code> shows the arrow.', 'Removing a link never touches the file or folder it points to.'] },

  // ── 9 · Shell scripting ──────────────────────────────────────────────────
  { id: 'script', mod: 'script', mins: 6, title: 'Your first script',
    intro: [
      'A script is a file of commands that runs from top to bottom. The first line, <code>#!/bin/bash</code> (the “shebang”), says which program runs it. Lines starting with <code>#</code> are comments.',
      'Scripts take <b>arguments</b>. In <code>./greet.sh Sam</code>, the script sees <code>Sam</code> as <code>$1</code>, a second word as <code>$2</code>, and how many there were as <code>$#</code>.',
      'A script runs in its own child shell, so its variables and any <code>cd</code> vanish when it ends. Run it as <code>./greet.sh</code> once it is executable, or as <code>bash greet.sh</code> without that.',
    ],
    keys: [['nano greet.sh', 'write the script'], ['#!/bin/bash', 'always the first line'], ['echo "Hello, $1!"', 'use the first argument'], ['chmod +x greet.sh', 'make it executable'], ['./greet.sh Sam', 'run it with an argument']],
    tasks: [
      { text: 'Create <code>greet.sh</code> with nano, containing these two lines:<pre class="lx-code">#!/bin/bash\necho "Hello, $1!"</pre>', show: 'nano greet.sh', check: s => { const t = s.m.read(`${H}/greet.sh`) || ''; return /^#!\/bin\/(ba)?sh/.test(t) && /echo .*\$\{?1/.test(t); } },
      { text: 'Make it executable.', show: 'chmod +x greet.sh', check: s => !!(s.m.node(`${H}/greet.sh`)?.mode & 0o100) },
      { text: 'Run it with your name as the argument.', show: './greet.sh Sam', check: s => cmd(s, /greet\.sh \S+/) && /Hello, [^!\s]+!/.test(s.out) },
      { text: 'Add a line that prints today’s date using <code>$(date +%F)</code>, save, and run it again.', show: 'nano greet.sh', check: s => cmd(s, /greet\.sh/) && /2026-11-30/.test(s.out) },
      { text: 'Add <code>echo "You gave $# arguments"</code>, then run it with two names.', show: './greet.sh Sam Alex', check: s => cmd(s, /greet\.sh \S+ \S+/) && /\b2 arguments/.test(s.out) },
    ],
    recap: ['Start with <code>#!/bin/bash</code>, <code>chmod +x</code>, run with <code>./</code>.', '<code>$1 $2</code> are the arguments and <code>$#</code> is how many.'] },

  { id: 'if', mod: 'script', mins: 6, title: 'Making decisions with if',
    intro: [
      '<code>[ ... ]</code> is a test that succeeds or fails. <code>[ -f FILE ]</code> is true for a file, <code>-d</code> for a folder, <code>-e</code> for anything that exists. <code>[ "$a" = "$b" ]</code> compares text, and <code>-eq -lt -gt</code> compare numbers. The spaces inside the brackets are required.',
      '<code>if</code> runs a block only when its test succeeds, and ends with <code>fi</code> (if backwards):<pre class="lx-code">#!/bin/bash\nif [ -f "$1" ]; then\n  echo "$1 exists"\nelse\n  echo "$1 is missing"\nfi</pre>',
      'On the command line you can write the same on one line, with semicolons: <code>if [ -d /var/log ]; then echo yes; fi</code>.',
    ],
    keys: [['[ -f FILE ] · [ -d DIR ]', 'is it a file · a folder?'], ['[ "$a" = "$b" ]', 'same text?'], ['[ $n -gt 5 ]', 'number comparison'], ['if TEST; then …; else …; fi', 'the shape of an if'], ['[ -f x ] && echo yes', 'a quick one-line test']],
    tasks: [
      { text: 'Print <code>yes</code> only if <code>/etc/hostname</code> is a file, with <code>[ -f … ] &&</code>.', show: '[ -f /etc/hostname ] && echo yes', check: s => cmd(s, /(\[ -f |test -f ).*&&/) && /yes/.test(s.out) },
      { text: 'Write a one-line if that prints <code>logs are here</code> when <code>/var/log</code> is a folder.', show: 'if [ -d /var/log ]; then echo "logs are here"; fi', check: s => cmd(s, /^if /) && /logs are here/.test(s.out) },
      { text: 'Create <code>check.sh</code> with the if/else script above, and make it executable.', show: 'nano check.sh', check: s => { const n = s.m.node(`${H}/check.sh`), t = n?.content || ''; return /\bif\b/.test(t) && /\bfi\b/.test(t) && /\$\{?1/.test(t) && !!(n.mode & 0o100); } },
      { text: 'Run it on a file that exists.', show: './check.sh /etc/hostname', check: s => cmd(s, /check\.sh \S/) && /exists/.test(s.out) && !/missing/.test(s.out) },
      { text: 'Run it on a path that doesn’t exist.', show: './check.sh /nope', check: s => cmd(s, /check\.sh \S/) && /missing/.test(s.out) },
    ],
    recap: ['<code>[ -f ]</code>, <code>[ -d ]</code>, <code>=</code> and <code>-gt</code> cover most tests; keep the spaces.', '<code>if …; then …; else …; fi</code>, in a script or on one line.'] },

  { id: 'loops', mod: 'script', mins: 5, title: 'Repeat with for loops',
    intro: [
      'A <code>for</code> loop runs the same commands once for each item in a list:<pre class="lx-code">for f in reports/*.txt; do\n  echo "Found $f"\ndone</pre>The variable (<code>f</code>) takes each value in turn. The list can be plain words, <code>{1..5}</code>, a wildcard, or <code>$(command)</code>.',
      'Loops are for chores: back up every report, create a folder per team, check every server. Quote <code>"$f"</code> so names with spaces survive.',
      '<code>while</code> loops repeat as long as a test succeeds: the same idea, with a condition instead of a list.',
    ],
    setup(m) { dir(m, `${H}/reports`); for (const n of ['jan', 'feb', 'mar']) put(m, `${H}/reports/${n}.txt`, `Sales report: ${n}\n`); put(m, `${H}/reports/summary.md`, '# Q1\n'); },
    keys: [['for i in {1..5}; do echo $i; done', 'count'], ['for f in reports/*.txt; do echo "$f"; done', 'every matching file'], ['for f in *.txt; do cp "$f" "$f.bak"; done', 'do something to each'], ['for t in red blue; do mkdir "team-$t"; done', 'one per word']],
    tasks: [
      { text: 'Print the numbers 1 to 5 with a for loop.', show: 'for i in {1..5}; do echo $i; done', check: s => cmd(s, /\bfor /) && sameLines(s, ['1', '2', '3', '4', '5']) },
      { text: 'Print the name of every <code>.txt</code> file in <code>reports</code>.', show: 'for f in reports/*.txt; do echo "$f"; done', check: s => cmd(s, /\bfor /) && L(s).length === 3 && L(s).every(x => /(jan|feb|mar)\.txt$/.test(x)) },
      { text: 'Back up each report: copy every <code>.txt</code> in reports to the same name plus <code>.bak</code>.', show: 'for f in reports/*.txt; do cp "$f" "$f.bak"; done', check: s => cmd(s, /\bfor /) && ['jan', 'feb', 'mar'].every(n => isF(s.m, `${H}/reports/${n}.txt.bak`)) },
      { text: 'Create folders <code>team-red</code>, <code>team-blue</code> and <code>team-green</code> in your home folder with one loop.', show: 'for t in red blue green; do mkdir "team-$t"; done', check: s => cmd(s, /\bfor /) && ['red', 'blue', 'green'].every(t => isD(s.m, `${H}/team-${t}`)) },
    ],
    recap: ['<code>for x in LIST; do …; done</code> repeats for every item.', 'Wildcards and <code>{1..N}</code> make great lists; quote <code>"$x"</code>.'] },

  { id: 'automate', mod: 'script', mins: 7, title: 'Automate a backup',
    intro: [
      'Time to put it together: a script that backs up the website into an archive named with today’s date, and cron to run it every night.',
      'In <code>tar -czf … -C /home/admin website</code>, <code>-C</code> means “go to /home/admin first”, so the archive holds <code>website/…</code> rather than the whole path. Use full paths everywhere: cron starts scripts from a different folder, with a bare environment.',
      'The script:<pre class="lx-code">#!/bin/bash\nSTAMP=$(date +%F)\ntar -czf /home/admin/backups/site-$STAMP.tar.gz -C /home/admin website\necho "Backup written: site-$STAMP.tar.gz"</pre>',
    ],
    setup(m) { dir(m, `${H}/website`); put(m, `${H}/website/index.html`, '<h1>Penguin Bakery</h1>\n'); put(m, `${H}/website/menu.html`, '<ul><li>Sourdough</li></ul>\n'); dir(m, `${H}/backups`); },
    keys: [['nano backup.sh', 'write the script'], ['STAMP=$(date +%F)', 'today, as 2026-11-30'], ['chmod +x backup.sh && ./backup.sh', 'make it runnable and test it'], ['tar -tzf backups/site-….tar.gz', 'check the result'], ['0 1 * * * /home/admin/backup.sh', 'every night at 01:00']],
    tasks: [
      { text: 'Create <code>backup.sh</code> with the script above.', show: 'nano backup.sh', check: s => { const t = s.m.read(`${H}/backup.sh`) || ''; return /^#!\/bin\/(ba)?sh/.test(t) && /\btar\b.*-\w*c/.test(t) && /date/.test(t); } },
      { text: 'Make it executable and run it.', show: 'chmod +x backup.sh && ./backup.sh', check: s => isF(s.m, `${H}/backups/site-2026-11-30.tar.gz`) },
      { text: 'Check that the new archive holds the website.', show: 'tar -tzf backups/site-2026-11-30.tar.gz', check: s => cmd(s, /^tar -?\w*t/) && /website\/index\.html/.test(s.out) },
      { text: 'Schedule it with crontab to run every night at 01:00.', show: 'crontab -e', check: s => /^\s*0\s+0?1\s+\*\s+\*\s+\*\s+\/home\/admin\/backup\.sh\s*$/m.test(s.m.crontabs.admin || '') },
      { text: 'Tonight’s run happens after midnight, on 1 December 2026. What file name will it write?', answers: ['site-2026-12-01.tar.gz', '/home/admin/backups/site-2026-12-01.tar.gz', 'backups/site-2026-12-01.tar.gz'] },
    ],
    recap: ['Dated names come from <code>$(date +%F)</code>; full paths keep cron happy.', 'Write it, test it by hand, check the output, then schedule it.'] },
];

const CHEATS = [
  ['Move around', [['pwd', 'where am I'], ['ls -la', 'list, with hidden files and details'], ['cd DIR · cd .. · cd', 'go in · up · home'], ['tree DIR', 'draw a folder']]],
  ['Files', [['mkdir -p a/b', 'make folders'], ['touch f', 'empty file'], ['cp -r SRC DEST', 'copy'], ['mv SRC DEST', 'move or rename'], ['rm f · rm -r d · rmdir d', 'delete']]],
  ['Read and search', [['cat · less', 'print · scroll'], ['head -n N · tail -n N', 'first · last lines'], ['tail -f LOG', 'follow a log'], ['grep -i -v -c -r', 'search text'], ['find DIR -name "*.x"', 'search names']]],
  ['Pipes and redirects', [['a | b', 'output of a into b'], ['> file · >> file', 'replace · append'], ['2>/dev/null', 'hide errors'], ['sort | uniq -c | sort -rn', 'count and rank'], ['wc -l', 'count lines']]],
  ['Users and permissions', [['id · groups', 'who am I'], ['ls -l', 'rwx for owner, group, others'], ['chmod 644 · 600 · 755', 'normal · private · runnable'], ['chown -R u:g DIR', 'change owner'], ['sudo CMD', 'one command as root']]],
  ['Processes and services', [['ps aux | grep X', 'find a process'], ['top', 'busiest first'], ['kill PID · pkill NAME', 'stop it'], ['systemctl status|start|enable X', 'services'], ['journalctl -u X', 'service logs']]],
  ['System', [['df -h · du -sh DIR', 'disk free · folder size'], ['ip a · ip route', 'addresses · gateway'], ['ping · nslookup', 'reachable? · DNS'], ['ss -tln', 'listening ports'], ['crontab -l · -e', 'scheduled jobs']]],
  ['Shell skills', [['* ? [ab] · {a,b} · {1..5}', 'globs · braces'], ["'…' vs \"…\"", 'literal vs expanded'], ['NAME=value · "$NAME"', 'set · use a variable'], ['$(cmd) · export NAME', 'capture output · pass to programs'], ["alias ll='ls -la'", 'shortcut (keep it in ~/.bashrc)'], ['$? · a && b · a || b', 'exit code · on success · on failure']]],
  ['Admin toolkit', [['sudo apt update · install X', 'install software'], ['sudo useradd -m -s /bin/bash U', 'new account'], ['usermod -aG G U · userdel -r U', 'add to group · remove account'], ['tar -czf a.tar.gz DIR · -tzf · -xzf', 'pack · list · unpack'], ['gzip F · zcat F.gz', 'compress · read compressed'], ['ln -s TARGET NAME', 'symbolic link']]],
  ['Scripting', [['#!/bin/bash', 'first line of every script'], ['$1 $2 · $#', 'arguments · how many'], ['if [ -f X ]; then …; fi', 'decisions'], ['for x in LIST; do …; done', 'loops'], ['chmod +x s.sh · ./s.sh', 'make runnable · run']]],
];

LESSONS.forEach((l, i) => { l.n = i + 1; l.modIndex = MODULES.findIndex(m => m.id === l.mod); l.no = `${l.modIndex + 1}.${LESSONS.filter((x, j) => j <= i && x.mod === l.mod).length}`; });
window.OpsLinuxData = { MODULES, LESSONS, CHEATS, home };
})();
