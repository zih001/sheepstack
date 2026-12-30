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
  const scratch = path.join(clone, 'scratch');
  fs.mkdirSync(scratch, { recursive: true });
  for (const name of ['worker-stopped', 'worker-usage.json']) fs.rmSync(path.join(scratch, name), { force: true });
  const child = spawn(argv[cut + 1], args, { stdio: ['inherit', 'pipe', 'inherit'], shell, detached: process.platform !== 'win32' });
  const seen = { tokens: null, points: null, commands: null };
  let reports = 0;
  let logReports = 0;
  let cap = null;
  let rollout = null;
  let thread = null;
  let stopped = null;
  const killGroup = (signal) => {
    try { process.kill(-child.pid, signal); } catch { /* group gone */ }
  };
  const stop = (why) => {
    if (stopped) return;
    stopped = why;
    process.stderr.write('edit-only watch: ' + why + '\n');
    // The whole tree, so a test or build the worker started stops too; SIGKILL if it ignores SIGTERM.
    try {
      if (process.platform === 'win32') {
        if (child.exitCode === null && child.signalCode === null) {
          spawn('taskkill', ['/pid', String(child.pid), '/T', '/F']);
        }
      } else {
        killGroup('SIGTERM');
        setTimeout(() => killGroup('SIGKILL'), 5000).unref();
      }
    } catch { /* already gone */ }
    try {
      fs.mkdirSync(scratch, { recursive: true });
      fs.writeFileSync(path.join(scratch, 'worker-stopped'), why + '\n');
    } catch { /* reason stays on stderr */ }
  };
  // The worker runs in its own process group, so a signal to watch alone would leave it running uncapped.
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => stop(`watch got ${sig}`));
  const check = () => {
    cap ??= Object.keys(caps).find(k => seen[k] != null && seen[k] > caps[k]) || null;
    if (cap) stop(`${cap} cap passed (${seen[cap]} > ${caps[cap]})`);
  };
  let buf = '';
  const counted = new Set();
  const consume = (c) => {
    buf += c;
    const parts = buf.split('\n');
    buf = parts.pop();
    for (const line of parts) {
      let e;
      try { e = JSON.parse(line); } catch { continue; }
      if (!e) continue;
      const item = e.item || {};
      if (e.type === 'thread.started' && e.thread_id) {
        thread = e.thread_id;
        seen.commands ??= 0;
      }
      if (e.type === 'turn.completed' && Number.isFinite(e.usage?.input_tokens)) {
        seen.commands ??= 0;
        if (!logReports && e.usage.input_tokens > 0) {
          seen.tokens = (seen.tokens ?? 0) + e.usage.input_tokens;
        }
        reports++;
      }
      if (e.type === 'item.started' && item.type === 'command_execution') seen.commands = (seen.commands ?? 0) + 1;
      if (e.type === 'assistant' && e.message) {
        seen.commands ??= 0;
        const u = e.message.usage || {};
        // One API turn can arrive as several events with the same id and usage.
        if (!counted.has(e.message.id) && Number.isFinite(u.input_tokens)) {
          const tokens = u.input_tokens + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
          if (tokens > 0) seen.tokens = (seen.tokens ?? 0) + tokens;
          if (e.message.id) counted.add(e.message.id);
          reports++;
        }
        for (const b of e.message.content || []) if (b.type === 'tool_use' && b.name === 'Bash') seen.commands++;
      }
    }
    // Consult the log before stopping on a provisional turn sum.
    if (thread && !logReports && seen.tokens > caps.tokens) readLog();
    check();
  };
  child.stdout.on('data', (c) => {
    process.stdout.write(c);
    consume(c);
  });
  const readLog = () => {
    rollout = rollout || (thread && findRollout(thread));
    if (!rollout) return;
    const pct = [];
    let tokens = 0;
    let previous = 0;
    let samples = 0;
    let text = '';
    try { text = fs.readFileSync(rollout, 'utf8'); } catch { return; }
    for (const line of text.split('\n')) {
      if (!line.includes('token_count')) continue;
      try {
        const p = JSON.parse(line).payload || {};
        if (p.type !== 'token_count') continue;
        const used = ((p.rate_limits || {}).primary || {}).used_percent;
        if (Number.isFinite(used)) pct.push(used);
        const total = p.info?.total_token_usage?.input_tokens;
        const last = p.info?.last_token_usage?.input_tokens;
        if (Number.isFinite(total) || Number.isFinite(last)) {
          // Context overflow resets the running total, not the work already done.
          const current = Number.isFinite(total) ? total : previous + last;
          tokens += Math.max(0, current - previous);
          previous = current;
          samples++;
        }
      } catch { /* a line still being written */ }
    }
    if (pct.length >= 2) seen.points = pct.slice(1).reduce((s, b, i) => s + Math.max(0, b - pct[i]), 0);
    if (samples) {
      seen.tokens = tokens || null;
      logReports = samples;
    }
    check();
  };
  const timer = setInterval(readLog, 10000);
  // Drain pending output, but bound the wait if a descendant inherited stdout.
  child.on('exit', () => {
    clearInterval(timer);
    setTimeout(() => child.stdout.destroy(), 200).unref();
    if (stopped && process.platform !== 'win32') killGroup('SIGKILL');
  });
  child.on('close', (code) => {
    if (buf) consume('\n');
    readLog();
    if (stopped && process.platform !== 'win32') killGroup('SIGKILL');
    const measured = Object.keys(seen).filter(k => seen[k] != null);
    const record = { ...seen, measured, reports: logReports || reports, cap };
    for (const key of Object.keys(seen)) record[key] ??= 'not measured';
    try {
      fs.mkdirSync(scratch, { recursive: true });
      fs.writeFileSync(path.join(scratch, 'worker-usage.json'), JSON.stringify(record) + '\n');
    } catch (err) {
      process.stderr.write('edit-only watch: cannot write worker-usage.json: ' + err.message + '\n');
    }
    process.exitCode = stopped ? 124 : code ?? 1;
  });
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
