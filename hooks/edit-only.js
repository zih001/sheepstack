// Keeps a worker that `watch` starts to reads (a hook, via ship-guard.js) and stops it at a budget. See hooks/README.md.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const READS = new Set(('rg grep egrep fgrep sed head tail ls find wc cat nl sort uniq cut awk tr diff file stat pwd echo printf '
  + 'test true false cd mkdir cp mv rm touch basename dirname realpath jq select-string get-childitem get-content gci gc sls dir type').split(' '));
const GIT_READS = new Set('diff status log show grep ls-files blame rev-parse branch'.split(' '));
// git's subcommand after global options such as -C <path>, -c k=v and --no-pager.
const gitSub = (toks) => { let i = 1; while (/^-/.test(toks[i] || '')) i += /^-[Cc]$/.test(toks[i]) ? 2 : 1; return toks[i]; };
const IMAGE = /\.(png|jpe?g|gif|webp|bmp)$/i;
const LONG = 300; // lines

// The clone of the worker this process belongs to: `watch` sets it for the worker, never for the lead.
const active = () => process.env.SHEEPSTACK_EDIT_ONLY || null;

const lines = (file) => { try { return fs.readFileSync(file, 'utf8').split('\n').length; } catch { return 0; } };
const say = (what) => `edit-only worker: ${what}. Only edit: the lead runs every check after you stop. Read with rg -n or sed -n 'a,bp'. If your edits are done, stop.`;

