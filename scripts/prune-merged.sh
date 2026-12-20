#!/usr/bin/env bash
# prune-merged.sh: in every main git checkout of a workspace folder, remove the linked worktrees, plain clones in
# ../<repo>.wt/, local branches and origin branches whose GitHub PR merged, and stale origin branches (below).
# setup.py runs it from a user-level SessionStart hook as `--daily --yes`.
#   prune-merged.sh [--yes] [--daily] [workspace]
#   workspace  the folder that holds the sheepstack checkout by default; scans it and its direct subfolders
#   --yes      do it (without it: a dry run that prints what it would do)
#   --daily    at most once a day per host (stamp ~/.claude/sheepstack-prune.<date>; output to ~/.claude/sheepstack-prune.log)
# Merged: the tip is in a merged PR's head, matched by branch name or, for a branch pushed under another name or a
# detached HEAD, by asking GitHub which merged PR holds the commit. A PR head missing locally is fetched from the PR.
# Holds (the prune skill): tracked edits, untracked files, an ignored file that looks like a secret (ignored build
# output and caches go), a nested checkout, commits not in the PR head, use in the last day, a process inside it, the
# main checkout, the session's own checkout, the default branch, an open PR on the same name. A closed but unmerged PR
# is not merged. Each hold prints its reason.
# --daily also fast-forwards this script's own checkout when it sits clean on the default branch, so no host runs an
# old copy.
# Stale origin branch: never had a merged PR, has no open PR, and its last push (GitHub's activity log) was yours and
# over a day ago. Held: the default, protected, the Pages source, one an open issue or PR names, any gh failure.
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
  if [ -z "${PRUNE_UPDATED:-}" ]; then
    ( set -C; : > "$stamp" ) 2> /dev/null || exit 0   # noclobber create is atomic: two sessions at once, one runs
    find "$HOME/.claude" -maxdepth 1 -name 'sheepstack-prune.2*' ! -path "$stamp" -delete
    d="$(dirname "$0")"; before="$(git -C "$d" rev-parse HEAD 2> /dev/null)"
    up="$(git -C "$d" rev-parse --abbrev-ref '@{u}' 2> /dev/null)"
    if [ -n "$before" ] && [ -n "$up" ] && [ "$up" = "$(git -C "$d" symbolic-ref -q --short refs/remotes/origin/HEAD)" ] &&
      [ -z "$(git -C "$d" status --porcelain 2>&1)" ]; then
      timeout 60 git -C "$d" pull -q --ff-only > /dev/null 2>&1
      [ "$(git -C "$d" rev-parse HEAD)" = "$before" ] || PRUNE_UPDATED=1 exec bash "$0" "$@"   # run the new copy
    fi
  fi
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
  local MAIN="$1" origin prs st br oid n cur slug def fork rtags head why ut
  # fork PRs are left out: their branch names say nothing about origin.
  # shortcut: only the last 300 merged PRs are seen, which covers a daily run; older leftovers need a one-off sweep.
  # Open PRs are listed in full, so an old open PR still holds its branch, and so does a branch an open PR targets
  # (a long-lived branch such as develop, which can also be the head of a merged PR).
  origin="$(git -C "$MAIN" remote get-url origin 2> /dev/null)" || return 0   # ask about origin, not whatever repo gh picks
  prs="$(cd "$MAIN" && timeout 60 gh pr list -R "$origin" --state merged --limit 300 --json headRefName,headRefOid,isCrossRepository,number \
    --jq '.[] | select(.isCrossRepository | not) | "MERGED \(.headRefName) \(.headRefOid) \(.number)"' 2> /dev/null &&
    timeout 60 gh pr list -R "$origin" --state open --limit 2000 --json headRefName,baseRefName --jq '.[] | "OPEN \(.headRefName) -", "OPEN \(.baseRefName) -"' 2> /dev/null)" ||
    return 0
  echo "== $MAIN"
  declare -A open=() merged=() num=()
  while read -r st br oid n; do
    case "$st" in OPEN) open[$br]=1 ;; MERGED) [ -n "${merged[$br]:-}" ] || { merged[$br]="$oid"; num[$br]="${n:-}"; } ;; esac
  done <<< "$prs"
  # empty on failure: no commit lookup and no stale sweep then
  read -r slug def fork < <(timeout 60 gh repo view "$origin" --json nameWithOwner,defaultBranchRef,isFork \
    --jq '.nameWithOwner + " " + .defaultBranchRef.name + " " + (.isFork | tostring)' 2> /dev/null)
  [ $YES = 1 ] && timeout 60 git -C "$MAIN" fetch -q --prune origin 2> /dev/null
  have() {   # $1 repo dir, $2 commit, $3 PR number: the commit is local, fetched from the PR when it isn't
    git -C "$1" cat-file -e "$2^{commit}" 2> /dev/null && return 0
    [ -n "$3" ] && timeout 60 git -C "$1" fetch -q origin "refs/pull/$3/head" 2> /dev/null && git -C "$1" cat-file -e "$2^{commit}" 2> /dev/null
  }
  # $1 branch (empty when detached), $2 tip, $3 repo dir: true when the tip is in a merged PR's head and no open PR
  # reuses the name. Sets head (that PR's head) and why (the hold).
  done_pr() {
    local d="${3:-$MAIN}" pr
    head=""; why="no merged PR holds its tip"
    if [ -n "$1" ]; then
      [ "$1" = "${def:-}" ] && { why="the default branch"; return 1; }
      [ -n "${open[$1]:-}" ] && { why="an open PR uses $1"; return 1; }
      if [ -n "${merged[$1]:-}" ] && have "$d" "${merged[$1]}" "${num[$1]}" &&
        git -C "$d" merge-base --is-ancestor "$2" "${merged[$1]}" 2> /dev/null; then head="${merged[$1]}"; return 0; fi
    fi
    # pushed under another name, detached, or a reused name: GitHub lists the merged PRs that hold the commit
    [ -n "${slug:-}" ] || return 1
    read -r pr head < <(timeout 60 gh api "repos/$slug/commits/$2/pulls" \
      --jq '[.[] | select(.merged_at)][0] // empty | "\(.number) \(.head.sha)"' 2> /dev/null)
    [ -n "$head" ] && have "$d" "$head" "$pr" && git -C "$d" merge-base --is-ancestor "$2" "$head" 2> /dev/null && return 0
    head=""; return 1
  }
  gone() {   # $1 a linked worktree or plain clone of $MAIN (git's path), $2 its branch: true when it can go; logs each hold
    local wt="$1" p st
    # p is for compares only; git commands keep git's own path ($wt)
    p="$(cd "$wt" 2> /dev/null && pwd)" || return 1   # a missing worktree is left to worktree prune
    [ "$p" = "$MAIN" ] || [ "$p" = "$self" ] && return 1
    if ! done_pr "$2" "$(git -C "$wt" rev-parse HEAD)" "$wt"; then echo "kept $p: $why"; return 1; fi
    st="$(git -C "$wt" status --short --untracked-files=normal 2>&1)"
    if [ -n "$st" ]; then echo "kept $p: $(head -1 <<< "$st")"; return 1; fi
    # ignored files are build output and caches a build makes again, so they go; one that looks like a secret keeps it
    st="$(cd "$wt" && find . \( -name .git -o -name node_modules \) -prune -o -type f \( -iname '.env*' -o -iname '*.env' \
      -o -iname '*.pem' -o -iname '*.key' -o -iname '*.p12' -o -iname '*.pfx' -o -iname '*.jks' -o -iname '*.keystore' \
      -o -iname 'id_rsa*' -o -iname 'id_ed25519*' -o -iname 'id_ecdsa*' -o -iname .netrc -o -iname .npmrc -o -iname .pypirc \
      -o -ipath '*secret*' -o -ipath '*credential*' -o -ipath '*password*' \) -print 2>&1 | git check-ignore --stdin 2>&1 | head -1)"   # relative: the folder's own name may say secret
    if [ -n "$st" ]; then echo "kept $p: ignored secret $st"; return 1; fi
    if [ -n "$(find "$wt" -mindepth 2 -name .git -print -quit 2>&1)" ]; then echo "kept $p: holds a git checkout"; return 1; fi
    if [ -n "$(find "$wt" -path "$wt/.git" -prune -o -newermt '-1 day' -print -quit 2>&1)" ]; then
      echo "kept $p: used in the last day"; return 1
    fi
    if busy "$p"; then echo "kept $p: a process is running in it"; return 1; fi
  }
  # each porcelain record ends with a blank line; a detached worktree has no branch line
  git -C "$MAIN" worktree list --porcelain | awk '/^worktree /{w=substr($0,10); b=""} /^branch refs\/heads\//{b=substr($0,19)} /^$/{print w "\t" b}' |
  while IFS=$'\t' read -r wt br; do
    gone "$wt" "$br" && do_ git -C "$MAIN" worktree remove "$wt"
  done
  # tags already on origin are pushed (archive tags, release tags); a failed lookup leaves every tag unpushed
  rtags="$(timeout 60 git -C "$MAIN" ls-remote --tags origin 2> /dev/null | grep -v '\^{}$')"
  # plain clones in ../<repo>.wt/ (codex-worker makes them): same holds, and the clone must point at the same origin
  [ -d "$MAIN.wt" ] && find "$MAIN.wt" -mindepth 1 -maxdepth 4 -type d -exec test -d '{}/.git' \; -print -prune |
  while IFS= read -r c; do
    [ "$(git -C "$c" remote get-url origin 2> /dev/null)" = "$origin" ] || continue
    br="$(git -C "$c" symbolic-ref -q --short HEAD)"; gone "$c" "$br" || continue
    # rm -rf also takes what git keeps outside the work tree: stashes, other branches, tags, linked worktrees elsewhere
    ut="$(git -C "$c" for-each-ref refs/tags --format='%(objectname)%09%(refname)' | grep -Fxv -f <(printf '%s\n' "$rtags") | cut -f2)"
    # shellcheck disable=SC2086  # ut: tag refs, one per word
    if [ -n "$(git -C "$c" stash list 2>&1; git -C "$c" log --branches $ut --not --remotes "$head" --oneline 2>&1)" ]; then
      echo "kept $c: a stash or unpushed commits"; continue
    fi
    if [ "$(git -C "$c" worktree list --porcelain | grep -c '^worktree ')" != 1 ]; then echo "kept $c: has linked worktrees"; continue; fi
    do_ rm -rf -- "$c"
  done
  [ $YES = 1 ] && git -C "$MAIN" worktree prune
  cur="$(git -C "$MAIN" symbolic-ref -q --short HEAD)"
  git -C "$MAIN" for-each-ref --format='%(refname:short) %(objectname)' refs/heads | while read -r br tip; do
    [ "$br" = "$cur" ] && continue
    done_pr "$br" "$tip" || { echo "kept branch $br: $why"; continue; }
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

