import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logAuditEvent } from "@/lib/audit";

export async function GET() {
  const user = await getSessionUser();
  if (!hasRole(user, ["ADMIN", "COORDINATOR", "MANAGEMENT"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [faculties, programmes] = await Promise.all([
    prisma.faculty.findMany({ orderBy: { code: "asc" } }),
    prisma.programme.findMany({
      include: { faculty: true },
      orderBy: [{ faculty: { code: "asc" } }, { name: "asc" }],
    }),
  ]);

  return NextResponse.json({ faculties, programmes });
}

const createMasterSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("FACULTY"),
    code: z.string().min(2).max(20),
    name: z.string().min(3).max(150),
  }),
  z.object({
    kind: z.literal("PROGRAMME"),
    facultyId: z.string().uuid(),
    name: z.string().min(3).max(150),
    level: z.enum(["DIPLOMA", "BACHELOR", "MASTER"]),
  }),
]);

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["ADMIN"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createMasterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid master data payload" }, { status: 400 });
  }

  if (parsed.data.kind === "FACULTY") {
    const faculty = await prisma.faculty.create({
      data: {
        code: parsed.data.code.trim().toUpperCase(),
        name: parsed.data.name.trim(),
      },
    });
    await logAuditEvent({
      userId: user!.userId,
      action: "FACULTY_CREATED",
      entityName: "Faculty",
      entityId: faculty.faculty_id,
    });
    return NextResponse.json({ faculty }, { status: 201 });
  }

  const programme = await prisma.programme.create({
    data: {
      faculty_id: parsed.data.facultyId,
      name: parsed.data.name.trim(),
      level: parsed.data.level,
    },
  });

  await logAuditEvent({
    userId: user!.userId,
    action: "PROGRAMME_CREATED",
    entityName: "Programme",
    entityId: programme.programme_id,
  });

  return NextResponse.json({ programme }, { status: 201 });
}

const updateMasterSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("FACULTY"),
    facultyId: z.string().uuid(),
    code: z.string().trim().min(2).max(20),
    name: z.string().trim().min(3).max(150),
  }),
  z.object({
    kind: z.literal("PROGRAMME"),
    programmeId: z.string().uuid(),
    facultyId: z.string().uuid(),
    name: z.string().trim().min(3).max(150),
    level: z.enum(["DIPLOMA", "BACHELOR", "MASTER"]),
  }),
]);

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["ADMIN"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = updateMasterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid master data update payload" }, { status: 400 });
  }

  try {
    if (parsed.data.kind === "FACULTY") {
      const faculty = await prisma.faculty.update({
        where: { faculty_id: parsed.data.facultyId },
        data: {
          code: parsed.data.code.toUpperCase(),
          name: parsed.data.name,
        },
      });
      await logAuditEvent({
        userId: user!.userId,
        action: "FACULTY_UPDATED",
        entityName: "Faculty",
        entityId: faculty.faculty_id,
      });
      return NextResponse.json({ faculty });
    }

    const programme = await prisma.programme.update({
      where: { programme_id: parsed.data.programmeId },
      data: {
        faculty_id: parsed.data.facultyId,
        name: parsed.data.name,
        level: parsed.data.level,
      },
    });
    await logAuditEvent({
      userId: user!.userId,
      action: "PROGRAMME_UPDATED",
      entityName: "Programme",
      entityId: programme.programme_id,
    });
    return NextResponse.json({ programme });
  } catch {
    return NextResponse.json(
      { error: "Unable to update record (code or name may already exist)." },
      { status: 409 }
    );
  }
}

