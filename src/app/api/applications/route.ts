import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logAuditEvent } from "@/lib/audit";
import { sendWorkflowEmail } from "@/lib/mailer";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (user.role === "STUDENT") {
    const student = await prisma.student.findUnique({ where: { user_id: user.userId } });
    const applications = student
      ? await prisma.application.findMany({
          where: { student_id: student.student_id },
          include: {
            opportunity: { include: { host: true } },
            student: true,
          },
          orderBy: { applied_at: "desc" },
        })
      : [];
    return NextResponse.json({ applications });
  }

  if (user.role === "HOST_SUPERVISOR") {
    const hs = await prisma.hostSupervisor.findUnique({ where: { user_id: user.userId } });
    const applications = hs
      ? await prisma.application.findMany({
          where: { opportunity: { host_id: hs.host_id } },
          include: {
            opportunity: { include: { host: true } },
            student: { include: { programme: true } },
          },
          orderBy: { applied_at: "desc" },
        })
      : [];
    return NextResponse.json({ applications });
  }

  if (hasRole(user, ["COORDINATOR", "MANAGEMENT", "ADMIN"])) {
    const applications = await prisma.application.findMany({
      include: {
        opportunity: { include: { host: true } },
        student: { include: { programme: true } },
      },
      orderBy: { applied_at: "desc" },
    });
    return NextResponse.json({ applications });
  }

  return NextResponse.json({ applications: [] });
}

