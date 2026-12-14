import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword, hashToken } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { logAuditEvent } from "@/lib/audit";

const resetSchema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(6),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`reset:${ip}`, 10, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many attempts. Please wait ${rate.retryAfterSeconds} seconds.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid reset token and password (min 6 characters) are required." },
        { status: 400 }
      );
    }

    const tokenHash = hashToken(parsed.data.token.trim());
    const resetRecord = await prisma.passwordResetToken.findUnique({
      where: { token_hash: tokenHash },
      include: { user: { select: { user_id: true, status: true } } },
    });

    if (
      !resetRecord ||
      resetRecord.used_at ||
      resetRecord.expires_at <= new Date() ||
      resetRecord.user.status !== "ACTIVE"
    ) {
      return NextResponse.json(
        { error: "This password reset link is invalid or has expired." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);

    await prisma.$transaction([
      prisma.passwordResetToken.update({
        where: { reset_id: resetRecord.reset_id },
        data: { used_at: new Date() },
      }),
      prisma.user.update({
        where: { user_id: resetRecord.user_id },
        data: {
          password_hash: passwordHash,
          failed_login_attempts: 0,
          locked_until: null,
        },
      }),
      prisma.refreshToken.updateMany({
        where: { user_id: resetRecord.user_id, revoked_at: null },
        data: { revoked_at: new Date() },
      }),
    ]);

    await logAuditEvent({
      userId: resetRecord.user_id,
      action: "USER_PASSWORD_RESET_COMPLETED",
      entityName: "User",
      entityId: resetRecord.user_id,
    });

    return NextResponse.json({
      ok: true,
      message: "Password reset successful. You can now sign in with your new password.",
    });
  } catch (err) {
    console.error("Reset password error:", err);
    return NextResponse.json({ error: "Failed to reset password." }, { status: 500 });
  }
}

