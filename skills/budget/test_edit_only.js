// Self-test: node skills/budget/test_edit_only.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const clone = fs.mkdtempSync(path.join(os.tmpdir(), 'edit-only-'));
fs.mkdirSync(path.join(clone, 'scratch'));

// watch: a fake Codex worker that runs too many commands is stopped.
const fake = (events) => ['-e', `for (const l of ${JSON.stringify(events)}) console.log(JSON.stringify(l)); setTimeout(() => {}, 5000)`];
const run = (caps, events) => {
  try { execFileSync('node', [path.join(__dirname, 'edit-only.js'), 'watch', '--clone', clone, ...caps, '--', 'node', ...fake(events)], { stdio: 'pipe' }); return 0; }
  catch (err) { return err.status; }
};
const started = { type: 'item.started', item: { type: 'command_execution' } };
assert.strictEqual(run(['--commands', '2'], [started, started, started]), 124);
assert.ok(fs.readFileSync(path.join(clone, 'scratch', 'worker-stopped'), 'utf8').includes('commands cap'));
const turn = (id) => ({ type: 'assistant', message: { id, usage: { input_tokens: 10, cache_read_input_tokens: 600 }, content: [] } });
assert.strictEqual(run(['--tokens', '1000'], [turn('a'), turn('b')]), 124, 'Claude stream-json tokens');
assert.strictEqual(run(['--tokens', '1000'], [turn('a'), turn('a'), { type: 'done' }]), 0, 'one turn split over two events counts once');

// A stop ends the worker's whole process tree.
const pidFile = path.join(clone, 'grandchild.pid');
const tree = `const { spawn } = require('child_process'); const g = spawn('sleep', ['30']); require('fs').writeFileSync(${JSON.stringify(pidFile)}, String(g.pid));
setTimeout(() => { for (let i = 0; i < 3; i++) console.log(JSON.stringify(${JSON.stringify(started)})); }, 300); setTimeout(() => {}, 30000);`;
try { execFileSync('node', [path.join(__dirname, 'edit-only.js'), 'watch', '--clone', clone, '--commands', '2', '--', 'node', '-e', tree], { stdio: 'pipe' }); } catch { /* 124 */ }
// A zombie (killed, not yet reaped by a PID 1 that never reaps) counts as stopped.
const alive = (pid) => { try { process.kill(pid, 0); } catch { return false; } try { return !/^\d+ \(.*\) Z/.test(fs.readFileSync(`/proc/${pid}/stat`, 'utf8')); } catch { return true; } };
const until = Date.now() + 2000;
while (alive(Number(fs.readFileSync(pidFile, 'utf8'))) && Date.now() < until) execFileSync('sleep', ['0.1']);
assert.ok(!alive(Number(fs.readFileSync(pidFile, 'utf8'))), 'grandchild stopped');

// A signal to watch stops the worker too, and a clone with no scratch/ still gets the stop.
// Not on Windows: sig.kill ends watch outright there, so it never sees the signal.
if (process.platform !== 'win32') {
  const bare = fs.mkdtempSync(path.join(os.tmpdir(), 'edit-only-bare-'));
  const sig = require('child_process').spawn('node', [path.join(__dirname, 'edit-only.js'), 'watch', '--clone', bare, '--', 'node', '-e', tree.replace(pidFile, pidFile + '2')], { stdio: 'ignore' });
  execFileSync('sleep', ['1']);
  sig.kill('SIGINT');
  const until2 = Date.now() + 3000;
  while (alive(Number(fs.readFileSync(pidFile + '2', 'utf8'))) && Date.now() < until2) execFileSync('sleep', ['0.1']);
  assert.ok(!alive(Number(fs.readFileSync(pidFile + '2', 'utf8'))), 'signal stops the worker');
  assert.ok(fs.readFileSync(path.join(bare, 'scratch', 'worker-stopped'), 'utf8').includes('SIGINT'));
  fs.rmSync(bare, { recursive: true });
}

