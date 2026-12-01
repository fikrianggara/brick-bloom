#!/usr/bin/env bash
# Releases the verified development branch into main.
# Refuses unless a passing verification artifact exists for the CURRENT
# development state (no code changes after verification).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TICKETS="$ROOT/tickets"
PUSH=0
for arg in "$@"; do
  case "$arg" in
    --push) PUSH=1 ;;
    *) echo "unknown arg: $arg (expected --push)" >&2; exit 1 ;;
  esac
done
cd "$ROOT"

[[ -f "$ROOT/scripts/ticket.config.sh" ]] && source "$ROOT/scripts/ticket.config.sh"
MAIN_BRANCH="${TKT_MAIN_BRANCH-main}"
INTEGRATION_BRANCH="${TKT_INTEGRATION_BRANCH-development}"
VERIFY_DIR="${TKT_VERIFY_DIR-tickets/verification}"
MIGRATE_CMD="${TKT_MIGRATE_CMD-}"
GATE_CMD="${TKT_GATE_CMD-}"

die() { echo "error: $*" >&2; exit 1; }
get_field() { grep -m1 "^${2}:" "$1" | sed -e "s|^${2}: *||" -e 's| *#.*$||' -e 's|[[:space:]]*$||' | sed 's/^"//; s/"$//'; }

if [[ -n "$(git status --porcelain)" ]]; then
  die "working tree is dirty — commit or stash before releasing"
fi

git show-ref --verify --quiet "refs/heads/$INTEGRATION_BRANCH" \
  || die "integration branch '$INTEGRATION_BRANCH' does not exist"
git checkout -q "$INTEGRATION_BRANCH"

if [[ -n "$(grep -l '^status: ongoing' "$TICKETS"/TKT-*.md 2>/dev/null || true)" ]]; then
  die "ongoing tickets found — finish and integrate them before releasing"
fi
if [[ -n "$(grep -l '^status: done' "$TICKETS"/TKT-*.md 2>/dev/null || true)" ]]; then
  die "done tickets are not integrated — run scripts/merge-tickets.sh first"
fi

artifact="$(ls -1t "$VERIFY_DIR"/DEV-*.md 2>/dev/null | head -1 || true)"
[[ -n "$artifact" ]] || die "no verification artifact — run scripts/verify-development.sh first"
result="$(get_field "$artifact" result)"
[[ "$result" == "pass" ]] || die "latest verification is '$result', not pass: $artifact"
verified_commit="$(get_field "$artifact" commit)"
[[ -n "$verified_commit" ]] || die "verification artifact has no commit field: $artifact"
git merge-base --is-ancestor "$verified_commit" HEAD \
  || die "verified commit $verified_commit is not on $INTEGRATION_BRANCH"

changed_since="$(git diff --name-only "$verified_commit"..HEAD)"
while IFS= read -r p; do
  [[ -z "$p" ]] && continue
  case "$p" in
    "$VERIFY_DIR"/*) ;;
    *) die "development changed after verification ($p) — re-run verify-development.sh" ;;
  esac
done <<< "$changed_since"

echo "== releasing $INTEGRATION_BRANCH into $MAIN_BRANCH (verified $(git rev-parse --short=12 "$verified_commit"))"
git checkout -q "$MAIN_BRANCH"
git merge --no-ff "$INTEGRATION_BRANCH" -m "release: merge $INTEGRATION_BRANCH into $MAIN_BRANCH" >/dev/null

if [[ -n "$MIGRATE_CMD" ]]; then
  echo "== applying pending migrations to dev DB"
  bash -c "$MIGRATE_CMD" 2>&1 | tail -6
fi
if [[ -n "$GATE_CMD" ]]; then
  echo "== validating $MAIN_BRANCH: $GATE_CMD"
  bash -c "$GATE_CMD"
else
  echo "== gate not configured (TKT_GATE_CMD empty) — skipped"
fi

# Mark integrated tickets released, on main (the released state is what main
# carries; development is fast-forwarded to main afterwards).
released_any=0
for f in $(grep -l '^status: merged' "$TICKETS"/TKT-*.md 2>/dev/null || true); do
  [[ -f "$f" ]] || continue
  released_any=1
  id="$(get_field "$f" id)"
  sed -i.bak "s|^status: merged$|status: released|; s|^updated: .*|updated: $(date +%F)|" "$f"
  rm -f "$f.bak"
  {
    echo ""
    echo "> **released** ($(date +%F)): merged into \`$MAIN_BRANCH\` after verification."
  } >> "$f"
done
bash "$ROOT/scripts/ticket.sh" list >/dev/null
if [[ $released_any -eq 1 ]]; then
  git add "$TICKETS"
  git commit -q -m "tkt: mark released tickets after $INTEGRATION_BRANCH verification"
else
  echo "== no merged tickets to mark released (bootstrap/infrastructure release)"
fi

# Keep development at the released state so the next cycle starts clean.
git checkout -q "$INTEGRATION_BRANCH"
git merge --ff-only "$MAIN_BRANCH" >/dev/null

if [[ $PUSH -eq 1 ]]; then
  if git remote get-url origin >/dev/null 2>&1; then
    git push origin "$MAIN_BRANCH" "$INTEGRATION_BRANCH"
    echo "== pushed origin $MAIN_BRANCH and $INTEGRATION_BRANCH"
  else
    echo "== no origin remote — nothing pushed (local only)"
  fi
else
  echo "== not pushed (local). push later with: git push origin $MAIN_BRANCH $INTEGRATION_BRANCH"
fi
echo "== released. $MAIN_BRANCH and $INTEGRATION_BRANCH point at the same commit."
