#!/usr/bin/env bash
# prune-merged.sh: in every main git checkout of a workspace folder, remove the linked worktrees, plain clones in
# ../<repo>.wt/, local branches and origin branches whose GitHub PR merged, and stale origin branches (below).
# setup.py runs it from a user-level SessionStart hook as `--daily --yes`.
#   prune-merged.sh [--yes] [--daily] [workspace]
#   workspace  the folder that holds the sheepstack checkout by default; scans it and its direct subfolders
#   --yes      do it (without it: a dry run that prints what it would do)
#   --daily    at most once a day per host (stamp ~/.claude/sheepstack-prune.<date>; output to ~/.claude/sheepstack-prune.log)
# Holds (the prune skill): tracked edits, untracked or ignored files other than scratch and build output, a nested
# checkout, commits not in the PR head, use in the last day, a process inside it, the main checkout, the session's
# own checkout, an open PR on the same name. A closed but unmerged PR is not merged. Each hold prints its reason.
# Stale origin branch: never had a merged PR, has no open PR, and its last push (GitHub's activity log) was yours and
# over a day ago. Held: the default, protected, the Pages source, one an open issue or PR names, any gh failure.
# Each delete is first appended to ~/.claude/sheepstack-pruned-branches.log with its tip; from that machine,
# `git push origin refs/sheepstack-pruned/<branch>:refs/heads/<branch>` restores it within 30 days.
# A repo is skipped quietly when gh is missing, offline, not authed or origin isn't on GitHub. Linux and Git Bash.
# Test: scripts/test_prune_merged.sh.
set -uo pipefail

[ "${BASH_VERSINFO[0]}" -ge 4 ] || { echo "prune-merged.sh needs bash 4+ (macOS ships 3.2)" >&2; exit 0; }
YES=0; DAILY=0; WS=""
for a in "$@"; do
  case "$a" in --yes) YES=1 ;; --daily) DAILY=1 ;; -*) echo "usage: prune-merged.sh [--yes] [--daily] [workspace]" >&2; exit 2 ;; *) WS="$a" ;; esac
done
# Git Bash: git prints C:/x while pwd and /proc print /c/x, so every path compared goes through pwd first
if [ -z "$WS" ]; then   # fail closed: an empty git dir would make this /
  g="$(git -C "$(dirname "$0")" rev-parse --path-format=absolute --git-common-dir)" && [ -n "$g" ] || exit 1
  WS="$g/../.."
fi
WS="$(cd "$WS" && pwd)" || exit 1
if [ $DAILY = 1 ]; then
  mkdir -p "$HOME/.claude"
  stamp="$HOME/.claude/sheepstack-prune.$(date -u +%F)"
  ( set -C; : > "$stamp" ) 2> /dev/null || exit 0   # noclobber create is atomic: two sessions at once, one runs
  find "$HOME/.claude" -maxdepth 1 -name 'sheepstack-prune.2*' ! -path "$stamp" -delete
  exec > "$HOME/.claude/sheepstack-prune.log" 2>&1
