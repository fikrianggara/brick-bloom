# Ticket-Driven Workflow — Working Rules

This project runs like a real co-worked team. Every feature or bug is a
ticket in `tickets/`. New projects use one integration branch,
`development`: ticket branches are cut from it, finished tickets integrate
into it, and `main` is release-only. The verifier named by the owner
(`TKT_VERIFIER`) checks acceptance criteria against unit tests before
`development` may be released to `main`. Legacy projects may set
`TKT_INTEGRATION_BRANCH="main"` instead. Read `tickets/README.md` and
`tickets/INDEX.md` before doing anything.

## Hard rules

1. **Read `INDEX.md` and confirm the ticket with the owner** before starting.
   Never start work that is `ongoing`, `done`, `merged`, or `released`.
2. **Every feature/bug is a ticket first**: `scripts/ticket.sh new "<title>" [bug]`,
   then commit the ticket file + INDEX on the integration branch before `start`.
3. **Code only on your ticket branch**, cut from the integration branch.
   `main` and the integration branch receive ticket-status doc commits,
   integrations, and releases only — never feature code.
4. **Start a ticket with the CLI**: `scripts/ticket.sh start TKT-###`
   (flags `ongoing` on the integration branch, creates the branch from it,
   provisions the test DB when configured).
5. **Keep the working tree clean before every `git checkout`** — uncommitted
   changes can clobber another agent's checkout.
6. **Finish with the CLI**: before `scripts/ticket.sh done TKT-### "summary"`,
   replace template placeholders with numbered acceptance criteria (`AC-1`,
   ...) and tick every `- [ ]` box you actually verified — on the integration
   branch. `done` REFUSES unchecked criteria (`--force` only for genuinely
   N/A).
7. **Integrate via `scripts/merge-tickets.sh`** into the integration branch.
   Do NOT merge the ticket branch into `main`, and do not integrate while
   another ticket is `ongoing` unless the owner says `--force`.
8. **Verification is the owner's gate**: after integration run
   `scripts/verify-development.sh`. Every code ticket's `AC-n` must appear in
   a unit test naming the ticket; all tests must pass. A red or untraced AC
   blocks the release.
9. **Release only via `scripts/release-development.sh`**, with a passing
   verification artifact. It merges the integration branch into `main`, marks
   tickets `released`, and fast-forwards the integration branch. Never merge
   to `main` by hand.
10. **If `main` moves**, the release script syncs the integration branch;
    never rebase or force-push shared branches.

## Ticket timestamps

Every ticket file carries **four** timestamp fields in its frontmatter:
`created` / `updated` (dates, maintained by `ticket.sh new|start|done` and the
integration/release scripts) and `createdAt` / `updatedAt` (precise ISO-8601
timestamps — new tickets stamped by the CLI, legacy tickets backfilled from
git history). INDEX.md shows the dates in its `created` / `updated` columns.
**Never hand-edit these fields or INDEX.md** — the CLI owns them (see
`tickets/README.md` → Ticket timestamps).

## Project facts

- Branches: `main` (release-only) ← integration branch (`development` for new
  projects, `main` for legacy mode) ← ticket branches.
- Ticket prefix: `TKT` (by design; see the bootstrap skill if you need to
  change it).
- Per-ticket test DB + dev-server port conventions: see
  `scripts/ticket.config.sh` (if present) or `tickets/README.md`.
