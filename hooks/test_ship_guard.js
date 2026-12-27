// Self-test: node hooks/test_ship_guard.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const g = require('./ship-guard.js');

// Runs the PreToolUse hook on a command; returns the refusal reason, or '' when allowed.
const pre = (command, session_id = 'none') => {
  let out = '';
  const write = process.stdout.write;
  process.stdout.write = (s) => ((out += s), true);
  try { g.main(JSON.stringify({ hook_event_name: 'PreToolUse', session_id, cwd: os.tmpdir(), tool_input: { command } })); }
  finally { process.stdout.write = write; }
  return out && JSON.parse(out).hookSpecificOutput.permissionDecisionReason;
};
const stubPr = (pr) => { g.ghPr = () => pr; };
// Every verify comment the tests link shows one uploaded image; the evidence tests below change it.
const shot = { body: '![after](https://github.com/user-attachments/assets/1)' };
g.ghApi = () => shot;
const tmp = (name, text) => { const p = path.join(os.tmpdir(), name); fs.writeFileSync(p, text); return p; };

// verifyGap: one line per ticket, inside the sheepstack section.
const ok = '## sheepstack\nverify: https://github.com/o/r/pull/1#issuecomment-9\n';
assert.strictEqual(g.verifyGap('Closes #1\n' + ok), null);
assert.strictEqual(g.verifyGap('## sheepstack\nverify: skipped: docs only\n'), null);
assert.ok(g.verifyGap('Closes #1\n## sheepstack\nSkills used: x\n'), 'no verify line');
assert.ok(g.verifyGap('verify: https://x\n'), 'line outside the sheepstack section');
assert.ok(g.verifyGap('Closes #1\nCloses #2\n' + ok), 'one line for two tickets');
assert.ok(g.verifyGap('## sheepstack\nverify: skipped:\n'), 'skip with no reason');
assert.strictEqual(g.verifyGap('Closes #1\n' + ok + '## Squash message\nCloses #1\n'), null, 'squash block repeats Closes');
assert.ok(g.verifyGap('Closes https://github.com/o/r/issues/1\nCloses https://github.com/o/r/issues/2\n' + ok), 'issue URLs');
assert.ok(g.verifyGap('Fixed #1\nResolved #2\n' + ok), 'every closing keyword');
assert.ok(g.verifyGap('Closes https://github.com/o/a/issues/1\nCloses https://github.com/o/b/issues/1\n' + ok), 'same number, two repos');
assert.strictEqual(g.verifyGap('Closes o/r#1\nCloses https://github.com/o/r/issues/1\n' + ok), null, 'one issue two forms');
// A no-test reason needs a linked review verdict.
assert.ok(g.verifyGap('Closes #1\nno-test: only shows on a device\n' + ok).includes('no-test review'), 'no-test without review');
assert.strictEqual(g.verifyGap('Closes #1\nno-test: only shows on a device\nno-test review: https://github.com/o/r/pull/1#issuecomment-2\n' + ok), null, 'no-test with review');
assert.ok(g.verifyGap('Closes #1\nno-test: x\nno-test review: pending\n' + ok), 'review must be a link');
assert.strictEqual(g.verifyGap('Closes #1\nAdd a `no-test:` line when needed.\n' + ok), null, 'a mention in prose is not a claim');
for (const odd of ['\fno-test: x', 'no-test:\u00a0', 'no-test:\ufeff']) assert.ok(g.verifyGap('Closes #1\n' + odd + '\n' + ok), JSON.stringify(odd) + ' still needs review');

// target: which commands ship a PR.
assert.deepStrictEqual(g.target('gh pr merge 66 --squash'), { repo: null, n: '66' });
assert.deepStrictEqual(g.target('gh pr ready https://github.com/o/r/pull/7'), { repo: 'o/r', n: '7' });
assert.deepStrictEqual(g.target('gh api -X PUT repos/o/r/pulls/5/merge'), { repo: 'o/r', n: '5' });
assert.deepStrictEqual(g.target('gh api -X POST repos/o/r/pulls/5/ccr/ready_for_review'), { repo: 'o/r', n: '5' });
assert.deepStrictEqual(g.target(g.bareOf('bash -c "gh pr ready 64 --repo o/r"')), { repo: 'o/r', n: '64' });
for (const c of ['gh api -X DELETE repos/o/r/pulls/5/ccr/auto_merge', 'gh pr ready 5 --undo', 'gh pr merge 5 --disable-auto', 'gh pr view 5']) assert.strictEqual(g.target(c), null, c);

