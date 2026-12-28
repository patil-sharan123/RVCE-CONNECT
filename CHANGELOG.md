# Changelog

## Backend integration

- Connected signup, logout, password recovery, profile reads/updates, profile photo upload, alumni search, connection requests, and opportunity pagination to server APIs.
- Added frontend validation feedback, empty/loading/error states, search filters, profile visibility controls, and request actions without redesigning the existing pages.
- Added Next.js REST handlers and a same-origin Socket.IO server for member messaging, notifications, reporting, and admin workflows. These APIs do not imply that messaging, notification, or admin screens exist in the frontend.
- Added Supabase migrations for signup-domain enforcement, profile photos, discovery, connections, messaging, admin review, and reports.
- Added tests and documentation; database-backed behavior still requires validation against a configured non-production Supabase project.
