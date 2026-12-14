import { NextResponse } from "next/server";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const user = await getSessionUser();
  if (!hasRole(user, ["COORDINATOR", "MANAGEMENT", "ADMIN"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [
    totalStudents,
    activeStudents,
    totalHosts,
    openOpportunities,
    totalApplications,
    activePlacements,
    completedPlacements,
    completedVisits,
    reviewedReports,
    assessmentAgg,
    faculties,
    auditLogs,
  ] = await Promise.all([
    prisma.student.count(),
    prisma.student.count({ where: { user: { status: "ACTIVE" } } }),
    prisma.hostOrganization.count(),
    prisma.internshipOpportunity.count({ where: { status: "OPEN" } }),
    prisma.application.count(),
    prisma.placement.count({ where: { status: "ACTIVE" } }),
    prisma.placement.count({ where: { status: "COMPLETED" } }),
    prisma.visit.count({ where: { status: "COMPLETED" } }),
    prisma.report.count({ where: { status: "REVIEWED" } }),
    prisma.assessment.aggregate({ _avg: { score: true } }),
    prisma.faculty.findMany({
      include: {
        programmes: {
          include: {
            students: { select: { internship_status: true } },
          },
        },
      },
      orderBy: { code: "asc" },
    }),
    prisma.auditLog.findMany({
      include: { user: { select: { email: true, role: true } } },
      orderBy: { created_at: "desc" },
      take: 25,
    }),
  ]);

  const facultyBreakdown = faculties.map((f) => {
    const allStudents = f.programmes.flatMap((p) => p.students);
    return {
      code: f.code,
      faculty: f.name,
      studentCount: allStudents.length,
      placedCount: allStudents.filter(
        (s) => s.internship_status === "PLACED" || s.internship_status === "COMPLETED"
      ).length,
    };
  });

  return NextResponse.json({
    summary: {
      totalStudents,
      activeStudents,
      totalHosts,
      openOpportunities,
      totalApplications,
      activePlacements,
      completedPlacements,
      completedVisits,
      reviewedReports,
      avgScore: Number(assessmentAgg._avg.score ?? 0).toFixed(2),
    },
    facultyBreakdown,
    auditLogs,
  });
}

