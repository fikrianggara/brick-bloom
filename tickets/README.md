# Project Tickets & Parallel Branch Workflow

Every feature or bug is a **ticket** in this directory. Ticket branches are
cut from **`development`**; finished tickets integrate into `development`.
**`main` is release-only**: it receives `development` only after the
verifier named by the owner (`TKT_VERIFIER`) confirms that every acceptance
criterion is covered by a unit test and the full test run passes.

## Branch model

| Branch | Role | Who writes |
|---|---|---|
| `main` | Released state | `scripts/release-development.sh` only |
| `development` | Integration + verification | Ticket status/doc commits, `merge-tickets.sh`, `verify-development.sh` |
| ticket branch | One ticket/group | The agent working that ticket |

Never commit code directly to `main` or `development`. `main` must be
fast-forwardable from a verified `development` (the release script syncs both
back to the same commit).

> **Legacy mode:** if `TKT_INTEGRATION_BRANCH="main"`, read `development` as
> `main` throughout this file and ignore `released`; `merge-tickets.sh` marks
> tickets `merged` directly in `main`.

## Ticket lifecycle

| Status    | Meaning                                                            |
|-----------|--------------------------------------------------------------------|
| `backlog` | Logged, not yet assigned. Anyone may pick it up.                   |
| `ongoing` | Assigned and in progress. Hands-off for every other agent.         |
| `done`    | Tests pass on the ticket branch. Ready to integrate. Branch NOT merged. |
| `merged`  | Integrated into `development`. Awaiting verification. NOT in `main`. |
| `released`| `development` merged into `main` after verification.               |
| `cancelled` | Dropped / superseded.                                            |

## Rules (every agent MUST follow)

1. **Read `INDEX.md` first and confirm the ticket with the owner.** Never
   start work that is `ongoing`, `done`, `merged`, or `released`. An explicit
   assignment in the owner's message is approval; otherwise present the
   backlog and let the owner choose.
2. **Create a ticket on `development`, and commit it before `start`.**
   `scripts/ticket.sh new` writes the ticket file and `INDEX.md` but commits
   neither, and `start` refuses a dirty tree. Commit both on `development`,
   then start the ticket.
3. **Never write code on `main` or `development`.** Code lives only on the
   ticket branch that `start` creates (recorded in the ticket's `branch`
   field); `main`/`development` receive doc and merge commits only.
