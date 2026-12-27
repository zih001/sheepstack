// Checks verify evidence via the API: a cloud session can't load the signed-in page. Usage: node evidence.js <PR url>
const { execFileSync } = require('child_process');

const IMG = /!\[[^\]]*\]\(\s*<?([^\s)>]+)|<img\b[^>]*?\bsrc=["']?([^"'\s>]+)/gi;
const COMMENT = /^https:\/\/github\.com\/([^/\s]+\/[^/\s]+)\/(?:pull|issues)\/\d+#issuecomment-(\d+)\b/;
const RAW = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/raw\/([^/]+)\/([^?#]+)/;
// The ticket's line for an approved picture (`ticket` step 2), and the alt text of the shot beside it.
const PICTURE = /^[ \t]*(?:[-*][ \t]+)?(?:\[[ x]\][ \t]*)?\**Looks like\b.*https:\/\//mi;
const BESIDE = /!\[[^\]]*side-by-side[^\]]*\]\(/gi;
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

// Every ticket the body closes, on every keyword GitHub takes: "o/r#5" (its URL is the same one), or "#5" for the PR's own repo.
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
  let home, beside = 0, excused = false; // the PR's repo, its side-by-side shots, a no-evidence reason given
  const bad = new Map(); // problem -> the links that have it
  for (const [, link, rest] of lines) {
    if (/^skipped:/i.test(link)) continue;
    const c = COMMENT.exec(link);
    if (!c) { out.push(`verify: ${link} isn't a link to a PR comment, so its evidence can't be checked.`); continue; }
    let text;
    try { text = api(`repos/${c[1]}/issues/comments/${c[2]}`, '{body}').body; }
    catch (e) { out.push(`couldn't read ${link} (${String(e.message).split('\n')[0]}).`); continue; }
    const shown = (text || '').replace(/^ {0,3}(```|~~~)[\s\S]*?^ {0,3}\1|`[^`\n]*`/gm, ''); // code never renders an image
    home = c[1];
    beside += (shown.match(BESIDE) || []).length;
    excused = excused || reason.test(text) || reason.test(rest);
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
  if (home && !excused) {
    const pictured = tickets(body).filter((t) => {
      const [repo, n] = t.split('#');
      try { return PICTURE.test(api(`repos/${repo || home}/issues/${n}`, '{body}').body || ''); }
      catch (e) { if (!/40[34]/.test(e.message)) out.push(`couldn't read ticket ${t} (${String(e.message).split('\n')[0]}).`); return false; }
    });
    if (beside < pictured.length) out.push(`${pictured.join(', ')} must look like an approved picture, and the verify comment shows ${beside} of ${pictured.length} side by side. ` +
      'Add the built screen beside the picture as "![side-by-side](...)" (verify step 3), or a "no-evidence: <why>" line.');
  }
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
