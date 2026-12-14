# Digital LEAP Internship Management System — System Design Specification

**Institution:** Limkokwing University  
**Target Stack:** Next.js (App Router, TypeScript) + Prisma ORM + PostgreSQL (Neon Serverless)  
**Document Scope:** Parts A–F (Conceptual ERD, Logical/Physical ERD, Relationships, Data Dictionary, System Architecture, Security Design)

---

## Part A – Entity Relationship Diagram (Conceptual)

The conceptual model captures all core entities across the six stakeholder roles (**Student**, **LEAP Coordinator**, **Academic Supervisor**, **Host Supervisor**, **University Management**, and **Admin**).

```mermaid
erDiagram
    FACULTY ||--o{ PROGRAMME : "offers"
    FACULTY ||--o{ ACADEMIC_SUPERVISOR : "employs"
    PROGRAMME ||--o{ STUDENT : "enrolls"
    USER ||--o| STUDENT : "has profile"
    USER ||--o| COORDINATOR : "has profile"
    USER ||--o| ACADEMIC_SUPERVISOR : "has profile"
    USER ||--o| HOST_SUPERVISOR : "has profile"
    HOST_ORGANIZATION ||--o{ HOST_SUPERVISOR : "employs"
    HOST_ORGANIZATION ||--o{ INTERNSHIP_OPPORTUNITY : "publishes"
    STUDENT ||--o{ APPLICATION : "submits"
    INTERNSHIP_OPPORTUNITY ||--o{ APPLICATION : "receives"
    COORDINATOR ||--o{ APPLICATION : "reviews"
    APPLICATION ||--o| PLACEMENT : "results in"
    ACADEMIC_SUPERVISOR ||--o{ PLACEMENT : "supervises"
    HOST_SUPERVISOR ||--o{ PLACEMENT : "mentors"
    PLACEMENT ||--o{ SUPERVISION : "tracks"
    PLACEMENT ||--o{ VISIT : "undergoes"
    PLACEMENT ||--o{ ASSESSMENT : "evaluated by"
    USER ||--o{ ASSESSMENT : "submits"
    PLACEMENT ||--o{ REPORT : "requires"
    USER ||--o{ NOTIFICATION : "receives"
    USER ||--o{ AUDIT_LOG : "generates"
```

---

## Part B – ER Diagram (Logical / Physical Prisma & PostgreSQL Schema)

The physical schema (`prisma/schema.prisma`) implements 17 normalized 3NF tables with UUID primary keys, strict foreign key constraints (`onDelete: Restrict` on `Student`, `Application`, and `Placement`), and enum-enforced state machines.