// claimed: names before the first ';' only.
const known = new Set(['verify', 'review', 'ship-pr', 'verify-app']);
assert.deepStrictEqual([...g.claimed('Skills used: review (ponytail-review), verify-app, ship-pr; read by path: verify', known)],
  ['review', 'ponytail-review', 'verify-app', 'ship-pr']);
assert.strictEqual(g.claimed('no line', known), null);
assert.deepStrictEqual([...g.claimed('prose about the "Skills used:" line, verify\nSkills used: review; x\n"Skills used:" again, ship-pr', known)], ['review'], 'prose mention first');
const plan = g.claimed('- **Planned with:** review, verify; read: pstack:poteto-mode, verify; skipped: ship-pr: no PR', known, 'Planned with');
assert.deepStrictEqual([...plan], ['review', 'verify', 'pstack:poteto-mode'], 'read: takes plugin:skill only; skipped is free text');
assert.deepStrictEqual([...g.claimed('Planned with: review skipped: verify: small', known, 'Planned with')], ['review'], 'a skipped list before any ; claims nothing');
assert.deepStrictEqual([...g.claimed('Planned with: sheepstack:review, egm:egm-draft', known, 'Planned with')], ['review', 'egm:egm-draft']);

// Ready and merge read the PR's body.
stubPr({ body: 'Closes #1\n## sheepstack\n', draft: false });
assert.ok(pre('gh pr merge 64').includes('0 verify line'));
assert.ok(pre("bash -c 'gh pr merge 64 --squash'").includes('0 verify line'), 'bash -c still runs');
assert.ok(pre('gh pr merge --subject "fix 2 bugs"').includes('name the PR number'));
assert.ok(pre('gh pr edit --milestone 3 --body "x"').includes('name the PR number'), '--milestone 3 is no PR number');
assert.ok(pre('gh pr merge --squash 64').includes('0 verify line'), 'a flag before the number');
assert.ok(pre('gh api graphql -f query=\'mutation{mergePullRequest(input:{})}\'').includes('gh pr ready/merge'));
stubPr({ body: 'Closes #1\n' + ok, draft: false });
assert.strictEqual(pre('gh pr merge 64'), '');
// The verify comment's evidence: a report with no images, or images the owner can't load, blocks ready and merge.
shot.body = 'All good, the row fades.';
assert.ok(pre('gh pr ready 64').includes('no inline images'));
assert.ok(pre('gh pr edit 64 --body "Closes #1\n' + ok + '"').includes('no inline images'), 'editing a ready PR');
shot.body = '![a](https://raw.githubusercontent.com/o/r/abc1234/e/a.png)';
assert.ok(pre('gh pr merge 64').includes('raw.githubusercontent.com'));
assert.strictEqual(pre('gh pr create --draft --title t --body "Closes #1\n' + ok + '"'), '', 'a draft is not checked yet');
shot.body = '![after](https://github.com/user-attachments/assets/1)';
// A ticket with an approved picture needs a side-by-side shot; any other ticket doesn't.
const ticket = { body: 'Done when:\n- [ ] Looks like [the panel](https://github.com/o/r/raw/abc1234/p.png) at 390x844, open' };
g.ghApi = (route) => (/\/issues\/\d+$/.test(route) ? ticket : shot);
assert.ok(pre('gh pr ready 64').includes('shows 0 side by side'));
shot.body += '\n![side-by-side, panel open](https://github.com/user-attachments/assets/2)';
assert.strictEqual(pre('gh pr merge 64'), '');
ticket.body += '\n- [ ] Looks like https://github.com/o/r/raw/abc1234/q.png at 844x390, open';
assert.ok(pre('gh pr merge 64').includes('shows 1 side by side'), 'each picture needs its own');
stubPr({ body: 'Closes #1, closes #2\n' + ok + ok.replace('## sheepstack\n', ''), draft: false });
assert.ok(pre('gh pr merge 64').includes('shows 1 side by side'), 'one comment linked twice counts once');
stubPr({ body: 'Closes #1\n' + ok, draft: false });
shot.body = '![after](https://github.com/user-attachments/assets/1)\nno-evidence: server only. The guard takes `no-side-by-side: <why>`.';
assert.ok(pre('gh pr merge 64').includes('shows 0 side by side'), 'a quoted reason, or one for another ticket');
shot.body = '![after](https://github.com/user-attachments/assets/1)\nno-side-by-side: the picture host is down\nno-side-by-side: same';
assert.strictEqual(pre('gh pr merge 64'), '', 'a stated reason passes');
shot.body = '![after](https://github.com/user-attachments/assets/1)';
ticket.body = 'The board looks like a mess: https://github.com/o/r/issues/2';
assert.strictEqual(pre('gh pr merge 64'), '', 'prose is not a picture line');
stubPr({ body: 'Closes o/r#1\n## sheepstack\nverify: skipped: docs\n', draft: false });
ticket.body = 'Looks like https://github.com/o/r/raw/abc1234/p.png at 390x844';
assert.ok(pre('gh pr merge 64').includes('shows 0 side by side'), 'a skipped verify still owes the picture');
stubPr({ body: 'Closes #404\n' + ok, draft: false });
g.ghApi = (route) => { if (/\/issues\/\d+$/.test(route)) throw new Error('Command failed: gh api ' + route + '\n' + why); return shot; };
let why = 'net/http: timeout';
assert.ok(pre('gh pr merge 64').includes("couldn't read ticket #404"), 'the number 404 is not the error');
why = 'gh: Not Found (HTTP 404)';
assert.strictEqual(pre('gh pr merge 64'), '', 'a ticket this session cannot see');
stubPr({ body: 'Closes #1\n' + ok, draft: false });
g.ghApi = () => shot;
assert.ok(pre('gh api graphql -F query=@' + tmp('rg-m.graphql', 'mutation { mergePullRequest(input: {}) { clientMutationId } }')).includes('gh pr ready/merge'));
g.ghPr = (repo, n) => (n === '6' ? { body: 'Closes #1\n## sheepstack\n', draft: false } : { body: 'Closes #1\n' + ok, draft: false });
assert.ok(pre('gh pr ready 5 && gh pr merge 6 --squash').includes('one issue or PR write'), 'one PR write per call');
assert.ok(pre('gh pr edit 5 --body "a" && gh pr edit 6 --body "b"').includes('one issue or PR write'));
assert.deepStrictEqual(g.target('gh pr merge 6 -R "other/repo" --squash'), { repo: 'other/repo', n: '6' });
assert.ok(pre("gh api graphql -f query='mutation { mergePullRequest(input: {pullRequestId: \"PR_6\"}) { clientMutationId } }'").includes('gh pr ready/merge'));
g.ghPr = (repo, n) => (n === '6' ? { body: 'Closes #1\n' + ok, draft: false } : { body: 'Closes #1\n' + ok, draft: false });
assert.ok(pre('gh pr ready 5 && gh pr edit 6 --body "Closes #1"').includes('one issue or PR write'));
assert.strictEqual(pre("gh api repos/o/r/pulls/5/comments/1/replies -f body='x' && gh api -X POST repos/o/r/pulls/5/ccr/comments/1/resolve"), '', 'review replies are not PR writes');
stubPr({ body: 'Closes #1\n' + ok, draft: false });
assert.strictEqual(pre('gh api -X PATCH repos/o/r/pulls/5 --input ' + tmp('rg-title.json', JSON.stringify({ title: 'New' }))), '', 'title-only payload');

