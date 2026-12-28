# DecisionHub frontend

## Run locally

1. Copy `.env.example` to `.env.local` and set `VITE_API_BASE_URL` to the Spring
   Boot API origin. The default is `http://localhost:8080`.
2. Install dependencies with `npm ci`.
3. Start the frontend with `npm run dev`.

The backend must be running and allow the frontend origin (`http://localhost:5173`)
through CORS for authentication requests to work.

## Authentication routes

- `/` — colorful role-selection welcome page for users, administrators, and
  community moderators
- `/login` and `/user/login` — user sign-in
- `/register` and `/user/register` — public user registration (new accounts
  receive the `USER` role)
- `/admin/login` — administrator sign-in
- `/admin/register` — administrator account setup information; public admin
  registration is disabled. Configure the initial administrator through the
  backend bootstrap settings.
- `/moderator/login` — community moderator sign-in
- `/moderator/register` — moderator access information; register as a user and
  ask an administrator to assign the `COMMUNITY_MODERATOR` role
- `/forgot-password` — request a password reset email
- `/reset-password?token=...` — set a new password from the email link
- `/Dashboard.html` — authenticated dashboard selected by the account role:
  user workspace, administrator dashboard, or community moderator dashboard

The frontend stores the JWT in `sessionStorage` and validates a saved session
with `GET /api/auth/me`. Login, registration, and password reset use the
corresponding `/api/auth/*` endpoints.

Administrators can view registered users and assign user roles through the
protected `/api/admin/users` endpoints. The frontend prevents changing the
signed-in administrator's own role; the backend also enforces that rule.

## Content moderation

Users can report discussion comments from the Discussions page. Community
moderators and administrators can review reports from **Content Moderation**
in their dashboard, then dismiss a report or remove the reported comment and
its replies. Report records retain a snapshot of removed comments for review
history.

The backend exposes `POST /api/reports/comments/{commentId}` for reporting,
`GET /api/moderator/reports` for the protected review queue, and
`PATCH /api/moderator/reports/{reportId}/review` for moderator actions. Apply
`database/migrations/V5__create_content_reports.sql` to the database before
using this workflow when Flyway is disabled.

## Admin audit logs

Administrators can open **System Logs** from the administrator dashboard to
review the latest audit events, filter by severity/module/time window, search
the stream, and view activity charts. The API returns at most 250 recent
records from `GET /api/admin/audit-logs`. Successful admin role/account-status
changes, decision-board create/update/delete actions, and comment report/review
actions are recorded. IP addresses are not currently captured.

Flyway creates or updates the audit-log table and severity column with
`database/migrations/V12__add_audit_log_severity.sql`.
