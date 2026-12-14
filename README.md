# Digital LEAP Internship Management System

**Limkokwing University** — Centralized platform for managing student internships from registration through placement, supervision, visitation, assessment, report submission, and management reporting.

## Documentation (Parts A–F)
See [docs/system-design.md](./docs/system-design.md) for:
- **Part A:** Conceptual Entity Relationship Diagram
- **Part B:** Logical / Physical ER Diagram (PostgreSQL 3NF)
- **Part C:** Relationships & Referential Integrity
- **Part D:** Data Dictionary
- **Part E:** System Architecture
- **Part F:** Security Design (RBAC & Controls)

## Setup (Next.js + Neon PostgreSQL)

1. Copy `.env.example` to `.env` and add your Neon connection string:
   ```bash
   cp .env.example .env
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Initialize the Neon PostgreSQL schema:
   ```bash
   npm run db:init
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000` and click **Seed Demo Data** to populate all 5 stakeholder roles (password: `Leap@2026`).

