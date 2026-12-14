import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.$transaction([
    prisma.auditLog.deleteMany(),
    prisma.notification.deleteMany(),
    prisma.report.deleteMany(),
    prisma.assessment.deleteMany(),
    prisma.visit.deleteMany(),
    prisma.supervision.deleteMany(),
    prisma.placement.deleteMany(),
    prisma.application.deleteMany(),
    prisma.internshipOpportunity.deleteMany(),
    prisma.hostSupervisor.deleteMany(),
    prisma.hostOrganization.deleteMany(),
    prisma.student.deleteMany(),
    prisma.academicSupervisor.deleteMany(),
    prisma.coordinator.deleteMany(),
    prisma.user.deleteMany({
      where: {
        NOT: { email: "admin@limkokwing.edu.sl" },
      },
    }),
  ]);

  await prisma.user.updateMany({
    where: { email: "admin@limkokwing.edu.sl" },
    data: { status: "ACTIVE", role: "ADMIN" },
  });

  console.log("Cleared all operational data. Preserved Admin login and Faculties/Programmes.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

