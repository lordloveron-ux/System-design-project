# Digital LEAP Internship Management System

**Limkokwing University of Creative Technology (Sierra Leone)** — Centralized enterprise platform for managing student internships from registration through placement, weekly logbooks, supervision, site visitations, 60/40 assessments & certificates, report submission, and management reporting.

## Documentation
- **[SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md):** Full architecture, 6-role RBAC matrix, ERD, API reference, security controls, and Neon backup/restore routine.
- **[docs/system-design.md](./docs/system-design.md):** Conceptual & physical ER diagrams, data dictionary, and security design.

## Setup (Next.js + Neon PostgreSQL)

1. Create a `.env` file in the project root with your Neon PostgreSQL and JWT settings (plus optional Gmail SMTP for password resets and workflow emails):
   ```env
   DATABASE_URL="postgresql://..."
   DIRECT_URL="postgresql://..."
   JWT_SECRET="your-32-char-random-secret"

   # Optional: Gmail SMTP for password reset & workflow notifications
   SMTP_HOST="smtp.gmail.com"
   SMTP_PORT="465"
   SMTP_USER="your-email@gmail.com"
   SMTP_PASS="your-16-char-app-password"
   EMAIL_FROM="LEAP Office <your-email@gmail.com>"
   NEXT_PUBLIC_APP_URL="http://localhost:3050"
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Push the Prisma schema to Neon PostgreSQL:
   ```bash
   npm run db:push
   ```
4. Start the development server:
   ```bash
   npx next dev --turbopack -p 3050
   ```
5. Open `http://localhost:3050` and sign in as System Admin (`admin@limkokwing.edu.sl` / `Leap@2026`), or register a Student / Host Supervisor account.
