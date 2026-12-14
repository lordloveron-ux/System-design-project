# Digital LEAP Internship Management System — System Design & User Guide

**Institution:** Limkokwing University of Creative Technology (Sierra Leone) — LEAP Internship Office  
**Academic Cycle:** 2026 / 2027

---

## 1. System Overview & Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Framework** | Next.js `15.5.29` (App Router) & React `19.0.0` | Full-stack SSR, client dashboard, and REST API routes |
| **Language** | TypeScript `5.8.2` + Zod `4.6.7` | End-to-end type safety and request payload validation |
| **Styling** | Tailwind CSS `4.0.14` + `lucide-react` | Enterprise UI components and responsive layout |
| **Database & ORM** | Neon Serverless PostgreSQL + Prisma `6.19.3` | Relational persistence across 17 normalized tables |
| **Authentication** | `jose` (`HS256` JWT in HTTP-only cookie `leap_session`) + `bcryptjs` | Stateless signed sessions (7-day or 8-hour expiry) and salted password hashing |

---

## 2. Role-Based Access Control (6-Role RBAC)

All authenticated accounts carry one `UserRole` and one `UserStatus` (`PENDING`, `ACTIVE`, or `SUSPENDED`). Only `ACTIVE` users may sign in.

| Role | Primary Responsibilities | Accessible Dashboard Tabs |
| :--- | :--- | :--- |
| **Student** (`STUDENT`) | Self-register (`PENDING`), browse `OPEN` opportunities, submit applications, upload `.pdf`/`.docx` reports (`WEEKLY`, `MIDTERM`, `FINAL`), view placements, logs, visits, and assessments | Overview, Opportunities & Apps, Placements, Supervisions, Visits, Assessments, Reports |
| **LEAP Coordinator** (`COORDINATOR`) | Activate `PENDING` students & host supervisors, manage host organizations & MoUs, approve/reject applications (creating placements), assign academic supervisors, review reports | Overview, Students & Accounts, Hosts & Supervisors, Opportunities & Apps, Placements, Supervisions, Visits, Assessments, Reports, Management Reports |
| **Academic Supervisor** (`ACADEMIC_SUPERVISOR`) | View assigned interns (faculty-scoped, `max_students` cap), log weekly supervisions, schedule/complete `ONSITE` or `VIRTUAL` visits, submit academic assessments (`0–100`), review reports | Overview, Students & Accounts, Placements, Supervisions, Visits, Assessments, Reports |
| **Host Supervisor** (`HOST_SUPERVISOR`) | Self-register (`PENDING`) or be added by staff, publish/update company internship postings, view assigned interns, submit host assessments (`0–100`), review student reports | Overview, Opportunities & Apps, Placements, Supervisions, Visits, Assessments, Reports |
| **University Management** (`MANAGEMENT`) | Read-only institutional oversight across students, hosts, placements, faculty placement charts, CSV export, print reporting, and audit logs | Overview, Students & Accounts, Hosts & Supervisors, Opportunities & Apps, Placements, Supervisions, Visits, Assessments, Reports, Management Reports |
| **System Admin** (`ADMIN`) | Full operational + master-data control: create staff accounts (`COORDINATOR`, `ACADEMIC_SUPERVISOR`, `MANAGEMENT`, `ADMIN`), manage Faculties & Programmes, update roles/statuses, reset user passwords | All 11 tabs including Admin & Master Data |

---

## 3. Database Architecture (Entity-Relationship Diagram)

All 17 PostgreSQL tables use UUID primary keys and `onDelete: Restrict` referential integrity.

```mermaid
erDiagram
    User ||--o| Student : "has profile"
    User ||--o| Coordinator : "has profile"
    User ||--o| AcademicSupervisor : "has profile"
    User ||--o| HostSupervisor : "has profile"
    User ||--o{ Assessment : "submits"
    User ||--o{ Notification : "receives"
    User ||--o{ AuditLog : "recorded in"

    Faculty ||--o{ Programme : "offers"
    Faculty ||--o{ AcademicSupervisor : "supervises"
    Programme ||--o{ Student : "enrolls"

    HostOrganization ||--o{ HostSupervisor : "employs"
    HostOrganization ||--o{ InternshipOpportunity : "posts"

    Student ||--o{ Application : "submits"
    InternshipOpportunity ||--o{ Application : "receives"
    Coordinator ||--o{ Application : "reviews"

    Application ||--o| Placement : "results in"
    AcademicSupervisor ||--o{ Placement : "assigned to"
    HostSupervisor ||--o{ Placement : "mentors"

    Placement ||--o{ Supervision : "tracks"
    AcademicSupervisor ||--o{ Supervision : "logs"
    Placement ||--o{ Visit : "schedules"
    AcademicSupervisor ||--o{ Visit : "conducts"
    Placement ||--o{ Assessment : "evaluated by"
    Placement ||--o{ Report : "collects"
```

