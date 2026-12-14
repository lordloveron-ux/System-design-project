import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logAuditEvent } from "@/lib/audit";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let where = {};
  if (user.role === "STUDENT") {
    where = { placement: { application: { student: { user_id: user.userId } } } };
  } else if (user.role === "ACADEMIC_SUPERVISOR") {
    where = { supervisor: { user_id: user.userId } };
  } else if (user.role === "HOST_SUPERVISOR") {
    where = { placement: { host_supervisor: { user_id: user.userId } } };
  }

  const supervisions = await prisma.supervision.findMany({
    where,
    include: {
      supervisor: true,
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
    orderBy: [{ week_no: "desc" }, { supervised_at: "desc" }],
  });

  return NextResponse.json({ supervisions });
}

const createSupervisionSchema = z.object({
  placementId: z.string().uuid(),
  weekNo: z.coerce.number().int().min(1).max(52),
  comments: z.string().min(3),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["ACADEMIC_SUPERVISOR"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createSupervisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid supervision payload" }, { status: 400 });
  }

  const supervisor = await prisma.academicSupervisor.findUnique({
    where: { user_id: user!.userId },
  });
  if (!supervisor) {
    return NextResponse.json({ error: "Academic supervisor profile not found" }, { status: 404 });
  }

  const placement = await prisma.placement.findUnique({
    where: { placement_id: parsed.data.placementId },
  });
  if (!placement) {
    return NextResponse.json({ error: "Placement not found" }, { status: 404 });
  }
  if (placement.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "Supervision notes are only allowed on ACTIVE placements." },
      { status: 400 }
    );
  }
  if (placement.supervisor_id !== supervisor.supervisor_id) {
    return NextResponse.json(
      { error: "You are not the assigned Academic Supervisor for this placement." },
      { status: 403 }
    );
  }

  const supervision = await prisma.supervision.create({
    data: {
      placement_id: parsed.data.placementId,
      supervisor_id: supervisor.supervisor_id,
      week_no: parsed.data.weekNo,
      comments: parsed.data.comments.trim(),
    },
  });

  await logAuditEvent({
    userId: user!.userId,
    action: "SUPERVISION_LOGGED",
    entityName: "Supervision",
    entityId: supervision.supervision_id,
  });

  return NextResponse.json({ supervision }, { status: 201 });
}

