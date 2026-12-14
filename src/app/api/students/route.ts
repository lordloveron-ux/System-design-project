import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createNotification, logAuditEvent } from "@/lib/audit";
import { sendWorkflowEmail } from "@/lib/mailer";

export async function GET() {
  const user = await getSessionUser();
  if (!hasRole(user, ["COORDINATOR", "MANAGEMENT", "ACADEMIC_SUPERVISOR", "ADMIN"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const students = await prisma.student.findMany({
    include: {
      user: { select: { user_id: true, email: true, status: true, last_login: true, created_at: true } },
      programme: { include: { faculty: true } },
    },
    orderBy: { created_at: "desc" },
  });

  return NextResponse.json({ students });
}

const patchSchema = z.object({
  userId: z.string().uuid(),
  status: z.enum(["PENDING", "ACTIVE", "SUSPENDED"]),
});

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["COORDINATOR", "ADMIN"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { user_id: parsed.data.userId },
    data: { status: parsed.data.status },
    select: { user_id: true, email: true, status: true },
  });

  await createNotification({
    userId: parsed.data.userId,
    message: `Your account status has been updated to ${parsed.data.status}.`,
  });

  if (parsed.data.status === "ACTIVE" || parsed.data.status === "SUSPENDED") {
    void sendWorkflowEmail(
      updated.email,
      `LEAP Account ${parsed.data.status === "ACTIVE" ? "Activated" : "Suspended"}`,
      `Account Status: ${parsed.data.status}`,
      parsed.data.status === "ACTIVE"
        ? "Your LEAP Internship Portal account has been activated. You can now sign in and apply for internship opportunities."
        : "Your LEAP Internship Portal account has been suspended. Please contact the LEAP Coordination Office for assistance."
    );
  }

  await logAuditEvent({
    userId: user!.userId,
    action: `USER_STATUS_${parsed.data.status}`,
    entityName: "User",
    entityId: parsed.data.userId,
  });

  return NextResponse.json({ user: updated });
}

