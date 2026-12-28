# RVCE Nexus

RVCE Nexus is a Next.js App Router application backed by Supabase Auth and PostgreSQL. It provides student/alumni profiles and discovery, connection and mentorship requests, opportunities, notifications, moderation APIs, and a Socket.IO messaging server. The implementation uses Supabase rather than introducing a separate Express/Prisma service.

## Requirements and local setup

- Node.js 24 LTS and npm
- A Supabase project with PostgreSQL and Auth enabled

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`, and `COLLEGE_EMAIL_DOMAIN`. Keep the domain aligned with the `app_settings.college_email_domain` database setting; the default assumption is `rvce.edu.in`.
4. Apply the migrations below, in order, to a **development or staging** Supabase project.
5. Configure Supabase Auth's site URL and redirect allowlist for `http://localhost:3000`; enable email confirmation for signup.
6. Run `npm run dev`, then open `http://localhost:3000`.

The app does not need a Supabase service-role key. Never expose a secret key through a `NEXT_PUBLIC_*` variable or commit `.env.local`. Signup domain validation runs in the API and in the database. If you choose a different college domain, update both configurations.

## Database migrations

Apply these files in lexicographic order (the first three are the original application schema):

1. `supabase/migrations/202610250001_initial.sql`
2. `supabase/migrations/202610250002_profiles_and_search.sql`
3. `supabase/migrations/202610250003_onboarding_and_directory.sql`
4. `supabase/migrations/202612090001_signup_domain.sql`
5. `supabase/migrations/202612090002_profile_photos.sql`
6. `supabase/migrations/202612090003_discovery_search.sql`
7. `supabase/migrations/202612090004_connections_and_messaging.sql`
8. `supabase/migrations/202612090005_messaging.sql`
9. `supabase/migrations/202612090006_admin_and_reports.sql`
10. `supabase/migrations/202612100001_alumni_signup_role.sql`
11. `supabase/migrations/202612100002_derive_profile_completion.sql`
12. `supabase/migrations/202612230001_conversations_for_active_connections.sql`
13. `supabase/migrations/202612230002_repair_accepted_request_connections.sql`
14. `supabase/migrations/202612230003_fix_message_rpc_ambiguous_columns.sql`

The schema relies on RLS and database RPCs for protected changes. Do not apply unreviewed migrations to production. Provision the first admin through controlled Supabase operations; user signup metadata cannot grant admin access. Review alumni claims before approval. The migrations initialize configuration/taxonomy but do not create a set of usable Auth accounts or a demo dataset; create test accounts through the signup flow in a non-production project.

## App routes and capabilities

- `/login`, `/signup`, `/forgot-password`, and `/reset-password`: Supabase Auth registration, confirmation, sign-in, and recovery.
- `/onboarding/student`, `/onboarding/alumni`, `/student/profile`, `/alumni/profile/edit`, `/alumni/preview`, and `/settings/privacy`: member profile and visibility controls.
- `/admin/alumni`: administrator review queue for approving completed alumni profiles.
- `/student/alumni-network`, `/student/alumni/[id]`, `/directory`, and `/alumni/[id]`: approved alumni discovery and profiles.
- `/requests`: connection/mentorship request management.
- `/opportunities`: paginated opportunities and filters.
- Authenticated REST and Socket.IO messaging, notifications, reports, and admin moderation are available as APIs. The frontend includes alumni review but no messaging, notification, or report/user moderation UI.

After sign-in, students with completed profiles go directly to alumni search; students who still need to add their name, branch, and graduation year are sent to onboarding first. Saving that profile opens alumni search, where students can filter by company and branch. Alumni can save their academic and professional details through onboarding or the profile editor.

Profiles can upload JPEG, PNG, or WebP images up to 3 MB. Public discovery masks contact fields unless their owner enables the corresponding visibility options. Alumni remain hidden until approved and must enable directory visibility. Use `/admin/alumni` to review pending profiles; the migrations do not include demo alumni accounts. Messaging APIs and sockets require an active account and an accepted connection; database RPCs enforce participant/connection rules.

## API contract

REST endpoints use `/api`. Successful responses have `{ "data": ..., "requestId": "..." }` (and optional `meta` pagination); errors have `{ "error": { "code": "...", "message": "...", "fieldErrors": ... }, "requestId": "..." }`. Public routes are health and signup; all other member endpoints require the Supabase session. Admin routes require an admin profile. See [docs/openapi.yaml](./docs/openapi.yaml) for the OpenAPI contract and [docs/FEATURE-CHECKLIST.md](./docs/FEATURE-CHECKLIST.md) for UI-to-endpoint mapping.

The custom Node server runs Next.js and Socket.IO on the same origin. Socket clients authenticate with a Supabase access token in the Socket.IO `auth.accessToken` field; `message:send` accepts `{ conversation_id, body }`, emits `message:new` to the recipient, and returns an acknowledgement. REST remains the history/send fallback.

## Commands and tests

- `npm run dev` — local Next.js + Socket.IO server
- `npm run build` — production build
- `npm start` — production Next.js + Socket.IO server
- `npm run typecheck` — TypeScript check
- `npm run lint` — ESLint via Next.js
- `npm test` — Vitest policy and API-flow tests

Tests mock Supabase to cover signup-domain enforcement, a connection request, and REST message sending. A configured Supabase project is required to exercise the database RPCs and RLS end-to-end. Validate migrations, storage policies, signup confirmation, request acceptance, connected-only messaging, and admin permissions against a non-production project before launch.

`GET /api/health` reports application status and database reachability; it returns a non-success status when required Supabase schema/configuration is unavailable.

## Deployment

The repository includes a Render Blueprint in `render.yaml`. Push the repository to GitHub, create a Blueprint in Render from that repository, and enter `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` when prompted. Use the Supabase project URL and its public anon/publishable key; never use a service-role or secret key. The Blueprint builds with `npm ci --include=dev && npm run build`, starts with `npm start`, and checks `/api/health`.

After Render creates the service, copy its public URL into Supabase **Authentication → URL Configuration** as the Site URL, and add `<site-url>/auth/callback` and `<site-url>/reset-password` to the redirect URL allowlist. The Blueprint sets `NEXT_PUBLIC_SITE_URL` to the service URL and `COLLEGE_EMAIL_DOMAIN` to `rvce.edu.in`; change the latter in Render if the Supabase `app_settings.college_email_domain` value is different.

The Blueprint uses Render's free web-service plan to avoid unexpected charges. Free services can spin down after inactivity, delaying the next request and interrupting live Socket.IO sessions; choose a paid always-on plan if uninterrupted realtime messaging is required. The Socket.IO server needs a persistent Node process, so do not deploy this app as a serverless-only service. The existing Supabase schema is already provisioned; do not reapply the SQL migrations just for hosting. Verify `/api/health`, signup, login, alumni approval, and directory search after deployment.

## Changelog

See [CHANGELOG.md](./CHANGELOG.md) for the frontend integration changes.
