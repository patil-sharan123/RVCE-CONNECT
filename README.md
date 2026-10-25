# RVCE Connect

A Next.js application for the RVCE student and alumni community. The current MVP includes a responsive public landing page, Supabase authentication, a directory of approved and visible alumni, opportunities, profile basics, connection request records, and a PostgreSQL schema with row-level security.

## Requirements

- Node.js 20 LTS and npm
- A Supabase project
- Windows PowerShell (commands below also work in a terminal with npm)

## Run locally

1. Install packages: `npm install`
2. Copy `.env.example` to `.env.local`.
3. In Supabase project settings, copy the project URL and anon/public key into `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. In Supabase SQL Editor, run `supabase/migrations/202610250001_initial.sql`.
5. Start the application: `npm run dev`
6. Open `http://localhost:3000`.

The app does not require or use a service-role key. Do not put secret keys in `NEXT_PUBLIC_*` variables. Supabase Auth email confirmation can be configured under Authentication → URL Configuration; use `http://localhost:3000` locally and your production URL after deployment.

## Features

- `/` public introduction; `/about`, `/privacy`, and `/terms` information pages.
- `/login` student sign-up and sign-in through Supabase Auth.
- `/dashboard`, `/profile`, `/directory`, `/requests`, and `/opportunities` member pages.
- The directory only returns profiles marked approved and visible. Profile cards contain professional information, not private email or phone fields.
- RLS protects profile, alumni, opportunity, request, notification, report, and admin audit records. Connection creation and responses are validated by database functions.
- The migration seeds an editable domain taxonomy. Add companies, alumni, and skills through authenticated administrator operations or Supabase SQL.

## Admin and alumni onboarding

Self-registration creates a student account only. Admin role and verification state cannot be changed by users. A trusted administrator must provision an administrator account through a controlled Supabase procedure, verify alumni claims, and assign the alumni role after checking the person’s identity and graduation details. Do not promote accounts based only on user-supplied metadata. Admin dashboard and CSV import UI are not yet implemented; use reviewed, controlled database operations until that workflow is added.

## Database and storage

The initial migration creates normalized profiles, alumni details, reusable companies/domains/skills, connection requests, opportunities, notifications, reports, and admin audit tables with indexes and RLS policies. It does not create a public storage bucket: profile image upload should be enabled only after adding an authenticated, owner-scoped bucket policy. Migration updates should be added as new timestamped SQL files.

## Validation

- `npm run typecheck` checks TypeScript.
- `npm run lint` runs Next.js linting.
- `npm run build` creates the production build.

No automated test suite is included yet. Test privileged role assignment, profile visibility, request creation, duplicate prevention, and opportunity moderation against a non-production Supabase project before deployment.

## Deploy to Vercel

Import the repository into Vercel, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in project environment settings, run the migration against the intended Supabase project, and deploy. Configure the production domain in Supabase Auth redirect settings. Confirm RLS policies and auth confirmation behavior in a staging deployment before inviting users.

## Git workflow

Create a branch per change, review the migration and RLS changes together with the application code, and never commit `.env.local`. Keep migration files immutable once applied; add a follow-up migration for changes.
