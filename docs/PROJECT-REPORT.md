# RVCE Connect — Project Report

## Project title

**RVCE Connect: A Secure Student–Alumni Networking, Mentorship and Opportunity Platform**

## Abstract

RVCE Connect is a role-aware web platform intended to strengthen connections between RVCE students and alumni. Students can build a profile, discover approved and visible alumni using professional and academic filters, and send connection or mentorship requests. Alumni can publish professional profiles, configure contact-field visibility, respond to requests, and contribute opportunities. The application also includes authentication and recovery flows, profile-photo upload, opportunity discovery, messaging and notification APIs, reporting and administrative workflows. The web application is built with Next.js and TypeScript, while Supabase provides authentication and PostgreSQL data services. A custom Node.js server hosts Next.js together with Socket.IO. The repository includes a Render Blueprint for deployment.

This report describes the implemented repository and its documented deployment design. Features marked as API-only or dependent on external configuration should not be presented as fully validated production behavior without deployment and end-to-end evidence.

## Problem statement

Students often have difficulty finding relevant alumni, identifying people whose experience matches a career goal, and initiating a structured interaction. Alumni contact information also needs privacy controls, and institutions need a way to review alumni claims and moderate shared content. RVCE Connect addresses these needs through a searchable, approval-aware directory and a controlled request workflow, supported by a broader set of networking and moderation APIs.

## Objectives

- Provide a college-oriented digital space for student and alumni profiles.
- Enable filtering of alumni by company, department/course, graduation year, professional domain, job title and skill.
- Support explicit connection and mentorship requests with request status handling.
- Protect personal information through profile visibility and per-contact-field settings.
- Provide an opportunity listing and review workflow.
- Establish authenticated APIs for messaging, notifications, reporting and administration.
- Deploy the persistent Node.js application on Render and use Supabase for identity and data services.

## System overview

| Layer | Implementation |
|---|---|
| Web application | Next.js App Router, React, TypeScript |
| Styling and UI | Tailwind CSS and React components |
| Authentication | Supabase Auth with session-aware server/client integration |
| Data | Supabase PostgreSQL, schema migrations, database functions and Row Level Security (RLS) |
| API | Next.js route handlers with validation and structured response envelopes |
| Realtime transport | Socket.IO on the same custom Node.js server; REST endpoints are also provided |
| Hosting blueprint | Render Node web service, `npm start`, health check at `/api/health` |

## Main modules and implemented capabilities

### 1. Identity and onboarding

The application provides sign-up, sign-in, sign-out, email confirmation/callback handling, forgotten-password and password-reset flows. Signup is designed for the configured college email domain, with application and database configuration expected to agree. Student and alumni onboarding capture academic and professional profile information. Profile completion controls access to student discovery.

### 2. Profiles and privacy

Members can view and update their own profiles. Alumni profiles can include company, job title, domain, skills, biography, experience and mentorship availability. Profile-photo upload accepts JPEG, PNG or WebP files up to 3 MB as documented in the README. Alumni can control directory visibility and whether LinkedIn, GitHub, professional email and phone fields are shown. Public discovery is restricted to completed, active, approved and visible alumni.

### 3. Alumni discovery — highlighted migration

The migration [`202612090003_discovery_search.sql`](../supabase/migrations/202612090003_discovery_search.sql) defines the `search_alumni` PostgreSQL RPC. It supports optional filters for company, course/department, graduation year, professional domain, job title and skill; pagination; and sorting by name or graduation year. The RPC checks the caller’s account state and role, requires a completed active student profile for student search, and limits returned alumni to eligible profiles. Contact fields are conditionally returned according to each alumnus’s visibility settings. Execution is revoked from anonymous/public roles and granted to authenticated users.

The alumni API validates query parameters and calls this database function. The database function is the authoritative search and disclosure boundary, rather than relying only on client-side filtering. This makes the discovery workflow more privacy-conscious and consistent.

### 4. Connection and mentorship requests

Students can create requests to eligible alumni. The database workflow checks active roles, alumni approval/visibility, request type and message constraints, and mentorship availability when applicable. Alumni can accept or decline requests. Request listing and status changes are exposed through authenticated API routes. Database constraints prevent duplicate pending requests for the same student/alumnus pair.

### 5. Opportunities

The platform includes opportunity listing and filtering, with opportunity states designed for moderation (pending, published, rejected and closed). Alumni can submit opportunities for review; published opportunities can be discovered by members. Admin API routes support opportunity moderation. The repository documents frontend opportunity browsing and API-backed administration.

### 6. Messaging and notifications