// The Codex session log can appear after thread.started; watch keeps looking for it.
const home = path.join(clone, 'codex-home');
const logWorker = (delay, lifetime, totals) => `const fs = require('fs'), path = require('path'); const d = new Date();
const dir = path.join(process.env.CODEX_HOME, 'sessions', String(d.getFullYear()), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0'));
console.log(JSON.stringify({ type: 'thread.started', thread_id: 'abc' }));
setTimeout(() => { fs.mkdirSync(dir, { recursive: true });
const lines = ${JSON.stringify(totals || [2000, 2000])}.map(input_tokens => JSON.stringify({
  payload: { type: 'token_count', info: { ${totals ? 'total_token_usage' : 'last_token_usage'}: { input_tokens } } }
}));
fs.writeFileSync(path.join(dir, 'rollout-t-abc.jsonl'), lines.join('\\n') + '\\n'); }, ${delay}); setTimeout(() => {}, ${lifetime});`;
const late = logWorker(500, 20000);
let status = 0;
try { execFileSync('node', [path.join(__dirname, 'edit-only.js'), 'watch', '--clone', clone, '--tokens', '1000', '--', 'node', '-e', late], { stdio: 'pipe', env: { ...process.env, CODEX_HOME: home } }); }
catch (err) { status = err.status; }
assert.strictEqual(status, 124, 'late session log');

// Issue 49: on Windows an .exe worker gets a multi-line prompt as one argument, and a .cmd shim gets it quoted.
const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'edit-only-bin-'));
fs.writeFileSync(path.join(bin, 'agy.exe'), '');
fs.writeFileSync(path.join(bin, 'codex.cmd'), '');
const onWindows = (...worker) => JSON.parse(execFileSync('node', ['-e', `
Object.defineProperty(process, 'platform', { value: 'win32' });
require('child_process').spawn = (cmd, args, o) => { console.log(JSON.stringify({ args, shell: o.shell })); process.exit(0); };
require(${JSON.stringify(path.join(__dirname, 'edit-only.js'))}).watch(['--clone', ${JSON.stringify(clone)}, '--', ...${JSON.stringify(worker)}]);`], { env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH } }));
assert.deepStrictEqual(onWindows('agy', '-p', 'two words\nline "two"'), { args: ['-p', 'two words\nline "two"'], shell: false });
assert.deepStrictEqual(onWindows('codex', '-C', 'C:\\my repo', '-'), { args: ['-C', '"C:\\my repo"', '-'], shell: true });
fs.rmSync(bin, { recursive: true });
const echoed = execFileSync('node', [path.join(__dirname, 'edit-only.js'), 'watch', '--clone', clone, '--', 'node', '-e', 'console.log(JSON.stringify(process.argv.slice(1)))', 'two words\nline "two"']);
assert.deepStrictEqual(JSON.parse(echoed), ['two words\nline "two"']);

fs.rmSync(clone, { recursive: true });
const test = require('node:test');
function shortWorker(t, script, options = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'watch-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const result = require('child_process').spawnSync(process.execPath, [
    path.join(__dirname, 'edit-only.js'), 'watch', '--clone', dir, ...options,
    '--commands', '0', '--', process.execPath, '-e', script
  ], { cwd: dir, env: { ...process.env, CODEX_HOME: dir }, encoding: 'utf8' });
  const read = name => fs.readFileSync(path.join(dir, 'scratch', name), 'utf8');
  return { ...result, read, usage: () => JSON.parse(read('worker-usage.json')) };
}

test('a short worker passes its token cap before the first poll', t => {
  const worker = shortWorker(t, logWorker(0, 0), ['--tokens', '1000']);
  assert.strictEqual(worker.status, 124);
  assert.match(worker.read('worker-stopped'), /tokens cap/);
  assert.deepStrictEqual(worker.usage(), {
    tokens: 4000, points: 'not measured', commands: 0, reports: 2, cap: 'tokens',
    measured: ['tokens', 'commands']
  });
});

test('SIGTERM before the first poll preserves the cap found at exit', { skip: process.platform === 'win32' }, t => {
  const worker = shortWorker(t, logWorker(0, 20000) + `
    setTimeout(() => process.kill(process.ppid, 'SIGTERM'), 50);
  `, ['--tokens', '1000']);
  assert.strictEqual(worker.status, 124);
  assert.match(worker.read('worker-stopped'), /watch got SIGTERM/);
  assert.strictEqual(worker.usage().cap, 'tokens');
});

