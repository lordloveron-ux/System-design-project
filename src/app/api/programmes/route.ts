import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const [faculties, programmes, hosts] = await Promise.all([
      prisma.faculty.findMany({
        orderBy: { code: "asc" },
      }),
      prisma.programme.findMany({
        include: { faculty: true },
        orderBy: [{ faculty: { code: "asc" } }, { name: "asc" }],
      }),
      prisma.hostOrganization.findMany({
        select: { host_id: true, name: true, sector: true },
        orderBy: { name: "asc" },
      }),
    ]);
    return NextResponse.json({ faculties, programmes, hosts });
  } catch {
    return NextResponse.json({ faculties: [], programmes: [], hosts: [] });
  }
}
