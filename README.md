# Learn About Islam — Cloudflare + Supabase migration

This is the migration of the currently published Learn About Islam site to an independently owned Cloudflare Workers deployment. It reuses the existing Supabase project (`fbwpcwqezdyjeysjvrdl`) and Auth accounts. It does not replace the separate `islamic_lms_platform` React application on GitHub.

The existing live site has not been replaced. Supabase Free is restored and healthy; all three additive migrations are applied. All 10 Auth users and unrelated LMS resources are preserved. The private rehearsal backup is validated. The owner approved relinking two records to the unique confirmed account with the same email. Three photographs (425,847 bytes) have been uploaded into private Storage and verified against their backup hashes. The temporary transfer function is disabled. Database records have not yet been imported. The Cloudflare website is deployed at https://learn-about-islam.musajay17.workers.dev and remains a preview because the owner chose to retain the current Supabase authentication URLs. Final record import and cutover remain pending.

## What changed

- Applications, enrolments, instructors, materials, grades and progress use Supabase Postgres over its HTTPS API.
- Files use a private Supabase Storage bucket, `lai-private`. Course downloads use short-lived signed URLs.
- Each application request uses the caller's JWT. The website does not contain or require a service-role key.
- PostgreSQL policies enforce student ownership and instructor programme assignments. Administrator rights live in a protected table, rather than an email check in the browser.
- Approval, enrolment updates and admission review logging run in one database transaction. Revoking approval deactivates access.
- Requested application amendments can be edited and resubmitted with the original reference.
- Password recovery is available to students, instructors and administrators.
- Material uploads are limited to 50 MB for the free plan; larger lessons can use HTTPS resource links. Passport photos remain limited to 5 MB in the application.
- The migration tools check accounts, record relationships, file hashes and free storage limits before importing. A populated destination is never overwritten.

## Preview and cutover status

`MIGRATION_PREVIEW=true` in `wrangler.jsonc` keeps the new website in preview mode. It shows a notice, sends account/admission pages to the existing portal and rejects write requests to the new application API. This prevents records from splitting between D1 and Supabase while the owner retains the original authentication URLs. Do not disable preview mode until the final source snapshot, transactional record import, approved authentication callbacks and account acceptance checks are complete. The saved transition version of the old site is not deployed.

Cloudflare is connected only to `musa-jay17/Learn-About-Islam`. Ongoing builds use `codex/cloudflare-supabase-migration`, build `npm run build`, and deploy `npx wrangler deploy --config dist/server/wrangler.json`. No service-role key is required by the application.

## Local development

