import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, hashPassword, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logAuditEvent } from "@/lib/audit";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6),
});

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ip = getClientIp(request);
  const rate = checkRateLimit(`password:${ip}:${session.userId}`, 10, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Too many password change attempts. Please wait ${rate.retryAfterSeconds} seconds.`,
      },
      { status: 429 }
    );
  }

  const body = await request.json();
  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "New password must be at least 6 characters." },
      { status: 400 }
    );
  }

  const dbUser = await prisma.user.findUnique({
    where: { user_id: session.userId },
    select: { user_id: true, password_hash: true },
  });
  if (!dbUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const valid = await verifyPassword(parsed.data.currentPassword, dbUser.password_hash);
  if (!valid) {
    return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
  }

  const newHash = await hashPassword(parsed.data.newPassword);
  await prisma.$transaction([
    prisma.user.update({
      where: { user_id: session.userId },
      data: { password_hash: newHash },
    }),
    prisma.refreshToken.updateMany({
      where: { user_id: session.userId, revoked_at: null },
      data: { revoked_at: new Date() },
    }),
  ]);

  await logAuditEvent({
    userId: session.userId,
    action: "USER_PASSWORD_CHANGED",
    entityName: "User",
    entityId: session.userId,
  });

  return NextResponse.json({ ok: true, message: "Password updated successfully." });
}
