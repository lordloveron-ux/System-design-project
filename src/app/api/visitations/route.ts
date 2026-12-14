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

  const visits = await prisma.visit.findMany({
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
    orderBy: { visit_date: "desc" },
  });

  return NextResponse.json({ visits });
}

const createVisitSchema = z.object({
  placementId: z.string().uuid(),
  visitType: z.enum(["ONSITE", "VIRTUAL"]),
  visitDate: z.string().min(4),
  findings: z.string().optional(),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["ACADEMIC_SUPERVISOR"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createVisitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid visit payload" }, { status: 400 });
  }

  const supervisor = await prisma.academicSupervisor.findUnique({
    where: { user_id: user!.userId },
  });
  if (!supervisor) {
    return NextResponse.json({ error: "Supervisor profile not found" }, { status: 404 });
  }

  const placement = await prisma.placement.findUnique({
    where: { placement_id: parsed.data.placementId },
  });
  if (!placement) {
    return NextResponse.json({ error: "Placement not found" }, { status: 404 });
  }
  if (placement.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "Visits are only allowed on ACTIVE placements." },
      { status: 400 }
    );
  }
  if (placement.supervisor_id !== supervisor.supervisor_id) {
    return NextResponse.json(
      { error: "You are not the assigned Academic Supervisor for this placement." },
      { status: 403 }
    );
  }

  const visit = await prisma.visit.create({
    data: {
      placement_id: parsed.data.placementId,
      supervisor_id: supervisor.supervisor_id,
      visit_type: parsed.data.visitType,
      visit_date: new Date(parsed.data.visitDate),
      findings: parsed.data.findings?.trim() || null,
      status: "SCHEDULED",
    },
  });

  await logAuditEvent({
    userId: user!.userId,
    action: "VISIT_SCHEDULED",
    entityName: "Visit",
    entityId: visit.visit_id,
  });

  return NextResponse.json({ visit }, { status: 201 });
}

const patchVisitSchema = z.object({
  visitId: z.string().uuid(),
  status: z.enum(["SCHEDULED", "COMPLETED", "CANCELLED"]),
  findings: z.string().optional(),
});

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["ACADEMIC_SUPERVISOR"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = patchVisitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  const supervisor = await prisma.academicSupervisor.findUnique({
    where: { user_id: user!.userId },
  });
  if (!supervisor) {
    return NextResponse.json({ error: "Supervisor profile not found" }, { status: 404 });
  }

  const existing = await prisma.visit.findUnique({
    where: { visit_id: parsed.data.visitId },
    include: { placement: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Visit not found" }, { status: 404 });
  }
  if (existing.placement.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "Visit updates are only allowed on ACTIVE placements." },
      { status: 400 }
    );
  }
  if (existing.supervisor_id !== supervisor.supervisor_id) {
    return NextResponse.json(
      { error: "You are not the assigned Academic Supervisor for this visit." },
      { status: 403 }
    );
  }

  const visit = await prisma.visit.update({
    where: { visit_id: parsed.data.visitId },
    data: {
      status: parsed.data.status,
      findings: parsed.data.findings?.trim() ?? undefined,
    },
  });

  await logAuditEvent({
    userId: user!.userId,
    action: `VISIT_${parsed.data.status}`,
    entityName: "Visit",
    entityId: visit.visit_id,
  });

  return NextResponse.json({ visit });
}