fi
echo "prune-merged $(date -u +%FT%TZ) on $(hostname) in $WS$([ $YES = 1 ] || echo ' (dry run)')"
do_() { if [ $YES = 1 ]; then "$@" || echo "failed: $*"; else echo "would run: $*"; fi; }
self="$(t="$(git -C "${CLAUDE_PROJECT_DIR:-.}" rev-parse --show-toplevel 2> /dev/null)" && cd "$t" && pwd)"
busy() {   # a process (a session, a dev server) has its cwd inside $1; Linux and Git Bash have /proc
  # shortcut: Git Bash /proc lists only MSYS processes, not native ones (claude.exe, node, java); the 1-day mtime
  # hold covers a live session there. Upgrade if a native process ever loses a worktree.
  local c; for c in /proc/[0-9]*/cwd; do case "$(readlink "$c" 2> /dev/null)/" in "$1"/*) return 0 ;; esac; done; return 1
}

prune() {   # $1: a main checkout, pwd form
  local MAIN="$1" origin prs st br oid cur
  # fork PRs are left out: their branch names say nothing about origin.
  # shortcut: only the last 300 merged PRs are seen, which covers a daily run; older leftovers need a one-off sweep.
  # Open PRs are listed in full, so an old open PR still holds its branch, and so does a branch an open PR targets
  # (a long-lived branch such as develop, which can also be the head of a merged PR).
  origin="$(git -C "$MAIN" remote get-url origin 2> /dev/null)" || return 0   # ask about origin, not whatever repo gh picks
  prs="$(cd "$MAIN" && timeout 60 gh pr list -R "$origin" --state merged --limit 300 --json headRefName,headRefOid,isCrossRepository \
    --jq '.[] | select(.isCrossRepository | not) | "MERGED \(.headRefName) \(.headRefOid)"' 2> /dev/null &&
    timeout 60 gh pr list -R "$origin" --state open --limit 2000 --json headRefName,baseRefName --jq '.[] | "OPEN \(.headRefName) -", "OPEN \(.baseRefName) -"' 2> /dev/null)" ||
    return 0
  echo "== $MAIN"
  declare -A open=() merged=()
  while read -r st br oid; do
    case "$st" in OPEN) open[$br]=1 ;; MERGED) [ -n "${merged[$br]:-}" ] || merged[$br]="$oid" ;; esac
  done <<< "$prs"
  [ $YES = 1 ] && timeout 60 git -C "$MAIN" fetch -q --prune origin 2> /dev/null
  # a branch goes only when its PR merged, no open PR reuses the name, and its tip is in the PR head (nothing unpushed)
  done_pr() { [ -n "${merged[$1]:-}" ] && [ -z "${open[$1]:-}" ] && git -C "${3:-$MAIN}" merge-base --is-ancestor "$2" "${merged[$1]}" 2> /dev/null; }
  gone() {   # $1 a linked worktree or plain clone of $MAIN (git's path), $2 its branch: true when it can go; logs each hold
    local wt="$1" p st
    # p is for compares only; git commands keep git's own path ($wt)
    p="$(cd "$wt" 2> /dev/null && pwd)" || return 1   # a missing worktree is left to worktree prune
    [ "$p" = "$MAIN" ] || [ "$p" = "$self" ] && return 1
    done_pr "$2" "$(git -C "$wt" rev-parse HEAD)" "$wt" || return 1
    # ignored build output and scratch go with it; any other ignored file (.env, private data) or edit keeps it
    st="$(git -C "$wt" status --short --ignored --untracked-files=normal 2>&1 | grep -Ev '^!! ((.*/)?(scratch|node_modules|target|build|out|dist|\.gradle|__pycache__)/)$')"
    if [ -n "$st" ]; then echo "kept $p: $(head -1 <<< "$st")"; return 1; fi
    if [ -n "$(find "$wt" -mindepth 2 -name .git -print -quit 2>&1)" ]; then echo "kept $p: holds a git checkout"; return 1; fi
    if [ -n "$(find "$wt" -path "$wt/.git" -prune -o -newermt '-1 day' -print -quit 2>&1)" ]; then
      echo "kept $p: used in the last day"; return 1
    fi
    if busy "$p"; then echo "kept $p: a process is running in it"; return 1; fi
  }
  git -C "$MAIN" worktree list --porcelain | awk '/^worktree /{w=substr($0,10)} /^branch refs\/heads\//{print substr($0,19) "\t" w}' |
  while IFS=$'\t' read -r br wt; do
    gone "$wt" "$br" && do_ git -C "$MAIN" worktree remove "$wt"
  done
  # plain clones in ../<repo>.wt/ (codex-worker makes them): same holds, and the clone must point at the same origin
  [ -d "$MAIN.wt" ] && find "$MAIN.wt" -mindepth 1 -maxdepth 4 -type d -exec test -d '{}/.git' \; -print -prune |
  while IFS= read -r c; do
    [ "$(git -C "$c" remote get-url origin 2> /dev/null)" = "$origin" ] || continue
    br="$(git -C "$c" symbolic-ref -q --short HEAD)" && gone "$c" "$br" || continue
    # rm -rf also takes what git keeps outside the work tree: stashes, other branches, tags, linked worktrees elsewhere
    if [ -n "$(git -C "$c" stash list 2>&1; git -C "$c" log --branches --tags --not --remotes "${merged[$br]}" --oneline 2>&1)" ]; then
      echo "kept $c: a stash or unpushed commits"; continue
    fi
    if [ "$(git -C "$c" worktree list --porcelain | grep -c '^worktree ')" != 1 ]; then echo "kept $c: has linked worktrees"; continue; fi
    do_ rm -rf -- "$c"
  done
  [ $YES = 1 ] && git -C "$MAIN" worktree prune
  cur="$(git -C "$MAIN" symbolic-ref -q --short HEAD)"
  git -C "$MAIN" for-each-ref --format='%(refname:short) %(objectname)' refs/heads | while read -r br tip; do
    [ "$br" = "$cur" ] && continue
    done_pr "$br" "$tip" || continue
    # still checked out in a kept worktree: git refuses, and that worktree's line above says why
    git -C "$MAIN" worktree list --porcelain | grep -Fqx "branch refs/heads/$br" && continue
    do_ git -C "$MAIN" update-ref -d "refs/heads/$br" "$tip"   # only if the tip is still the one checked
  done
  # the PRs checked are the fetch repo's; a separate push URL (a mirror, a fork) could hold other branches
  [ "$(git -C "$MAIN" remote get-url --push --all origin)" = "$origin" ] || return 0   # --all: push goes to each one
  git -C "$MAIN" for-each-ref --format='%(refname:lstrip=3) %(objectname)' refs/remotes/origin | while read -r br tip; do
    [ "$br" = HEAD ] && continue
    [ -n "${merged[$br]:-}" ] && [ -z "${open[$br]:-}" ] && [ "$tip" = "${merged[$br]}" ] || continue
    do_ git -C "$MAIN" push -q --force-with-lease="refs/heads/$br:$tip" origin --delete "$br"
  done
  stale_remote
}

