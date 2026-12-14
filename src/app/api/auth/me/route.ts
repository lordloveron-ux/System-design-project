import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  try {
    const dbUser = await prisma.user.findUnique({
      where: { user_id: user.userId },
      include: {
        student: { include: { programme: { include: { faculty: true } } } },
        coordinator: true,
        academic_supervisor: { include: { faculty: true } },
        host_supervisor: { include: { host: true } },
      },
    });
    return NextResponse.json({ user, profile: dbUser });
  } catch {
    return NextResponse.json({ user, profile: null });
  }
}

