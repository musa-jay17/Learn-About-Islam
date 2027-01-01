# Learn About Islam — Cloudflare + Supabase

Live website: https://learn-about-islam.musajay17.workers.dev

The site now runs in the institute's own Cloudflare Workers Free account with the existing Supabase Free project, fbwpcwqezdyjeysjvrdl. The old ChatGPT Site redirects to the matching path on Cloudflare. Supabase is now authoritative for new application and learning records. The separate islamic_lms_platform repository and unrelated legacy Supabase resources are preserved.

## Migrated data

The final snapshot was taken after the old Worker rejected writes. All six source tables matched the validated private backup. One transactional import preserved 3 applications (2 current, 1 historical), 2 enrolments and 2 instructors. There were no source materials, grades or progress rows. All 3 photographs (425,847 bytes) are in private Storage and were hash-verified. All 10 existing Auth accounts are preserved, so users keep their email addresses and passwords.

The owner approved linking two historical records to the unique confirmed account with the same email. Older duplicate applications remain history; record IDs, photographs and other details are retained. The imported rows were compared with typed expected records across all six tables, with zero mismatches or missing account/photo references. Private backups, identity mappings and migration credentials are excluded from this repository.

## Deployment

Cloudflare Worker: learn-about-islam. The connected GitHub app is restricted to musa-jay17/Learn-About-Islam. Production builds use codex/cloudflare-supabase-migration, validate/build with npm run typecheck && npm test && npm run build, and deploy with npx wrangler deploy --config dist/server/wrangler.json. PR #1 contains the migration source for review.

The temporary preview flag, notice and account-page redirects have been removed. Admissions and all role portals now run directly on Cloudflare.

The old Site retains MIGRATION_READ_ONLY=true and MIGRATION_TARGET=https://learn-about-islam.musajay17.workers.dev. Its saved transition version handles the redirects and keeps the old D1 data intact. Never restore D1 as the active backend without reconciling every write made in Supabase after cutover.

No paid plan, paid add-on or custom domain was purchased. Domain connection is a later step.

## Supabase authentication

Site URL: https://learn-about-islam.musajay17.workers.dev

Exact new callbacks:

- https://learn-about-islam.musajay17.workers.dev/admission
- https://learn-about-islam.musajay17.workers.dev/reset-password

The two old callback URLs remain allowed for outstanding email links. Their matching paths redirect to Cloudflare. No wildcard callback was added. Users may need to sign in again because the browser origin has changed. Passwords were not transferred or reset.

## Outgoing email setup

Supabase currently uses its limited built-in mail service. Custom SMTP is required for public signup confirmation and password-reset delivery. The owner requested a free provider, and Brevo Free is the selected setup path (300 emails/day). Account creation, sender verification and the secure SMTP credential entry are still pending. Until a custom domain is authenticated, Brevo may replace a free sender address with a compliant provider address.

Once the owner completes the Brevo account: verify the sender as Learn About Islam, obtain the SMTP login and SMTP key (not an API key), and enter them only in Supabase Authentication > Emails > SMTP Settings. The SMTP host is smtp-relay.brevo.com, with port 587 for STARTTLS. Keep credentials out of this repository and chat. Review Supabase email rate limits after enabling custom SMTP and test a real confirmation and recovery email. Do not disable email verification to bypass delivery setup.

## Backend access

Application tables have the lai_ prefix. Three additive SQL migrations in supabase/migrations are already applied; do not reapply them or drop existing objects. Existing unrelated tables, buckets and Edge Functions are retained.

The application carries each caller's JWT to Supabase and needs only the public API URL/key. Never add a service-role key to the app, NEXT_PUBLIC_ variables, GitHub source or the browser. Row policies enforce ownership, assigned instructor programmes and administrator rights held in a protected table. User-editable metadata does not grant permissions.

Admission review, enrolment updates and review logs are transactional. Revocation removes learning access. Requested amendments can be resubmitted with the original application reference. Password recovery is available to each portal role.

lai-private is a private Storage bucket. Downloads use signed links with a 60-second expiry. Passport photos are limited to 5 MB; materials to 50 MB. Larger lessons can use HTTPS resource links. The temporary file-transfer function is disabled and the temporary export endpoint and credentials are removed.

## Local development and verification

Use Node.js 22.13 or newer and npm. The npm lockfile is the only dependency lockfile.

    npm ci
    npm run typecheck
    npm test
    npm run build
    node scripts/smoke-local.mjs
    npm run dev

The public Supabase URL/key already target the existing project. To override them, copy .env.example to .env.local and use the public key. NEXT_PUBLIC_ values are compiled into browser code; configuration changes require rebuilding.

Database tests use embedded PostgreSQL with simulated Auth and Storage schemas. They cover role restrictions, ownership, assignment limits, revocation, amendment resubmission, transactional rollback and import integrity. Live database role checks additionally verified administrator, student and unrelated-account access against the migrated rows and private photographs.

The local HTTP smoke script checks public routes, account pages, private cache policy and unauthenticated write rejection. These checks do not prove email delivery or replace an owner sign-in check.

## Import and recovery tools

Administrators with a verified MFA session can use `/admin/backups` to prepare an application backup containing current and archived LAI records, private configuration, committed SQL migrations and actual `lai-private` files. The browser downloads a private, unencrypted ZIP; signed file URLs are excluded from the archive. Keep the ZIP outside the source repository. This export excludes managed Auth passwords, MFA secrets, sessions, provider credentials and unrelated legacy tables, so it is not a complete managed-database disaster-recovery backup.

Verify a trusted institute archive locally with `node scripts/verify-application-backup.mjs /absolute/path/backup.zip`. The verifier checks SHA-256 file/schema manifests, restores into an in-memory PGlite database, compares every row, revalidates foreign keys and checks the restored MFA gate. It accepts no remote database URL and never restores over production. Install the pinned development dependencies first. A separate full managed-database recovery procedure, off-site copy and monitored backup schedule remain necessary.

Migration scripts remain for reproducibility. export-legacy.mjs and enable-legacy-export.mjs prepare an administrator export from a legacy D1/R2 checkout. import-legacy.mjs verifies identities, relationships, file hashes and storage limits before making changes. Approved mappings belong in a private --identity-map file.

The live import marker makes the same backup idempotent and rejects a different backup or populated destination. Do not rerun exports/imports as a routine synchronization job. After cutover, use Supabase backups and migrations for maintenance. Keep all private backups outside GitHub and public source archives.

Review Supabase advisories with the access model in mind: authenticated security-definer RPCs have explicit grants and role checks; GraphQL schema visibility does not bypass row policies. Unrelated legacy advisories were not changed by this migration.