stale_remote() {   # called from prune: uses its MAIN, origin, open, merged, prs
  local slug def fork me keep pages cut br tip at who n c p log="$HOME/.claude/sheepstack-pruned-branches.log"
  # a long-lived branch (release, develop) must be protected: nothing else marks it. Any doubt skips the sweep:
  # another host (gh api would ask github.com), a fork (its branches may head upstream PRs this list can't see),
  # the open-PR list at its 2000 cap (two lines a PR), a failed lookup
  case "$origin" in *github.com[:/]*) ;; *) return 0 ;; esac
  [ "$(grep -c '^OPEN' <<< "$prs")" -lt 4000 ] || return 0
  read -r slug def fork < <(timeout 60 gh repo view "$origin" --json nameWithOwner,defaultBranchRef,isFork \
    --jq '.nameWithOwner + " " + .defaultBranchRef.name + " " + (.isFork | tostring)' 2> /dev/null) &&
    [ "${fork:-}" = false ] || return 0
  me="$(timeout 60 gh api user --jq .login 2> /dev/null)" && [ -n "$me" ] || return 0
  keep="$(timeout 60 gh api --paginate "repos/$slug/branches?protected=true&per_page=100" --jq '.[].name' 2> /dev/null)" || return 0
  if pages="$(timeout 60 gh api "repos/$slug/pages" --jq .source.branch 2>&1)"; then keep+=$'\n'"$pages"
  else grep -q 'HTTP 404' <<< "$pages" || return 0; fi   # only "no Pages site" is not a failure
  keep+=$'\n'"$def"$'\n'gh-pages   # gh-pages too: a token without Pages access can read 404
  # each delete keeps a local ref to its tip for 30 days, so the commit outlives gc; then the ref goes
  [ -f "$log" ] && awk -v d="$(date -u -d '30 days ago' +%FT%TZ 2> /dev/null)" -v s="$slug" '$1 < d && $2 == s {print $3}' "$log" |
    while read -r br; do git -C "$MAIN" update-ref -d "refs/sheepstack-pruned/$br" 2> /dev/null; done
  mkdir -p "$HOME/.claude"
  cut=$(($(date +%s) - 86400))
  git -C "$MAIN" for-each-ref --format='%(refname:lstrip=3) %(objectname)' refs/remotes/origin | while read -r br tip; do
    [ "$br" = HEAD ] || [ -n "${open[$br]:-}" ] || [ -n "${merged[$br]:-}" ] || grep -Fqx -- "$br" <<< "$keep" && continue
    at=""; who=""
    read -r at who < <(timeout 60 gh api -X GET "repos/$slug/activity" -f ref="refs/heads/$br" -f per_page=1 \
      --jq '.[0] | (.timestamp | fromdate | tostring) + " " + .actor.login' 2> /dev/null)
    if [ -z "$who" ]; then echo "kept origin/$br: no push record"; continue; fi
    [ "$at" -lt "$cut" ] || continue
    if [ "$who" != "$me" ]; then echo "kept origin/$br: last pushed by $who"; continue; fi
    # the merged list stops at 300: ask about this branch's own PRs, any of them merged holds it
    c="$(timeout 60 gh api -X GET --paginate "repos/$slug/pulls" -f state=closed -f head="${slug%%/*}:$br" -f per_page=100 \
      --jq '.[] | select(.merged_at) | .number' 2> /dev/null)" || c=x
    if [ -n "$c" ]; then echo "kept origin/$br: a PR from it merged (or the check failed)"; continue; fi
    n=0   # search needs is:issue or is:pr, one per call; a failed or incomplete call holds
    for p in issue pr; do
      c="$(timeout 60 gh api -X GET search/issues -f q="repo:$slug is:$p is:open \"$br\"" \
        --jq 'if .incomplete_results then "x" else .total_count end' 2> /dev/null)" || c=x
      [[ "$c" =~ ^[0-9]+$ ]] && n=$((n + c)) || { n=x; break; }
    done
    if [ "$n" != 0 ]; then echo "kept origin/$br: an open issue or PR names it (or search failed)"; continue; fi
    echo "stale origin/$br at $tip"
    if [ $YES = 1 ]; then   # the restore record goes first; no record, no delete
      echo "$(date -u +%FT%TZ) $slug $br $tip" >> "$log" && git -C "$MAIN" update-ref "refs/sheepstack-pruned/$br" "$tip" ||
        { echo "kept origin/$br: can't record its tip"; continue; }
    fi
    do_ git -C "$MAIN" push -q --force-with-lease="refs/heads/$br:$tip" origin --delete "$br"
  done
}

# main checkouts only: a linked worktree's .git is a file, and its main checkout lists it
for g in "$WS/.git" "$WS"/*/.git; do
  [ -d "$g" ] && prune "$(cd "${g%/.git}" && pwd)"
done
exit 0
