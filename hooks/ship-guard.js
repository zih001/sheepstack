// sheepstack ship guard. Logs the skills a Claude Code session invokes (Skill tool
// calls and /plugin:skill prompts) and the SKILL.md files it reads, then, before a
// Bash call, refuses a PR that is or goes ready without its verify lines or their evidence, a "no-test:"
// line without its "no-test review:" link, a "Skills used:" or "Planned with:" line
// naming a skill this session never ran, and a "Planned with:" ticket without its
// Model and Check lines. It sees Bash calls
// (gh api graphql included) and GitHub MCP PR and issue tools; the web UI passes unchecked.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { evidenceGap } = require('../skills/verify/evidence.js');

// shortcut: one tiny file per session, never pruned; prune here if it ever matters.
const LOG_DIR = path.join(process.env.CLAUDE_PLUGIN_DATA || os.tmpdir(), 'sheepstack-skill-log');
const logFile = (sid) => path.join(LOG_DIR, String(sid || 'none').replace(/[^\w-]/g, '_'));
// A line start, or the start of an inline body (--body "…", -b '…', body=…), so a
// quoted mention in prose doesn't count.
const START = String.raw`(?:^|(?:--body|-b|body=)[ \t=]*\$?["']?)`;
const base = (name) => String(name).replace(/^\//, '').split(':').pop();
// Lines that start (after START, then a bullet or "**") with `label:` or `**label**:`; group 1 is the rest.
const lineRe = (label) => new RegExp(START + String.raw`[ \t]*(?:[-*+] )?(?:\*\*)?[ \t]*` + label + String.raw`(?:\*\*)?:(?:\*\*)?([^\n]*)`, 'gim');

// The session log: one line per invoked skill (its base name), and `read <path>` per SKILL.md read.
function log(sid, line) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
  fs.appendFileSync(logFile(sid), line + '\n');
}

const logged = (sid) => { try { return fs.readFileSync(logFile(sid), 'utf8').split('\n').filter(Boolean); } catch { return []; } };
// Reading a skill never counts as invoking it.
const invoked = (sid) => new Set(logged(sid).filter((l) => !l.startsWith('read ')).map(base));
const reads = (sid) => logged(sid).filter((l) => l.startsWith('read ')).map((l) => l.slice(5));

function knownSkills(cwd) {
  const names = new Set();
  for (const dir of [path.join(__dirname, '..', 'skills'), path.join(cwd || '.', '.claude', 'skills')]) {
    try { for (const d of fs.readdirSync(dir)) names.add(d); } catch {}
  }
  return names;
}