Authenticated REST endpoints provide conversation/message operations and notification operations. The custom server runs Socket.IO alongside Next.js, allowing realtime message delivery for authorized participants. The documented security model requires an active account and an accepted connection for messaging. **Important scope note:** the feature checklist says the messaging and notification APIs exist, but there is no complete messaging or notification UI in the current frontend. Describe these as backend/API capabilities unless the UI has since been added and verified.

### 7. Reports and administration

The backend includes reporting and admin endpoints for alumni review, reports, user actions and statistics. The frontend includes alumni review and a profile-report form. The feature checklist notes that full admin moderation screens are not present, so avoid claiming complete admin dashboards. Admin access is based on database role checks; signup metadata is not permitted to grant administrator privileges.

## Five phases of DTL

The institution’s exact DTL rubric was not present in the inspected project files. The following is a presentation-ready mapping to the commonly used **Design Thinking Lab** sequence. Rename phase labels if RVCE’s official DTL template uses different wording.

### Phase 1 — Empathize

The project focuses on the student–alumni relationship. The user needs reflected in the solution are: students need to locate alumni relevant to a target company, domain or skill; alumni need a manageable way to receive structured requests; and both groups need confidence that profiles and contact details are not exposed indiscriminately. This phase should be backed in the final submission by actual interview notes, survey results or observation records if those were collected. No such research evidence was found in the inspected repository, so do not invent participant counts or quotations.

### Phase 2 — Define

The problem was framed as a lack of a single, structured and privacy-aware channel for RVCE students to discover relevant alumni and initiate purposeful career or mentorship conversations. The resulting design requirements include role-aware onboarding, trustworthy alumni visibility, multidimensional search, controlled contact disclosure, request status management and moderation of shared opportunities.

### Phase 3 — Ideate

The solution combines a searchable alumni directory with profile-based filtering and explicit request types (connection or mentorship). Supporting ideas implemented in the repository include college-domain signup validation, alumni approval, profile privacy controls, opportunity sharing, notifications, reports, administrative APIs and a realtime messaging backend. The emphasis is on making discovery and outreach contextual rather than exposing a generic list of contacts.

### Phase 4 — Prototype

The prototype is a full-stack web application with role-specific pages for authentication, onboarding, profile management, alumni discovery, alumni details, requests, opportunities and review flows. Next.js route handlers connect the interface to Supabase. PostgreSQL migrations define data structures, RLS policies and RPC functions. The discovery migration is a key prototype component because it consolidates filtering, pagination, authorization and privacy-aware field selection in the database. Render configuration is supplied through `render.yaml`.

### Phase 5 — Test

The repository includes Vitest tests and documents mocked tests for signup-domain enforcement, a connection request and REST message sending. Type checking, linting and production build scripts are available. However, database-backed behavior requires a configured non-production Supabase project for end-to-end validation. The README calls for validation of migrations, storage policies, signup confirmation, request acceptance, connected-only messaging, admin permissions and the `/api/health` endpoint. The report therefore distinguishes implemented/tested code paths from live database and deployment checks; do not claim successful user testing, performance benchmarks or production uptime without recorded evidence.

## Novelty and distinctive contribution

The novelty is primarily in the **combination and workflow design**, not in claiming a new search algorithm:

1. **Contextual alumni discovery:** a single query can narrow alumni by academic cohort and professional dimensions (company, domain, job title and skills), making the directory more useful for targeted career exploration.
2. **Privacy-aware search at the data boundary:** the discovery RPC filters for active, completed, approved and visible alumni, conditionally returns contact fields based on owner preferences, and is callable only by authenticated users. This is stronger than simply hiding fields in the interface.
3. **Structured transition from discovery to action:** students can move from finding a relevant alumnus to sending either a connection or mentorship request, with eligibility and duplicate-pending-request checks in the backend.
4. **Trust-oriented community design:** alumni approval, college-domain signup configuration, opportunity review, reports and admin APIs provide mechanisms for a more accountable institution-focused network.
5. **Integrated deployment architecture:** the project combines a conventional Next.js experience and REST API with a same-origin Socket.IO server, while using Supabase for managed authentication and PostgreSQL services. Render hosts the persistent Node process; Supabase remains the external backend service.

These are project-level differentiators. They should be described as design and implementation contributions, not as experimentally proven improvements unless comparative evaluation is conducted.

## Outcomes and deliverables

- A Next.js/TypeScript student–alumni networking application with documented role-aware routes and workflows.
- A Supabase-backed schema and migration chain covering profiles, discovery, requests, opportunities, messaging, reports and administration.
- A privacy-aware alumni search RPC with filters, sorting and pagination.
- Authenticated REST APIs and a Socket.IO messaging server.
- A Render Blueprint specifying the Node service, production build/start commands and `/api/health` health check.
- OpenAPI documentation, a feature checklist, and automated test scripts.

