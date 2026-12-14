import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const counts = {
    users: await prisma.user.count(),
    faculties: await prisma.faculty.count(),
    programmes: await prisma.programme.count(),
    students: await prisma.student.count(),
    coordinators: await prisma.coordinator.count(),
    academic_supervisors: await prisma.academicSupervisor.count(),
    host_organizations: await prisma.hostOrganization.count(),
    host_supervisors: await prisma.hostSupervisor.count(),
    internship_opportunities: await prisma.internshipOpportunity.count(),
    applications: await prisma.application.count(),
    placements: await prisma.placement.count(),
    supervisions: await prisma.supervision.count(),
    visits: await prisma.visit.count(),
    assessments: await prisma.assessment.count(),
    reports: await prisma.report.count(),
    notifications: await prisma.notification.count(),
    audit_logs: await prisma.auditLog.count(),
  };

  console.log("Neon PostgreSQL Table Row Counts:");
  console.table(counts);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

