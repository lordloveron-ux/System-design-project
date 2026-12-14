# Digital LEAP Internship Management System

**Limkokwing University of Creative Technology (Sierra Leone)** — Centralized enterprise platform for managing student internships from registration through placement, weekly logbooks, academic supervision, site visitations, 60/40 assessments & completion certificates, report submission, and institutional reporting.

## Key Capabilities
- **6-Role Access Control:** Student, LEAP Coordinator, Academic Supervisor, Host Supervisor, University Management, and System Admin.
- **Full Internship Lifecycle:** Self-service registration, MoU-verified host organizations, opportunities & applications, placements, weekly student logbooks, site visitations, `.pdf`/`.docx` report reviews, and printable completion certificates.
- **60/40 Standardized Grading:** Automated weighted scoring (`60%` Academic + `40%` Host) with letter grades (`A–F`), transcript view, and CSV/PDF exports.
- **Enterprise Security:** Account lockout, rate limiting, short-lived JWT + refresh token rotation, CSRF protection, security headers, and self-service email password resets.

## Documentation
- **[SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md):** Full architecture, 6-role RBAC matrix, ERD, API reference, security controls, and database backup/restore routine.
- **[docs/system-design.md](./docs/system-design.md):** Conceptual & physical ER diagrams, data dictionary, and security design.

## Quick Start
```bash
npm install
npm run db:push
npm run dev
```
