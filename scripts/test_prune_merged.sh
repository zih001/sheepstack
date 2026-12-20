#!/usr/bin/env bash
# Tests for scripts/prune-merged.sh: stub gh reads $PRS, a bare repo is origin, two repos in one workspace.
# Throwaway folders, no network. Linux and Git Bash: bash scripts/test_prune_merged.sh
# Runs a copy outside any checkout, so --daily never fast-forwards this one.
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
work="$(cd "$(mktemp -d)" && pwd)"
trap 'rm -rf "$work"' EXIT
pass=0; fail=0
ok() { if eval "$1"; then pass=$((pass+1)); else fail=$((fail+1)); echo "FAIL: $2"; fi; }

ws="$work/github.com/ws"; repo="$ws/app"; other="$ws/tool"; t="$ws/app.wt"   # github.com: the stale sweep skips other hosts
export HOME="$work/home" PATH="$work/bin:$PATH" PRS="$work/prs" CLAUDE_PROJECT_DIR="$repo"
mkdir -p "$HOME" "$work/bin" "$work/p"; cp "$here/prune-merged.sh" "$work/p/"; here="$work/p"
cat > "$work/bin/gh" <<'STUB'
#!/bin/sh
# stands in for gh: answers from $PRS lines, already in the --jq output form the script asks for
[ -f "$PRS" ] || exit 1
f() { sed -n "s/^$1 //p" "$PRS"; }
case "$*" in
  api*/commits/*/pulls*) for a in $(f COMMIT | tr ' ' '='); do case "$*" in *"/commits/${a%%=*}/"*) echo "${a#*=}" | tr '=' ' '; exit 0 ;; esac; done ;;
  repo\ view*) echo "o/app main false" ;;
  api\ user*) echo me ;;
  api*search/issues*is:issue*) for m in $(f MENTION); do case "$*" in *"\"$m\""*) echo 1; exit 0 ;; esac; done; echo 0 ;;
  api*search/issues*is:pr*) echo 0 ;;
  api*protected=true*) f PROTECTED ;;
  api*/pages*) grep -q ^PAGESFAIL "$PRS" && { echo "HTTP 502" >&2; exit 1; }
    [ -n "$(f PAGES)" ] && { f PAGES; exit 0; }; echo "HTTP 404" >&2; exit 1 ;;
  api*/pulls*state=closed*) for m in $(f MERGEDPR); do case "$*" in *":$m "*) echo 7 ;; esac; done ;;
  api*activity*) for a in $(f ACTIVITY | tr ' ' '='); do b="${a%%=*}"; case "$*" in *"ref=refs/heads/$b "*) echo "$a" | cut -d= -f2- | tr '=' ' '; exit 0 ;; esac; done ;;
  *open*) grep ^OPEN "$PRS" ;;
  *) grep ^MERGED "$PRS" ;;
esac
exit 0
STUB
chmod +x "$work/bin/gh"
G() { git -C "$repo" -c user.name=t -c user.email=t@t "$@"; }
for r in "$repo" "$other"; do
  git init -q "$r"; git -C "$r" -c user.name=t -c user.email=t@t commit -q --allow-empty -m init
  git init -q --bare "$r.git"; git -C "$r" remote add origin "$r.git"; git -C "$r" push -q origin HEAD:main
done
mk() {   # $1 branch: a worktree in app.wt/ with one commit, pushed
  G worktree add -q "$t/$1" -b "$1"
  G -C "$t/$1" commit -q --allow-empty -m "$1"; G -C "$t/$1" push -q origin "$1"
}
for b in done edits ignored private recent unpushed reopened closed nested busy selfwt renamed renamed2 gonehead secret-ui; do mk "$b"; done
G worktree add -q --detach "$t/det" done                         # detached on a merged commit goes
G branch -q oddname renamed                                      # a local branch pushed under another name goes
A="$(G rev-parse gonehead)"; B="$(git -C "$repo.git" -c user.name=t -c user.email=t@t commit-tree -p "$A" -m more "$A^{tree}")"   # PR head made elsewhere,
git -C "$repo.git" update-ref refs/pull/9/head "$B"                                             # only on GitHub now
cl() {   # $1 branch, $2 origin: a codex-worker plain clone in app.wt/claude/ with one commit, pushed
  git clone -q -b main "$2" "$t/claude/$1"; git -C "$t/claude/$1" switch -q -c "$1"
  git -C "$t/claude/$1" -c user.name=t -c user.email=t@t commit -q --allow-empty -m "$1"; git -C "$t/claude/$1" push -q origin "$1"
}
cl cdone "$repo.git"; cl cwip "$repo.git"; cl cother "$other.git"; cl cstash "$repo.git"; cl cwt "$repo.git"; cl ctag "$repo.git"
git -C "$t/claude/ctag" -c user.name=t -c user.email=t@t commit -q --allow-empty -m tagged; git -C "$t/claude/ctag" tag keep
git -C "$t/claude/ctag" reset -q --hard HEAD~1                                                             # a tag-only commit keeps it
git -C "$t/claude/cdone" -c user.name=t -c user.email=t@t commit -q --allow-empty -m arch; git -C "$t/claude/cdone" tag archive/x
git -C "$t/claude/cdone" push -q origin archive/x; git -C "$t/claude/cdone" reset -q --hard HEAD~1         # a pushed tag doesn't
echo s > "$t/claude/cstash/s.txt"; git -C "$t/claude/cstash" -c user.name=t -c user.email=t@t stash -q -u   # a stash keeps it
git -C "$t/claude/cwt" worktree add -q "$work/cwt-link" -b side                                          # a linked worktree keeps it
G worktree add -q "$work/outside" -b outside                     # a worktree outside app.wt/ goes too
G branch -q nowt; G push -q origin nowt                          # merged branch with no worktree
git -C "$other" branch -q merged2; git -C "$other" push -q origin merged2   # a second repo in the workspace
git init -q --bare "$other-mirror.git"; git -C "$other" push -q "$other-mirror.git" merged2
git -C "$other" remote set-url --push origin "$other-mirror.git"   # push URL differs: a mirror with the same tip
old=$(($(date +%s) - 172800))
for b in stale mentioned guarded gh-pages theirs fresh norec postmerge oldmerged stale2; do   # pushed, no PR
  c="$(GIT_COMMITTER_DATE="@$old +0000" G commit-tree -p HEAD -m "$b" 'HEAD^{tree}')"; G push -q origin "$c:refs/heads/$b"
