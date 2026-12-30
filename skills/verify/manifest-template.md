# Verify manifest

<!-- Half a page. Edit in place: replace stale lines, never append a run log or dated entry. Secrets stay in env; name the variables only. Launch, flows and flaky spots live in the verify skill (its Launch section and each feature's Gotchas), not here. Evidence goes in a PR comment. -->

- Verify skill: `<path to the app's verify skill folder>`
- Evidence route: `<where evidence goes when gh --attach is refused, such as a commit on the PR's own branch, linked by sha and removed in the same push>`; never a separate evidence branch, and no image on the default branch
- Surfaces: `<web at URL / desktop app / CLI / mobile>`, one line each, with how to tell which one a report means

## Coverage
<!-- Measure each row and write its time. `verify` runs the first two rows and what the ticket names; the last row is for a release. -->
| When | Sizes | Browsers and input | Command or person, time |
|---|---|---|---|
| every change to a screen | `<phone upright, desktop>` | `<Chromium: touch, mouse>` | `<command, minutes>` |
| the screens a change touches | `<phone upright>` | `<WebKit: touch>` | `<command, minutes>` |
| a ticket names it | `<phone sideways, tablet>` | `<Firefox: mouse>` | `<command>` |
| before a release | `<every size; a real phone>` | `<all three; swipe, long press, the browser's own bars>` | `<command; who does it by hand>` |

## Test accounts
| Name | Role | Secret in env |
|---|---|---|
| `<user>` | `<what it can do>` | `<ENV_VAR_NAME>` |

## Other env vars
- `<ENV_VAR_NAME>`: `<what it's for, where the owner gets it>`
