// Self-test: node hooks/test_edit_only.js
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

fs.rmSync(clone, { recursive: true });
console.log('test_edit_only: ok');
