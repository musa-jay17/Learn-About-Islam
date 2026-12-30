# Migration status — 30 December 2026

Live: https://learn-about-islam.musajay17.workers.dev

The production cutover is complete. Supabase uses the new Site URL and exact /admission and /reset-password callback URLs. The old callbacks remain allowed for outstanding links. The old site now redirects paths and query strings to Cloudflare and retains its D1 data behind the read-only transition version.

The final source snapshot was checked after write protection was verified. A transactional import preserved 3 applications (2 current, 1 historical), 2 enrolments and 2 instructors. Source course content, grades and progress were empty. The approved two-record identity link is applied. All six imported tables match the typed expected snapshot exactly. No missing account or photograph references were found.

All 10 existing Auth accounts are preserved. All 3 photographs (425,847 bytes) are private in Supabase Storage and hash-verified. Live database role checks confirmed administrator access, student isolation and unrelated-account denial for records and photographs. The administrator is also an enrolled student and correctly retains administrator visibility.

Cloudflare Workers Free and Supabase Free are retained. GitHub is connected only to Learn-About-Islam, with automatic builds from codex/cloudflare-supabase-migration. No domain, paid subscription or paid add-on was purchased.

Validation: 15 SQL/import tests passed during migration preparation. The live-mode TypeScript check, build, eight local HTTP checks and nine production HTTP checks passed. Four old-site redirect checks passed. Existing passwords were not reset; users may need to sign in again at the new origin.

Outgoing email is the remaining setup task. Supabase is still on its limited built-in email service, which only serves authorized team addresses and is not intended for public production signup/reset delivery. The owner requested a free provider. Brevo Free is selected; owner account creation, sender verification, secure SMTP credential entry and real email-delivery tests remain pending. No SMTP password is stored in source or chat.

The Next.js compatibility dependency is updated to 16.5.3 and the temporary preview controls are removed in the final source update. Cloudflare now requires TypeScript, all database/import tests and a production build before deployment. A full dependency audit remains a follow-up; local registry requests timed out. Functional checks do not prove real-account email delivery. Unrelated legacy Supabase advisories are preserved; intentional authenticated security-definer RPCs remain subject to access-policy review.