done
G fetch -q origin
oid() { G rev-parse "$1"; }
{ for b in done edits ignored private recent unpushed reopened nowt nested busy outside selfwt; do echo "MERGED $b $(oid "$b")"; done
  for c in cdone cwip cother cstash cwt ctag; do echo "MERGED $c $(git -C "$t/claude/$c" rev-parse HEAD)"; done
  echo "MERGED merged2 $(git -C "$other" rev-parse merged2)"; echo "MERGED gonehead $B 9"; echo "MERGED secret-ui $(oid secret-ui)"
  echo "COMMIT $(oid renamed) 8 $(oid renamed)"; echo "COMMIT $(oid done) 3 $(oid done)"; echo "OPEN reopened x"; echo "CLOSED closed $(oid closed)"; echo "MENTION mentioned"; echo "PROTECTED guarded"; echo "PAGES gh-pages"; echo "MERGED postmerge $(oid HEAD)"
  for b in stale mentioned guarded gh-pages postmerge oldmerged reopened closed; do echo "ACTIVITY $b $old me"; done
  echo "MERGEDPR oldmerged"
  echo "ACTIVITY theirs $old bob"; echo "ACTIVITY fresh $(date +%s) me"; } > "$PRS"
echo x > "$t/edits/new.txt"                                     # untracked file
git -C "$repo.git" branch -q -D cdone; git -C "$t/claude/cdone" fetch -q --prune   # head branch deleted after merge
echo x > "$t/claude/cwip/new.txt"                               # a clone with an untracked file keeps it
printf 'scratch/\n.env\nprivate/\n.states-cache/\n' >> "$(G rev-parse --path-format=absolute --git-common-dir)/info/exclude"
git init -q "$t/nested/scratch/clone"                           # a checkout in ignored scratch keeps it
echo s > "$t/ignored/.env"; mkdir "$t/done/scratch"; echo x > "$t/done/scratch/a"   # .env keeps it, scratch goes
mkdir "$t/private/private"; echo d > "$t/private/private/deck.txt"                  # ignored output goes
mkdir -p "$t/secret-ui/.states-cache"; echo x > "$t/secret-ui/.states-cache/s"; mkdir -p "$t/done/c/.states-cache"; echo x > "$t/done/c/.states-cache/s"            # so does an ignored cache
G -C "$t/unpushed" commit -q --allow-empty -m local               # not in the PR head
find "$t" "$work/outside" -path '*/.git' -prune -o -exec touch -d '2 days ago' {} + ; echo x > "$t/recent/r.txt"; G -C "$t/recent" add r.txt
G -C "$t/recent" commit -q -m r; G -C "$t/recent" push -q origin recent; sed -i "s/^MERGED recent .*/MERGED recent $(oid recent)/" "$PRS"

out="$(bash "$here/prune-merged.sh" "$ws")"   # dry run removes nothing; Git Bash prints git's C:/ form for $wt
ok '[ -d "$t/done" ] && grep -q "would run: git -C $repo worktree remove .*/app.wt/done$" <<< "$out"' "dry run: $out"