Use Node.js 22.13 or newer and npm. The package lock is the single dependency lockfile.

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run dev
```

The public Supabase URL/key already point to the existing project. To configure them explicitly, copy `.env.example` to `.env.local` and supply that project's public/anon key. `NEXT_PUBLIC_` values are compiled into the browser bundle; never use a secret or service-role key there. Changing public configuration requires a rebuild.

`npm test` runs the database migration in embedded PostgreSQL with stubbed Supabase Auth/Storage schemas and checks real SQL permissions, transaction rollback and migration data validation. This does not replace tests against the connected Supabase Storage service or real email delivery.

## Supabase setup — additive changes only

1. Connect the existing Supabase project. Inspect its schema and existing migrations before applying anything.
2. Apply these migrations once, in order:
   - `supabase/migrations/202612300001_lai_backend.sql`
   - `supabase/migrations/202612300002_lai_import.sql`
   - `supabase/migrations/202612300003_lai_history.sql`
3. All application tables/functions have a `lai_` prefix. Existing unrelated tables and Auth users are preserved. The private `lai-private` bucket must not already exist. If any `lai_` objects exist, investigate them before running the migration rather than dropping them.
4. The initial administrator is the existing confirmed Auth account `musajay17@gmail.com`. If that account has not confirmed its email, bootstrap will grant nobody access. Confirm the real account and add its Auth user ID to `lai_admins` using the SQL editor. Never grant administrator rights based on user-editable metadata.
5. Supabase Free has limited storage and can pause for inactivity. Check actual project usage before import. Keep the project on Free; do not accept a paid plan or add-on during setup.

## Export and migrate existing records and files

Keep all backups outside the source repository. Never commit student records, photos, session tokens or secret keys.

1. Install the temporary export endpoint in a fresh checkout of the old D1/R2 site:

   ```sh
   node scripts/enable-legacy-export.mjs /path/to/old-site
   ```

   Build and deploy the old site through its existing Sites workflow. This adds `/api/admin/migration`, protected by the old site's administrator verification, and a read-only switch. Ordinary users cannot export records.

2. Perform a rehearsal export and import preflight. When ready for the final snapshot, schedule a brief migration window and set `MIGRATION_READ_ONLY=true` on the old Worker, then redeploy it. Keep that setting on through final export and cutover so no applications or grades are written after the snapshot. Auth remains on the same Supabase project.

3. Sign into the old site as its administrator. Supply that session's access token only through the local terminal environment as `LAI_LEGACY_ADMIN_TOKEN`, then run:

   ```sh
   node scripts/export-legacy.mjs https://learn-about-islam-freetown.musajay17.chatgpt.site /private/backup-directory
   ```

   This downloads all six tables, referenced files and an integrity manifest. The backup directory must be new. An expired session stops the export; retain any partial backup and use a new directory for a retry.

4. In a local terminal, set `SUPABASE_URL` to the existing project URL and `SUPABASE_SERVICE_ROLE_KEY` to that project's server-side migration key. These are local import credentials, not Cloudflare app configuration. Clear them after importing. Never paste these values into chat.

   ```sh
   node scripts/import-legacy.mjs /private/backup-directory
   ```

   This is a preflight, with no writes. Review all counts and any inactive enrolments resulting from a previously revoked approval. Unknown accounts, missing files, invalid grades, duplicate applications or incompatible files stop the import for review. Existing Auth accounts are matched by verified project ID/email; passwords are not transferred or reset.

5. After the counts and account mapping are correct:

   ```sh
   node scripts/import-legacy.mjs /private/backup-directory --apply
   ```

   Files are uploaded without overwriting conflicting objects. All database tables import in one transaction, preserving record IDs and relationships and advancing identity sequences. An identical backup is safe to retry. A different backup cannot overwrite a populated destination. Failed database imports may leave verified, unreferenced uploaded objects for a later retry; they do not partially import database tables.

6. Verify row counts and sample file hashes against the backup. Complete the role checks below before sending users to the new site. Remove the temporary export route from the old site after successful migration.

## Deploy on the Cloudflare Free plan

1. Create a Cloudflare account owned by the institute at <https://dash.cloudflare.com/sign-up>. Email verification and account login are owner actions.
2. Put this source in your GitHub repository. For local deployment, run `npx wrangler login` in your own terminal.
3. Build and check the Worker without publishing:

   ```sh
   npm run deploy:dry-run
   ```

4. Publish with `npm run deploy`. This uses the generated `dist/server/wrangler.json`; the root `wrangler.jsonc` is the build input. No D1, R2, Images binding or paid add-on is required. Start on the account's Workers Free plan.
5. For Cloudflare Git integration, use build command `npm run build` and deploy command `npx wrangler deploy --config dist/server/wrangler.json`.
6. Use the returned `https://learn-about-islam.<your-subdomain>.workers.dev` URL for acceptance testing. The exact URL is assigned by Cloudflare and is not live until deployment succeeds.

## Authentication URLs and final acceptance

In Supabase Authentication → URL Configuration, add the exact new HTTPS URLs ending in `/admission`, `/instructor` and `/reset-password`. During testing keep the old URLs allowed; set Site URL to the chosen public site when ready to cut over. Check email templates use Supabase's confirmation/recovery links. Check the project's email delivery settings and limits before opening registration widely; built-in test delivery may not be sufficient for public registration.

Verify with real accounts:

- A new student registers, confirms email, submits an application and sees their reference/status.
- An administrator requests an amendment; the student updates and resubmits it without creating a duplicate.
- Approval opens the correct programme; rejection/revocation removes course and file access.
- An assigned instructor publishes a small PDF and a grade in their programme; a different programme is denied.
- A second student cannot read the first student's application, grades, progress or private files.
- Progress survives sign-out/sign-in. All three account types can recover a password.
- Existing users retain their accounts and historical data after import.

Leave the old site and backup available for rollback until these checks pass. Do not allow submissions on both systems. If you roll back after accepting writes on the new system, reconcile/export those new records before reopening the old one; the original backup does not contain them.

## Domain — later phase

No domain purchase is included in this migration. After the Workers URL is working, buy the agreed domain in the institute's account, connect it under Worker → Settings → Domains & Routes, choose the canonical hostname and configure the other hostname to redirect. Update Supabase's exact redirect URLs and Site URL to the domain, then test confirmation and password reset again.

## Verification status

Prepared and checked locally: TypeScript, production build, SQL access-control tests and migration validation tests. Live Supabase schema checks, actual record/file export, live email/auth tests and deployment to the owner's Cloudflare account remain pending account access. See `MIGRATION-STATUS.md` for the latest recorded checks.