---

## 4. End-to-End Internship Lifecycle

```mermaid
flowchart LR
    A["1. Registration (PENDING)"] --> B["2. Account Activation (ACTIVE)"]
    B --> C["3. Opportunity Published (OPEN)"]
    C --> D["4. Student Applies (PENDING)"]
    D --> E["5. Coordinator Approves -> Placement (ACTIVE)"]
    E --> F["6. Weekly Supervisions & Site Visits"]
    F --> G["7. Final Report (.pdf/.docx) & Dual Assessments"]
    G --> H["8. Management Analytics & Audit Trail"]
```

---

## 5. API Endpoint Reference

| Category | Endpoint | Methods | Access / Purpose |
| :--- | :--- | :--- | :--- |
| **Auth** | `/api/auth/login` | `POST` | Sign in by Email or Student ID (`ACTIVE` users only) |
| **Auth** | `/api/auth/register` | `POST` | Public `STUDENT` and `HOST_SUPERVISOR` registration (`PENDING`) |
| **Auth** | `/api/auth/logout` | `POST` | Revoke `leap_refresh` token and clear cookies |
| **Auth** | `/api/auth/refresh` | `POST` | Rotate `leap_refresh` and issue a fresh 15-minute `leap_session` |
| **Auth** | `/api/auth/me` | `GET` | Current session user and role profile |
| **Auth** | `/api/auth/password` | `POST` | Authenticated self-service password update |
| **Auth** | `/api/auth/forgot-password` | `POST` | Send 30-minute single-use password reset link via Gmail SMTP / Resend |
| **Auth** | `/api/auth/reset-password` | `POST` | Complete self-service password reset using email token |
| **Public Lookup** | `/api/programmes` | `GET` | Faculties, Programmes, and Host Organizations for registration |
| **Health** | `/api/health` | `GET` | Service health check |
| **Students** | `/api/students` | `GET`, `PATCH` | List students; Coordinator/Admin account activation/suspension |
| **Hosts** | `/api/hosts` | `GET`, `POST`, `PATCH` | Manage Host Organizations, MoU status (`NONE`/`PENDING`/`SIGNED`), and Host Supervisors |
| **Opportunities** | `/api/postings` | `GET`, `POST`, `PATCH` | Publish and manage internship postings (`OPEN`/`CLOSED`/`FILLED`) |
| **Applications** | `/api/applications` | `GET`, `POST`, `PATCH` | Student apply/withdraw; Coordinator/Admin approve (creates Placement) or reject |
| **Placements** | `/api/placements` | `GET`, `PATCH` | View active/completed placements and reassign Academic Supervisors |
| **Supervisions** | `/api/logs` | `GET`, `POST` | Academic Supervisor weekly supervision logs |
| **Visitations** | `/api/visitations` | `GET`, `POST`, `PATCH` | Academic Supervisor `ONSITE` / `VIRTUAL` site visits (`SCHEDULED`/`COMPLETED`/`CANCELLED`) |
| **Assessments & Grades** | `/api/assessments` | `GET`, `POST` | Dual evaluations (`60%` Academic + `40%` Host) computing Final %, Letter Grade (`A–F`), and `PASS`/`FAIL` |
| **Reports** | `/api/reports` | `GET`, `POST`, `PATCH` | Student `.pdf`/`.docx` upload (max 5 MB) and Coordinator/Supervisor review (`REVIEWED`/`REVISION_REQUESTED`) |
| **Notifications** | `/api/notifications` | `GET`, `PATCH` | In-app notifications and mark-as-read |
| **Analytics** | `/api/analytics` | `GET` | Summary KPIs, faculty breakdown, and recent `AuditLog` trail |
| **Admin Users** | `/api/admin/users` | `GET`, `POST`, `PATCH`, `DELETE` | List users, create active staff accounts, update role/status, reset password, or delete student accounts (`ADMIN` only) |
| **Admin Master** | `/api/admin/master` | `GET`, `POST` | Create and list Faculties and Programmes |
| **Seed Guard** | `/api/seed` | `POST` | Disabled (`403`) in production and whenever `ALLOW_DEMO_SEED !== "true"` |

---

## 6. Security, Data Integrity & Operations

