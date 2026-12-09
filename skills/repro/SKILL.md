---
name: repro
description: "Use before fixing a bug, to reproduce it on the surface it was reported on and turn it into one failing regression test. Drives the app with its own verify skill, drafting one first if the app has none."
---

# repro

Budget: before following any pack file, read sheepstack's `budget` skill (`../budget/SKILL.md` from this skill). Its limits win over the pack's.

This skill holds the steps. The app repo holds the facts: its verify skill (launch, drive, evidence) and, if it has one, a `Repro` section in its `AGENTS.md` (where bug reports and their data come from, and what counts as a reproduction for each kind of bug). Nothing app-specific goes in sheepstack.

pstack skills are slash-only. Find them with sheepstack's `pack-lookup` skill: `poteto-mode` for the playbook and pstack's `tdd` for the test.

1. **Read the report and the facts.** Note the build, surface, viewport and steps the report gives. Read the `Repro` section of the project's `AGENTS.md` if there is one, and fetch the report's data the way it says.
2. **Get a harness.** Use the app's verify skill, found as in `verify` step 1. If there is none, run `verify` step 2 first: the drafted skill is what drives the repro.
3. **Reproduce it yourself,** at the reported commit or the base, on the reported surface, following step 1 of pstack's bug-fix playbook (`poteto-mode/playbooks/bug-fix.md`). If it won't fire, synthesize the trigger, tighten the conditions or add logging until it does. Ask the owner only with a specific reason the harness can't reach the bug, after driving it as far as it goes.
4. **Investigate in scratch.** Scripts, logs and dumps go in the app repo's git-ignored `scratch/`, or wherever the app's `Repro` section says. Never commit them, because one-off scripts pile up.
5. **Turn it into a test.** Once the bug fires and a cheap local test path exists, cut the repro down to the smallest failing test, per pstack's `tdd`, in the folder where the app's other tests live. Name the issue in the test (its name or a one-line comment with the link). Run it and keep the failing output exactly as it printed. Then delete the scratch script: the test is the repro now, a few KB kept for good, and it stops the bug coming back.
6. **The story goes in the issue.** Steps, expected and actual, and what you learned go in the issue `ticket` wrote, not in git. For a bug a user sees, post your before shot on the issue with `verify` step 3's command (`gh issue comment`), or by the manifest's evidence route when `--attach` is refused, as that step says, so the owner can read the issue without running anything. If a test would be a bad one by pstack's `tdd` rules (broad harness setup, brittle mocks, slow end-to-end infrastructure, production-only state, timing, a visual or real-device bug), the exact steps go in the issue, the evidence goes on the PR as `verify` step 3 does, and nothing is committed. If the verify skill's feature map lacks the path the bug took, add that entry, as `verify` step 4 does.

Hand back the failing test, or the issue steps for a bug no test can catch, with its output and the evidence link. In `bugfix`, the test is committed before the fix and must pass after it.
