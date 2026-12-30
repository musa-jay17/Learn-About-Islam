# Migration status — 30 December 2026

Cloudflare preview: https://learn-about-islam.musajay17.workers.dev

Supabase Free is restored and healthy. All three additive migrations are applied, with RLS and private Storage. All 10 existing Auth users and unrelated LMS resources are preserved.

The private backup contains 3 applications, 2 enrolments, 2 instructors and 3 photographs (425,847 bytes). Native reads of all six source tables matched the backup. The owner-approved identity mapping preserves both historical records and keeps older duplicate applications as history. This mapping is prepared, not yet imported.

All three photographs are uploaded into private Supabase Storage and hash-verified. The temporary transfer function is disabled with JWT verification enabled. The temporary old-site export endpoint and credentials have been removed.

Cloudflare GitHub integration is restricted to Learn-About-Islam. The owner approved Cloudflare's automatic build token. The first deployment succeeded. Ongoing builds use codex/cloudflare-supabase-migration.

The owner chose to keep the existing Supabase Site URL and two authentication callback URLs unchanged. The Cloudflare site therefore remains a preview: account/admission pages use the old portal and the new API rejects writes. The old site continues accepting writes. Database record import and final cutover are pending; destination application tables remain empty. The old-site transition version is saved but not deployed.

Validation: 15 SQL/import tests passed; TypeScript and production build passed. Live first-deployment HTTP checks passed. All eight preview HTTP checks passed, including the notice, account redirects and write protection.

No paid plan or domain has been purchased. Domain purchase follows acceptance. Supabase advisory review remains required for intentional authenticated security-definer RPCs and GraphQL schema discoverability alongside tested RLS restrictions. Existing unrelated legacy advisories are outside this migration.
