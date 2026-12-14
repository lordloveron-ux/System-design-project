import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, hasRole, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logAuditEvent } from "@/lib/audit";
import { sendWorkflowEmail } from "@/lib/mailer";

export async function GET() {
  const user = await getSessionUser();
  if (!hasRole(user, ["ADMIN"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    select: {
      user_id: true,
      email: true,
      role: true,
      status: true,
      last_login: true,
      created_at: true,
      student: { select: { full_name: true, student_number: true } },
      coordinator: { select: { full_name: true } },
      academic_supervisor: { select: { full_name: true } },
      host_supervisor: { select: { full_name: true } },
    },
    orderBy: { created_at: "desc" },
  });

  return NextResponse.json({ users });
}

const patchUserSchema = z.object({
  userId: z.string().uuid(),
  role: z
    .enum(["STUDENT", "COORDINATOR", "ACADEMIC_SUPERVISOR", "HOST_SUPERVISOR", "MANAGEMENT", "ADMIN"])
    .optional(),
  status: z.enum(["PENDING", "ACTIVE", "SUSPENDED"]).optional(),
  newPassword: z.string().min(6).optional(),
});

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["ADMIN"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = patchUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid user update" }, { status: 400 });
  }

  const existing = await prisma.user.findUnique({
    where: { user_id: parsed.data.userId },
  });
  if (!existing) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const passwordHash = parsed.data.newPassword
    ? await hashPassword(parsed.data.newPassword)
    : existing.password_hash;

  const updated = await prisma.user.update({
    where: { user_id: parsed.data.userId },
    data: {
      role: parsed.data.role ?? existing.role,
      status: parsed.data.status ?? existing.status,
      password_hash: passwordHash,
    },
    select: { user_id: true, email: true, role: true, status: true },
  });

  await logAuditEvent({
    userId: user!.userId,
    action: parsed.data.newPassword ? "ADMIN_PASSWORD_RESET" : "ADMIN_USER_UPDATED",
    entityName: "User",
    entityId: updated.user_id,
  });

  if (parsed.data.status && parsed.data.status !== existing.status) {
    void sendWorkflowEmail(
      updated.email,
      `LEAP Account Status Updated: ${updated.status}`,
      `Account Status: ${updated.status}`,
      `Your LEAP Internship Portal account status has been updated to <strong>${updated.status}</strong>.`
    );
  }

  return NextResponse.json({ user: updated });
}

const createStaffSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(["COORDINATOR", "ACADEMIC_SUPERVISOR", "MANAGEMENT", "ADMIN"]),
  fullName: z.string().min(2).max(150),
  phone: z.string().max(30).optional(),
  office: z.string().max(150).optional(),
  facultyId: z.string().uuid().optional(),
  maxStudents: z.coerce.number().int().min(1).max(50).default(10),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["ADMIN"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid staff account payload" }, { status: 400 });
  }

  const data = parsed.data;
  const email = data.email.toLowerCase().trim();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
  }

  if (data.role === "ACADEMIC_SUPERVISOR" && !data.facultyId) {
    return NextResponse.json(
      { error: "Faculty is required for an Academic Supervisor." },
      { status: 400 }
    );
  }

  const passwordHash = await hashPassword(data.password);

  const created = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        email,
        password_hash: passwordHash,
        role: data.role,
        status: "ACTIVE",
      },
    });

    if (data.role === "COORDINATOR") {
      await tx.coordinator.create({
        data: {
          user_id: newUser.user_id,
          full_name: data.fullName.trim(),
          phone: data.phone?.trim() || null,
          office: data.office?.trim() || null,
        },
      });
    } else if (data.role === "ACADEMIC_SUPERVISOR") {
      await tx.academicSupervisor.create({
        data: {
          user_id: newUser.user_id,
          faculty_id: data.facultyId!,
          full_name: data.fullName.trim(),
          phone: data.phone?.trim() || null,
          max_students: data.maxStudents,
        },
      });
    }

    return newUser;
  });

  await logAuditEvent({
    userId: user!.userId,
    action: `ADMIN_CREATED_${data.role}`,
    entityName: "User",
    entityId: created.user_id,
  });

  return NextResponse.json(
    { user: { user_id: created.user_id, email: created.email, role: created.role, status: created.status } },
    { status: 201 }
  );
}

const deleteStudentSchema = z.object({
  userId: z.string().uuid(),
});

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["ADMIN"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = deleteStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid userId." }, { status: 400 });
  }

  const targetUserId = parsed.data.userId;
  if (targetUserId === user!.userId) {
    return NextResponse.json(
      { error: "You cannot delete your own account." },
      { status: 400 }
    );
  }

  const target = await prisma.user.findUnique({
    where: { user_id: targetUserId },
    include: {
      student: {
        include: {
          applications: {
            include: { placement: { select: { placement_id: true } } },
          },
        },
      },
    },
  });

  if (!target) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }
  if (target.role !== "STUDENT") {
    return NextResponse.json(
      { error: "Only student accounts can be deleted from this panel." },
      { status: 400 }
    );
  }

  await prisma.$transaction(async (tx) => {
    if (target.student) {
      const placementIds = target.student.applications
        .map((a) => a.placement?.placement_id)
        .filter((id): id is string => Boolean(id));

      if (placementIds.length > 0) {
        await tx.studentLogbook.deleteMany({ where: { placement_id: { in: placementIds } } });
        await tx.supervision.deleteMany({ where: { placement_id: { in: placementIds } } });
        await tx.visit.deleteMany({ where: { placement_id: { in: placementIds } } });
        await tx.assessment.deleteMany({ where: { placement_id: { in: placementIds } } });
        await tx.report.deleteMany({ where: { placement_id: { in: placementIds } } });
        await tx.placement.deleteMany({ where: { placement_id: { in: placementIds } } });
      }

      await tx.application.deleteMany({ where: { student_id: target.student.student_id } });
      await tx.student.delete({ where: { student_id: target.student.student_id } });
    }

    await tx.notification.deleteMany({ where: { user_id: targetUserId } });
    await tx.refreshToken.deleteMany({ where: { user_id: targetUserId } });
    await tx.passwordResetToken.deleteMany({ where: { user_id: targetUserId } });
    await tx.auditLog.updateMany({
      where: { user_id: targetUserId },
      data: { user_id: null },
    });
    await tx.user.delete({ where: { user_id: targetUserId } });
  });

  await logAuditEvent({
    userId: user!.userId,
    action: "ADMIN_STUDENT_DELETED",
    entityName: "User",
    entityId: targetUserId,
  });

  return NextResponse.json({ ok: true });
}