test('one completed turn agrees with the log and counts cached input once', t => {
  const worker = shortWorker(t, logWorker(0, 0, [900]) + `
    process.stdout.write(JSON.stringify({ type: 'turn.completed',
      usage: { input_tokens: 900, cached_input_tokens: 800, output_tokens: 10 } }));
  `);
  assert.strictEqual(worker.status, 0);
  assert.strictEqual(worker.usage().tokens, 900);
});

const completed = input_tokens => `console.log(JSON.stringify({ type: 'turn.completed',
  usage: { input_tokens: ${input_tokens}, cached_input_tokens: 0, output_tokens: 0 } }));`;

for (const [name, script, tokens] of [
  ['overflow before failure', logWorker(0, 0, [3e6, 6e6, 0]) + `setTimeout(() => console.log('{"type":"turn.failed"}'), 0);`, 6e6],
  ['two turns without a log', completed(4e6) + completed(3e6), 7e6],
  ['log continues after a completed turn', logWorker(0, 0, [4e6, 0, 3e6]) + completed(4e6), 7e6]
]) {
  test(name, t => {
    const worker = shortWorker(t, script);
    assert.strictEqual(worker.status, 124);
    assert.strictEqual(worker.usage().tokens, tokens);
    assert.strictEqual(worker.usage().cap, 'tokens');
  });
}

for (const [source, script] of [
  ['turn', completed(0)],
  ['log', logWorker(0, 0, [0, 0])],
  ['Claude', `console.log(JSON.stringify({ type: 'assistant', message: { usage: { input_tokens: 0 } } }))`]
]) {
  test(`zero-only ${source} leaves tokens unmeasured`, t => {
    const worker = shortWorker(t, script);
    assert.strictEqual(worker.usage().tokens, 'not measured');
    assert.deepStrictEqual(worker.usage().measured, ['commands']);
  });
}

for (const tokens of [1, 6e6]) {
  test(`watch restores deleted scratch with ${tokens} tokens`, t => {
    const worker = shortWorker(t, `require('fs').rmSync('scratch', { recursive: true });` + completed(tokens));
    if (tokens > 5e6) assert.match(worker.read('worker-stopped'), /tokens cap/);
    assert.strictEqual(worker.usage().tokens, tokens);
  });
}

test('a Codex thread without usage has no token or points measurement', t => {
  const worker = shortWorker(t, `console.log(JSON.stringify({ type: 'thread.started', thread_id: '123' }))`);
  assert.strictEqual(worker.status, 0);
  assert.deepStrictEqual(worker.usage(), {
    tokens: 'not measured', points: 'not measured', commands: 0, reports: 0, cap: null,
    measured: ['commands']
  });
});

test('watch drains the final event without waiting for inherited stdout', t => {
  const event = JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 42 } });
  const start = Date.now();
  const worker = shortWorker(t, `
    require('child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {}, 4000)'],
      { stdio: ['ignore', 'inherit', 'ignore'] }).unref();
    process.stdout.write(' '.repeat(131072) + ${JSON.stringify(event)});
  `);
  assert.ok(Date.now() - start < 2000, 'waited for the descendant');
  assert.strictEqual(worker.status, 0);
  assert.strictEqual(worker.stdout, ' '.repeat(131072) + event);
  assert.strictEqual(worker.usage().tokens, 42);
});

test('watch kills a descendant that ignores SIGTERM', { skip: process.platform === 'win32' }, t => {
  const worker = shortWorker(t, `
    const child = require('child_process').spawn(process.execPath, ['-e',
      "process.on('SIGTERM', () => {}); process.send(process.pid); setTimeout(() => {}, 30000)"
    ], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
    child.on('message', pid => {
      console.log(pid);
      console.log(JSON.stringify(${JSON.stringify(started)}));
    });
  `);
  const pid = Number(worker.stdout.split('\n')[0]);
  assert.ok(pid > 0);
  try {
    assert.strictEqual(worker.status, 124);
    assert.ok(!alive(pid), 'descendant survived watch');
  } finally {
    if (alive(pid)) process.kill(pid, 'SIGKILL');
  }
});
