import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  REFRESH_COOKIE_NAME,
  clearSessionCookie,
  getSessionUser,
  revokeRefreshToken,
} from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";

export async function POST() {
  const user = await getSessionUser();
  const cookieStore = await cookies();
  const refreshRaw = cookieStore.get(REFRESH_COOKIE_NAME)?.value;

  if (refreshRaw) {
    await revokeRefreshToken(refreshRaw);
  }
  await clearSessionCookie();

  if (user) {
    await logAuditEvent({
      userId: user.userId,
      action: "USER_LOGOUT",
      entityName: "User",
      entityId: user.userId,
    });
  }
  return NextResponse.json({ ok: true });
}