4. **Assign + start via the CLI:** `scripts/ticket.sh start TKT-###` flags the
   ticket `ongoing` on `development`, creates the branch from `development`
   (or joins a group's ongoing branch), and provisions the per-ticket test DB
   when configured.
5. **Test on YOUR database:** run integration tests with
   `DATABASE_URL="<base-url>/<test-db-prefix>###" <test-command>`
   — never a shared test DB while other agents work.
6. **Dev servers** run on `port base + ticket number` (default base 3100).
7. **Keep the working tree clean before every `git checkout`** — uncommitted
   changes can clobber another agent's checkout.
8. **Pass the acceptance gate before `done`.** Replace the template
   placeholder with numbered criteria (`AC-1`, `AC-2`, …), tick each box you
   actually verified and cite the evidence, and **commit the ticked criteria
   on `development` before running `done`** — `done` reads development's
   copy, so a tick that lives only on the feature branch still trips the gate.
   `done` hard-refuses unchecked boxes and leftover placeholders; `--force` is
   only for genuinely N/A criteria.
9. **Finish with the CLI:** `scripts/ticket.sh done TKT-### "summary"` marks
   the ticket `done` + `readyToMerge` on `development` but does NOT integrate
   the branch.
10. **Integrate into `development` only:** `scripts/merge-tickets.sh` merges
    all `done` branches into `development` (no-ff), runs the gate chain, and
    marks tickets `merged`. It refuses while any ticket is `ongoing` unless
    the owner passes `--force`. Never merge a ticket branch into `main`.
    - When DB tests are configured, migrate the shared test DB before the
      gate chain.
    - On a ticket-file conflict, **development's copy wins**:
      `git checkout --ours tickets/TKT-###.md` → `git add` → commit the
      merge, then re-run the script.
11. **Verification is a separate gate.** After integration, run
    `scripts/verify-development.sh` (the verifier named by the owner owns this step). It checks every
    `merged` ticket's `AC-n` against unit tests, runs the configured test
    command, and writes `tickets/verification/DEV-<sha>.md`. Any gap or red
    test blocks the release.
12. **Release only through the script:** `scripts/release-development.sh`
    merges `development` into `main`, but only with a passing verification
    artifact for the current `development` state. It marks tickets `released`
    and fast-forwards `development` to `main`. Never merge to `main` by hand.
13. **Declare every change to an existing test.** Classify the red test first
    (see "Changing an existing test"); an undeclared edit or loosened
    assertion is a regression smuggled in green.
14. **If `main` moved** (only a release does that), merge `main` back into
    `development` through the release script; never rebase or force-push
    shared branches.
15. **A merged ticket is not a released ticket.** `merged` means "in
    development"; only `released` means "in main, verified".

## CLI reference

```bash
scripts/ticket.sh new "<title>" [bug] [size] [group] [severity]  # create backlog ticket (next id); severity P0|P1|P2
scripts/ticket.sh start TKT-###            # ongoing + branch from development + test DB
scripts/ticket.sh done TKT-### "<summary>" # done + readyToMerge + notes on development
scripts/ticket.sh status TKT-###           # print ticket frontmatter
scripts/ticket.sh list                     # regenerate INDEX.md
scripts/ticket.sh db-create TKT-###        # create + migrate ticket test DB
scripts/ticket.sh db-drop TKT-###          # drop ticket test DB
scripts/merge-tickets.sh [--force] [--push]   # integrate done branches into development
scripts/verify-development.sh              # AC <-> unit-test trace + full test run
scripts/release-development.sh [--push]    # merge verified development into main
```

`--push` pushes only when an `origin` remote exists; a fresh project may not
have one yet, so the scripts operate locally.

## Ticket size, group & severity

- `size`: `small | medium | big` — implementation-effort estimate, decided at
  backlog time.
- `severity`: `P0 | P1 | P2` — business/risk priority. P0 = blocker
  (shipping-breaking, security, data integrity), P1 = high, P2 = normal.
- `group`: an epic/branch group. Tickets in the same group are **worked on
  the same branch** — `start` on a later ticket of the same group **joins the
  ongoing sibling branch** (one group = one branch/run, one integration).

### INDEX ordering

`scripts/ticket.sh list` regenerates `INDEX.md` in **severity → size → group
→ id** order: P0 before P1 before P2, then big → medium → small (not
alphabetical), then group name, then numeric id. Never hand-edit `INDEX.md`;
the CLI owns it.

## Acceptance criteria that prove something

"The full suite passes" is a liveness check: it only says the code did not
break the tests. Write each business-rule criterion as evidence instead:

- the named test fails at the pre-fix commit (paste the failure in Notes);
- the same test passes after the fix;
- one mutation of the rule (flip a boundary, drop a validation) turns it red;
- one behavior-preserving refactor (rename, extract) leaves it green.

Name each test after the criterion it proves:
`it('AC-2: rejects an unknown limit')`. For verification, the test file must
also name the ticket, so the trace can attribute it:

```ts
// TKT-004
it('AC-2: rejects an unknown limit', () => { ... });
```

`verify-development.sh` scans `tests/`, `test/`, and `src/` for `TKT-###`
files and requires every `AC-n` in that ticket to appear. A code ticket with
no test trace, or a red test, fails verification. Docs-only tickets are
reported as "manual AC review" and do not need unit tests.

The mutation/refactor pair separates a real test from decoration: when the
rule can change and the test stays green, the test pins implementation rather
than intent. Mutate the changed lines only, not the whole file.

Choose the layer from where the I/O sits: a pure rule gets a unit test; wiring
(a query param, a response field, an adapter) gets an integration test; a
branched rule whose silent pass is expensive (security, money, status
transitions) gets the mutation pair. Mock only the boundary the test cannot
own (network, DB, clock, third party); a test that mocks the module it claims
to test is tautological.

## Verification and release gate

```bash
# after tickets are integrated into development
scripts/verify-development.sh
# only when it reports pass
scripts/release-development.sh
```

`verify-development.sh`:

1. Refuses a dirty tree, ongoing tickets, or un-integrated `done` tickets.
2. For every `merged` ticket, reads the `AC-n` list and the integration merge
   commit.
3. If the ticket changed code, requires a test file naming the ticket and
   every AC, then runs `TKT_TEST_CMD`; an unconfigured test command with code
   changes is a failure.
4. Docs-only tickets are recorded as manual review.
5. Writes and commits `tickets/verification/DEV-<sha>.md` with the verified
   commit, per-ticket trace, and test output.

`release-development.sh` refuses unless the latest artifact has `result:
pass`, its `commit` is on `development`, and nothing but verification files
changed after that commit. It then merges `development` into `main`, marks
tickets `released`, and fast-forwards `development` to the released commit.

`scripts/ticket.sh trace TKT-### [--strict]` is not shipped in this repo yet;
`verify-development.sh` performs the trace for the whole branch.

## Changing an existing test

An existing test may change only when the ticket changes the behavior it
asserts — and the change must be declared. Classify the red test:

| Why the old test is red | What to do |
|---|---|
| The ticket's criteria deliberately replace the behavior it asserts | Edit it in the same ticket, keep its name, declare `superseded: <old assertion> -> <new assertion> because <AC-n>` in Notes |
| Nothing in the ticket asked for that behavior to change | The production change is wrong — revert the code, leave the test alone |
| It asserts implementation (mock calls, private helpers, exact class names) and breaks on refactor | Repair it on a separate ticket; loosen it to observable behavior |
| Cannot tell which of the above | Stop and ask the owner — do not guess |

Before `done`: `git diff --stat development...HEAD -- tests/` — `A` is
expected; `M`/`D` must match a declared supersession. A clean `tests/` diff is
not proof either: read the diff of any shared fixture, factory, or helper the
ticket's tests import.

## Post-release spec audit

Released ≠ verified forever. When auditing released tickets:

1. Read every `status: released` ticket and extract its acceptance criteria.
2. Verify each criterion against the actual code and cite the implementing
   file. For another agent's ticket, read the implementation — never trust the
   done-note.
3. Close small gaps immediately, gates green, and record the gap + fix in the
   ticket's verification section.
4. Tick each verified criterion and append `### Verification (audit <date>)`
   with per-criterion evidence, then doc-commit the batch on `development`
   and release it.
5. Re-check git state at the start: `git status -sb`, `git log --oneline -8`,
   and which branch the working tree is on. A concurrent agent can merge or
   start work mid-audit.
6. Report honestly, including anything not implemented and anything fixed
   during the audit.

## Ticket timestamps (created / updated / createdAt / updatedAt)

Every ticket file carries four timestamp fields in its frontmatter. They tell
you **when a ticket was issued and when it last changed** — visible in
INDEX.md's `created` / `updated` columns.

| Field | Format | Meaning | Maintained by |
|-------|--------|---------|---------------|
| `created` | `YYYY-MM-DD` | Issue date (when `ticket.sh new` ran) | `ticket.sh new` |
| `updated` | `YYYY-MM-DD` | Last status-change date | `ticket.sh start` / `done`, integration, release |
| `createdAt` | ISO-8601 `YYYY-MM-DDTHH:MM:SS±HH:MM` | Precise issue timestamp | `ticket.sh new` (now); legacy tickets backfilled from **first git commit** |
| `updatedAt` | ISO-8601 | Precise last-change timestamp | `ticket.sh start` / `done` (now); legacy backfilled from **last git commit** |

Rules:

1. **Never hand-edit these fields** — `ticket.sh` and the integration/release
   scripts own them.
2. `created`/`createdAt` are immutable once the ticket exists; `updated`/
   `updatedAt` advance on every status change.
3. INDEX.md's `created`/`updated` columns come from the frontmatter — never
   edit INDEX.md by hand, always `scripts/ticket.sh list`.

## Project configuration

`scripts/ticket.config.sh` (optional) overrides the ticket-system defaults
via `TKT_*` variables — DB base URL, test-DB prefix, default assignee, port
base, test command, migrate command, merge gate command, main branch,
integration branch, verification directory, verifier name, and the paths
scanned for the AC-to-test trace. See `assets/templates/ticket.config.sh.example` in the
bootstrap skill, or the skill `ticket-system-bootstrap`.

## Ticket file format

One markdown file per ticket with YAML frontmatter — machine-parseable by any
agent tool. See `TKT-000-template.md`.
