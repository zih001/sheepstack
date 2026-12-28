// Stops a worker the lead starts under `watch` once it passes a budget cap. See edit-only.md.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

// Usage: node edit-only.js watch --clone <dir> [--points 20] [--tokens 5000000] [--commands 60] -- <worker command>
function watch(argv) {
  const cut = argv.indexOf('--');
  const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && i < cut ? argv[i + 1] : d; };
  const clone = path.resolve(opt('clone', '.'));
  const caps = { points: Number(opt('points', 20)), tokens: Number(opt('tokens', 5e6)), commands: Number(opt('commands', 60)) };
  const shell = process.platform === 'win32' && isShim(argv[cut + 1]);
  // shortcut: cmd.exe cuts arguments at a newline; a shim worker needs its prompt on stdin, as codex-worker does.
  const args = argv.slice(cut + 2).map((a) => (shell && /\s/.test(a) ? `"${a}"` : a));
  const child = spawn(argv[cut + 1], args, { stdio: ['inherit', 'pipe', 'inherit'], shell, detached: process.platform !== 'win32' });
  const seen = { points: 0, tokens: 0, commands: 0 };
  let rollout = null;
  let thread = null;
  let stopped = null;
  const stop = (why) => {
    if (stopped) return;
    stopped = why;
    process.stderr.write('edit-only watch: ' + why + '\n');
    // The whole tree, so a test or build the worker started stops too; SIGKILL if it ignores SIGTERM.
    try {
      if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F']);
      else { process.kill(-child.pid, 'SIGTERM'); setTimeout(() => { try { process.kill(-child.pid, 'SIGKILL'); } catch { /* gone */ } }, 5000).unref(); }
    } catch { /* already gone */ }
    try { fs.mkdirSync(path.join(clone, 'scratch'), { recursive: true }); fs.writeFileSync(path.join(clone, 'scratch', 'worker-stopped'), why + '\n'); } catch { /* reason stays on stderr */ }
  };
  // The worker runs in its own process group, so a signal to watch alone would leave it running uncapped.
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => stop(`watch got ${sig}`));
  const over = () => Object.keys(caps).find((k) => seen[k] > caps[k]);
  let buf = '';
  const counted = new Set();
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
      if (e.type === 'assistant' && e.message) {
        const u = e.message.usage || {};
        // One API turn can arrive as several events with the same id and usage.
        if (!counted.has(e.message.id)) seen.tokens += (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
        counted.add(e.message.id);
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
    let text = '';
    try { text = fs.readFileSync(rollout, 'utf8'); } catch { return; }
    for (const line of text.split('\n')) {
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

// Windows runs an npm .cmd shim only through cmd.exe, which splits unquoted arguments; an .exe needs no shell.
function isShim(cmd) {
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    if (fs.existsSync(path.join(dir, cmd + '.exe'))) return false;
    if (fs.existsSync(path.join(dir, cmd + '.cmd'))) return true;
  }
  return !/\.exe$/i.test(cmd);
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
module.exports = { watch };
