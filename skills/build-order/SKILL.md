---
name: build-order
description: "Use when more tickets are ready than can be built at once, when big work keeps waiting while small follow-ups ship, or when asked what to build next. Finds the chain everything waits on, orders the whole queue around it, and sorts follow-ups into must-haves and nice-to-haves."
---

# build-order

`dispatch` assigns one ticket; this orders the queue it picks from. The output is a list with reasons. It adds no label, cap or gate, and no ticket edits: blocked-by links stay the only hard order.

Run it when a round of planned tickets lands, when the current order runs out, or when the owner asks. Don't run it for each follow-up: `follow-ups` judges those in batches.

1. **Count before you advise.** List the open tickets that are ready or being built, and what came in and what was finished over the last few days; read a project board through `board`. Sort them into planned work, follow-ups of finished PRs, and upkeep, and say it is your sorting. Note how many of the planned ones are new ideas from the same days. The cause is often not the one the owner names.
2. **Name the problem.** More than one can hold; say which is the main one.

   | Sign | Problem | Go to |
   |---|---|---|
   | Ready tickets sit blocked behind one | a constraint on the critical path | steps 3 and 4 |
   | More comes in than gets finished, while merges stay steady | too many arrivals | step 5 |
   | The parent gains children as fast as it closes them | no finish line | step 6 |

3. **Find the constraint.** Follow the blocked-by links to the longest chain, and count how many tickets wait on each open one. Then compare the files each ready ticket names: tickets in the same files are one lane, linked or not. Read the open PRs too. A finished PR that hasn't merged may be waiting on purpose, so ask its builder before you call it stuck.
4. **Order the queue.** Builds already running carry on.
   1. Finished PRs and running builds that unblock the most.
   2. The constraint's lane, one ticket at a time and never idle. Everything else gives way to it.
   3. Unblocked planned tickets whose files overlap nothing that is running.
   4. Planned tickets that wait for one named running build. Write the pair: "B after A".
   5. Nice-to-have follow-ups (step 5), in slots no planned ticket can fill.

   Keep at least as many startable tickets with no files in common as builds can run at once. If there are fewer, say so, and name what to plan next to fill the gap: a ticket in a free area, or the shared part several tickets wait on, as its own small ticket.
5. **Sort the follow-ups** with `follow-ups` steps 4 to 6 (`/sheepstack:follow-ups`, Codex `$sheepstack:follow-ups`): it says which jump the queue, which are nice-to-haves, which to drop, and which small tickets share a PR. A dropped one that already has a ticket goes on a list for the owner to close.
6. **Offer a finish line.** Ask the owner once whether to lock this round's list, so new ideas go to the next round. It is their call; the order holds either way.
7. **Send it.** Read the queue again just before you send, since it moves within minutes. Give whoever runs the builds one message: the order, each "after" pair, and that overlaps guessed from ticket text may be wrong, so they may start sooner when they see no clash.

The ideas come from the [theory of constraints](https://en.wikipedia.org/wiki/Theory_of_constraints), the [critical path method](https://en.wikipedia.org/wiki/Critical_path_method), and Shape Up on [when to stop](https://basecamp.com/shapeup/3.5-chapter-14) and [bugs and cool-down](https://basecamp.com/shapeup/2.2-chapter-08).

Reply with the counts, the main problem in plain words, the order, and the one decision left for the owner.
