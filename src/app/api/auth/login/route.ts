import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  createRefreshToken,
  setAuthCookies,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { checkRateLimit, getClientIp, resetRateLimit } from "@/lib/rate-limit";

const loginSchema = z.object({
  identifier: z.string().min(1),
  password: z.string().min(1),
  rememberMe: z.boolean().optional().default(true),
});

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse({
      identifier: body.identifier || body.email,
      password: body.password,
      rememberMe: body.rememberMe,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please provide your Email / Student ID and password." },
        { status: 400 }
      );
    }

    const idTrimmed = parsed.data.identifier.trim();
    const ip = getClientIp(request);
    const rateKey = `login:${ip}:${idTrimmed.toLowerCase()}`;
    const rate = checkRateLimit(rateKey, 10, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many sign-in attempts. Please wait ${rate.retryAfterSeconds} seconds and try again.`,
        },
        { status: 429 }
      );
    }

    let user = await prisma.user.findUnique({
      where: { email: idTrimmed.toLowerCase() },
      include: {
        student: true,
        coordinator: true,
        academic_supervisor: true,
        host_supervisor: true,
      },
    });

    if (!user) {
      const studentMatch = await prisma.student.findUnique({
        where: { student_number: idTrimmed },
        include: {
          user: {
            include: {
              student: true,
              coordinator: true,
              academic_supervisor: true,
              host_supervisor: true,
            },
          },
        },
      });
      user = studentMatch?.user ?? null;
    }

    if (!user) {
      return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
    }

    if (user.locked_until && user.locked_until > new Date()) {
      const minsLeft = Math.max(
        1,
        Math.ceil((user.locked_until.getTime() - Date.now()) / 60000)
      );
      return NextResponse.json(
        {
          error: `Account temporarily locked after repeated failed logins. Try again in ${minsLeft} minute(s).`,
        },
        { status: 423 }
      );
    }

    if (user.status === "PENDING") {
      return NextResponse.json(
        { error: "Your account is PENDING activation by a LEAP Coordinator or Admin." },
        { status: 403 }
      );
    }

    if (user.status === "SUSPENDED") {
      return NextResponse.json(
        { error: "This account is SUSPENDED. Contact an Administrator." },
        { status: 403 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, user.password_hash);
    if (!valid) {
      const nextAttempts =
        user.locked_until && user.locked_until <= new Date()
          ? 1
          : user.failed_login_attempts + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;

      await prisma.user.update({
        where: { user_id: user.user_id },
        data: {
          failed_login_attempts: shouldLock ? 0 : nextAttempts,
          locked_until: shouldLock ? new Date(Date.now() + LOCKOUT_DURATION_MS) : null,
        },
      });

      if (shouldLock) {
        await logAuditEvent({
          userId: user.user_id,
          action: "USER_ACCOUNT_LOCKED",
          entityName: "User",
          entityId: user.user_id,
        });
        return NextResponse.json(
          {
            error:
              "Account locked for 15 minutes due to 5 consecutive failed sign-in attempts.",
          },
          { status: 423 }
        );
      }

      const remaining = MAX_FAILED_ATTEMPTS - nextAttempts;
      return NextResponse.json(
        { error: `Invalid credentials. ${remaining} attempt(s) remaining before temporary lock.` },
        { status: 401 }
      );
    }

    resetRateLimit(rateKey);

    await prisma.user.update({
      where: { user_id: user.user_id },
      data: {
        failed_login_attempts: 0,
        locked_until: null,
        last_login: new Date(),
      },
    });

    const fullName =
      user.student?.full_name ||
      user.coordinator?.full_name ||
      user.academic_supervisor?.full_name ||
      user.host_supervisor?.full_name ||
      user.email.split("@")[0];

    const sessionUser = {
      userId: user.user_id,
      email: user.email,
      fullName,
      role: user.role,
      status: user.status,
    };

    const accessToken = await signSessionToken(sessionUser);
    const { rawToken, maxAge } = await createRefreshToken(
      user.user_id,
      parsed.data.rememberMe
    );
    await setAuthCookies(accessToken, rawToken, maxAge);

    await logAuditEvent({
      userId: user.user_id,
      action: "USER_LOGIN",
      entityName: "User",
      entityId: user.user_id,
    });

    return NextResponse.json({ user: sessionUser });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Authentication failed." }, { status: 500 });
  }
}
