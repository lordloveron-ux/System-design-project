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

  if (user.role === "HOST_SUPERVISOR") {
    const hs = await prisma.hostSupervisor.findUnique({
      where: { user_id: user.userId },
    });
    const opportunities = await prisma.internshipOpportunity.findMany({
      where: hs ? { host_id: hs.host_id } : undefined,
      include: { host: true },
      orderBy: { created_at: "desc" },
    });
    return NextResponse.json({ opportunities });
  }

  const opportunities = await prisma.internshipOpportunity.findMany({
    where: user.role === "STUDENT" ? { status: "OPEN" } : undefined,
    include: { host: true },
    orderBy: { created_at: "desc" },
  });

  return NextResponse.json({ opportunities });
}

const createOppSchema = z
  .object({
    hostId: z.string().uuid().optional(),
    title: z.string().min(3).max(150),
    description: z.string().min(10),
    slots: z.coerce.number().int().min(1).max(100),
    startDate: z.string().min(4),
    endDate: z.string().min(4),
  })
  .refine((d) => new Date(d.endDate) > new Date(d.startDate), {
    message: "End date must be after start date.",
  });

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["HOST_SUPERVISOR", "COORDINATOR", "ADMIN"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createOppSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Validation failed" },
      { status: 400 }
    );
  }

  let targetHostId = parsed.data.hostId;
  if (user!.role === "HOST_SUPERVISOR") {
    const hs = await prisma.hostSupervisor.findUnique({
      where: { user_id: user!.userId },
    });
    if (!hs) {
      return NextResponse.json({ error: "Host supervisor profile not found" }, { status: 404 });
    }
    targetHostId = hs.host_id;
  } else if (!targetHostId) {
    return NextResponse.json({ error: "hostId is required" }, { status: 400 });
  }

  const opportunity = await prisma.internshipOpportunity.create({
    data: {
      host_id: targetHostId,
      title: parsed.data.title.trim(),
      description: parsed.data.description.trim(),
      slots: parsed.data.slots,
      start_date: new Date(parsed.data.startDate),
      end_date: new Date(parsed.data.endDate),
      status: "OPEN",
    },
  });

  await logAuditEvent({
    userId: user!.userId,
    action: "OPPORTUNITY_CREATED",
    entityName: "InternshipOpportunity",
    entityId: opportunity.opportunity_id,
  });

  return NextResponse.json({ opportunity }, { status: 201 });
}

const patchOppSchema = z.object({
  opportunityId: z.string().uuid(),
  title: z.string().min(3).max(150).optional(),
  description: z.string().min(10).optional(),
  slots: z.coerce.number().int().min(1).max(100).optional(),
  status: z.enum(["OPEN", "CLOSED", "FILLED"]).optional(),
});

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["HOST_SUPERVISOR", "COORDINATOR", "ADMIN"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = patchOppSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid opportunity update payload" }, { status: 400 });
  }

  const existing = await prisma.internshipOpportunity.findUnique({
    where: { opportunity_id: parsed.data.opportunityId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Opportunity not found" }, { status: 404 });
  }

  if (user!.role === "HOST_SUPERVISOR") {
    const hs = await prisma.hostSupervisor.findUnique({
      where: { user_id: user!.userId },
    });
    if (!hs || existing.host_id !== hs.host_id) {
      return NextResponse.json(
        { error: "You can only edit opportunities for your own host organization." },
        { status: 403 }
      );
    }
  }

  const updated = await prisma.internshipOpportunity.update({
    where: { opportunity_id: parsed.data.opportunityId },
    data: {
      title: parsed.data.title?.trim() ?? existing.title,
      description: parsed.data.description?.trim() ?? existing.description,
      slots: parsed.data.slots ?? existing.slots,
      status: parsed.data.status ?? existing.status,
    },
  });

  await logAuditEvent({
    userId: user!.userId,
    action: "OPPORTUNITY_UPDATED",
    entityName: "InternshipOpportunity",
    entityId: updated.opportunity_id,
  });

  return NextResponse.json({ opportunity: updated });
}

