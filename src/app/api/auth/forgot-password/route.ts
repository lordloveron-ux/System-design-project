import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sendPasswordResetEmail } from "@/lib/mailer";
import { logAuditEvent } from "@/lib/audit";

const forgotSchema = z.object({
  email: z.string().email(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = forgotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const ip = getClientIp(request);
    const rate = checkRateLimit(`forgot:${ip}:${email}`, 5, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many reset requests. Please wait ${rate.retryAfterSeconds} seconds.`,
        },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { user_id: true, email: true, status: true },
    });

    let devResetUrl: string | undefined;

    if (user && user.status === "ACTIVE") {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

      await prisma.passwordResetToken.create({
        data: {
          user_id: user.user_id,
          token_hash: hashToken(rawToken),
          expires_at: expiresAt,
        },
      });

      const origin =
        request.headers.get("origin") ||
        process.env.NEXT_PUBLIC_APP_URL ||
        "http://localhost:3050";
      const resetUrl = `${origin}/reset-password?token=${rawToken}`;

      const mailResult = await sendPasswordResetEmail(user.email, resetUrl);
      if (!mailResult.sent && mailResult.previewUrl) {
        devResetUrl = mailResult.previewUrl;
      }

      await logAuditEvent({
        userId: user.user_id,
        action: "USER_PASSWORD_RESET_REQUESTED",
        entityName: "User",
        entityId: user.user_id,
      });
    }

    return NextResponse.json({
      ok: true,
      message:
        "If an active account exists for that email, a password reset link has been sent (valid for 30 minutes).",
      ...(devResetUrl ? { devResetUrl } : {}),
    });
  } catch (err) {
    console.error("Forgot password error:", err);
    return NextResponse.json(
      { error: "Unable to process password reset request." },
      { status: 500 }
    );
  }
}