// Opening: ready needs the lines, a draft doesn't; quoted mentions aren't commands.
assert.ok(pre('gh pr create --title t --body "Closes #1"').includes('open it as a draft'));
assert.ok(pre('gh pr create -b "Closes #1" --title t'));
assert.strictEqual(pre('gh pr create --draft --title t --body "Closes #1"'), '');
assert.strictEqual(pre('gh pr create --title t --body "## sheepstack\nverify: https://github.com/o/r/pull/1#issuecomment-9" --base main'), '');
assert.ok(pre("gh api repos/o/r/pulls -f title='t' -f head=b -f base=main -f body='x'"));
assert.strictEqual(pre("gh api repos/o/r/pulls -f title='t' -f head=b -f base=main -F draft=true -f body='x'"), '');
assert.strictEqual(pre('gh pr create -F ' + tmp('rg-body.md', 'Closes #1\n' + ok) + ' --title t'), '');
assert.ok(pre('gh api repos/o/r/pulls --input ' + tmp('rg-pr.json', JSON.stringify({ title: 't', body: 'Closes #1' }))));
assert.strictEqual(pre('gh api repos/o/r/pulls --input ' + tmp('rg-pr2.json', JSON.stringify({ title: 't', body: 'x', draft: true }))), '');
assert.ok(pre('gh pr create --title t --body-file /no/such/file.md').includes('absolute path'));
assert.strictEqual(pre('gh pr create --draft --title docs --body "Document gh pr ready <n>"'), '');
assert.strictEqual(pre("gh pr create --draft --title docs --body-file - <<'EOF'\nrun gh pr merge 5 later\nEOF"), '');

