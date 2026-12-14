import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, hasRole, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logAuditEvent } from "@/lib/audit";

export async function GET() {
  const user = await getSessionUser();
  if (!hasRole(user, ["COORDINATOR", "ADMIN", "MANAGEMENT"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const hosts = await prisma.hostOrganization.findMany({
    include: {
      host_supervisors: {
        include: { user: { select: { user_id: true, email: true, status: true } } },
      },
      _count: { select: { opportunities: true } },
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({ hosts });
}

const createHostSchema = z.object({
  name: z.string().min(2).max(200),
  sector: z.string().min(2).max(100),
  address: z.string().min(3),
  contactEmail: z.string().email(),
  contactPhone: z.string().max(30).optional(),
  mouStatus: z.enum(["NONE", "PENDING", "SIGNED"]).default("NONE"),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["COORDINATOR", "ADMIN"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createHostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid host organization payload" }, { status: 400 });
  }

  const host = await prisma.hostOrganization.create({
    data: {
      name: parsed.data.name.trim(),
      sector: parsed.data.sector.trim(),
      address: parsed.data.address.trim(),
      contact_email: parsed.data.contactEmail.trim(),
      contact_phone: parsed.data.contactPhone?.trim() || null,
      mou_status: parsed.data.mouStatus,
    },
  });

  await logAuditEvent({
    userId: user!.userId,
    action: "HOST_CREATED",
    entityName: "HostOrganization",
    entityId: host.host_id,
  });

  return NextResponse.json({ host }, { status: 201 });
}

const patchHostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("UPDATE_MOU"),
    hostId: z.string().uuid(),
    mouStatus: z.enum(["NONE", "PENDING", "SIGNED"]),
  }),
  z.object({
    action: z.literal("ADD_SUPERVISOR"),
    hostId: z.string().uuid(),
    email: z.string().email(),
    password: z.string().min(6),
    fullName: z.string().min(2).max(150),
    position: z.string().min(2).max(100),
    phone: z.string().max(30).optional(),
  }),
]);

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["COORDINATOR", "ADMIN"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = patchHostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid host update payload" }, { status: 400 });
  }

  if (parsed.data.action === "UPDATE_MOU") {
    const host = await prisma.hostOrganization.update({
      where: { host_id: parsed.data.hostId },
      data: { mou_status: parsed.data.mouStatus },
    });
    await logAuditEvent({
      userId: user!.userId,
      action: `HOST_MOU_${parsed.data.mouStatus}`,
      entityName: "HostOrganization",
      entityId: host.host_id,
    });
    return NextResponse.json({ host });
  }

  const addData = parsed.data;
  const email = addData.email.toLowerCase().trim();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: "Email already exists" }, { status: 409 });
  }

  const passwordHash = await hashPassword(addData.password);
  const supervisor = await prisma.$transaction(async (tx) => {
    const u = await tx.user.create({
      data: {
        email,
        password_hash: passwordHash,
        role: "HOST_SUPERVISOR",
        status: "ACTIVE",
      },
    });
    return tx.hostSupervisor.create({
      data: {
        host_id: addData.hostId,
        user_id: u.user_id,
        full_name: addData.fullName.trim(),
        position: addData.position.trim(),
        phone: addData.phone?.trim() || null,
      },
    });
  });

  await logAuditEvent({
    userId: user!.userId,
    action: "HOST_SUPERVISOR_ADDED",
    entityName: "HostSupervisor",
    entityId: supervisor.host_supervisor_id,
  });

  return NextResponse.json({ supervisor }, { status: 201 });
}

