---
name: follow-ups
description: "Use when a build, review or playtest turns up something outside its ticket, or when a pile of follow-ups from finished PRs needs judging. Says what to fix in the same PR, what to drop, which finds share a ticket, and which small tickets one worker builds together."
---

# follow-ups

A small fix shouldn't need a session of its own, to judge it or to build it. The worker does steps 1 and 2, the lead steps 3 to 6. A project's `AGENTS.md` or instructions can change the numbers and add to the never list.

1. **Fix it where you found it.** What this ticket's own `Done when` asks for isn't a follow-up: finish it before the merge. Fix anything else in this PR when all of these hold:
   - you know the cause, and it is in a file this PR already changes
   - it takes about 30 lines or fewer without tests, at this ticket's tier
   - the right result is obvious: no look, wording or rule to decide
   - no other open PR changes that place, and this PR's last review hasn't run

   At most two per PR, each with its own test and its own line in the PR body. Never this way: a risky path (as `pre-sign` reads it), saved data, sign-in, payments, or a bug you haven't reproduced.
2. **List the rest.** Put it under `Follow-ups` in the PR body: what is wrong, where, how you saw it, and whether it is older than the PR. File no issue. Send the lead the list once, when the PR merges. Something that stops people, gives a wrong result, leaks data or holds up a build is urgent: it goes to the lead as soon as you find it.
3. **Judge in batches.** The lead keeps the waiting list and judges it in one session once ten are waiting or the oldest has waited four hours. Urgent ones (step 2) are judged at once. While that session runs, it takes what arrives.
4. **Sort.** Judge each find against what users have now, not against the ideal:
   - It is urgent (step 2), or its merged PR missed the ticket's own `Done when`: it jumps the queue.
   - A planned ticket is blocked by it: it goes just before that ticket.
   - A user would notice it in ordinary use: it is a nice-to-have, for a free slot or the gap after this round.
   - Nobody would notice it: drop it and say why in one line. Never reopen a finished PR for it.

   Finds the owner picked from a playtest are never dropped.
5. **One ticket per area.** What stays joins an open ticket for the same area that nobody has started. Otherwise finds in one area share a new `ticket`, up to four, each with its own `Done when` line.
6. **Build small tickets together.** Two to four ready tickets of size S go to one worker as one PR when they have the same build tier, share an area or are marked "either order", and none waits on another PR. Name each group with its main files. The worker regroups when it sees a clash. If one ticket gets stuck, it ships the others and hands that one back.

Lead: reply with one line per find: fixed, dropped and why, or its ticket, then the groups.