```mermaid
erDiagram
    users {
        uuid user_id PK
        string email UK
        string password_hash
        enum role
        enum status
        datetime last_login
        datetime created_at
    }
    faculties {
        uuid faculty_id PK
        string code UK
        string name UK
    }
    programmes {
        uuid programme_id PK
        uuid faculty_id FK
        string name
        enum level
    }
    students {
        uuid student_id PK
        uuid user_id FK, UK
        uuid programme_id FK
        string student_number UK
        string full_name
        int year_of_study
        enum internship_status
    }
    coordinators {
        uuid coordinator_id PK
        uuid user_id FK, UK
        string full_name
        string office
    }
    academic_supervisors {
        uuid supervisor_id PK
        uuid user_id FK, UK
        uuid faculty_id FK
        string full_name
        int max_students
    }
    host_organizations {
        uuid host_id PK
        string name UK
        string sector
        enum mou_status
    }
    host_supervisors {
        uuid host_supervisor_id PK
        uuid host_id FK
        uuid user_id FK, UK
        string full_name
        string position
    }
    internship_opportunities {
        uuid opportunity_id PK
        uuid host_id FK
        string title
        int slots
        date start_date
        date end_date
        enum status
    }
    applications {
        uuid application_id PK
        uuid student_id FK
        uuid opportunity_id FK
        uuid coordinator_id FK
        enum status
    }
    placements {
        uuid placement_id PK
        uuid application_id FK, UK
        uuid supervisor_id FK
        uuid host_supervisor_id FK
        date start_date
        date end_date
        enum status
    }
    supervisions {
        uuid supervision_id PK
        uuid placement_id FK
        uuid supervisor_id FK
        int week_no
        string comments
    }
    visits {
        uuid visit_id PK
        uuid placement_id FK
        uuid supervisor_id FK
        datetime visit_date
        enum visit_type
        enum status
    }
    assessments {
        uuid assessment_id PK
        uuid placement_id FK
        uuid assessor_user_id FK
        enum assessor_role
        decimal score
    }
    reports {
        uuid report_id PK
        uuid placement_id FK
        enum report_type
        string file_url
        enum status
    }
    notifications {
        uuid notification_id PK
        uuid user_id FK
        string message
        boolean is_read
    }
    audit_logs {
        uuid log_id PK
        uuid user_id FK
        string action
        string entity_name
        uuid entity_id
    }

    faculties ||--o{ programmes : "faculty_id"
    faculties ||--o{ academic_supervisors : "faculty_id"
    programmes ||--o{ students : "programme_id"
    users ||--o| students : "user_id"
    users ||--o| coordinators : "user_id"
    users ||--o| academic_supervisors : "user_id"
    users ||--o| host_supervisors : "user_id"
    host_organizations ||--o{ host_supervisors : "host_id"
    host_organizations ||--o{ internship_opportunities : "host_id"
    students ||--o{ applications : "student_id"
    internship_opportunities ||--o{ applications : "opportunity_id"
    coordinators ||--o{ applications : "coordinator_id"
    applications ||--o| placements : "application_id"
    academic_supervisors ||--o{ placements : "supervisor_id"
    host_supervisors ||--o{ placements : "host_supervisor_id"
    placements ||--o{ supervisions : "placement_id"
    placements ||--o{ visits : "placement_id"
    placements ||--o{ assessments : "placement_id"
    placements ||--o{ reports : "placement_id"
    users ||--o{ notifications : "user_id"
    users ||--o{ audit_logs : "user_id"
```

---

## Part C – Relationships & Referential Integrity

- **User Profile Specialization (`1 : 0..1`):** `users` links via unique `user_id` FKs to `students`, `coordinators`, `academic_supervisors`, and `host_supervisors`. Users are never hard-deleted; `status` is set to `SUSPENDED`.
- **Master Data (`1 : N`):** `faculties` → `programmes` → `students`, and `faculties` → `academic_supervisors`.
- **Host & Opportunity (`1 : N`):** `host_organizations` → `host_supervisors` and `internship_opportunities`.
- **M:N Resolution (`applications`):** Resolves `students` ↔ `internship_opportunities` with `UNIQUE(student_id, opportunity_id)`.
- **Atomic Placement (`1 : 1`):** `applications` → `placements` (`application_id` unique) links `academic_supervisors` (enforcing `max_students`) and `host_supervisors` (from the same `host_id`).
- **Monitoring & Evaluation (`1 : N`):** `placements` → `supervisions`, `visits`, `reports`, and `assessments` (`UNIQUE(placement_id, assessor_role)`).
- **Restrict Policy:** `onDelete: Restrict` is enforced across `Student`, `Application`, and `Placement` relations to preserve academic and audit history.

---

## Part D – Data Dictionary (Summary of Core Tables)

