// Self-test: node hooks/test_edit_only.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const e = require('./edit-only.js');

const clone = fs.mkdtempSync(path.join(os.tmpdir(), 'edit-only-'));
fs.mkdirSync(path.join(clone, 'scratch'));
fs.mkdirSync(path.join(clone, 'src'));
fs.writeFileSync(path.join(clone, 'src', 'big.ts'), 'x\n'.repeat(400));
fs.writeFileSync(path.join(clone, 'src', 'small.ts'), 'x\n'.repeat(20));
const sub = path.join(clone, 'src');

// Not a worker (the lead): nothing is refused.
assert.strictEqual(e.refuse('npm test', sub), null);
fs.writeFileSync(path.join(clone, 'scratch', 'edit-only'), 'npx vitest run src/a.test.ts\n');
process.env.SHEEPSTACK_EDIT_ONLY = clone;

for (const ok of ['rg -n "foo|bar" src', 'sed -n 1,80p big.ts', 'git diff --stat', 'cat small.ts', 'ls && wc -l big.ts', 'git --no-pager diff', 'git -C /tmp/x status --short', 'git -c core.pager=cat log -3',
  "bash -lc 'rg -n x src | head -20'", 'grep -n x big.ts 2>&1 | tail -n 40', 'npx vitest run src/a.test.ts 2>&1 | tail -n 40'])
  assert.strictEqual(e.refuse(ok, sub), null, ok);
assert.strictEqual(e.refuse(['/bin/bash', '-lc', 'rg -n x | head'], sub), null, 'argv form');
assert.ok(e.refuse(['/bin/bash', '-lc', 'npm test'], sub), 'argv form test');
for (const bad of ['npm test', 'npx tsc --noEmit', 'node scratch/check.mjs', 'python -m pytest', 'npm run lint &', 'sleep 30',
  'tail -f scratch/tests.log', 'cat big.ts', 'git commit -am x', 'git -C /tmp/x push', "bash -lc 'npm run states -- --only dock'", 'find . -exec rm {} ;',
  'rg x src; npx playwright test', 'nohup npm test', 'FOO=1 npm test', 'cat "big.ts"', "cat 'big.ts' | head", 'npx vitest run src/a.test.ts && npm run build', 'npx vitest run src/a.test.ts &', 'cd .. && cd src && cat big.ts'])
  assert.ok(e.refuse(bad, sub), bad);

assert.ok(e.refuseRead({ file_path: path.join(clone, 'shot.png') }, sub), 'image');
assert.ok(e.refuseRead({ file_path: 'big.ts' }, sub), 'whole long file');
assert.strictEqual(e.refuseRead({ file_path: 'big.ts', limit: 50 }, sub), null, 'a range');
assert.strictEqual(e.refuseRead({ file_path: 'small.ts' }, sub), null, 'a short file');

// The hook's deny output, through ship-guard.
const hook = (input, env = process.env) => execFileSync('node', [path.join(__dirname, 'ship-guard.js')], { env, input: JSON.stringify({ hook_event_name: 'PreToolUse', cwd: sub, ...input }) }).toString();
assert.ok(hook({ tool_name: 'Bash', tool_input: { command: 'npm test' } }).includes('"deny"'));
assert.ok(hook({ tool_name: 'Read', tool_input: { file_path: 'big.ts' } }).includes('"deny"'));
assert.strictEqual(hook({ tool_name: 'Bash', tool_input: { command: 'rg -n x' } }), '');
const lead = { ...process.env };
delete lead.SHEEPSTACK_EDIT_ONLY;
assert.strictEqual(hook({ tool_name: 'Bash', tool_input: { command: 'npm test' } }, lead), '', 'the lead is never refused');
delete process.env.SHEEPSTACK_EDIT_ONLY;

// watch: a fake Codex worker that runs too many commands is stopped, and so is one whose refused command ran.
const fake = (events) => ['-e', `for (const l of ${JSON.stringify(events)}) console.log(JSON.stringify(l)); setTimeout(() => {}, 5000)`];
const envOf = ['-e', 'console.log(JSON.stringify({ type: "env", clone: process.env.SHEEPSTACK_EDIT_ONLY }))'];
assert.ok(execFileSync('node', [path.join(__dirname, 'edit-only.js'), 'watch', '--clone', clone, '--', 'node', ...envOf]).toString().includes(JSON.stringify(clone).slice(1, -1)), 'watch marks its worker');
const run = (caps, events) => {
  try { execFileSync('node', [path.join(__dirname, 'edit-only.js'), 'watch', '--clone', clone, ...caps, '--', 'node', ...fake(events)], { stdio: 'pipe' }); return 0; }
  catch (err) { return err.status; }
};
const started = { type: 'item.started', item: { type: 'command_execution', command: 'rg x' } };
assert.strictEqual(run(['--commands', '2'], [started, started, started]), 124);
assert.ok(fs.readFileSync(path.join(clone, 'scratch', 'worker-stopped'), 'utf8').includes('commands cap'));
assert.strictEqual(run([], [{ type: 'item.completed', item: { type: 'command_execution', command: 'npm test', exit_code: 1 } }]), 124);
assert.ok(fs.readFileSync(path.join(clone, 'scratch', 'worker-stopped'), 'utf8').includes('hook is off'));
const claudeTurn = { type: 'assistant', message: { usage: { input_tokens: 10, cache_read_input_tokens: 600 }, content: [] } };
assert.strictEqual(run(['--tokens', '1000'], [claudeTurn, claudeTurn]), 124, 'Claude stream-json tokens');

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
