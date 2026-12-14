import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  REFRESH_COOKIE_NAME,
  clearSessionCookie,
  rotateRefreshToken,
  setAuthCookies,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`refresh:${ip}`, 30, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many token refresh requests." },
      { status: 429 }
    );
  }

  const cookieStore = await cookies();
  const refreshRaw = cookieStore.get(REFRESH_COOKIE_NAME)?.value;
  if (!refreshRaw) {
    return NextResponse.json({ error: "No refresh token." }, { status: 401 });
  }

  const rotated = await rotateRefreshToken(refreshRaw);
  if (!rotated) {
    await clearSessionCookie();
    return NextResponse.json({ error: "Invalid or expired refresh token." }, { status: 401 });
  }

  await setAuthCookies(rotated.accessToken, rotated.refreshToken, rotated.refreshMaxAge);
  return NextResponse.json({ ok: true, user: rotated.user });
}

