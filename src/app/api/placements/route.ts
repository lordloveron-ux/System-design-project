import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createNotification, logAuditEvent } from "@/lib/audit";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let where = {};
  if (user.role === "STUDENT") {
    where = { application: { student: { user_id: user.userId } } };
  } else if (user.role === "ACADEMIC_SUPERVISOR") {
    where = { supervisor: { user_id: user.userId } };
  } else if (user.role === "HOST_SUPERVISOR") {
    where = { host_supervisor: { user_id: user.userId } };
  }

  const placements = await prisma.placement.findMany({
    where,
    include: {
      application: {
        include: {
          student: { include: { programme: true } },
          opportunity: { include: { host: true } },
        },
      },
      supervisor: true,
      host_supervisor: { include: { host: true } },
    },
    orderBy: { start_date: "desc" },
  });

  const supervisors =
    user.role === "COORDINATOR" || user.role === "ADMIN"
      ? await prisma.academicSupervisor.findMany({
          include: { faculty: true },
          orderBy: { full_name: "asc" },
        })
      : [];

  return NextResponse.json({ placements, supervisors });
}

const patchPlacementSchema = z.object({
  placementId: z.string().uuid(),
  status: z.enum(["ACTIVE", "COMPLETED", "TERMINATED"]).optional(),
  supervisorId: z.string().uuid().optional(),
});

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["COORDINATOR", "ADMIN"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = patchPlacementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid placement update" }, { status: 400 });
  }

  const existing = await prisma.placement.findUnique({
    where: { placement_id: parsed.data.placementId },
    include: {
      application: { include: { student: true } },
      reports: true,
      assessments: true,
    },
  });
  if (!existing) {
    return NextResponse.json({ error: "Placement not found" }, { status: 404 });
  }

  if (parsed.data.status === "COMPLETED") {
    const hasReviewedFinalReport = existing.reports.some(
      (r) => r.report_type === "FINAL" && r.status === "REVIEWED"
    );
    const hasAcademicAssessment = existing.assessments.some(
      (a) => a.assessor_role === "ACADEMIC_SUPERVISOR"
    );
    const hasHostAssessment = existing.assessments.some(
      (a) => a.assessor_role === "HOST_SUPERVISOR"
    );

    if (!hasReviewedFinalReport || !hasAcademicAssessment || !hasHostAssessment) {
      const missing: string[] = [];
      if (!hasReviewedFinalReport) missing.push("reviewed FINAL report");
      if (!hasAcademicAssessment) missing.push("Academic Supervisor assessment");
      if (!hasHostAssessment) missing.push("Host Supervisor assessment");
      return NextResponse.json(
        { error: `Cannot mark placement COMPLETED. Missing: ${missing.join(", ")}.` },
        { status: 400 }
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const pl = await tx.placement.update({
      where: { placement_id: parsed.data.placementId },
      data: {
        status: parsed.data.status ?? existing.status,
        supervisor_id: parsed.data.supervisorId ?? existing.supervisor_id,
      },
    });

    if (parsed.data.status === "COMPLETED") {
      await tx.student.update({
        where: { student_id: existing.application.student_id },
        data: { internship_status: "COMPLETED" },
      });
    }

    return pl;
  });

  if (parsed.data.status === "COMPLETED") {
    await createNotification({
      userId: existing.application.student.user_id,
      message: "Congratulations! Your internship placement has been marked COMPLETED.",
    });
  }

  await logAuditEvent({
    userId: user!.userId,
    action: "PLACEMENT_UPDATED",
    entityName: "Placement",
    entityId: parsed.data.placementId,
  });

  return NextResponse.json({ placement: updated });
}

