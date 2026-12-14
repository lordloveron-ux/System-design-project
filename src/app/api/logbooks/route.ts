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
    where = { placement: { application: { student: { user_id: user.userId } } } };
  } else if (user.role === "ACADEMIC_SUPERVISOR") {
    where = { placement: { supervisor: { user_id: user.userId } } };
  } else if (user.role === "HOST_SUPERVISOR") {
    where = { placement: { host_supervisor: { user_id: user.userId } } };
  }

  const logbooks = await prisma.studentLogbook.findMany({
    where,
    include: {
      placement: {
        include: {
          application: {
            include: {
              student: true,
              opportunity: { include: { host: true } },
            },
          },
        },
      },
    },
    orderBy: [{ week_no: "desc" }, { submitted_at: "desc" }],
  });

  return NextResponse.json({ logbooks });
}

const submitLogbookSchema = z.object({
  placementId: z.string().uuid(),
  weekNo: z.coerce.number().int().min(1).max(52),
  hoursWorked: z.coerce.number().int().min(1).max(80).default(40),
  activities: z.string().min(5).max(3000),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["STUDENT"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = submitLogbookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide a valid week (1-52), hours (1-80), and weekly activities." },
      { status: 400 }
    );
  }

  const placement = await prisma.placement.findUnique({
    where: { placement_id: parsed.data.placementId },
    include: {
      application: { include: { student: true } },
      supervisor: true,
      host_supervisor: true,
    },
  });
  if (!placement || placement.application.student.user_id !== user!.userId) {
    return NextResponse.json({ error: "Placement not found." }, { status: 403 });
  }
  if (placement.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "Weekly logbooks can only be submitted on ACTIVE placements." },
      { status: 400 }
    );
  }

  const existing = await prisma.studentLogbook.findUnique({
    where: {
      placement_id_week_no: {
        placement_id: parsed.data.placementId,
        week_no: parsed.data.weekNo,
      },
    },
  });
  if (existing && existing.status === "SIGNED_OFF") {
    return NextResponse.json(
      { error: `Week ${parsed.data.weekNo} logbook is already signed off.` },
      { status: 409 }
    );
  }

  const logbook = await prisma.studentLogbook.upsert({
    where: {
      placement_id_week_no: {
        placement_id: parsed.data.placementId,
        week_no: parsed.data.weekNo,
      },
    },
    update: {
      activities: parsed.data.activities.trim(),
      hours_worked: parsed.data.hoursWorked,
      status: "SUBMITTED",
      submitted_at: new Date(),
    },
    create: {
      placement_id: parsed.data.placementId,
      week_no: parsed.data.weekNo,
      activities: parsed.data.activities.trim(),
      hours_worked: parsed.data.hoursWorked,
      status: "SUBMITTED",
    },
  });

  await prisma.notification.createMany({
    data: [
      {
        user_id: placement.supervisor.user_id,
        message: `${placement.application.student.full_name} submitted Week ${parsed.data.weekNo} logbook.`,
      },
      {
        user_id: placement.host_supervisor.user_id,
        message: `${placement.application.student.full_name} submitted Week ${parsed.data.weekNo} logbook.`,
      },
    ],
  });

  await logAuditEvent({
    userId: user!.userId,
    action: "STUDENT_LOGBOOK_SUBMITTED",
    entityName: "StudentLogbook",
    entityId: logbook.logbook_id,
  });

  return NextResponse.json({ logbook }, { status: 201 });
}

const reviewLogbookSchema = z.object({
  logbookId: z.string().uuid(),
  status: z.enum(["SIGNED_OFF", "REVISION_REQUESTED"]),
  supervisorNote: z.string().max(1000).optional(),
});

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["ACADEMIC_SUPERVISOR", "HOST_SUPERVISOR", "COORDINATOR"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = reviewLogbookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid logbook review payload." }, { status: 400 });
  }

  const existing = await prisma.studentLogbook.findUnique({
    where: { logbook_id: parsed.data.logbookId },
    include: {
      placement: {
        include: {
          supervisor: true,
          host_supervisor: true,
          application: { include: { student: true } },
        },
      },
    },
  });
  if (!existing) {
    return NextResponse.json({ error: "Logbook entry not found." }, { status: 404 });
  }

  if (
    user!.role === "ACADEMIC_SUPERVISOR" &&
    existing.placement.supervisor.user_id !== user!.userId
  ) {
    return NextResponse.json({ error: "You are not assigned to this placement." }, { status: 403 });
  }
  if (
    user!.role === "HOST_SUPERVISOR" &&
    existing.placement.host_supervisor.user_id !== user!.userId
  ) {
    return NextResponse.json({ error: "You are not assigned to this placement." }, { status: 403 });
  }

  const logbook = await prisma.studentLogbook.update({
    where: { logbook_id: parsed.data.logbookId },
    data: {
      status: parsed.data.status,
      supervisor_note: parsed.data.supervisorNote?.trim() || null,
    },
  });

  await createNotification({
    userId: existing.placement.application.student.user_id,
    message: `Your Week ${existing.week_no} logbook was marked ${parsed.data.status.replaceAll("_", " ")}.`,
  });

  await logAuditEvent({
    userId: user!.userId,
    action: `LOGBOOK_${parsed.data.status}`,
    entityName: "StudentLogbook",
    entityId: logbook.logbook_id,
  });

  return NextResponse.json({ logbook });
}