- **No Hard Deletes:** User accounts are soft-suspended (`status = "SUSPENDED"`), and all foreign keys use `onDelete: Restrict` to preserve academic audit history.
- **Production Seed Lock:** `POST /api/seed` returns `403 Forbidden` in production or when `ALLOW_DEMO_SEED !== "true"`, and requires an `ADMIN` session even when enabled.
- **Report Upload Validation:** `POST /api/reports` enforces `.pdf` / `.docx` extension and MIME validation with a `5 MB` size limit.
- **Database Utilities:**
  - `node prisma/check-counts.mjs` — inspects row counts across all 17 tables.
  - `node prisma/clear-data.mjs` — clears operational/test records while preserving the `ADMIN` account (`admin@limkokwing.edu.sl`) and `Faculty`/`Programme` master data.

---

## 7. Quick Role-by-Role User Guide

1. **System Admin:** Sign in -> **Admin & Master Data** to add Faculties/Programmes, create **LEAP Coordinator**, **Academic Supervisor**, and **Management** accounts, or reset any user's password.
2. **Student:** Click **Student Register** on the sign-in screen -> wait for Coordinator/Admin activation -> sign in with Email or Student ID -> apply under **Opportunities & Apps** -> upload `.pdf`/`.docx` reports under **Reports**.
3. **Host Supervisor:** Register via the **Industry Partner / Host Supervisor** card (or be added by Admin/Coordinator under **Hosts & Supervisors**) -> once activated, publish postings under **Opportunities & Apps**, review reports under **Reports**, and submit evaluations under **Assessments**.
4. **LEAP Coordinator:** Monitor the **Pending Action Queue** on Overview -> activate Students/Hosts -> approve Applications to generate Placements -> review Reports.
5. **Academic Supervisor:** Log weekly check-ins under **Supervisions**, schedule/complete **Visits**, submit **Assessments**, and review **Reports**.
6. **University Management:** Open **Management Reports** for faculty placement charts, **Student Final Grades (60% Academic / 40% Host)**, CSV export, print view, and audit log review.

---

## 8. Security Hardening & Neon Database Backup / Restore Routine

### Security Controls
- **Account Lockout:** After **5 consecutive failed login attempts**, the account is locked for **15 minutes** (`failed_login_attempts`, `locked_until` on `User`), logged as `USER_ACCOUNT_LOCKED`.
- **Rate Limiting:** Sliding-window limits applied to `/api/auth/login` (`10 / 5 min`), `/api/auth/register` (`10 / 10 min`), `/api/auth/password` (`10 / 10 min`), `/api/auth/forgot-password` (`5 / 15 min`), `/api/auth/reset-password` (`10 / 15 min`), and `/api/auth/refresh` (`30 / 1 min`).
- **Short-Lived Access + Refresh Tokens:** `leap_session` JWT expires in **15 minutes**; `leap_refresh` is an HTTP-only SHA-256-hashed database token (`refresh_tokens` table) rotated via `POST /api/auth/refresh` and revoked on logout or password change/reset.
- **Email Password Reset:** Users request a 30-minute single-use reset link (`/api/auth/forgot-password` -> `/reset-password?token=...` -> `/api/auth/reset-password`, `password_resets` table) delivered via Gmail SMTP (`nodemailer`) or Resend.
- **Security Headers & CSRF Protection:** [next.config.ts](file:///c:/Users/Aaron/Desktop/System%20Design%20Project/next.config.ts) sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and `X-XSS-Protection`; [middleware.ts](file:///c:/Users/Aaron/Desktop/System%20Design%20Project/src/middleware.ts) enforces `Sec-Fetch-Site` and `Origin`/`Host` validation on mutating `/api/*` requests.

### Neon PostgreSQL Backup & Restore Routine
1. **Continuous Point-in-Time Recovery (Neon Native):**
   - Neon retains WAL history for instant branch-based restore (`neon branches create --parent main --timestamp ...`) before any schema migration or bulk operation.
2. **Scheduled Daily Logical Backups (`pg_dump`):**
   - Run a daily automated backup at `02:00 UTC` using `DIRECT_URL`:
     ```bash
     pg_dump "$DIRECT_URL" --format=custom --no-owner --no-acl --file="backups/leap_neondb_$(date +%F).dump"
     ```
   - Retain daily backups for **14 days** and weekly backups for **90 days** in encrypted off-site storage.
3. **Monthly Restore Drill:**
   - Restore the latest `.dump` into a temporary Neon branch and run `node prisma/check-counts.mjs` to verify data integrity without touching production.

