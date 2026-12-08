# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- Primary: students, industry mentors, faculty advisors, and OJT administrators in a school/department on-the-job training program.
- Context: they use the system during active OJT placements to record daily work, review progress, and manage program records (not a one-off demo-only audience).

## Product Purpose
- Provide one trusted record trail for OJT: placements, attendance/time logs, daily task logs, documents, and supervisor/admin actions.
- Success means each participant can complete their role's tasks with clear status and an auditable record from placement start to completion/sign-off.

## Positioning
- An end-to-end OJT operations record, not a generic spreadsheet/forms workflow: attendance, logs, documents, and two-step review live in one system with role-based actions and server-side timestamps/status.

## Operating Context
- Runs locally in a Laragon environment (Vite frontend + Laravel API + MariaDB/MySQL).
- Used by role-based accounts (student, mentor, advisor, admin). Demo seed data/accounts exist for local development.
- Core workflows evidenced in code: clock in/out, submit daily logs, upload/download documents, mentor/advisor review flow, admin setup of companies/supervisors/placements.

## Capabilities and Constraints
- Confirmed capabilities: auth/accounts; role/permission-aware access; placement management; required hours and shift schedule; server-side attendance timestamps; daily log submission; secure document upload/download; two-step review/approval trail.
- Constraints: local/Laragon deployment context for now; no production deployment requirements confirmed.
- No real school name/branding/assets to preserve yet (neutral OJT identity for now).
- Accessibility: needs an accessibility baseline (WCAG AA-level practices) for real student/staff use.
- Undecided/open: official school name/branding, exact school-specific forms/required fields, production hosting/data policies, and any specific assistive-technology/user-need requirements.

## Brand Commitments
- None confirmed. Current identity is a neutral "OJT Manager / OJT Records Office" working name used in the UI/repo.

## Evidence on Hand
- `README.md` (setup, local run, demo accounts, endpoint overview).
- `root-project/backend/routes/api.php` (API surface for auth, placements, attendance, daily logs, documents, admin setup).
- `root-project/frontend/src/screens/*` and `root-project/frontend/src/components/*` (existing role/screen UI: auth, today/attendance-log flow, placements, documents, admin setup).
- `root-project/frontend/AGENTS.md` (frontend stack/conventions).
- Absence: no real school branding/assets, no school-specific form templates, no production/compliance policy documents.

## Product Principles
- One source of truth: every OJT action leaves a clear, attributable record.
- Role-appropriate clarity: each user sees what they need to do next and the status of approvals.
- Trust over convenience hacks: time/status are system-recorded where it matters (e.g., server-side timestamps).
- Practical for real program operations: fit actual school/mentor/student workflows, not just demo clicks.
- Accessible by default: usable with clear labels, keyboard/focus, and readable status/tone.

## Accessibility & Inclusion
- Target WCAG AA-level practices as the baseline for real student/staff use.
- No specific assistive-technology or individual user-need constraints confirmed yet (open).
