# Verify manifest

<!-- Half a page. Edit in place: replace stale lines, never append a run log or dated entry. Secrets stay in env; name the variables only. Launch, flows and flaky spots live in the verify skill (its Launch section and each feature's Gotchas), not here. Evidence goes in a PR comment. -->

- Verify skill: `<path to the app's verify skill folder>`
- Evidence route: `<where evidence goes when gh --attach is refused, such as a branch that never merges or a release asset>`; it must leave no image on the default branch
- Surfaces: `<web at URL / desktop app / CLI / mobile>`, one line each, with how to tell which one a report means

## Test accounts
| Name | Role | Secret in env |
|---|---|---|
| `<user>` | `<what it can do>` | `<ENV_VAR_NAME>` |

## Other env vars
- `<ENV_VAR_NAME>`: `<what it's for, where the owner gets it>`
