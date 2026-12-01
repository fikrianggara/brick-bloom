#!/usr/bin/env bash
# Verifies the integration branch before it may be released to main.
# For every ticket with status `merged`:
#   - every AC-n is covered by a unit test that names both TKT-### and AC-n
#     (code tickets), or is marked docs-only/manual review;
#   - the configured test command passes.
# Writes tickets/verification/DEV-<sha>.md and commits it on development.
# Release is refused without a pass artifact matching the branch state.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TICKETS="$ROOT/tickets"
cd "$ROOT"

[[ -f "$ROOT/scripts/ticket.config.sh" ]] && source "$ROOT/scripts/ticket.config.sh"
TEST_CMD="${TKT_TEST_CMD-}"
TEST_PATHS="${TKT_TEST_PATHS-tests test src}"
INTEGRATION_BRANCH="${TKT_INTEGRATION_BRANCH-development}"
VERIFY_DIR="${TKT_VERIFY_DIR-tickets/verification}"
VERIFIER="${TKT_VERIFIER-gilfoyle}"

die() { echo "error: $*" >&2; exit 1; }
get_field() { grep -m1 "^${2}:" "$1" | sed -e "s|^${2}: *||" -e 's| *#.*$||' -e 's|[[:space:]]*$||' | sed 's/^"//; s/"$//'; }
now_iso() { local tz; tz="$(date +%z)"; date +"%Y-%m-%dT%H:%M:%S${tz:0:3}:${tz:3:2}"; }

if [[ -n "$(git status --porcelain)" ]]; then
  die "working tree is dirty — commit or stash before verification"
fi

git show-ref --verify --quiet "refs/heads/$INTEGRATION_BRANCH" \
  || die "integration branch '$INTEGRATION_BRANCH' does not exist"
git checkout -q "$INTEGRATION_BRANCH"

if [[ -n "$(grep -l '^status: ongoing' "$TICKETS"/TKT-*.md 2>/dev/null || true)" ]]; then
  die "ongoing tickets found — finish them before verifying"
fi
if [[ -n "$(grep -l '^status: done' "$TICKETS"/TKT-*.md 2>/dev/null || true)" ]]; then
  die "done tickets are not integrated yet — run scripts/merge-tickets.sh first"
fi

merged_tickets="$(grep -l '^status: merged' "$TICKETS"/TKT-*.md 2>/dev/null || true)"
report="$(mktemp)"
errors="$(mktemp)"
trap 'rm -f "$report" "$errors"' EXIT
printf '| Ticket | Changed paths | AC | Trace |\n|---|---|---|---|\n' > "$report"
fail=0
code_any=0
ticket_count=0

while IFS= read -r f; do
  [[ -n "$f" && -f "$f" ]] || continue
  ticket_count=$((ticket_count + 1))
  id="$(get_field "$f" id)"
  ac_list="$(grep -oE 'AC-[0-9]+' "$f" | sort -u | tr '\n' ' ' | sed 's/ *$//')"
  if [[ -z "$ac_list" ]]; then
    echo "$id: no AC-n criteria found" >> "$errors"
    fail=1
    continue
  fi

  merge_sha="$(git log --merges --grep="$id" -1 --format=%H 2>/dev/null || true)"
  if [[ -z "$merge_sha" ]]; then
    echo "$id: no integration merge commit found on $INTEGRATION_BRANCH" >> "$errors"
    fail=1
    continue
  fi

  changed="$(git diff --name-only "$merge_sha^1" "$merge_sha")"
  if [[ -z "$changed" ]]; then
    echo "$id: integration merge changed no files" >> "$errors"
    fail=1
    continue
  fi

  is_code=0
  code_files=""
  while IFS= read -r p; do
    [[ -n "$p" ]] || continue
    case "$p" in
      src/*|app/*|lib/*|packages/*|tests/*|test/*|migrations/*|scripts/*)
        is_code=1
        code_files+="$p "
        ;;
    esac
  done <<< "$changed"

  changed_summary="$(printf '%s\n' "$changed" | wc -l | tr -d ' ') file(s)"
  if [[ $is_code -eq 1 ]]; then
    code_any=1
    test_files="$(grep -rl --include='*.ts' --include='*.tsx' --include='*.js' --include='*.mjs' \
      --include='*.cjs' --include='*.py' --include='*.sh' -- "$id" $TEST_PATHS 2>/dev/null || true)"
    if [[ -z "$test_files" ]]; then
      echo "$id: code changed but no test file references $id" >> "$errors"
      fail=1
      trace="missing (no test file)"
    else
      trace="tests"
      for ac in $ac_list; do
        n="${ac#AC-}"
        if ! grep -q "AC-$n" $test_files; then
          echo "$id: $ac has no test referencing it (files: $(echo $test_files | tr '\n' ' '))" >> "$errors"
          fail=1
          trace="missing $ac"
        fi
      done
    fi
  else
    trace="docs-only; manual AC review"
  fi

  printf '| %s | %s | %s | %s |\n' "$id" "$changed_summary" "$ac_list" "$trace" >> "$report"
done <<< "$merged_tickets"

test_output="(not configured)"
if [[ -n "$TEST_CMD" ]]; then
  echo "== running tests: $TEST_CMD"
  if ! test_output="$(bash -c "$TEST_CMD" 2>&1)"; then
    echo "test command failed" >> "$errors"
    fail=1
  fi
elif [[ $code_any -eq 1 ]]; then
  echo "test command is not configured but code changes are present" >> "$errors"
  fail=1
fi

if [[ $fail -ne 0 ]]; then
  echo "verification FAILED on $INTEGRATION_BRANCH:" >&2
  sed 's/^/  - /' "$errors" >&2
  echo "fix the gaps, commit on $INTEGRATION_BRANCH, then re-run." >&2
  exit 1
fi

verified_sha="$(git rev-parse HEAD)"
short_sha="$(git rev-parse --short=12 HEAD)"
mkdir -p "$VERIFY_DIR"
artifact="$VERIFY_DIR/DEV-$short_sha.md"
{
  echo "---"
  echo "commit: $verified_sha"
  echo "branch: $INTEGRATION_BRANCH"
  echo "verified_at: $(now_iso)"
  echo "verified_by: $VERIFIER"
  echo "result: pass"
  echo "tickets: $ticket_count"
  echo "test_command: ${TEST_CMD:-none}"
  echo "---"
  echo ""
  echo "# Development verification — $short_sha"
  echo ""
  echo "AC-to-unit-test trace and test run for \`$INTEGRATION_BRANCH\`."
  echo ""
  cat "$report"
  echo ""
  if [[ $ticket_count -eq 0 ]]; then
    echo "No merged tickets at this commit; this artifact only records the branch state."
    echo ""
  fi
  echo "## Test output"
  echo ""
  echo '```'
  printf '%s\n' "$test_output" | tail -40
  echo '```'
} > "$artifact"
git add "$artifact"
git commit -q -m "tkt: verify $INTEGRATION_BRANCH $short_sha"
echo "== verification passed: $artifact"
echo "== next: scripts/release-development.sh (merge $INTEGRATION_BRANCH into main)"
