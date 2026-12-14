import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const userCount = await prisma.user.count();
    return NextResponse.json({
      ok: true,
      database: "connected",
      schemaReady: true,
      userCount,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        database: "error",
        schemaReady: false,
        message: err instanceof Error ? err.message : "Database connection failed",
      },
      { status: 500 }
    );
  }
}