// Editing: a ready PR keeps its lines; a draft may lose them; the PR must be named.
stubPr({ body: 'Closes #1\n' + ok, draft: false });
assert.ok(pre('gh pr edit 5 --body "Closes #1"').includes('--undo'));
assert.ok(pre('gh pr edit https://github.com/o/r/pull/5 -b "Closes #1"').includes('--undo'));
assert.ok(pre("gh api -X PATCH repos/o/r/pulls/5 -f 'body=Closes #1'").includes('--undo'), 'quoted field');
assert.ok(pre('gh api -X PATCH repos/o/r/pulls/5 --input ' + tmp('rg-patch.json', JSON.stringify({ body: 'Closes #1' }))).includes('--undo'));
assert.ok(pre('gh api -X PATCH repos/o/r/pulls/5 -F body=@' + tmp('rg-body.md', 'Closes #1')).includes('--undo'), 'body file field');
stubPr({ body: 'Closes #1\n', draft: false });
// In gh api, -F is a typed field, not --body-file: closing or retitling a ready PR leaves its body alone.
for (const f of ['-F state=closed', '-F title=New', '-f state=closed']) assert.strictEqual(pre(`gh api -X PATCH repos/o/r/pulls/5 ${f}`), '', f);
stubPr({ body: 'x', draft: true });
assert.strictEqual(pre('gh pr edit 5 --body "Closes #1"'), '');
assert.ok(pre('gh pr edit --body "Closes #1"').includes('name the PR number'));
assert.ok(pre('gh pr edit my-branch -b "x"').includes('name the PR number'));

// GitHub MCP PR tools get the same checks.
const mcp = (tool, args, session_id = 'none') => {
  let out = '';
  const write = process.stdout.write;
  process.stdout.write = (s) => ((out += s), true);
  try { g.main(JSON.stringify({ hook_event_name: 'PreToolUse', session_id, cwd: os.tmpdir(), tool_name: 'mcp__github__' + tool, tool_input: args })); }
  finally { process.stdout.write = write; }
  return out && JSON.parse(out).hookSpecificOutput.permissionDecisionReason;
};
const pr5 = { owner: 'o', repo: 'r', pullNumber: 5 };
stubPr({ body: 'Closes #1\n## sheepstack\n', draft: false });
assert.ok(mcp('merge_pull_request', pr5).includes('0 verify line'));
assert.ok(mcp('merge_pull_request', { owner: 'o', repo: 'r' }).includes('name the PR number'));
assert.ok(mcp('create_pull_request', { title: 't', body: 'Closes #1' }).includes('open it as a draft'));
assert.strictEqual(mcp('create_pull_request', { title: 't', body: 'Closes #1', draft: true }), '');
assert.ok(mcp('update_pull_request', { ...pr5, body: 'Closes #1' }).includes('--undo'), 'ready PR body edit');
assert.strictEqual(mcp('update_pull_request', { ...pr5, title: 'x' }), '', 'title only');
assert.strictEqual(mcp('update_pull_request', { ...pr5, body: 'Closes #1', draft: true }), '', 'back to draft with an edit');
assert.strictEqual(mcp('get_pull_request', pr5), '', 'read tools pass');
stubPr({ body: 'Closes #1\n## sheepstack\n', draft: true });
assert.strictEqual(mcp('update_pull_request', { ...pr5, body: 'Closes #1' }), '', 'draft body edit');
assert.ok(mcp('update_pull_request', { ...pr5, draft: false }).includes('0 verify line'), 'mark ready');
stubPr({ body: 'Closes #1\n' + ok, draft: true });
assert.strictEqual(mcp('update_pull_request', { ...pr5, draft: false }), '');
assert.strictEqual(mcp('merge_pull_request', pr5), '');
assert.ok(mcp('update_pull_request', { ...pr5, body: 'Skills used: verify' }, 'mcp-' + process.pid).includes('never invoked'));
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'claude-hooks.json'), 'utf8')).hooks;
assert.strictEqual(cfg.PreToolUse[0].matcher, 'Skill');
const matcher = new RegExp('^(?:' + cfg.PreToolUse[1].matcher + ')$');
for (const t of ['create_pull_request', 'update_pull_request', 'merge_pull_request', 'issue_write']) assert.ok(matcher.test('mcp__github__' + t), t);
assert.ok(!matcher.test('mcp__github__get_pull_request') && !matcher.test('mcp__github__issue_read'));
const shared = JSON.parse(fs.readFileSync(path.join(__dirname, 'hooks.json'), 'utf8')).hooks;
assert.deepStrictEqual([...cfg.PostToolUse, ...shared.PostToolUse].map((h) => h.matcher).sort(), ['Read', 'Skill'], 'the skill log hears Skill calls and SKILL.md reads');

