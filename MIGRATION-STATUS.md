# Migration status — 30 December 2026

Target: Cloudflare Workers Free and the existing Supabase Free project.

Completed: Supabase restored and healthy; all three additive migrations applied with RLS and private Storage. All 10 Auth users and unrelated LMS resources preserved. Private rehearsal backup validated: 3 applications, 2 enrolments, 2 instructors and 3 photographs (425,847 bytes). Owner approved relinking two records to the unique confirmed account with the matching email. Older duplicate applications are preserved as history.

Three photographs (425,847 bytes) are now uploaded into private Supabase Storage and hash-verified. The temporary transfer function is disabled with JWT verification enabled. The temporary old-site export endpoint and credentials have also been removed.

Latest local checks: 15 SQL/import tests passed, TypeScript passed, production build passed, six local HTTP checks passed.

Pending: record import, final consistent snapshot, Cloudflare deployment, redirect URLs and real-account acceptance tests. GitHub still requests an additional Confirm access check before the restricted Cloudflare app installation can complete. The old site continues accepting writes, so the rehearsal backup is not a synchronized replacement. The destination application tables remain empty.

The replacement is not yet live. No paid plan or domain has been purchased. Domain purchase follows acceptance.

Supabase advisory review remains required for intentional authenticated security-definer RPCs and GraphQL schema discoverability alongside the tested RLS restrictions. Existing unrelated legacy advisories are outside this migration.
