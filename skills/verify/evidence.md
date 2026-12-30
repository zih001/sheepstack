# Post the evidence

`verify` step 3 sends you here to post images on a PR, and other skills to post them on an issue.

1. **Write the comment** in a scratch `body.md`: one line on what changed, then above each image's reference (`![before](./before.png)`) a caption saying what to look at: `**Before:** <element, its spot on screen, what's wrong>. <screen or state>, <viewport>, <commit>`. The After caption says what that spot shows now.
2. **Upload.** From that folder, `gh pr comment <n> --body-file body.md --attach before.png --attach after.png` (on an issue, `gh issue comment`) uploads each image. `--attach` needs the gh version sheepstack's `scripts/setup.py` checks for. GitHub caps images and video at 10 MB a file ([limits](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files)).
3. **If `--attach` is refused**, use the manifest's `Evidence route`, always on a PR's own branch (`prune` deletes branches with no PR). There, commit the images, then their removal (a squash merge would keep them), and push both with the code they show, not on their own: so take them before the push that goes to review, and again only for a fix that changes what they show. A draft PR with no code yet may push them alone. For an issue, link each image by sha from the work's draft PR; if nobody builds it yet, close that PR (GitHub keeps its commits).
4. **With no route**, put `no-evidence: no Evidence route` in the comment. Files in scratch or a shared folder aren't evidence.

Never rewrite history past a commit evidence links point to.
