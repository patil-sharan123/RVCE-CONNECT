# Frontend feature to API checklist

| Frontend feature | API/backend | Status |
|---|---|---|
| Sign up and college email restriction | `POST /api/auth/signup`; database signup-domain trigger | Implemented; requires matching app/database domain configuration and Supabase email confirmation |
| Sign in / session | Supabase Auth session flow; middleware refreshes session cookies | Implemented |
| Sign out | `POST /api/auth/logout` | Implemented |
| Forgot/reset password | `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `/auth/callback` | Implemented; requires Supabase Auth redirect configuration |
| Own profile view/update | `GET` / `POST /api/profile` | Implemented |
| Profile photo upload | `POST /api/profile/photo` | Implemented; requires photo-storage migration and bucket policy |
| Public member/alumni profile | `GET /api/profiles/{id}` | Implemented |
| Alumni search and filters | `GET /api/alumni` | Implemented with pagination and database search RPC |
| Create/list/respond to connection or mentorship requests | `GET` / `POST /api/requests`, `PATCH /api/requests/{id}` | Implemented with role, duplicate, self-request, and status checks in database RPCs |
| Remove a connection / block a member | `DELETE /api/connections/{id}`, `POST /api/blocks`, `DELETE /api/blocks/{id}` | Implemented as APIs; no dedicated frontend block UI |
| Opportunities list/filter | `GET /api/opportunities` | Implemented; frontend displays pagination, filter, loading/error/empty states |
| Messaging history/send/read | `GET` / `POST /api/conversations/{id}/messages`, `PATCH /api/conversations/{id}/read`, Socket.IO `message:send` / `message:new` | API implemented; no messaging UI in current frontend |
| Notifications | `GET /api/notifications`, `PATCH /api/notifications/{id}` | API implemented; no notification UI in current frontend |
| Report a profile/opportunity/message | `POST /api/reports` | API implemented; profile report UI exists; opportunity/message reporting UI is absent |
| Admin approval/moderation/stats | `/api/admin/alumni`, `/api/admin/reports`, `/api/admin/users/{id}`, `/api/admin/stats` | Admin APIs implemented; admin UI is absent |
| Meetings/bookings | None | Not implemented; no meetings UI or existing data model was identified |
| Posts, comments, likes, Q&A | None | Not implemented; no such feature appears in the current frontend |

Database-backed endpoint behavior is not verified until the migration chain is applied and tested against a non-production Supabase project. `GET /api/health` is available for service/schema reachability.
