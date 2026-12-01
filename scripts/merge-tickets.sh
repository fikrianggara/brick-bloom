#!/usr/bin/env bash
# Integration orchestrator: merges every `done` ticket branch into the
# `development` branch (no-ff), runs the gate chain, and marks tickets
# `merged` (integrated, not released). It never touches `main`.
# Release to main happens only after scripts/verify-development.sh passes,
# through scripts/release-development.sh.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TICKETS="$ROOT/tickets"
FORCE=0
PUSH=0
for arg in "$@"; do
  case "$arg" in
    --force) FORCE=1 ;;
    --push)  PUSH=1 ;;
    *) echo "unknown arg: $arg (expected --force / --push)" >&2; exit 1 ;;
  esac
done

cd "$ROOT"
git diff --quiet || { echo "error: working tree is dirty — commit or stash first" >&2; exit 1; }

# ------------------------------------------------------------ project config
# scripts/ticket.config.sh or TKT_* env vars override the defaults. ${VAR-default}
# keeps an explicitly-empty override (e.g. TKT_GATE_CMD="") empty.
[[ -f "$ROOT/scripts/ticket.config.sh" ]] && source "$ROOT/scripts/ticket.config.sh"
DB_URL_BASE="${TKT_DB_URL_BASE-postgresql://fikrianggara@localhost:5432}"
TEST_DB_PREFIX="${TKT_TEST_DB_PREFIX-form_gen_test_tkt}"
MIGRATE_CMD="${TKT_MIGRATE_CMD-npx prisma migrate deploy}"
GATE_CMD="${TKT_GATE_CMD-npx tsc --noEmit && npx vitest run && npx next lint && npm run build}"
INTEGRATION_BRANCH="${TKT_INTEGRATION_BRANCH-development}"

get_field() { grep -m1 "^${2}:" "$1" | sed -e "s|^${2}: *||" -e 's| *#.*$||' -e 's|[[:space:]]*$||' | sed 's/^"//; s/"$//'; }

git show-ref --verify --quiet "refs/heads/$INTEGRATION_BRANCH" \
  || { echo "error: integration branch '$INTEGRATION_BRANCH' does not exist" >&2; exit 1; }
git checkout -q "$INTEGRATION_BRANCH"

# 1. Any ongoing work (from the integration branch's view)?
ongoing="$(grep -l '^status: ongoing' "$TICKETS"/TKT-*.md 2>/dev/null || true)"
if [[ -n "$ongoing" && $FORCE -eq 0 ]]; then
  echo "refusing to integrate: ongoing tickets still in flight:" >&2
  echo "$ongoing" | sed 's/^/  /' >&2
  echo "wait for them to finish, or pass --force (owner instruction)." >&2
  exit 1
fi

# 2. Done tickets with branches
done_tickets="$(grep -l '^status: done' "$TICKETS"/TKT-*.md 2>/dev/null || true)"
if [[ -z "$done_tickets" ]]; then
  echo "no done tickets to integrate — nothing to do."
  exit 0
fi

merged_any=0
while IFS= read -r f; do
  [[ -f "$f" ]] || continue
  id="$(get_field "$f" id)"
  title="$(get_field "$f" title)"
  branch="$(get_field "$f" branch)"
  [[ -n "$branch" ]] || { echo "skip $id: no branch recorded"; continue; }
  if ! git show-ref --verify --quiet "refs/heads/$branch"; then
    echo "skip $id: branch '$branch' does not exist (already integrated?)"
    continue
  fi
  echo "== integrating $branch ($id: $title)"
  if ! git merge --no-ff "$branch" -m "merge: $id $title (branch $branch)" >/dev/null; then
    echo "CONFLICT merging $branch into $INTEGRATION_BRANCH." >&2
    echo "Resolve it on $INTEGRATION_BRANCH (the ticket file there wins), commit," >&2
    echo "then re-run this script." >&2
    exit 1
  fi
  merged_any=1
done <<< "$done_tickets"

if [[ $merged_any -eq 0 ]]; then
  echo "no branches merged."
fi

# 2.5 Apply pending migrations to the local dev database, when configured.
if [[ -n "$MIGRATE_CMD" ]]; then
  echo "== applying pending migrations to dev DB"
  bash -c "$MIGRATE_CMD" 2>&1 | tail -6
fi

# 3. Full gate chain on development (skipped when TKT_GATE_CMD is empty)
if [[ -n "$GATE_CMD" ]]; then
  echo "== validating $INTEGRATION_BRANCH: $GATE_CMD"
  bash -c "$GATE_CMD"
else
  echo "== gate not configured (TKT_GATE_CMD empty) — skipped"
fi

# 4. Mark tickets merged (integrated into development) + regenerate index
for f in $(grep -l '^status: done' "$TICKETS"/TKT-*.md 2>/dev/null || true); do
  [[ -f "$f" ]] || continue
  id="$(get_field "$f" id)"
  sed -i.bak "s|^status: done$|status: merged|; s|^readyToMerge: true$|readyToMerge: false|; s|^updated: .*|updated: $(date +%F)|" "$f"
  rm -f "$f.bak"
  {
    echo ""
    echo "> **merged** ($(date +%F)): integrated into \`$INTEGRATION_BRANCH\`; awaiting verification before release to main."
  } >> "$f"
  db="${TEST_DB_PREFIX}${id#TKT-}"
  if [[ -n "$DB_URL_BASE" ]]; then
    psql -d postgres -q -c "DROP DATABASE IF EXISTS $db" 2>/dev/null && echo "  dropped db $db" || true
  fi
done
bash "$ROOT/scripts/ticket.sh" list >/dev/null
git add "$TICKETS"
git commit -q -m "tkt: integrate done tickets into $INTEGRATION_BRANCH"
echo "== tickets marked merged; index regenerated; ticket DBs dropped"

if [[ $PUSH -eq 1 ]]; then
  if git remote get-url origin >/dev/null 2>&1; then
    git push origin "$INTEGRATION_BRANCH"
    echo "== pushed origin $INTEGRATION_BRANCH"
  else
    echo "== no origin remote — nothing pushed (local only)"
  fi
else
  echo "== not pushed (local). push later with: git push origin $INTEGRATION_BRANCH"
fi
echo "== next: scripts/verify-development.sh (AC <-> unit tests, full test run)"
