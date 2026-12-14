import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { prisma } from "./db";
import type { SessionUser, UserRole, UserStatus } from "./types";

export const SESSION_COOKIE_NAME = "leap_session";
export const REFRESH_COOKIE_NAME = "leap_refresh";
export const ACCESS_TOKEN_MAX_AGE = 60 * 15; // 15 minutes

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET || "dev-only-insecure-secret-change-in-production-32";
  return new TextEncoder().encode(secret);
}

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    sub: user.userId,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    status: user.status,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.fullName !== "string" ||
      typeof payload.role !== "string" ||
      typeof payload.status !== "string"
    ) {
      return null;
    }
    return {
      userId: payload.sub,
      email: payload.email,
      fullName: payload.fullName,
      role: payload.role as UserRole,
      status: payload.status as UserStatus,
    };
  } catch {
    return null;
  }
}

function resolveFullName(user: {
  email: string;
  student: { full_name: string } | null;
  coordinator: { full_name: string } | null;
  academic_supervisor: { full_name: string } | null;
  host_supervisor: { full_name: string } | null;
}): string {
  return (
    user.student?.full_name ||
    user.coordinator?.full_name ||
    user.academic_supervisor?.full_name ||
    user.host_supervisor?.full_name ||
    user.email.split("@")[0]
  );
}

export async function createRefreshToken(
  userId: string,
  rememberMe = true
): Promise<{ rawToken: string; maxAge: number }> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const maxAge = rememberMe ? 60 * 60 * 24 * 7 : 60 * 60 * 8;
  await prisma.refreshToken.create({
    data: {
      user_id: userId,
      token_hash: hashToken(rawToken),
      expires_at: new Date(Date.now() + maxAge * 1000),
    },
  });
  return { rawToken, maxAge };
}

export async function validateRefreshToken(rawToken: string): Promise<{
  tokenId: string;
  user: SessionUser;
  remainingMaxAge: number;
} | null> {
  const record = await prisma.refreshToken.findUnique({
    where: { token_hash: hashToken(rawToken) },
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

  if (!record || record.revoked_at || record.expires_at <= new Date()) {
    return null;
  }
  if (record.user.status !== "ACTIVE") {
    return null;
  }

  return {
    tokenId: record.token_id,
    remainingMaxAge: Math.max(60, Math.floor((record.expires_at.getTime() - Date.now()) / 1000)),
    user: {
      userId: record.user.user_id,
      email: record.user.email,
      fullName: resolveFullName(record.user),
      role: record.user.role as UserRole,
      status: record.user.status as UserStatus,
    },
  };
}

export async function rotateRefreshToken(rawToken: string): Promise<{
  user: SessionUser;
  accessToken: string;
  refreshToken: string;
  refreshMaxAge: number;
} | null> {
  const validated = await validateRefreshToken(rawToken);
  if (!validated) return null;

  const nextRaw = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + validated.remainingMaxAge * 1000);

  await prisma.$transaction([
    prisma.refreshToken.update({
      where: { token_id: validated.tokenId },
      data: { revoked_at: new Date() },
    }),
    prisma.refreshToken.create({
      data: {
        user_id: validated.user.userId,
        token_hash: hashToken(nextRaw),
        expires_at: expiresAt,
      },
    }),
  ]);

  const accessToken = await signSessionToken(validated.user);
  return {
    user: validated.user,
    accessToken,
    refreshToken: nextRaw,
    refreshMaxAge: validated.remainingMaxAge,
  };
}

export async function revokeRefreshToken(rawToken: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { token_hash: hashToken(rawToken), revoked_at: null },
    data: { revoked_at: new Date() },
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const verified = await verifySessionToken(token);
    if (verified) return verified;
  }

  const refreshRaw = cookieStore.get(REFRESH_COOKIE_NAME)?.value;
  if (!refreshRaw) return null;
  const validated = await validateRefreshToken(refreshRaw);
  return validated?.user ?? null;
}

export async function setAuthCookies(
  accessToken: string,
  refreshToken: string,
  refreshMaxAge: number
): Promise<void> {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const isHttps = headerStore.get("x-forwarded-proto") === "https";

  cookieStore.set(SESSION_COOKIE_NAME, accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: ACCESS_TOKEN_MAX_AGE,
  });

  cookieStore.set(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: refreshMaxAge,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  cookieStore.delete(REFRESH_COOKIE_NAME);
}

export function hasRole(user: SessionUser | null, allowed: UserRole[]): boolean {
  if (!user || user.status !== "ACTIVE") return false;
  return allowed.includes(user.role);
}
