# Migration status — 30 December 2026

Target: the institute's own Cloudflare Workers Free account, with the existing Supabase project `fbwpcwqezdyjeysjvrdl` as the backend.

## Completed in the draft

- Migrated application API code from D1/R2 to Supabase Postgres and private Storage.
- Added prefixed schema, database access policies, transactional admission/enrolment updates and review history.
- Added application amendment resubmission and general account recovery.
- Added free-plan upload limits and short-lived private file links.
- Prepared administrator-only legacy export, validated file backup, preflight and non-overwriting transactional import tools.
- Prepared independent Cloudflare build/deploy configuration and the rollout/rollback guide.
- Preserved the current visual design and the corrected name “Alhaji Umar Jalloh.”

## Verified locally

| Check | Result |
|---|---|
| TypeScript | Passed |
| Production build | Passed |
| SQL access controls and migration tests | 14 passed, 0 failed |
| Local Worker HTTP smoke checks | 6 passed |
| Cloudflare deployment dry run | Passed; no D1, R2 or Images binding required |

HTTP smoke checks covered `/`, `/administration`, `/forgot-password`, and unauthenticated rejection/cache handling for `/api/student`, `/api/applications`, `/api/session`.

Database tests ran in embedded PostgreSQL with simulated Supabase Auth and Storage schemas. They verified privilege restrictions, cross-user isolation, instructor assignment limits, admission revocation, amendment resubmission, import atomicity/idempotence and ID/relationship preservation. Actual Supabase Storage operations, public email confirmation and authenticated browser workflows still need live acceptance tests.

## Still pending

1. Connect Supabase and inspect the existing project before applying the two additive migrations.
2. Create the institute's Cloudflare account on the Free plan.
3. Deploy the temporary administrator export endpoint to the existing site; obtain a consistent, private backup during a read-only migration window.
4. Review preflight counts and import the existing records/files. No real snapshot has been exported or imported yet.
5. Deploy to the owner's `workers.dev` address, configure Supabase redirect URLs and complete real-account acceptance tests.
6. Buy/connect the agreed domain after the replacement has passed those checks.

The current published site is unchanged. No Supabase production schema, records, passwords, files, billing settings or domains were changed during local preparation.