// Why a shell command is refused, or null.
function refuse(command, cwd, root = active()) {
  if (!root) return null;
  const argv = Array.isArray(command) && command.length > 2 && /^-(l?c|Command)$/i.test(command[command.length - 2]) ? command.slice(-1) : command;
  let cmd = (Array.isArray(argv) ? argv.join(' ') : String(argv || '')).trim();
  // A shell wrapper runs its quoted script: check the script.
  const wrap = /^\S*?(?:bash|sh|zsh|pwsh|powershell)(?:\.exe)?\s+(?:-\w+\s+)*(?:-c|-lc|-Command)\s+(["'])([\s\S]*)\1\s*$/i.exec(cmd);
  if (wrap) cmd = wrap[2];
  let extra = [];
  try { extra = fs.readFileSync(path.join(root, 'scratch', 'edit-only'), 'utf8').split('\n').map((l) => l.trim()).filter(Boolean); } catch { /* no extra command */ }
  const quoted = [];
  const bare = cmd.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, (q) => `\u0001${quoted.push(q.slice(1, -1)) - 1}\u0001`);
  const unquote = (t) => t.replace(/\u0001(\d+)\u0001/g, (m, i) => quoted[i]);
  if (/(^|[^&>|])&\s*($|[;\n])/.test(bare) || /\bnohup\b|\bsetsid\b|Start-Process/i.test(bare)) return say('nothing runs in the background');
  let dir = path.resolve(cwd || '.');
  for (const seg of bare.split(/&&|\|\||[;|\n]/)) {
    const toks = seg.trim().split(/\s+/).filter((t) => t && !/^\w+=/.test(t)).map(unquote);
    if (!toks.length || extra.some((x) => toks.join(' ') === x || toks.join(' ').startsWith(x + ' '))) continue;
    const prog = path.basename(toks[0]).toLowerCase().replace(/\.exe$/, '');
    if (prog === 'git' ? !GIT_READS.has(gitSub(toks)) : !READS.has(prog)) return say(`\`${toks.slice(0, 2).join(' ')}\` is not a read`);
    if (prog === 'cd') dir = path.resolve(dir, toks[1] || os.homedir());
    if (prog === 'tail' && toks.some((t) => /^(-f|-F|--follow)/.test(t))) return say('no following a log');
    if (prog === 'find' && toks.includes('-exec')) return say('no find -exec');
    if (/^(cat|gc|get-content|type)$/.test(prog) && !toks.some((t) => /^-(TotalCount|Head|Tail)$/i.test(t)) && toks.slice(1).some((t) => !t.startsWith('-') && lines(path.resolve(dir, t)) > LONG))
      return say(`\`${toks.join(' ')}\` reads a whole file over ${LONG} lines`);
  }
  return null;
}

// Why a file read (Claude Code's Read, Codex's view_image) is refused, or null.
function refuseRead(input, cwd) {
  if (!active()) return null;
  const p = String(input.file_path || input.path || '');
  if (IMAGE.test(p)) return say('open no image');
  if (!input.limit && lines(path.resolve(cwd || '.', p)) > LONG) return say(`read ${path.basename(p)} with offset and limit, it is over ${LONG} lines`);
  return null;
}

// Usage: node edit-only.js watch --clone <dir> [--points 20] [--tokens 5000000] [--commands 60] -- <worker command>
function watch(argv) {
  const cut = argv.indexOf('--');
  const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && i < cut ? argv[i + 1] : d; };
  const clone = path.resolve(opt('clone', '.'));
  const caps = { points: Number(opt('points', 20)), tokens: Number(opt('tokens', 5e6)), commands: Number(opt('commands', 60)) };
  const child = spawn(argv[cut + 1], argv.slice(cut + 2), { stdio: ['inherit', 'pipe', 'inherit'], shell: process.platform === 'win32', detached: process.platform !== 'win32', env: { ...process.env, SHEEPSTACK_EDIT_ONLY: clone } });
  const seen = { points: 0, tokens: 0, commands: 0 };
  let rollout = null;
  let thread = null;
  let stopped = null;
  const stop = (why) => {
    if (stopped) return;
    stopped = why;
    fs.writeFileSync(path.join(clone, 'scratch', 'worker-stopped'), why + '\n');
    process.stderr.write('edit-only watch: ' + why + '\n');
    // The whole tree, so a test or build the worker started stops too.
    if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F']);
    else process.kill(-child.pid, 'SIGTERM');
  };
  const over = () => Object.keys(caps).find((k) => seen[k] > caps[k]);
  let buf = '';
  child.stdout.on('data', (c) => {
    process.stdout.write(c);
    buf += c;
    const parts = buf.split('\n');
    buf = parts.pop();
    for (const line of parts) {
      let e;
      try { e = JSON.parse(line); } catch { continue; }
      const item = e.item || {};
      if (e.type === 'thread.started' && e.thread_id) thread = e.thread_id;
      if (e.type === 'item.started' && item.type === 'command_execution') seen.commands++;
      if (e.type === 'item.completed' && item.type === 'command_execution' && typeof item.exit_code === 'number' && refuse(item.command, clone, clone))
        stop(`a refused command ran (${String(item.command).slice(0, 80)}): the edit-only hook is off; trust it in /hooks`);
      if (e.type === 'assistant' && e.message) {
        const u = e.message.usage || {};
        seen.tokens += (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
        for (const b of e.message.content || []) if (b.type === 'tool_use' && b.name === 'Bash') seen.commands++;
      }
    }
    if (over()) stop(`${over()} cap passed (${seen[over()]} > ${caps[over()]})`);
  });
  const timer = setInterval(() => {
    rollout = rollout || (thread && findRollout(thread));
    if (!rollout) return;
    const pct = [];
    let tokens = 0;
    for (const line of fs.readFileSync(rollout, 'utf8').split('\n')) {
      if (!line.includes('token_count')) continue;
      try {
        const p = JSON.parse(line).payload || {};
        const used = ((p.rate_limits || {}).primary || {}).used_percent;
        if (used != null) pct.push(used);
        tokens += (((p.info || {}).last_token_usage) || {}).input_tokens || 0;
      } catch { /* a line still being written */ }
    }
    seen.points = pct.slice(1).reduce((s, b, i) => s + Math.max(0, b - pct[i]), 0);
    seen.tokens = Math.max(seen.tokens, tokens);
    if (over()) stop(`${over()} cap passed (${seen[over()]} > ${caps[over()]})`);
  }, 10000);
  child.on('exit', (code) => { clearInterval(timer); process.exit(stopped ? 124 : code == null ? 1 : code); });
}

// Codex writes each session to ~/.codex/sessions/YYYY/MM/DD/rollout-<time>-<id>.jsonl.
function findRollout(id) {
  const root = path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'sessions');
  for (let back = 0; back < 2; back++) {
    const d = new Date(Date.now() - back * 864e5);
    const dir = path.join(root, String(d.getFullYear()), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0'));
    try { const f = fs.readdirSync(dir).find((n) => n.endsWith(id + '.jsonl')); if (f) return path.join(dir, f); } catch { /* no such day */ }
  }
  return null;
}

if (require.main === module && process.argv[2] === 'watch') watch(process.argv.slice(3));
module.exports = { refuse, refuseRead, active, watch };