// Skills used: only skills this session invoked, unless the line is unchanged.
const sid = 'selftest-' + process.pid;
assert.ok(pre('gh pr edit 5 --body "Skills used: verify"', sid).includes('never invoked'));
stubPr({ body: 'Skills used: verify', draft: true });
assert.strictEqual(pre('gh pr edit 5 --body "Skills used: verify"', sid), '', 'unchanged line');
g.main(JSON.stringify({ hook_event_name: 'PostToolUse', tool_name: 'Skill', session_id: sid, tool_input: { skill: 'sheepstack:verify' } }));
g.main(JSON.stringify({ hook_event_name: 'UserPromptSubmit', session_id: sid, prompt: '/sheepstack:review #12' }));
assert.ok(g.invoked(sid).has('verify') && g.invoked(sid).has('review'));
assert.strictEqual(pre('gh pr create --draft --body "Skills used: verify, review"', sid), '');
process.env.PLUGIN_DATA = 'x';
assert.strictEqual(pre('gh pr create --draft --body "Skills used: ship-pr"', sid), '', 'Codex skips the claim check');
delete process.env.PLUGIN_DATA;
fs.unlinkSync(g.logFile(sid));
// Issues: a written "Planned with:" line needs its skills, and Model and Check lines beside it.
const isid = 'issue-' + process.pid;
const post = (tool_name, tool_input) => g.main(JSON.stringify({ hook_event_name: 'PostToolUse', tool_name, session_id: isid, tool_input }));
const planned = (skills) => `Goal: x\n- Planned with: ${skills}\n**Model:** T1 · opus\nCheck: run verify`;
const create = (skills) => `gh issue create --title t --body "${planned(skills)}"`;
const stubIssue = (issue) => { g.ghIssue = () => issue; };
assert.ok(pre(create('review'), isid).includes('"Planned with:" names review'));
assert.ok(pre('gh api repos/o/r/issues -f title=t -F body=@' + tmp('rg-i1.md', planned('deep-plan; skipped: ui-design: no UI')), isid).includes('names deep-plan'));
post('Skill', { skill: 'sheepstack:review' });
post('Skill', { skill: 'deep-plan' });
assert.strictEqual(pre(create('review'), isid), '');
assert.strictEqual(pre('gh api repos/o/r/issues -f title=t -F body=@' + tmp('rg-i1.md', planned('deep-plan; skipped: ui-design: no UI')), isid), '');
// read: needs the SKILL.md read with the Read tool, from that plugin's folder.
const readClaim = create('review; read: pstack:blast-radius');
assert.ok(pre(readClaim, isid).includes('pstack:blast-radius'), 'not read yet');
post('Read', { file_path: '/home/u/sheepstack/skills/blast-radius/SKILL.md' });
post('Read', { file_path: 'C:\\c\\pstack\\1\\skills\\blast-radius\\notes.md' });
assert.ok(pre(readClaim, isid).includes('pstack:blast-radius'), "another plugin's skill or another file isn't proof");
post('Read', { file_path: 'C:\\c\\pstack\\1\\skills\\blast-radius\\SKILL.md' });
assert.strictEqual(pre(readClaim, isid), '');
post('Read', { file_path: '/home/u/sheepstack/skills/verify/SKILL.md' });
assert.ok(pre(create('verify'), isid).includes('names verify'), 'reading a sheepstack skill is not invoking it');
assert.ok(pre(create('review; read: sheepstack:verify'), isid).includes('names verify'), 'not under read: either');
assert.ok(pre(create('review; read: cache:blast-radius'), isid).includes('cache:blast-radius'), 'the plugin is the folder above the skills');
assert.ok(pre('gh pr create --draft --body "Skills used: review; read: egm:egm-review"', isid).includes('egm:egm-review'), 'PRs share the claim check');
assert.ok(pre(create('review, egm:egm-review-loop'), isid).includes('egm:egm-review-loop'), 'a pack skill up front needs proof too');
assert.strictEqual(pre(create('review, pstack:blast-radius'), isid), '', 'and passes with it');
post('Read', { file_path: '/tmp/scratch/egm/skills/egm-resolve/SKILL.md' });
assert.strictEqual(pre(create('review; read: egm:egm-resolve'), isid), '', "budget's GitHub fallback, saved as <plugin>/skills/<skill>/SKILL.md");
g.main(JSON.stringify({ hook_event_name: 'UserPromptSubmit', session_id: isid, prompt: '/egm:egm-draft plan.md' }));
assert.strictEqual(pre(create('review; read: egm:egm-draft'), isid), '', 'the owner typed it');
// An edit that leaves the line unchanged passes; a changed one is checked.
stubIssue({ body: planned('verify') });
assert.strictEqual(pre(`gh issue edit 5 --body "${planned('verify')}\nmore"`, isid), '', 'unchanged line');
assert.ok(pre(`gh api -X PATCH repos/o/r/issues/5 -f 'body=${planned('verify, ship-pr')}'`, isid).includes('names ship-pr,'), 'only the new skill is checked');
assert.ok(pre(`gh issue edit 5 \\\n  --body "${planned('verify, ship-pr')}"`, isid).includes('names ship-pr,'), 'line continuation');
assert.strictEqual(pre(`gh issue edit 5 --body "${planned('verify, review')}"`, isid), '', 'adding an invoked skill to an earlier session\'s line');
// A flag after an inline body isn't part of the line.
assert.strictEqual(pre('gh issue create --title t --body "Goal: x\nCheck: y\nModel: T1\nPlanned with: deep-plan" --label area:ship-pr', isid), '');

