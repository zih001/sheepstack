---
name: board
description: "Use before any GitHub Projects board read or write: finding a repo's board, adding a card, setting or moving its Status. Reads the board once, gets one card's id without listing the board, and stops when the account's shared GraphQL points run low."
---

# board

GraphQL points are shared by every session on the account, and listing a big board burns them fast. Never list the board (`gh project item-list`) to find a card.

1. **Read the board once per session** and reuse its ids for every write: `gh api graphql -f query='{rateLimit{remaining resetAt} repository(owner:"<owner>",name:"<repo>"){projectsV2(first:20){nodes{id number title owner{...on User{login} ...on Organization{login}} field(name:"Status"){...on ProjectV2SingleSelectField{id options{id name}}}}}}}'`. Several linked: use the one whose title matches the repo. None, no match, or the query fails: skip the board and say so.
2. **Points.** If `remaining` is under 1000, or any call fails with `API rate limit already exceeded`, stop board writes. Say how many points are left and when they reset, and list the commands you would have run. Before a later batch, re-check with `gh api graphql -f query='{rateLimit{remaining resetAt}}'`; `gh api rate_limit` can show a stale count.
3. **Card id.** `gh project item-add <number> --owner <login> --url <issue or PR url> --format json --jq .id`. On a card already on the board it returns that card, with no duplicate. `gh issue view --json projectItems` leaves the id out.
4. **Status.** `gh project item-edit --id <card id> --project-id <board id> --field-id <Status id> --single-select-option-id <option id>`, all from steps 1 and 3.
5. **Old cards** leave through the board's built-in Auto-archive items workflow (filter `is:closed updated:<@today-14d`, on the board's Workflows page; it also archives cards that already match). The API can't see or set it: if closed cards pile up, ask the owner once to turn it on.

If this session can't write the board, ask for no token: send the exact commands to a helper session on the owner's machine, started the way the project's instructions say, or list them in your reply.
