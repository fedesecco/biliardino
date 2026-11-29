<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

# General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->

# Biliardino workspace

## Repository map

- Package manager: npm. Prefix Nx commands with `npx nx`.
- `web`: Angular 22 standalone application in `apps/web`.
- `web-e2e`: Playwright end-to-end project in `apps/web-e2e`.
- Application state and Supabase RPC calls live in `apps/web/src/app/core/app-store.service.ts`.
- Supabase client setup and authentication live in `apps/web/src/app/core/supabase.service.ts`.
- Generated database types live in `apps/web/src/app/core/database.types.ts`.
- Database history is append-only under `supabase/migrations`; never rewrite an applied migration.
- The user-facing changelog is `CHANGELOG.md` and is rendered by the application.

## SpecLedger

- This repository follows SpecLedger. Read `docs/README.md` for canonical specifications, prefix ownership, adoption scope, and evidence limits.
- The retrospective baseline covers all existing application domains and history. Accepted specifications govern intended behavior; source, migrations, and tests are evidence, not automatic approval.
- Read the relevant feature requirements, `docs/general.md`, and `docs/architecture.md` before meaningful behavior changes. Use the `$spec-ledger` skill available in the working context.
- Resolve conflicts and update agreed specifications before implementation; then add/update necessary tests and verify through Nx. For a bug already fully specified, cite the violated ID without inventing a documentation change.
- Trace shared-rule consumers, preserve stable IDs, and reference requirement IDs in tests or metadata when substantively changing those tests. Existing documentation-to-test links provide initial traceability; do not rewrite the suite just to add IDs.
- `docs/open-questions.md` records owner decisions and known implementation gaps. `Accepted` does not mean `Verified`; several clarified requirements are explicitly only partially implemented.
- Preserve all existing database, security, Nx, changelog, and versioning instructions below. Documentation adoption is not permission to apply migrations, alter production data, or silently fix unrelated application behavior.

## Database workflow

- For database incidents, inspect both Supabase API and PostgreSQL logs before editing.
- Inspect the live schema and function definitions before creating a migration.
- Apply DDL and PostgreSQL function changes through a new Supabase migration, then verify the deployed behavior.
- This project enables safe-update protection. Every `UPDATE` statement, including an intentional whole-table update, must have an explicit `WHERE` clause.

## Delivery and versioning

- Use the `bugfix` skill for reported defects and regressions.
- Every completed implementation task must have a user-facing `CHANGELOG.md` entry.
- Every commit represents one application version. Keep all uncommitted implementation work under a single pending changelog version.
- Use a patch version while the pending work contains only fixes. If a feature is added before commit, promote the pending release to the next minor version and fold every earlier uncommitted fix into it; remove any intermediate patch heading.
- Update both `package.json` and `package-lock.json` to the single pending version.
- Monthly badge artwork additions that leave application behavior unchanged are content-only: no user-facing announcement, changelog entry, or version bump. See AWARD-005 for the workflow.
- Run project tasks through Nx. Prefer the narrow target that proves the changed behavior.

- `### Bugfixes` is an allowed changelog section for verified regressions and defect corrections; use `### Changes` for non-defect refinements.