// A planned ticket needs Model and Check lines, in any common Markdown form: inline, body file, --input file, MCP.
assert.ok(pre('gh issue create --title t --body "Planned with: review\nModel: T1"', isid).includes('no "Check:" line'));
assert.ok(pre("gh issue create --title t --body $'Planned with: ship-pr\\nModel: T1\\nCheck: y'", isid).includes('names ship-pr'), "$'…' quoting");
assert.strictEqual(pre('gh issue create --title t --body "Planned with: review\n**Model**: T1\n* Check:\n  - run verify"', isid), '');
assert.ok(pre('gh issue create -t t -F ' + tmp('rg-i2.md', 'Goal: x\nPlanned with: review\n'), isid).includes('no "Model:", "Check:" line'));
assert.strictEqual(pre('gh issue create -t t -F ' + tmp('rg-i3.md', planned('review')), isid), '');
assert.ok(pre('gh api repos/o/r/issues --input ' + tmp('rg-i5.json', JSON.stringify({ title: 't', body: 'Planned with: review' })), isid).includes('no "Model:"'));
assert.ok(pre("gh api repos/o/r/issues --input - <<'EOF'\n{\"title\":\"t\",\"body\":\"Planned with: review\"}\nEOF", isid).includes('no "Model:"'), 'JSON on stdin is read too');
assert.strictEqual(pre(`echo '${JSON.stringify({ title: 't', body: planned('review') })}' | gh api repos/o/r/issues --input -`, isid), '');
assert.ok(pre(`gh issue edit $n --body "${planned('ship-pr')}"`, isid).includes('name one issue number'), 'a loop variable');
assert.ok(pre(`gh issue edit 1 2 --body "${planned('ship-pr')}"`, isid).includes('name one issue number'));
g.ghIssue = () => { throw new Error('not read'); };
assert.strictEqual(pre(`gh issue edit $n --body "${planned('review')}"`, isid), '', 'proven claims need no old body');
stubIssue({ body: 'x' });
assert.strictEqual(pre(`gh issue edit https://github.com/o/r/issues/5 --milestone 3 --body "${planned('review')}"`, isid), '', 'URL; --milestone 3 is no number');
assert.ok(pre(`gh issue create -t a --body "${planned('review')}" && gh issue create -t b --body "x"`, isid).includes('one issue or PR write'));
assert.ok(pre(`gh issue edit 5 --body "${planned('review')}" && gh pr ready 7`, isid).includes('one issue or PR write'));
// GraphQL issue writes count as new, with escaped newlines read as lines.
assert.ok(pre(`gh api graphql -f query='mutation { createIssue(input: {repositoryId: "R", title: "t", body: "Goal: x\\nPlanned with: ship-pr\\nModel: T1\\nCheck: y"}) { issue { id } } }'`, isid).includes('gh issue edit <n> keeps'));
assert.strictEqual(pre(`gh api graphql -f query='mutation { updateIssue(input: {id: "I", body: "Goal: x\\nPlanned with: review\\nModel: T1\\nCheck: y"}) { issue { id } } }'`, isid), '');
assert.strictEqual(pre("gh api graphql -f query='mutation { updateIssue(input: {id: \"I\", title: \"t\"}) { issue { id } } }'", isid), '', 'no plan line');
// A body that opens with the plan line, or sits in a -f variable of any name, is still read.
assert.ok(pre(`gh api graphql -f query='mutation { createIssue(input: {repositoryId: "R", title: "t", body: "Planned with: ship-pr"}) { issue { id } } }'`, isid).includes('"Model:"'));
assert.ok(pre("gh api graphql -f query='mutation($b: String!) { createIssue(input: {repositoryId: \"R\", title: \"t\", body: $b}) { issue { id } } }' -F b=@" + tmp('rg-g1.md', 'Planned with: ship-pr'), isid).includes('"Model:"'), 'a body file that opens with the plan line');
assert.ok(pre("gh api repos/o/r/issues -f title=t -F 'body=@" + tmp('rg-i6.md', 'Planned with: ship-pr') + "'", isid).includes('"Model:"'), 'a quoted body=@ field');
assert.ok(pre(`gh api graphql -f query='mutation($b: String!) { createIssue(input: {repositoryId: "R", title: "t", body: $b}) { issue { id } } }' -f plan='Planned with: ship-pr\nModel: T1\nCheck: y'`, isid).includes('names ship-pr'));
assert.ok(pre(`gh api graphql -f query='mutation { a: createIssue(input: {repositoryId: "R", title: "a", body: "Planned with: review\\nModel: T1\\nCheck: y"}) { issue { id } } b: createIssue(input: {repositoryId: "R", title: "b", body: "Planned with: review"}) { issue { id } } }'`, isid).includes('one GraphQL issue mutation'), 'batched mutations');
stubPr({ body: 'Closes #1\n## sheepstack\n', draft: false });
assert.ok(pre("gh api graphql -f query='mutation { updateIssue(input: {id: \"I\", title: \"t\"}) { issue { id } } }' && gh pr merge 5", isid).includes('0 verify line'), 'a plain GraphQL write skips no later check');
// Labels, reads, comments, sub-issues, unreadable files and plain issues pass untouched.
g.ghIssue = () => { throw new Error('not read'); };
for (const c of ['gh issue list -l some-label', 'gh issue view 5', 'gh api -X GET repos/o/r/issues -f labels=some-label',
  'gh api repos/o/r/issues?labels=some-label', "gh api repos/o/r/issues/5/comments -f 'body=Planned with: ship-pr'",
  'gh api -X POST repos/o/r/issues/5/sub_issues -F sub_issue_id=9', 'gh issue edit 5 --add-label some-label',
  "gh api repos/o/r/issues/5/labels -f 'labels[]=some-label'", 'gh issue create -t t -F /no/such/body.md',
  'gh issue create --title t --body "plain" && gh issue create --title u --body "b"', 'grep -l "gh pr merge 5" docs/*.md'])
  assert.strictEqual(pre(c, isid), '', c);

