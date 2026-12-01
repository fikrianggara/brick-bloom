# scripts/ticket.config.sh — project overrides for the ticket system.
# Sourced by ticket.sh, merge-tickets.sh, verify-development.sh and
# release-development.sh. Keep one KEY="value" per line, no export.

# --- database / test harness -------------------------------------------------
TKT_DB_URL_BASE=""
TKT_TEST_DB_PREFIX="brickbloom_test_tkt"
TKT_MIGRATE_CMD=""
TKT_TEST_CMD="npx vitest run"
TKT_GATE_CMD="npm run typecheck && npm run lint && npx vitest run && npm run build"

# --- agent workflow ----------------------------------------------------------
TKT_DEFAULT_ASSIGNEE="gilfoyle"
TKT_PORT_BASE="5190"

# --- branch model ------------------------------------------------------------
TKT_MAIN_BRANCH="main"
TKT_INTEGRATION_BRANCH="development"
TKT_VERIFY_DIR="tickets/verification"
TKT_TEST_PATHS="tests src"

TKT_VERIFIER="gilfoyle"