// The skills each `label:` line (or an inline body that starts with one) claims, so prose that
// mentions the line doesn't hide it: sheepstack and ponytail skills by base name (proof: invoked),
// pack skills as plugin:skill (proof: read or typed). Claims sit before the first ';' or in a
// '; read:' part; other parts are free text. null with no line.
function claimed(text, known, label = 'Skills used') {
  const lines = [...(text || '').matchAll(lineRe(label))];
  if (!lines.length) return null;
  const out = new Set();
  const add = (t) => {
    if (!/^(sheepstack|ponytail):/i.test(t) && t.includes(':')) return out.add(t);
    const b = base(t);
    if (known.has(b) || /^ponytail(-[a-z]+)?$/.test(b)) out.add(b);
  };
  for (const m of lines) {
    const [first, ...rest] = m[1].split(/["'](?=\s|$)/)[0].split(';'); // cut at a quote that closes an inline body
    (first.split(/\bskipped:/i)[0].match(/[a-z][a-z0-9-]*(?::[a-z0-9-]+)?/gi) || []).forEach(add);
    for (const p of rest) { const r = /^\s*read:(.*)/i.exec(p); ((r && r[1].match(/[a-z][a-z0-9-]*:[a-z0-9-]+/gi)) || []).forEach(add); }
  }
  return out;
}

// The Model and Check lines a planned ticket lacks; null when none.
function lineGap(body) {
  const missing = ['Model', 'Check'].filter((l) => !lineRe(l).test(body || ''));
  return missing.length ? 'a ticket with a "Planned with:" line also needs "Model:" and "Check:" lines; ' +
    `it has no ${missing.map((l) => `"${l}:"`).join(', ')} line. Add them (ticket step 2).` : null;
}

// A refusal reason when the body has fewer verify lines than tickets, or a no-test line without its review link, else null.
function verifyGap(body) {
  const sec = new RegExp(START + String.raw`## sheepstack[ \t]*$([\s\S]*?)(?=^## |(?![\s\S]))`, 'm').exec(body || '');
  const lines = sec ? (sec[1].match(/^[ \t]*verify:[ \t]*(https:\/\/\S|skipped:[ \t]*\S)/gmi) || []).length : 0;
  // Every keyword GitHub closes on, one ticket per repo and number ("o/r#5" and its URL are the same).
  const refs = (body || '').match(/\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+(?:\S*#\d+|https:\/\/github\.com\/\S+\/issues\/\d+)/gi) || [];
  const key = (s) => { const u = /github\.com\/([^/\s]+\/[^/\s]+)\/issues\/(\d+)$/.exec(s); return u ? `${u[1]}#${u[2]}` : s.replace(/^\S+\s+/, ''); };
  const tickets = Math.max(1, new Set(refs.map((s) => key(s).toLowerCase())).size);
  if (lines < tickets) return `the PR body's "## sheepstack" section has ${lines} verify line(s) for ${tickets} ticket(s). ` +
    'Run sheepstack verify and add one line per ticket: "verify: <link to its PR comment>" or "verify: skipped: <reason>" (ship-pr step 5).';
  // A skipped test is judged by a reviewer who isn't the author before the PR ships. Not lineRe:
  // it must catch every line actions/fail-to-pass/fail-to-pass.sh accepts as a reason, and no more.
  const has = (re) => new RegExp(START + re, 'm').test(body || '');
  if (has(String.raw`\s*no-test:`) && !has(String.raw`[ \t]*no-test review:[ \t]*https:\/\/\S`))
    return 'the PR body has a "no-test:" line but no "no-test review: <link>" line. Have its reason judged (sheepstack review step 5c) and link the verdict.';
  return null;
}

// What blocks a PR from going ready: its verify lines, then the evidence they link.
const shipGap = (body) => verifyGap(body) || evidenceGap(body, module.exports.ghApi);

// A tier's Claude model, { id, name }: checks and merges run on it in subagents, to keep them out of the lead's context.
function tierModel(input, tier) {
  if (process.env.PLUGIN_DATA || !input.model) return null; // Codex and older Claude Code name no model
  for (const f of [path.join(process.env.CLAUDE_PROJECT_DIR || input.cwd || '.', 'AGENTS.md'), path.join(__dirname, '..', 'skills', 'dispatch', 'SKILL.md')]) {
    let row;
    try { row = new RegExp(String.raw`^\s*\|\s*${tier}\s*\|.*?\`(claude-([a-z]+)[^\`]*)\``, 'm').exec(fs.readFileSync(f, 'utf8')); } catch { continue; }
    if (row) return { id: row[1], name: row[2] };
  }
  return null;
}
const runs = (input, m) => String(input.model).includes(m.id);

function mergeGap(input) {
  const m = tierModel(input, 'T3');
  return !m || runs(input, m) ? null : `a merge runs in a T3 subagent, not here on ${input.model}. Start one fresh subagent (not a fork) with model "${m.name}" to ` +
    "run sheepstack's merge skill. Give it the PR number, the reviewed commit, the squash title and the message file.";
}

// `T2 | the check | the mistake that decided the tier`, one per line in the skill's arguments.
const PICK = /^[ \t|*-]*(T[1-3])[ \t*]*\|[ \t]*[^|\s][^|]*\|[ \t]*\w/;

function checkGap(input) {
  const models = ['T1', 'T2', 'T3'].map((t) => [t, tierModel(input, t)]).filter(([, m]) => m);
  if (!models.length) return null;
  if (!input.agent_id || input.agent_type === 'fork') return 'verify runs in fresh subagents (not forks), on a tier you pick for each check, not in your own context. ' +
    'Pick by "A tier for each check" in sheepstack\'s dispatch skill, then start one subagent per tier, with model ' + models.map(([t, m]) => `"${m.name}" for ${t}`).join(', ') + '. ' +
    'Tell each to invoke sheepstack\'s verify skill with its own `T<n> | check | mistake` lines as the arguments, and give it the PR, the base and what to drive. It edits nothing and returns only failures, unexpected differences and links.';
  const lines = String((input.tool_input || {}).args || '').match(/^[ \t|*-]*T\d[ \t*]*\|.*/gm) || [];
  const tiers = new Set(lines.map((l) => (PICK.exec(l) || [])[1] || 'an incomplete line'));
  if (tiers.size !== 1 || tiers.has('an incomplete line')) return `verify needs your check lines as its arguments, all on one tier (found ${[...tiers].join(', ') || 'none'}), each as \`T<n> | check | the mistake that decided the tier\`. ` +
    'If you were given none, stop and ask for them; don\'t pick your own.';
  const [tier] = tiers;
  const m = tierModel(input, tier);
  return !m || runs(input, m) ? null : `${tier} checks run on model "${m.name}", not on ${input.model}. Stop and say so, so they get a subagent on that model.`;
}

// Read with REST (cloud sessions refuse GraphQL).
const ghApi = (route, jq, cwd) => JSON.parse(execFileSync('gh', ['api', route, '--jq', jq],
  { cwd, encoding: 'utf8', timeout: 15000, stdio: ['ignore', 'pipe', 'pipe'] }));
// { body, draft } of a PR.
const ghPr = (repo, n, cwd) => ghApi(`repos/${repo || '{owner}/{repo}'}/pulls/${n}`, '{body, draft}', cwd);
// { body } of an issue.
const ghIssue = (repo, n, cwd) => ghApi(`repos/${repo || '{owner}/{repo}'}/issues/${n}`, '{body}', cwd);

// What a create/edit command sends: { text, draft, title, noBody }, from a body file,
// an --input JSON file, or the command itself. null when a named file can't be read.
function sent(cmd, cwd) {
  const read = (p) => fs.readFileSync(path.resolve(cwd || '.', p.replace(/^["']|["']$/g, '')), 'utf8');
  const json = /\s--input[\s=]("[^"]+"|'[^']+'|\S+)/.exec(cmd);
  if (json && json[1] !== '-') {
    try { const j = JSON.parse(read(json[1])); return { text: j.body || '', draft: j.draft === true, title: Boolean(j.title), noBody: !('body' in j) }; }
    catch { return null; }
  }
  // In gh pr/issue create/edit, -F is --body-file; in gh api, -F body=@file.
  const flag = /\bgh\s+(pr|issue)\s+(create|edit)\b/.test(cmd) ? /(?:--body-file|-F)(?:\s+|=)/ : /(?:-F|--field)\s+["']?body=@/;
  const f = new RegExp(flag.source + `("[^"]+"|'[^']+'|\\S+)`).exec(cmd);
  if (!f || f[1] === '-') return { text: cmd };
  try { return { text: read(f[1]) }; } catch { return null; }
}

function target(cmd) {
  const api = /repos\/([^/\s'"]+\/[^/\s'"]+)\/pulls\/(\d+)\/(merge|ccr\/ready_for_review|ccr\/auto_merge)\b/.exec(cmd);
  if (api) return /-X\s*DELETE/.test(cmd) ? null : { repo: api[1].includes('{') ? null : api[1], n: api[2] };
  const pr = /\bgh\s+pr\s+(merge|ready)\b([^;&|\n]*)/.exec(cmd);
  if (!pr || /--undo|--disable-auto/.test(pr[2])) return null;
  return selector(pr[2]);
}

// The repo and the numbers a `gh pr|issue <verb>` names: URLs (/pull/ or /issues/) and
// numbers, except one right after a flag that `skip` matches (--milestone 3 isn't one).
function numbers(args, kind, skip) {
  const toks = args.trim().split(/\s+/);
  const urls = [...args.matchAll(new RegExp(String.raw`github\.com/([^/\s]+/[^/\s]+)/${kind}/(\d+)`, 'g'))];
  const repo = (/(?:-R|--repo)[ =]["']?([^\s'"]+)/.exec(args) || [])[1] || (urls[0] && urls[0][1]) || null;
  return { repo, nums: [...urls.map((u) => u[2]), ...toks.filter((t, i) => /^#?\d+$/.test(t) && !skip.test(toks[i - 1] || '')).map((t) => t.replace('#', ''))] };
}

// The PR a `gh pr <verb>` names by number or URL; n is null for a branch name or none.
function selector(args, skip = /^--milestone$/) {
  const { repo, nums } = numbers(args, 'pull', skip);
  return { repo, n: nums[0] || null };
}

// The command with heredocs and multi-word quoted values blanked, so a body that mentions
// "gh pr ready 5" isn't read as one. Text after `-c` (bash -c '...') stays: it runs.
function bareOf(cmd) {
  return cmd.replace(/<<-?\s*['"]?(\w+)['"]?[\s\S]*?\n\1\b/g, '')
    .replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, (q, at, all) => (!/\s/.test(q) || /-c\s*$/.test(all.slice(0, at)) ? q
      : (/^["']\w+=/.exec(q) || [''])[0].slice(1) + '""')); // keep a quoted field's key: -f 'body=...'
}

const lookupFailed = (n, e, what = 'PR') => `couldn't read ${what} ${n} (${String(e.message).split('\n')[0]}). If it's in another repo, add -R owner/repo.`;
const unreadable = "couldn't read the body file this command names. Pass an absolute path.";

// An issue create or edit in one bare command segment, as { kind: create|edit, repo,
// nums: literal issue numbers, text: the body sent (inline bodies are read from the whole
// raw command), or null }. null for anything else: reads, -X GET, comments, labels, sub_issues.
function issueWrite(seg, cmd, cwd) {
  let w;
  const gh = /\bgh\s+issue\s+(create|edit)\b(.*)/.exec(seg);
  const api = /\bgh\s+api\b.*?\brepos\/([^/\s'"]+\/[^/\s'"]+)\/issues(?:\/(\d+|\$\{?\w+\}?))?['"]?(?=\s|$)/.exec(seg);
  if (gh) {
    w = { kind: gh[1], ...numbers(gh[2], 'issues', /^-/), body: /(?:^|\s)(?:-b|--body|-F|--body-file)[\s=]/.test(gh[2]) };
  } else if (api) {
    const x = (/(?:-X|--method)[\s=]*["']?(\w+)/.exec(seg) || [])[1];
    const method = x ? x.toUpperCase() : /\s(?:-[fF]|--(?:raw-)?field|--input)[\s=]/.test(seg) ? 'POST' : 'GET';
    // GitHub's REST accepts POST for PATCH, and gh api sends POST when given fields.
    const kind = !api[2] ? method === 'POST' && 'create' : /^(PATCH|POST)$/.test(method) && 'edit';
    if (!kind) return null;
    w = { kind, repo: api[1].includes('{') ? null : api[1], nums: /^\d+$/.test(api[2]) ? [api[2]] : [], body: /\bbody=/.test(seg) };
    if (/\s--input[\s=]+-(?=\s|$)/.test(seg)) return { ...w, text: asLines(cmd) }; // JSON on stdin, from a heredoc or a pipe
  } else return null;
  // shortcut: reads a body file from the bare segment, before the command runs; an unreadable one (a path with spaces, or after a cd) goes unchecked, and one this call rewrites is read as it was.
  const s = sent(seg, cwd);
  if (!s) return null;
  if ('noBody' in s) return { ...w, text: s.noBody ? null : s.text };
  // An inline body is read from the raw command; $'…' quoting spells its newlines \n.
  return { ...w, text: w.body ? (s.text === seg ? (/\$'/.test(cmd) ? cmd.replace(/\\n/g, '\n') : cmd) : s.text) : null };
}

// Code (GraphQL, JSON) as lines: escaped newlines become real ones, and any string or -f
// value starts a line, since any of them may be the body.
const asLines = (code) => code.replace(/\\n/g, '\n').replace(/=\\*["']?|:[ \t]*\\*["']/g, '$&\n');

const relevant = (w) => lineRe('Planned with').test(w.text || '');

// A ticket that writes a "Planned with:" line needs Model and Check lines, and its skills.
function issueCheck(input, w) {
  if (!relevant(w)) return null;
  return lineGap(w.text) || claimGap(input, 'Planned with', w.text, w.kind !== 'create' && (() => {
    if (w.nums.length !== 1) return { refuse: 'name one issue number (a literal, not a variable), so the ship guard can read its body.' };
    try { return { body: module.exports.ghIssue(w.repo, w.nums[0], input.cwd).body }; } catch (e) { return { refuse: lookupFailed(w.nums[0], e, 'issue') }; }
  }));
}

function check(input) {
  const raw = input.tool_input && input.tool_input.command;
  const cmd = Array.isArray(raw) ? raw.join(' ') : String(raw || '');
  const bare = bareOf(cmd).replace(/\\\r?\n/g, ' '); // a `\` line continuation is one command
  const cwd = input.cwd;
  // A GraphQL query is code, not prose: read it from the raw command.
  const gql = /\bgh\s+api\s+graphql\b/.test(bare) && [cmd, ...[...cmd.matchAll(/(?:=@|--input[\s=])("[^"]+"|'[^']+'|\S+)/g)]
    .map((m) => { try { return fs.readFileSync(path.resolve(cwd || '.', m[1].replace(/^["']|["']$/g, '')), 'utf8'); } catch { return ''; } })].join('\n');
  if (gql && /\b(markPullRequestReadyForReview|mergePullRequest|enablePullRequestAutoMerge)\b/.test(gql))
    return 'mark ready or merge with gh pr ready/merge <n> (or the REST route), so the ship guard can check the PR.';
  // An issue written through GraphQL counts as new: the guard can't read its old body by node id.
  const gqlIssue = gql && /\b(createIssue|updateIssue)\b/.test(gql) && issueCheck(input, { kind: 'create', nums: [], text: asLines(gql) });
  if (gqlIssue) return gqlIssue + (gqlIssue.startsWith('"') ? ' A GraphQL write counts as new; gh issue edit <n> keeps the claims already on the issue.' : '');
  if (gql && (gql.match(/\b(?:createIssue|updateIssue)\s*\(/g) || []).length > 1 && /Planned with:/i.test(gql))
    return 'run one GraphQL issue mutation per call, so the ship guard can check each body.';
  // One write per Bash call, so the checks below never miss a second one: any PR write (its own
  // route only; replies and resolves aren't writes), and issue writes with a plan line.
  const segs = bare.split(/&&|\|\||[;|&\n]/);
  const writes = segs.filter((seg) => target(seg) || /\bgh\s+pr\s+(create|edit)\b/.test(seg) ||
    (/repos\/[^\s'"]+\/pulls(?:\/\d+)?['"]?(?:\s|$)/.test(seg) && /-X\s*(PATCH|POST|PUT)|\s-[fF]\s|--(raw-)?field|--input/.test(seg)));
  const issues = segs.map((seg) => issueWrite(seg, cmd, cwd)).filter((w) => w && relevant(w));
  if (writes.length + issues.length > 1) return 'run one issue or PR write (create, edit, ready or merge) per Bash call, so the ship guard can check each.';
  if (issues.length) return issueCheck(input, issues[0]);
  const t = target(bare);
  if (t) {
    if (!t.n) return 'name the PR number, so the ship guard can read its body.';
    const merge = /\bgh\s+pr\s+merge\b|\/pulls\/\d+\/(merge|ccr\/auto_merge)\b/.test(bare);
    try { return shipGap(module.exports.ghPr(t.repo, t.n, cwd).body) || (merge && mergeGap(input)); } catch (e) { return lookupFailed(t.n, e); }
  }
  const createApi = /repos\/[^\s'"]+\/pulls['"]?(\s|$)/.test(bare) && /\btitle=|\s--input[\s=]/.test(bare);
  const create = /\bgh\s+pr\s+create\b/.test(bare) || createApi;
  const api = /repos\/([^/\s'"]+\/[^/\s'"]+)\/pulls\/(\d+)['"]?(\s|$)/.exec(bare);
  const ghEdit = /\bgh\s+pr\s+edit\b([^;&|\n]*)/.exec(bare);
  // -b/-F/--body are body flags in gh pr edit only; in gh api, -F is a typed field for any key (state=closed).
  const edit = api ? /\bbody[=@]|\s--input[\s=]/.test(bare) && { repo: api[1], n: api[2] }
    : ghEdit && /--body|\s-[bF][\s=]/.test(ghEdit[1]) && selector(ghEdit[1], /^(--milestone|-m)$/);
  if (edit && !edit.n) return 'name the PR number or URL, so the ship guard can read its body.';
  if (!create && !edit) return null;
  const s = sent(cmd, cwd);
  if (!s) return unreadable;
  if (createApi && !edit && s.title === false) return null; // an --input file with no title isn't a create
  if (edit && s.noBody) return null; // an --input payload that leaves the body alone
  let old = null;
  if (edit) { try { old = module.exports.ghPr(edit.repo, edit.n, cwd); } catch (e) { return lookupFailed(edit.n, e); } }
  // A PR that is (or opens) ready needs its verify lines; a draft doesn't yet.
  const ready = edit ? !old.draft : !(s.draft || /\s(--draft|-d)\b|\bdraft=true\b/.test(bare));
  return vet(input, s.text, ready, old, edit && edit.n);
}

// GitHub MCP server tools: create_, update_ and merge_pull_request, and issue_write. Matched by claude-hooks.json too.
const MCP = /^mcp__.+__(?:(create|update|merge)_pull_request|(issue_write))$/;

function mcpCheck(input, verb) {
  const a = input.tool_input || {};
  const repo = a.owner && a.repo ? `${a.owner}/${a.repo}` : null;
  const n = String(a.pullNumber || a.pull_number || '') || null;
  if (verb !== 'create' && !n) return 'name the PR number, so the ship guard can read its body.';
  if (verb === 'update' && !('body' in a) && a.draft !== false) return null; // leaves body and ready state alone
  if (verb === 'create') return vet(input, a.body || '', a.draft !== true, null, null);
  let old;
  try { old = module.exports.ghPr(repo, n, input.cwd); } catch (e) { return lookupFailed(n, e); }
  if (verb === 'merge') return shipGap(old.body) || mergeGap(input);
  return vet(input, 'body' in a ? a.body || '' : old.body, a.draft === true ? false : a.draft === false || !old.draft, old, n);
}

// GitHub MCP server issue tool: issue_write (method create|update).
function mcpIssue(input) {
  const a = input.tool_input || {};
  const create = a.method === 'create';
  return issueCheck(input, { kind: create ? 'create' : 'edit', repo: a.owner && a.repo ? `${a.owner}/${a.repo}` : null,
    nums: a.issue_number ? [String(a.issue_number)] : [],
    text: create || 'body' in a ? a.body || '' : null });
}

// Shared tail for create and edit: verify lines on a ready PR, then the Skills used claims.
function vet(input, text, ready, old, n) {
  const gap = ready && shipGap(text);
  if (gap) return gap + (n ? ` Or turn it back to a draft first (gh pr ready ${n} --undo).` : ' Or open it as a draft.');
  return claimGap(input, 'Skills used', text, old && (() => ({ body: old.body })));
}

// Skills a `label:` line claims that this session didn't invoke (or, after "read:", read with
// the Read tool from that plugin's folder) and the old body's line didn't already name.
// oldOf() gives { body } or { refuse }, and runs only when a claim is unproven.
function claimGap(input, label, text, oldOf) {
  // Codex sets PLUGIN_DATA and has no skill tool to log, so the claim check is Claude-only.
  if (process.env.PLUGIN_DATA) return null;
  const known = knownSkills(input.cwd);
  const c = claimed(text, known, label);
  if (!c) return null;
  const have = invoked(input.session_id);
  const paths = reads(input.session_id);
  // A pack skill is proven by its SKILL.md opened from that plugin's folder, or by the owner typing /plugin:skill.
  const proven = (s) => { const [plugin, skill] = s.split(':'); if (!skill) return have.has(s);
    const at = new RegExp(`/${plugin}/(?:[^/]+/)?skills/${skill}/SKILL\\.md$`, 'i');
    return have.has(skill) || paths.some((p) => at.test(p)); };
  let missing = [...c].filter((s) => !proven(s));
  if (missing.length && oldOf) { // the session that wrote the old line answered for its skills
    const o = oldOf();
    if (o.refuse) return o.refuse;
    const before = claimed(o.body, known, label);
    if (before) missing = missing.filter((s) => !before.has(s));
  }
  if (!missing.length) return null;
  return `"${label}:" names ${missing.join(', ')}, which this session never invoked (or, after "read:", never read). ` +
    'Invoke sheepstack and ponytail skills (they are model-invocable). For a slash-only pack skill, open its SKILL.md with the Read tool ' +
    '(a shell cat isn\'t logged) and list it as "; read: plugin:skill". Or move it after a "; " in that line, labelled as what happened ' +
    '(e.g. "; skipped: x: reason" or "; by Codex: y").';
}

function main(raw) {
  const input = JSON.parse(raw.replace(/^﻿/, '') || '{}');
  const event = input.hook_event_name;
  if (event === 'PostToolUse' && input.tool_name === 'Skill') return log(input.session_id, base((input.tool_input || {}).skill || ''));
  if (event === 'PostToolUse' && input.tool_name === 'Read') {
    const p = String((input.tool_input || {}).file_path || '').split('\\').join('/');
    return /\/skills\/[^/]+\/SKILL\.md$/.test(p) && log(input.session_id, 'read ' + p);
  }
  if (event === 'UserPromptSubmit') {
    const typed = /^\s*\/([\w-]+:[\w-]+)/.exec(input.prompt || '');
    return typed && log(input.session_id, base(typed[1]));
  }
  if (event !== 'PreToolUse') return;
  const mcp = MCP.exec(input.tool_name || '');
  const reason = input.tool_name === 'Skill' ? /^(sheepstack:)?verify$/.test((input.tool_input || {}).skill) && checkGap(input) : !mcp ? check(input) : mcp[2] ? mcpIssue(input) : mcpCheck(input, mcp[1]);
  if (reason) process.stdout.write(JSON.stringify({ hookSpecificOutput: {
    hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: 'sheepstack ship guard: ' + reason } }));
}

function run() {
  let raw = '';
  process.stdin.on('data', (c) => (raw += c)).on('end', () => main(raw));
}

if (require.main === module) run();
module.exports = { verifyGap, claimed, target, invoked, logFile, main, run, ghPr, ghIssue, ghApi, bareOf };