stale_remote() {   # called from prune: uses its MAIN, origin, open, merged, prs, slug, def, fork
  local me keep pages cut br tip at who n c p
  # a long-lived branch (release, develop) must be protected: nothing else marks it. Any doubt skips the sweep:
  # another host (gh api would ask github.com), a fork (its branches may head upstream PRs this list can't see),
  # the open-PR list at its 2000 cap (two lines a PR), a failed lookup
  case "$origin" in *github.com[:/]*) ;; *) return 0 ;; esac
  [ "$(grep -c '^OPEN' <<< "$prs")" -lt 4000 ] && [ "${fork:-}" = false ] || return 0
  me="$(timeout 60 gh api user --jq .login 2> /dev/null)" && [ -n "$me" ] || return 0
  keep="$(timeout 60 gh api --paginate "repos/$slug/branches?protected=true&per_page=100" --jq '.[].name' 2> /dev/null)" || return 0
  if pages="$(timeout 60 gh api "repos/$slug/pages" --jq .source.branch 2>&1)"; then keep+=$'\n'"$pages"
  else grep -q 'HTTP 404' <<< "$pages" || return 0; fi   # only "no Pages site" is not a failure
  keep+=$'\n'"$def"$'\n'gh-pages   # gh-pages too: a token without Pages access can read 404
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
    do_ git -C "$MAIN" push -q --force-with-lease="refs/heads/$br:$tip" origin --delete "$br"
  done
}

# main checkouts only: a linked worktree's .git is a file, and its main checkout lists it
for g in "$WS/.git" "$WS"/*/.git; do
  [ -d "$g" ] && prune "$(cd "${g%/.git}" && pwd)"
done
exit 0