1. **`users`**: `user_id` (UUID PK), `email` (Unique), `password_hash`, `role` (`STUDENT | COORDINATOR | ACADEMIC_SUPERVISOR | HOST_SUPERVISOR | MANAGEMENT | ADMIN`), `status` (`PENDING | ACTIVE | SUSPENDED`), `last_login`, `created_at`.
2. **`faculties`**: `faculty_id` (UUID PK), `code` (Unique), `name` (Unique).
3. **`programmes`**: `programme_id` (UUID PK), `faculty_id` (FK), `name`, `level` (`DIPLOMA | BACHELOR | MASTER`).
4. **`students`**: `student_id` (UUID PK), `user_id` (FK Unique), `programme_id` (FK), `student_number` (Unique), `full_name`, `phone`, `year_of_study` (1–4), `internship_status` (`NOT_APPLIED | APPLIED | PLACED | COMPLETED`).
5. **`coordinators`**: `coordinator_id` (UUID PK), `user_id` (FK Unique), `full_name`, `phone`, `office`.
6. **`academic_supervisors`**: `supervisor_id` (UUID PK), `user_id` (FK Unique), `faculty_id` (FK), `full_name`, `phone`, `max_students` (default `10`).
7. **`host_organizations`**: `host_id` (UUID PK), `name` (Unique), `sector`, `address`, `contact_email`, `contact_phone`, `mou_status` (`NONE | PENDING | SIGNED`).
8. **`host_supervisors`**: `host_supervisor_id` (UUID PK), `host_id` (FK), `user_id` (FK Unique), `full_name`, `position`, `phone`.
9. **`internship_opportunities`**: `opportunity_id` (UUID PK), `host_id` (FK), `title`, `description`, `slots` (`> 0`), `start_date`, `end_date` (`> start_date`), `status` (`OPEN | CLOSED | FILLED`).
10. **`applications`**: `application_id` (UUID PK), `student_id` (FK), `opportunity_id` (FK), `coordinator_id` (FK nullable), `cover_letter`, `applied_at`, `status` (`PENDING | APPROVED | REJECTED | WITHDRAWN`).
11. **`placements`**: `placement_id` (UUID PK), `application_id` (FK Unique), `supervisor_id` (FK), `host_supervisor_id` (FK), `start_date`, `end_date`, `status` (`ACTIVE | COMPLETED | TERMINATED`).
12. **`supervisions`**: `supervision_id` (UUID PK), `placement_id` (FK), `supervisor_id` (FK), `week_no`, `comments`, `supervised_at`.
13. **`visits`**: `visit_id` (UUID PK), `placement_id` (FK), `supervisor_id` (FK), `visit_date`, `visit_type` (`ONSITE | VIRTUAL`), `findings` (nullable), `status` (`SCHEDULED | COMPLETED | CANCELLED`).
14. **`assessments`**: `assessment_id` (UUID PK), `placement_id` (FK), `assessor_user_id` (FK), `assessor_role` (`ACADEMIC_SUPERVISOR | HOST_SUPERVISOR`), `score` (`Decimal(5,2)` 0–100), `comments`, `assessed_at`.
15. **`reports`**: `report_id` (UUID PK), `placement_id` (FK), `report_type` (`WEEKLY | MIDTERM | FINAL`), `file_url`, `status` (`SUBMITTED | REVIEWED | REVISION_REQUESTED`), `feedback`, `submitted_at`.
16. **`notifications`**: `notification_id` (UUID PK), `user_id` (FK), `message`, `is_read` (default `false`), `created_at`.
17. **`audit_logs`**: `log_id` (UUID PK), `user_id` (FK nullable), `action`, `entity_name`, `entity_id` (nullable), `created_at`.

---

## Part E – System Architecture

```mermaid
flowchart TB
    UI["Next.js 15 App Router UI (Tailwind CSS)\n6 Role-Specific Portals"] -->|HTTPS| API["Next.js Route Handlers (/api/*)\nZod Validation + JWT RBAC + Row-Level Guards"]
    API -->|Prisma ORM| NEON[("Neon Serverless PostgreSQL\nTLS 1.3 + 17-Table 3NF Schema")]
    API -->|PDF/DOCX <= 5MB| FILES["Report File Storage (/public/uploads/reports)"]
```

---

## Part F – Security Design

- **Authentication:** `bcryptjs` password hashing; `HS256` signed JWT stored in `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookies. New registrations default to `PENDING` and are blocked from signing in (`403`) until activated by a Coordinator or Admin.
- **RBAC + Row-Level Ownership:** Every API endpoint enforces both role permissions and record ownership (e.g., Academic Supervisors can only log supervisions, visits, and assessments on their own `ACTIVE` placements; Host Supervisors can only manage their own host's opportunities and interns; Students can only upload PDF/DOCX reports ≤ 5 MB for their own placements).
- **Atomic Transactions & Auditability:** Application approval, supervisor capacity (`max_students`) checks, slot filling (`FILLED`), notifications, and `audit_logs` execute atomically inside `prisma.$transaction`.