const mcpI = (args) => mcp('issue_write', { owner: 'o', repo: 'r', ...args }, isid);
assert.ok(mcpI({ method: 'create', title: 't', body: planned('ship-pr') }).includes('names ship-pr'));
assert.strictEqual(mcpI({ method: 'create', title: 't', body: planned('review') }), '');
assert.ok(mcpI({ method: 'create', title: 't', body: 'Planned with: review' }).includes('no "Model:"'));
assert.strictEqual(mcpI({ method: 'create', title: 't', body: 'plain' }), '');
assert.ok(mcpI({ method: 'update', body: planned('ship-pr') }).includes('name one issue number'));
assert.strictEqual(mcpI({ method: 'update', issue_number: 5, title: 'x', labels: ['some-label'] }), '');
stubIssue({ body: 'x' });
assert.strictEqual(mcpI({ method: 'update', issue_number: 5, body: planned('review') }), '');

// Codex has no skill log: claims pass, the Model and Check check stays.
process.env.PLUGIN_DATA = 'x';
assert.strictEqual(pre(create('ship-pr'), isid), '');
assert.strictEqual(pre(`gh issue edit $n --body "${planned('ship-pr')}"`, isid), '', 'and read no old body');
assert.ok(pre('gh issue create --title t --body "Planned with: ship-pr"', isid).includes('no "Model:", "Check:"'));
delete process.env.PLUGIN_DATA;
fs.unlinkSync(g.logFile(isid));