## Render hosting and deployment description

The repository contains a Render Blueprint in [`render.yaml`](../render.yaml). It defines a Node web service named `rvce-connect` on the free plan, builds with `npm ci --include=dev && npm run build`, starts with `npm start`, and checks `/api/health`. The app is not serverless-only: the custom Node process is needed to run Socket.IO alongside Next.js. Supabase supplies authentication and database services; Render hosts the application server.

The Blueprint expects `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to be configured in Render. It derives `NEXT_PUBLIC_SITE_URL` from Render’s service URL and sets `COLLEGE_EMAIL_DOMAIN` to `rvce.edu.in` by default. Supabase Auth’s site URL and redirect allowlist must match the deployed URL. The README warns that Render free services may spin down after inactivity, delaying the first request and interrupting realtime socket sessions.

**Deployment claim for the presentation:** say “configured for deployment on Render” unless the live service URL and a successful health check have been verified. If already deployed, include the actual public URL and date of verification; neither was supplied in the inspected files.

## Results and evaluation

The project demonstrates a working architectural path from authenticated membership to alumni discovery and request workflows, with clear API and database responsibilities. The search implementation supports six dimensions (company, course/department, graduation year, domain, job title and skill), two paging controls (page and page size), and three sort options (name ascending, name descending and graduation year descending).

No measured adoption, search accuracy, latency, user satisfaction, or live uptime data was found. For a defensible evaluation, record: (1) number and role of test participants, (2) task completion rate for finding and contacting a relevant alumnus, (3) time to complete each task, (4) privacy/authorization test outcomes, and (5) deployment health-check observations. Clearly label any future values as measured results.

## Limitations and future scope

- Messaging and notification frontend experiences are incomplete according to the feature checklist, although APIs and Socket.IO support exist.
- Admin APIs exceed the currently documented admin UI; moderation usability can be expanded.
- Real-user research evidence and quantitative evaluation are not present in the repository.
- Database-backed behavior must be validated against a configured Supabase staging project.
- Render free-tier spin-down can affect responsiveness and realtime sessions.
- Future work can add a complete messaging/notification interface, richer admin moderation screens, optional calendar/meeting coordination, improved search ranking, and a formal pilot evaluation. These should be presented as future scope unless implemented.

## Conclusion

RVCE Connect is a college-focused networking platform that brings together verified alumni discovery, privacy controls, structured connection and mentorship requests, opportunity sharing and supporting communication/moderation APIs. Its strongest contribution is the combination of targeted search with database-enforced eligibility and contact visibility, followed by a purposeful request workflow. The project uses a practical full-stack architecture—Next.js and TypeScript, Supabase Auth/PostgreSQL, and Socket.IO—with a Render deployment blueprint. Claims about live hosting, end-to-end behavior and user impact should be accompanied by current deployment and evaluation evidence.

## Suggested presentation outline

1. Title and team/guide details
2. Problem and motivation
3. Target users and needs (add actual DTL research evidence)
4. Problem definition and objectives
5. Proposed solution and user journey
6. Architecture and technology stack
7. Alumni discovery: filters, privacy and authorization
8. Connection/mentorship and opportunity workflows
9. Five DTL phases and prototype evolution
10. Novelty and differentiators
11. Outcomes, testing and Render deployment
12. Limitations, future scope and conclusion

## Suggested poster content

**RVCE CONNECT** — *Secure Student–Alumni Discovery, Mentorship & Opportunities*

**Challenge:** Students need a trusted way to find relevant alumni and start purposeful career conversations.

**Solution:** Role-aware profiles, approval-based alumni directory, multidimensional search, privacy controls, connection/mentorship requests, opportunities and communication APIs.

**Novelty:** Search and contact disclosure are enforced in a database RPC; discovery connects directly to structured outreach; alumni approval and moderation support trust.

**Technology:** Next.js • TypeScript • Supabase Auth/PostgreSQL • Socket.IO • Render

**Outcome:** A full-stack prototype and Render deployment blueprint. Add a verified live URL, QR code, team members, guide, department and measured evaluation results before printing.

**DTL journey:** Empathize → Define → Ideate → Prototype → Test

**Future scope:** Complete messaging/notification and admin interfaces; conduct a measured student/alumni pilot.

## Details to fill before submission

- Team member names, USNs, section and contact details
- Faculty guide and department/institution formatting requirements
- Interview/survey evidence used in DTL phases 1–2
- Supabase staging/live validation and test results
- Render public URL and date of successful `/api/health` verification
- Screenshots of core workflows and poster QR code, if desired
