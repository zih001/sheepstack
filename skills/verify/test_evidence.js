// Self-test: node skills/verify/test_evidence.js
const assert = require('assert');
const { evidenceGap } = require('./evidence.js');

const SHA = '80d7d19086b23202cc968bd98e6c11e6127dbaae';
const body = (line = 'verify: https://github.com/o/r/pull/7#issuecomment-42 (pass)') => `Closes #1\n## sheepstack\n${line}\n`;
// A fake GitHub: one comment, and the files each evidence folder holds at SHA.
const api = (comment, files = { 'evidence/7': ['before.png', 'after.png'] }) => (route) => {
  if (route === 'repos/o/r/issues/comments/42') { if (comment === null) throw new Error('HTTP 404'); return { body: comment }; }
  const m = /^repos\/o\/r\/contents\/?(.*)\?ref=([0-9a-f]+)$/.exec(route);
  if (m && SHA.startsWith(m[2]) && files[m[1]]) return files[m[1]];
  throw new Error('HTTP 404: Not Found');
};
const raw = (f) => `https://github.com/o/r/raw/${SHA}/evidence/7/${f}`;

// Case 1: a pass report with no images on a PR is not evidence.
assert.match(evidenceGap(body(), api('Looks right: the row now fades.')), /no inline images/);
assert.strictEqual(evidenceGap(body(), api('no-evidence: a server-only change, no screen shows it.')), null, 'stated reason');
assert.strictEqual(evidenceGap(body('verify: https://github.com/o/r/pull/7#issuecomment-42 (pass; no-evidence: docs)'), api('ok')), null, 'reason on the verify line');
assert.match(evidenceGap(body(), api('no-evidence:')), /no inline images/, 'empty reason');

// Case 2: raw.githubusercontent.com needs a token on a private repo, so the owner sees broken images.
assert.match(evidenceGap(body(), api(`![a](https://raw.githubusercontent.com/o/r/${SHA}/evidence/7/before.png)`)), /raw\.githubusercontent\.com/);

// Links GitHub serves to the repo's signed-in viewers pass when the file is there at that commit.
assert.strictEqual(evidenceGap(body(), api(`**Before:** x\n![before](${raw('before.png')})\n![after](${raw('after.png')})`)), null);
assert.strictEqual(evidenceGap(body(), api(`<img width="400" src="${raw('after.png')}">`)), null, 'html img');
assert.strictEqual(evidenceGap(body(), api('![a](https://github.com/user-attachments/assets/0b1c-2d)')), null, '--attach upload');
assert.strictEqual(evidenceGap(body(), api(`![a](https://github.com/o/r/raw/80d7d19/evidence/7/before.png)`, { 'evidence/7': ['before.png'] })), null, 'short sha');
assert.match(evidenceGap(body(), api(`![a](${raw('gone.png')})`)), /gone\.png.*not in/, 'missing file');
assert.strictEqual(evidenceGap(body(), api(`![a](${raw('my%20shot.png')})`, { 'evidence/7': ['my shot.png'] })), null, 'encoded name');
assert.strictEqual(evidenceGap(body(), api(`![a](${raw('after(1).png')})`, { 'evidence/7': ['after(1).png'] })), null, 'parentheses in the name');
assert.match(evidenceGap(body(), api(`![a](${raw('after(1).png')}`, { 'evidence/7': ['after(1).png'] })), /no inline images/, 'missing closing parenthesis');
for (const title of [String.raw`"the \"after\" shot"`, String.raw`'the \'after\' shot'`, String.raw`(the \(after\) shot)`]) {
  assert.match(evidenceGap(body(), api(`![after](./missing.png ${title})\n![before](${raw('before.png')})`)), /\.\/missing\.png: not an --attach/, `escaped title ${title}`);
}
for (const end of [' "t")', " 't')", ' (t))', ' )'])
  assert.strictEqual(evidenceGap(body(), api(`![a](<${raw('a.png')}>${end}`, { 'evidence/7': ['a.png'] })), null, `angle brackets, then ${end}`);
assert.match(evidenceGap(body(), api(`![a](${raw('a.png')})`, {})), /a\.png.*not in/, 'missing folder');
assert.match(evidenceGap(body(), api('![a](https://github.com/o/r/raw/my-branch/evidence/7/before.png)')), /commit sha/, 'branch ref breaks once removed');
assert.match(evidenceGap(body(), api('![before](./before.png)')), /\.\/before\.png/, 'relative path never uploaded');
assert.match(evidenceGap(body(), api('![a](https://example.com/a.png)')), /example\.com/, 'other host');

assert.strictEqual(evidenceGap(body(), api('![a](https://github.com/o/r/raw/80d7d19/shot.png)', { '': ['shot.png'] })), null, 'file at the repo root');
assert.match(evidenceGap('gh pr edit 7 --body "## sheepstack\nverify: https://github.com/o/r/pull/7#issuecomment-42"', api('words')), /no inline images/, 'inline body');

assert.match(evidenceGap(body(), api('```\n![after](https://github.com/user-attachments/assets/1)\n```')), /no inline images/, 'fenced code');
assert.match(evidenceGap(body(), api('Use `![a](https://github.com/user-attachments/assets/1)`.')), /no inline images/, 'code span');
assert.strictEqual(evidenceGap(body(), api('```\ncode\n```\n![a](https://github.com/user-attachments/assets/1)')), null, 'image after a code block');

// What the verify line points at.
assert.strictEqual(evidenceGap(body('verify: skipped: docs only'), () => assert.fail('no lookup')), null);
assert.strictEqual(evidenceGap('no sheepstack section', () => assert.fail('no lookup')), null);
assert.match(evidenceGap(body('verify: https://ci.example.com/run/5 (pass)'), api('')), /isn't a link to a PR comment/);
assert.match(evidenceGap(body(), api(null)), /couldn't read/);
console.log('evidence: ok');
