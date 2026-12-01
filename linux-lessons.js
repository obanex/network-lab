// Ops Knight · Learn Linux: 24 short lessons in six modules. Each lesson explains one idea, then gives
// tasks that are checked against a simulated machine as you type. A task's `check` sees the machine (m),
// the line you just ran, and its output; `answers` marks a question you answer with "submit ANSWER".
(() => {
const { G, M } = OpsTerm;
const H = '/home/admin';
const own = { owner: 'admin', group: 'admin' };
const dir = (m, p, o = {}) => m.mkdir(p, { ...own, ...o });
const put = (m, p, text, o = {}) => m.write(p, text, { ...own, ...o });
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
];

const CHEATS = [
  ['Move around', [['pwd', 'where am I'], ['ls -la', 'list, with hidden files and details'], ['cd DIR · cd .. · cd', 'go in · up · home'], ['tree DIR', 'draw a folder']]],
  ['Files', [['mkdir -p a/b', 'make folders'], ['touch f', 'empty file'], ['cp -r SRC DEST', 'copy'], ['mv SRC DEST', 'move or rename'], ['rm f · rm -r d · rmdir d', 'delete']]],
  ['Read and search', [['cat · less', 'print · scroll'], ['head -n N · tail -n N', 'first · last lines'], ['tail -f LOG', 'follow a log'], ['grep -i -v -c -r', 'search text'], ['find DIR -name "*.x"', 'search names']]],
  ['Pipes and redirects', [['a | b', 'output of a into b'], ['> file · >> file', 'replace · append'], ['2>/dev/null', 'hide errors'], ['sort | uniq -c | sort -rn', 'count and rank'], ['wc -l', 'count lines']]],
  ['Users and permissions', [['id · groups', 'who am I'], ['ls -l', 'rwx for owner, group, others'], ['chmod 644 · 600 · 755', 'normal · private · runnable'], ['chown -R u:g DIR', 'change owner'], ['sudo CMD', 'one command as root']]],
  ['Processes and services', [['ps aux | grep X', 'find a process'], ['top', 'busiest first'], ['kill PID · pkill NAME', 'stop it'], ['systemctl status|start|enable X', 'services'], ['journalctl -u X', 'service logs']]],
  ['System', [['df -h · du -sh DIR', 'disk free · folder size'], ['ip a · ip route', 'addresses · gateway'], ['ping · nslookup', 'reachable? · DNS'], ['ss -tln', 'listening ports'], ['crontab -l · -e', 'scheduled jobs']]],
];

LESSONS.forEach((l, i) => { l.n = i + 1; l.modIndex = MODULES.findIndex(m => m.id === l.mod); l.no = `${l.modIndex + 1}.${LESSONS.filter((x, j) => j <= i && x.mod === l.mod).length}`; });
window.OpsLinuxData = { MODULES, LESSONS, CHEATS, home };
})();
