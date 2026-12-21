// Checks a PR's verify evidence without loading the page: each "verify:" comment has inline
// images (or a "no-evidence: <why>" line), and each image is a link GitHub serves to the repo's
// signed-in viewers whose file exists at its commit. The ship guard runs it before a PR goes ready.
// Usage: node evidence.js <PR url>   (prints the problems and exits 1, or prints "evidence: ok")
const { execFileSync } = require('child_process');

const IMG = /!\[[^\]]*\]\(\s*<?([^\s)>]+)|<img\b[^>]*?\bsrc=["']?([^"'\s>]+)/gi;
const COMMENT = /^https:\/\/github\.com\/([^/\s]+\/[^/\s]+)\/(?:pull|issues)\/\d+#issuecomment-(\d+)\b/;
const RAW = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/raw\/([^/]+)\/([^?#]+)/;
const reason = /\bno-evidence:[ \t]*[^\s)]/i;

// What's wrong with one image link (the link itself is named by the caller), or null. dir(repo, sha, folder) lists that folder's file names.
function badLink(url, dir) {
  if (/^https:\/\/github\.com\/user-attachments\//.test(url)) return null; // gh --attach upload
  if (/^https:\/\/raw\.githubusercontent\.com\//.test(url))
    return 'raw.githubusercontent.com needs a token on a private repo, so the owner sees a broken image. Link https://github.com/<owner>/<repo>/raw/<sha>/<path> instead.';
  const m = RAW.exec(url);
  if (!m) return 'not an --attach upload or https://github.com/<owner>/<repo>/raw/<sha>/<path>, so nothing shows it renders for the owner.';
  if (!/^[0-9a-f]{7,40}$/.test(m[2])) return 'pin it to a commit sha; a branch link breaks once the files are removed.';
  const at = m[3].lastIndexOf('/'); // the folder stays URL-encoded for the route; listed names are plain
  const names = dir(m[1], m[2], m[3].slice(0, at));
  return names.includes(decodeURIComponent(m[3].slice(at + 1))) ? null : `not in ${m[1]} at ${m[2]}.`;
}

// Problems with the evidence behind each "verify: <comment link>" line of the body's
// "## sheepstack" section, joined into one reason, or null. api(route, jq) returns parsed JSON.
function evidenceGap(body, api) {
  const sec = /^## sheepstack[ \t]*$([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(body || '');
  const lines = sec ? [...sec[1].matchAll(/^[ \t]*verify:[ \t]*(\S+)(.*)$/gmi)] : [];
  const listed = new Map();
  const dir = (repo, sha, folder) => {
    const key = `${repo}@${sha}:${folder}`;
    if (!listed.has(key)) {
      // One call per folder: a 404 (no such folder at that commit) lists nothing.
      try { listed.set(key, api(`repos/${repo}/contents/${folder}?ref=${sha}`, '[.[].name]')); }
      catch (e) { if (!/404/.test(e.message)) throw e; listed.set(key, []); }
    }
    return listed.get(key);
  };
  const out = [];
  const bad = new Map(); // problem -> the links that have it
  for (const [, link, rest] of lines) {
    if (/^skipped:/i.test(link)) continue;
    const c = COMMENT.exec(link);
    if (!c) { out.push(`verify: ${link} isn't a link to a PR comment, so its evidence can't be checked.`); continue; }
    let text;
    try { text = api(`repos/${c[1]}/issues/comments/${c[2]}`, '{body}').body; }
    catch (e) { out.push(`couldn't read ${link} (${String(e.message).split('\n')[0]}).`); continue; }
    const urls = [...new Set([...(text || '').matchAll(IMG)].map((m) => m[1] || m[2]))];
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
module.exports = { evidenceGap };
