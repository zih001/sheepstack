// Checks verify evidence via the API: a cloud session can't load the signed-in page. Usage: node evidence.js <PR url>
const { execFileSync } = require('child_process');

// A Markdown URL may hold one level of balanced parentheses: after(1).png. An optional title, then ")" must close it.
const IMG = /!\[[^\]]*\]\(\s*<?((?:\([^\s()>]*\)|[^\s()>])+)>?(?:\s+(?:"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\((?:\\[\s\S]|[^()\\])*\)))?\s*\)|<img\b[^>]*?\bsrc=["']?([^"'\s>]+)/gi;
const COMMENT = /^https:\/\/github\.com\/([^/\s]+\/[^/\s]+)\/(?:pull|issues)\/\d+#issuecomment-(\d+)\b/;
const RAW = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/raw\/([^/]+)\/([^?#]+)/;
// The ticket's line for an approved picture (`ticket` step 2), and the shot beside it, or why there is none.
const PICTURE = /^[ \t]*(?:[-*][ \t]+)?(?:\[[ x]\][ \t]*)?\**Looks like\b.*https:\/\//gmi;
const BESIDE = /!\[[^\]]*side-by-side[^\]]*\]\(|\bno-side-by-side:[ \t]*[^\s)]/gi;
const count = (re, s) => (String(s).match(re) || []).length;
const reason = /\bno-evidence:[ \t]*[^\s)]/i;