(cd "$t/busy" && exec sleep 30) & sleeper=$!                     # a process inside keeps it
CLAUDE_PROJECT_DIR="$t/selfwt" bash "$here/prune-merged.sh" --daily --yes "$ws"; kill $sleeper   # own worktree stays
log="$HOME/.claude/sheepstack-prune.log"
wt() { if [ "$2" = has ]; then ok "[ -d '$t/$1' ]" "worktree $1 removed"; else ok "[ ! -d '$t/$1' ]" "worktree $1 kept"; fi; }
br() { if [ "$2" = has ]; then ok "G show-ref -q refs/heads/$1" "branch $1 removed"; else ok "! G show-ref -q refs/heads/$1" "branch $1 kept"; fi; }
rb() { if [ "$2" = has ]; then ok "git -C '$repo.git' show-ref -q refs/heads/$1" "remote $1 removed"; else ok "! git -C '$repo.git' show-ref -q refs/heads/$1" "remote $1 kept"; fi; }
wt done gone; br done gone; wt private gone; wt renamed gone; wt det gone; wt gonehead gone; wt secret-ui gone; br oddname gone; rb done gone; br nowt gone; rb nowt gone
ok '[ ! -d "$work/outside" ]' "outside worktree kept"
ok '[ ! -d "$t/claude/cdone" ] && [ -d "$t/claude/cwip" ]' "merged clone kept, or clone with edits removed"
ok '[ -d "$t/claude/cother" ]' "clone of another repo removed"
ok '[ -d "$t/claude/cstash" ] && [ -d "$t/claude/cwt" ] && [ -d "$t/claude/ctag" ]' "clone with a stash, linked worktree or tag-only commit removed"
for b in edits ignored recent unpushed reopened closed nested busy selfwt renamed2; do wt "$b" has; br "$b" has; done
rb reopened has; rb closed gone; rb unpushed gone   # unpushed: remote tip still equals the merged head
rb stale gone; for b in mentioned guarded gh-pages theirs fresh norec postmerge oldmerged; do rb "$b" has; done
ok 'grep -q "stale origin/stale at " "$log"' "log lacks the stale branch"
for b in "mentioned: an open issue" "theirs: last pushed by bob" "norec: no push record" "oldmerged: a PR from it merged"; do
  ok 'grep -q "kept origin/$b" "$log"' "log lacks: kept origin/$b"
done
echo "PAGESFAIL" >> "$PRS"; echo "ACTIVITY stale2 $old me" >> "$PRS"; bash "$here/prune-merged.sh" --yes "$ws" > /dev/null
rb stale2 has; sed -i '/^PAGESFAIL/d' "$PRS"; bash "$here/prune-merged.sh" --yes "$ws" > /dev/null; rb stale2 gone   # a Pages 502 holds all
ok '! git -C "$other" show-ref -q refs/heads/merged2' "second repo not pruned"
ok 'git -C "$other-mirror.git" show-ref -q refs/heads/merged2' "mirror branch deleted though its PRs were never checked"
ok 'G show-ref -q refs/heads/main || G show-ref -q refs/heads/master' "main checkout branch gone"
for b in "ignored: ignored secret .*/.env" "renamed2: no merged PR" "recent: used in the last day" "busy: a process is running" "nested: holds a git checkout" "edits: ?? new.txt" "claude/cwip: ?? new.txt" "claude/cstash: a stash" "claude/cwt: has linked"; do
  ok 'grep -q "kept $t/$b" "$log"' "log lacks: kept $b"
done

mk later; bash "$here/prune-merged.sh" --daily --yes "$ws"       # same day: does nothing
ok 'grep -q "kept $t/recent" "$log"' "second run the same day rewrote the log"
rm "$PRS" "$HOME/.claude"/sheepstack-prune.2*; bash "$here/prune-merged.sh" --daily --yes "$ws"   # gh fails: quiet skip
ok '[ -d "$t/later" ] && grep -q "^prune-merged " "$log" && ! grep -q "^== " "$log"' "no-gh run: $(cat "$log")"

# --daily fast-forwards its own checkout when clean on the default branch, then runs the new copy
git init -q --bare -b main "$work/s.git"; git clone -q "$work/s.git" "$work/s0" 2> /dev/null; cp "$here/prune-merged.sh" "$work/s0/"
git -C "$work/s0" add .; git -C "$work/s0" -c user.name=t -c user.email=t@t commit -q -m v1; git -C "$work/s0" push -q origin HEAD:main
git clone -q "$work/s.git" "$work/s"
sed -i 's/^echo "prune-merged /echo "new copy"; &/' "$work/s0/prune-merged.sh"
git -C "$work/s0" -c user.name=t -c user.email=t@t commit -q -am v2; git -C "$work/s0" push -q origin HEAD:main
echo "MERGED x x" > "$PRS"; rm -f "$HOME/.claude"/sheepstack-prune.2*; bash "$work/s/prune-merged.sh" --daily --yes "$ws"
ok 'grep -q "^new copy" "$log" && [ "$(git -C "$work/s" rev-parse HEAD)" = "$(git -C "$work/s0" rev-parse HEAD)" ]' "self-update: $(head -3 "$log")"

echo "test_prune_merged: $pass passed, $fail failed"
[ $fail = 0 ]