// verify runs in a subagent on the tier its check lines name, merges on T3, both read live from the tier table.
const onModel = (model, over, cwd = os.tmpdir()) => {
  let out = '';
  const write = process.stdout.write;
  process.stdout.write = (s) => ((out += s), true);
  try { g.main(JSON.stringify({ hook_event_name: 'PreToolUse', session_id: 'none', cwd, model, ...over })); }
  finally { process.stdout.write = write; }
  return out && JSON.parse(out).hookSpecificOutput.permissionDecisionReason;
};
const table = fs.readFileSync(path.join(__dirname, '..', 'skills', 'dispatch', 'SKILL.md'), 'utf8');
const cell = (tier) => new RegExp('^\\s*\\| ' + tier + ' \\|.*?`(claude-[^`]+)`', 'm').exec(table)[1];
const verify = (args) => ({ tool_name: 'Skill', tool_input: { skill: 'sheepstack:verify', args } });
const helper = (args) => ({ ...verify(args), agent_id: 'a1', agent_type: 'general-purpose' });
const pick = (tier) => `PR 5, base main\n${tier} | the count drops | reads a stale count as fresh`;
const bash = (command) => ({ tool_name: 'Bash', tool_input: { command } });
delete process.env.CLAUDE_PROJECT_DIR;
stubPr({ body: 'Closes #1\n' + ok, draft: false });
for (const tier of ['T0', 'T1', 'T2']) {
  assert.ok(onModel(cell(tier), verify(pick('T2'))).includes('fresh subagents'), tier + ' lead');
  for (const c of ['gh pr merge 5 --squash', 'gh api -X PUT repos/o/r/pulls/5/merge', 'gh api -X PUT repos/o/r/pulls/5/ccr/auto_merge']) assert.ok(onModel(cell(tier), bash(c)).includes('T3 subagent'), tier + ' ' + c);
}
assert.ok(onModel(cell('T1'), { tool_name: 'mcp__github__merge_pull_request', tool_input: pr5 }).includes('T3 subagent'));
for (const tier of ['T0', 'T1', 'T3']) assert.ok(onModel(cell(tier), helper(pick('T2'))).includes('T2 checks run on'), tier + ' helper');
assert.ok(onModel(cell('T2'), { ...helper(pick('T2')), agent_type: 'fork' }).includes('not forks'), "a fork carries the lead's context");
for (const args of [undefined, '', 'PR 5', 'T2', 'use T2 | a | b']) assert.ok(onModel(cell('T2'), helper(args)).includes('found none'), 'no check line: ' + args);
for (const args of ['T2 | the count drops', 'T2 | the count drops | ', 'T0 | a | b', 'T2 | a | b\nT1 | c |', 'T2 | a\nT2 | b | c'])
  assert.ok(onModel(cell('T2'), helper(args)).includes('an incomplete line'), 'a tier with no reason: ' + args);
assert.ok(onModel(cell('T2'), helper(pick('T2') + '\n- T3 | b | c')).includes('found T2, T3'), 'one subagent per tier');
assert.strictEqual(onModel(cell('T2'), helper('- **T2** | a | b\n| T2 | c | d |')), '', 'a list or table line');
for (const [tier, step] of [['T1', helper(pick('T1'))], ['T2', helper(pick('T2'))], ['T3', helper(pick('T3'))], ['T3', bash('gh pr merge 5 --squash')]]) {
  assert.strictEqual(onModel(cell(tier), step), '');
  assert.strictEqual(onModel(cell(tier) + '-20261201', step), '', 'a dated id');
  assert.strictEqual(onModel('us.anthropic.' + cell(tier) + '-v1:0', step), '', 'a cloud provider id');
  assert.strictEqual(onModel(undefined, step), '', 'no model named');
  assert.strictEqual(onModel(cell(tier).replace(/-\d.*/, '-1'), step), '', 'another version of the family');
  assert.strictEqual(onModel('my-gateway-model', step), '', 'a model the table cannot place');
}
assert.strictEqual(onModel(cell('T1'), bash('gh pr ready 5')), '', 'the lead may hand off');
for (const skill of ['sheepstack:review', 'verify-app']) assert.strictEqual(onModel(cell('T1'), { tool_name: 'Skill', tool_input: { skill } }), '', skill);
const proj = fs.mkdtempSync(path.join(os.tmpdir(), 'sg-'));
fs.writeFileSync(path.join(proj, 'AGENTS.md'), '| T2 | `x` | `claude-zed-9` · low |\n');
assert.ok(onModel(cell('T2'), helper(pick('T2')), proj).includes('model "zed"'), "the project's table wins");
assert.strictEqual(onModel('claude-zed-9', helper(pick('T2')), proj), '');
fs.rmSync(proj, { recursive: true });
process.env.PLUGIN_DATA = 'x';
assert.strictEqual(onModel(cell('T1'), verify()), '', 'Codex');
delete process.env.PLUGIN_DATA;
// The off switch stops every refusal and keeps the skill log.
process.env.SHEEPSTACK_GUARD = 'off';
stubPr({ body: 'no verify line', draft: false });
for (const step of [verify(), bash('gh pr merge 5 --squash'), bash('gh pr ready 5')]) assert.strictEqual(onModel(cell('T1'), step), '', 'off');
g.main(JSON.stringify({ hook_event_name: 'PostToolUse', session_id: 'off-1', tool_name: 'Skill', tool_input: { skill: 'sheepstack:review' } }));
assert.ok(g.invoked('off-1').has('review'));
fs.unlinkSync(g.logFile('off-1'));
delete process.env.SHEEPSTACK_GUARD;
assert.ok(onModel(cell('T1'), bash('gh pr ready 5')), 'on again');
console.log('test_ship_guard: ok');