const applySchema = z.object({
  opportunityId: z.string().uuid(),
  coverLetter: z.string().max(3000).optional(),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["STUDENT"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = applySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid application payload" }, { status: 400 });
  }

  const student = await prisma.student.findUnique({ where: { user_id: user!.userId } });
  if (!student) {
    return NextResponse.json({ error: "Student profile not found" }, { status: 404 });
  }

  const opportunity = await prisma.internshipOpportunity.findUnique({
    where: { opportunity_id: parsed.data.opportunityId },
  });
  if (!opportunity || opportunity.status !== "OPEN") {
    return NextResponse.json(
      { error: "This internship opportunity is not OPEN for applications." },
      { status: 400 }
    );
  }

  const existingApp = await prisma.application.findUnique({
    where: {
      student_id_opportunity_id: {
        student_id: student.student_id,
        opportunity_id: parsed.data.opportunityId,
      },
    },
  });
  if (existingApp) {
    return NextResponse.json(
      { error: "You have already applied to this opportunity." },
      { status: 409 }
    );
  }

  const application = await prisma.$transaction(async (tx) => {
    const app = await tx.application.create({
      data: {
        student_id: student.student_id,
        opportunity_id: parsed.data.opportunityId,
        cover_letter: parsed.data.coverLetter?.trim() || null,
        status: "PENDING",
      },
    });
    if (student.internship_status === "NOT_APPLIED") {
      await tx.student.update({
        where: { student_id: student.student_id },
        data: { internship_status: "APPLIED" },
      });
    }
    return app;
  });

  await logAuditEvent({
    userId: user!.userId,
    action: "APPLICATION_SUBMITTED",
    entityName: "Application",
    entityId: application.application_id,
  });

  return NextResponse.json({ application }, { status: 201 });
}

const updateAppSchema = z.object({
  applicationId: z.string().uuid(),
  status: z.enum(["APPROVED", "REJECTED", "WITHDRAWN"]),
  supervisorId: z.string().uuid().optional(),
  hostSupervisorId: z.string().uuid().optional(),
});

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = updateAppSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  const app = await prisma.application.findUnique({
    where: { application_id: parsed.data.applicationId },
    include: {
      student: { include: { user: { select: { email: true } } } },
      opportunity: true,
    },
  });
  if (!app) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }

  if (parsed.data.status === "WITHDRAWN") {
    if (user.role !== "STUDENT" || app.student.user_id !== user.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const updated = await prisma.application.update({
      where: { application_id: app.application_id },
      data: { status: "WITHDRAWN" },
    });
    return NextResponse.json({ application: updated });
  }

  if (!hasRole(user, ["COORDINATOR", "ADMIN"])) {
    return NextResponse.json(
      { error: "Only a Coordinator or Admin can approve or reject applications." },
      { status: 403 }
    );
  }

  if (app.status !== "PENDING") {
    return NextResponse.json({ error: `Application is already ${app.status}.` }, { status: 400 });
  }

  const coordinator =
    user.role === "COORDINATOR"
      ? await prisma.coordinator.findUnique({ where: { user_id: user.userId } })
      : null;

  if (parsed.data.status === "REJECTED") {
    const rejected = await prisma.$transaction(async (tx) => {
      const nextApp = await tx.application.update({
        where: { application_id: app.application_id },
        data: {
          status: "REJECTED",
          coordinator_id: coordinator?.coordinator_id ?? null,
        },
      });
      await tx.notification.create({
        data: {
          user_id: app.student.user_id,
          message: `Your application for "${app.opportunity.title}" was REJECTED.`,
        },
      });
      await tx.auditLog.create({
        data: {
          user_id: user.userId,
          action: "APPLICATION_REJECTED",
          entity_name: "Application",
          entity_id: app.application_id,
        },
      });
      return nextApp;
    });

    void sendWorkflowEmail(
      app.student.user.email,
      `Internship Application Rejected — ${app.opportunity.title}`,
      "Application Status: Rejected",
      `Your internship application for <strong>${app.opportunity.title}</strong> was not approved. Please sign in to browse other open opportunities.`
    );

    return NextResponse.json({ application: rejected });
  }

  if (app.opportunity.status !== "OPEN") {
    return NextResponse.json(
      { error: "Cannot approve application: opportunity is no longer OPEN." },
      { status: 400 }
    );
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      let chosenAcadSup = null;
      if (parsed.data.supervisorId) {
        const candidate = await tx.academicSupervisor.findUnique({
          where: { supervisor_id: parsed.data.supervisorId },
          include: {
            _count: { select: { placements: { where: { status: "ACTIVE" } } } },
          },
        });
        if (!candidate) throw new Error("Selected academic supervisor not found.");
        if (candidate._count.placements >= candidate.max_students) {
          throw new Error(
            `Academic supervisor ${candidate.full_name} has reached max_students (${candidate.max_students}).`
          );
        }
        chosenAcadSup = candidate;
      } else {
        const candidates = await tx.academicSupervisor.findMany({
          include: {
            _count: { select: { placements: { where: { status: "ACTIVE" } } } },
          },
        });
        chosenAcadSup = candidates.find((c) => c._count.placements < c.max_students) ?? null;
        if (!chosenAcadSup) {
          throw new Error("No academic supervisor has available capacity (max_students).");
        }
      }

      const hostSup = parsed.data.hostSupervisorId
        ? await tx.hostSupervisor.findFirst({
            where: {
              host_supervisor_id: parsed.data.hostSupervisorId,
              host_id: app.opportunity.host_id,
            },
          })
        : await tx.hostSupervisor.findFirst({
            where: { host_id: app.opportunity.host_id },
          });

      if (!hostSup) {
        throw new Error("No host supervisor found for this host organization.");
      }

      const nextApp = await tx.application.update({
        where: { application_id: app.application_id },
        data: {
          status: "APPROVED",
          coordinator_id: coordinator?.coordinator_id ?? null,
        },
      });

      const placement = await tx.placement.create({
        data: {
          application_id: app.application_id,
          supervisor_id: chosenAcadSup.supervisor_id,
          host_supervisor_id: hostSup.host_supervisor_id,
          start_date: app.opportunity.start_date,
          end_date: app.opportunity.end_date,
          status: "ACTIVE",
        },
      });

      await tx.student.update({
        where: { student_id: app.student_id },
        data: { internship_status: "PLACED" },
      });

      const placementCount = await tx.placement.count({
        where: {
          application: { opportunity_id: app.opportunity_id },
          status: { in: ["ACTIVE", "COMPLETED"] },
        },
      });
      if (placementCount >= app.opportunity.slots) {
        await tx.internshipOpportunity.update({
          where: { opportunity_id: app.opportunity_id },
          data: { status: "FILLED" },
        });
      }

      await tx.notification.createMany({
        data: [
          {
            user_id: app.student.user_id,
            message: `Your application for "${app.opportunity.title}" was APPROVED and your placement is ACTIVE.`,
          },
          {
            user_id: chosenAcadSup.user_id,
            message: `You have been assigned as Academic Supervisor for ${app.student.full_name} (${app.opportunity.title}).`,
          },
          {
            user_id: hostSup.user_id,
            message: `Intern ${app.student.full_name} has been placed under your supervision for "${app.opportunity.title}".`,
          },
        ],
      });

      await tx.auditLog.create({
        data: {
          user_id: user.userId,
          action: "APPLICATION_APPROVED_AND_PLACED",
          entity_name: "Placement",
          entity_id: placement.placement_id,
        },
      });

      return { application: nextApp, placement };
    });

    void sendWorkflowEmail(
      app.student.user.email,
      `Internship Application Approved — ${app.opportunity.title}`,
      "Application Approved & Placement Active",
      `Congratulations! Your application for <strong>${app.opportunity.title}</strong> has been approved and your internship placement is now <strong>ACTIVE</strong>.`
    );

    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Approval failed";
    return NextResponse.json({ error: msg }, { status: 409 });
  }
}

