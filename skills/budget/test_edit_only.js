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
const started = { type: 'item.started', item: { type: 'command_execution', command: 'rg x' } };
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
const late = `const fs = require('fs'), path = require('path'); const d = new Date();
const dir = path.join(${JSON.stringify(home)}, 'sessions', String(d.getFullYear()), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0'));
console.log(JSON.stringify({ type: 'thread.started', thread_id: 'abc' }));
setTimeout(() => { fs.mkdirSync(dir, { recursive: true }); const l = JSON.stringify({ payload: { type: 'token_count', info: { last_token_usage: { input_tokens: 2000 } } } });
fs.writeFileSync(path.join(dir, 'rollout-t-abc.jsonl'), l + '\\n' + l + '\\n'); }, 500); setTimeout(() => {}, 20000);`;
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
require(${JSON.stringify(path.join(__dirname, 'edit-only.js'))}).watch(['--', ...${JSON.stringify(worker)}]);`], { env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH } }));
assert.deepStrictEqual(onWindows('agy', '-p', 'two words\nline "two"'), { args: ['-p', 'two words\nline "two"'], shell: false });
assert.deepStrictEqual(onWindows('codex', '-C', 'C:\\my repo', '-'), { args: ['-C', '"C:\\my repo"', '-'], shell: true });
fs.rmSync(bin, { recursive: true });
const echoed = execFileSync('node', [path.join(__dirname, 'edit-only.js'), 'watch', '--clone', clone, '--', 'node', '-e', 'console.log(JSON.stringify(process.argv.slice(1)))', 'two words\nline "two"']);
assert.deepStrictEqual(JSON.parse(echoed), ['two words\nline "two"']);

fs.rmSync(clone, { recursive: true });
console.log('test_edit_only: ok');