// What's wrong with one image link, or null; dir(repo, sha, folder) lists file names.
function badLink(url, dir) {
  if (/^https:\/\/github\.com\/user-attachments\//.test(url)) return null; // gh --attach upload
  if (/^https:\/\/raw\.githubusercontent\.com\//.test(url))
    return 'raw.githubusercontent.com needs a token on a private repo, so the owner sees a broken image. Link https://github.com/<owner>/<repo>/raw/<sha>/<path> instead.';
  const m = RAW.exec(url);
  if (!m) return 'not an --attach upload or https://github.com/<owner>/<repo>/raw/<sha>/<path>, so nothing shows it renders for the owner.';
  if (!/^[0-9a-f]{7,40}$/.test(m[2])) return 'pin it to a commit sha; a branch link breaks once the files are removed.';
  const at = m[3].lastIndexOf('/'); // the folder stays URL-encoded for the route; listed names are plain
  const names = dir(m[1], m[2], at < 0 ? '' : m[3].slice(0, at));
  return names.includes(decodeURIComponent(m[3].slice(at + 1))) ? null : `not in ${m[1]} at ${m[2]}.`;
}

// Tickets the body closes, by any keyword GitHub takes: "o/r#5" (or its URL), or "#5" for the PR's own repo.
function tickets(body) {
  const refs = (body || '').match(/\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+(?:\S*#\d+|https:\/\/github\.com\/\S+\/issues\/\d+)/gi) || [];
  const key = (s) => { const u = /github\.com\/([^/\s]+\/[^/\s]+)\/issues\/(\d+)$/.exec(s); return u ? `${u[1]}#${u[2]}` : s.replace(/^\S+\s+/, ''); };
  return [...new Set(refs.map((s) => key(s).toLowerCase()))];
}

// One reason listing the evidence problems behind the body's verify lines, or null; api(route, jq) returns JSON.
function evidenceGap(body, api) {
  // Also a heading right after an inline body's opening quote (gh pr edit --body "## sheepstack...).
  const sec = /(?:^|(?:--body|-b|body=)[ \t=]*\$?["']?)## sheepstack[ \t]*$([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(body || '');
  const lines = sec ? [...sec[1].matchAll(/^[ \t]*verify:[ \t]*(\S+)(.*)$/gmi)] : [];
  const listed = new Map();
  const dir = (repo, sha, folder) => {
    const key = `${repo}@${sha}:${folder}`;
    if (!listed.has(key)) {
      // One call per folder: a 404 (no such folder at that commit) lists nothing.
      try { listed.set(key, api(`repos/${repo}/contents${folder && '/' + folder}?ref=${sha}`, '[.[].name]')); }
      catch (e) { if (!/404/.test(e.message)) throw e; listed.set(key, []); }
    }
    return listed.get(key);
  };
  const out = [];
  let home, beside = 0; // the PR's repo, its side-by-side shots or reasons
  const read = new Set(); // comments counted: a batch may link one comment from every verify line
  const bad = new Map(); // problem -> the links that have it
  for (const [, link, rest] of lines) {
    beside += count(BESIDE, rest);
    if (/^skipped:/i.test(link)) continue;
    const c = COMMENT.exec(link);
    if (!c) { out.push(`verify: ${link} isn't a link to a PR comment, so its evidence can't be checked.`); continue; }
    let text;
    try { text = api(`repos/${c[1]}/issues/comments/${c[2]}`, '{body}').body; }
    catch (e) { out.push(`couldn't read ${link} (${String(e.message).split('\n')[0]}).`); continue; }
    const shown = (text || '').replace(/^ {0,3}(```|~~~)[\s\S]*?^ {0,3}\1|`[^`\n]*`/gm, ''); // code never renders an image
    home = c[1];
    if (!read.has(c[2])) beside += count(BESIDE, shown);
    read.add(c[2]);
    const urls = [...new Set([...shown.matchAll(IMG)].map((m) => m[1] || m[2]))];
    if (!urls.length) {
      if (!reason.test(text) && !reason.test(rest)) out.push(`${link} has no inline images. A change a user sees needs its shots in that comment ` +
        '(verify step 3); until then the result is inconclusive. With nothing to show, or no Evidence route, add a "no-evidence: <why>" line to the comment.');
      continue;
    }
    for (const u of urls) {
      let p;
      try { p = badLink(u, dir); } catch (e) { p = `couldn't check it (${String(e.message).split('\n')[0]}).`; }
      if (p) bad.set(p, [...(bad.get(p) || []), u]);
    }
  }
  let pictures = 0;
  for (const t of tickets(body)) {
    const [repo, n] = t.split('#');
    if (!repo && !home) continue; // shortcut: "#5" with only skipped lines passes, take the PR's repo as an argument if misused
    try { pictures += count(PICTURE, api(`repos/${repo || home}/issues/${n}`, '{body}').body); }
    catch (e) { if (!/HTTP 40[34]/.test(e.message)) out.push(`couldn't read ticket ${t} (${String(e.message).split('\n')[0]}).`); }
  }
  if (beside < pictures) out.push(`the tickets have ${pictures} "Looks like" line(s), and the verify comment shows ${beside} side by side. ` +
    'Add the built screen beside each approved picture as "![side-by-side](...)" (verify step 3), or a "no-side-by-side: <why>" line for it.');
  for (const [p, us] of bad) out.push(`${us.slice(0, 2).join(', ')}${us.length > 2 ? ` and ${us.length - 2} more` : ''}: ${p}`);
  if (!out.length) return null;
  return 'verify evidence: ' + out.slice(0, 5).join(' ') + (out.length > 5 ? ` And ${out.length - 5} more.` : '');
}

// gh api, read with REST (cloud sessions refuse GraphQL).
const ghApi = (route, jq) => JSON.parse(execFileSync('gh', ['api', route, '--jq', jq],
  { encoding: 'utf8', timeout: 15000, stdio: ['ignore', 'pipe', 'pipe'] }) || 'null');

if (require.main === module) {
  const pr = /github\.com\/([^/\s]+\/[^/\s]+)\/pull\/(\d+)/.exec(process.argv[2] || '');
  if (!pr) { console.error('usage: node evidence.js https://github.com/<owner>/<repo>/pull/<n>'); process.exit(2); }
  const gap = evidenceGap(ghApi(`repos/${pr[1]}/pulls/${pr[2]}`, '{body}').body, ghApi);
  console.log(gap || 'evidence: ok');
  process.exit(gap ? 1 : 0);
}
module.exports = { evidenceGap, tickets };
