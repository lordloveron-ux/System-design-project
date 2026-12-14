import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";

const registerSchema = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("STUDENT"),
    email: z.string().trim().email("Please enter a valid email address."),
    password: z.string().min(6, "Password must be at least 6 characters."),
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(150),
    studentNumber: z.string().trim().min(3, "Student ID must be at least 3 characters.").max(30),
    programmeId: z.string().uuid().optional().or(z.literal("")),
    programmeName: z.string().trim().min(2, "Department / Programme must be at least 2 characters.").max(150).optional().or(z.literal("")),
    yearOfStudy: z.coerce.number().int().min(1).max(4),
    phone: z.string().trim().max(30).optional(),
  }),
  z.object({
    role: z.literal("HOST_SUPERVISOR"),
    email: z.string().trim().email("Please enter a valid email address."),
    password: z.string().min(6, "Password must be at least 6 characters."),
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(150),
    position: z.string().trim().min(2, "Position must be at least 2 characters.").max(100),
    phone: z.string().trim().max(30).optional(),
    hostId: z.string().uuid().optional(),
    companyName: z.string().trim().max(200).optional(),
    sector: z.string().trim().max(100).optional(),
    address: z.string().trim().optional(),
    contactEmail: z.string().trim().email().optional().or(z.literal("")),
    contactPhone: z.string().trim().max(30).optional(),
  }),
]);

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      const firstMsg = parsed.error.issues
        .map((issue) => issue.message)
        .join(" ");
      return NextResponse.json(
        { error: firstMsg || "Please check your registration details.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const email = data.email.toLowerCase().trim();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    if (data.role === "STUDENT") {
      const existingStudent = await prisma.student.findUnique({
        where: { student_number: data.studentNumber.trim() },
      });
      if (existingStudent) {
        return NextResponse.json(
          { error: "This Student ID is already registered." },
          { status: 409 }
        );
      }
    }

    const passwordHash = await hashPassword(data.password);

    let targetProgrammeId: string | undefined;
    let targetHostId: string | undefined;

    if (data.role === "STUDENT") {
      targetProgrammeId = data.programmeId || undefined;
      if (!targetProgrammeId) {
        const cleanName = data.programmeName?.trim();
        if (!cleanName || cleanName.length < 2) {
          return NextResponse.json(
            { error: "Please enter your department or programme." },
            { status: 400 }
          );
        }
        const matchedProgramme = await prisma.programme.findFirst({
          where: { name: { equals: cleanName, mode: "insensitive" } },
        });
        if (matchedProgramme) {
          targetProgrammeId = matchedProgramme.programme_id;
        } else {
          let defaultFaculty = await prisma.faculty.findFirst({
            orderBy: { code: "asc" },
          });
          if (!defaultFaculty) {
            defaultFaculty = await prisma.faculty.create({
              data: { code: "GENERAL", name: "General Studies" },
            });
          }
          const createdProgramme = await prisma.programme.create({
            data: {
              faculty_id: defaultFaculty.faculty_id,
              name: cleanName,
              level: "BACHELOR",
            },
          });
          targetProgrammeId = createdProgramme.programme_id;
        }
      }
    } else {
      targetHostId = data.hostId;
      if (!targetHostId) {
        if (!data.companyName || data.companyName.trim().length < 2) {
          return NextResponse.json(
            { error: "Organization name is required." },
            { status: 400 }
          );
        }
        const host = await prisma.hostOrganization.upsert({
          where: { name: data.companyName.trim() },
          update: {},
          create: {
            name: data.companyName.trim(),
            sector: (data.sector || "Other").trim(),
            address: (data.address || "Freetown").trim(),
            contact_email: (data.contactEmail || email).trim(),
            contact_phone: data.contactPhone?.trim() || null,
            mou_status: "PENDING",
          },
        });
        targetHostId = host.host_id;
      }
    }

    const createdUser = await prisma.$transaction(
      async (tx) => {
        const user = await tx.user.create({
          data: {
            email,
            password_hash: passwordHash,
            role: data.role,
            status: "PENDING",
          },
        });

        if (data.role === "STUDENT") {
          await tx.student.create({
            data: {
              user_id: user.user_id,
              programme_id: targetProgrammeId!,
              student_number: data.studentNumber.trim(),
              full_name: data.fullName.trim(),
              phone: data.phone?.trim() || null,
              year_of_study: data.yearOfStudy,
              internship_status: "NOT_APPLIED",
            },
          });
        } else {
          await tx.hostSupervisor.create({
            data: {
              host_id: targetHostId!,
              user_id: user.user_id,
              full_name: data.fullName.trim(),
              position: data.position.trim(),
              phone: data.phone?.trim() || null,
            },
          });
        }

        return user;
      },
      { maxWait: 10000, timeout: 15000 }
    );

    const coordinators = await prisma.user.findMany({
      where: { role: "COORDINATOR", status: "ACTIVE" },
      select: { user_id: true },
    });
    if (coordinators.length > 0) {
      await prisma.notification.createMany({
        data: coordinators.map((c) => ({
          user_id: c.user_id,
          message:
            data.role === "STUDENT"
              ? `New student registration awaiting activation: ${data.fullName.trim()} (${data.studentNumber.trim()}).`
              : `New host supervisor registration awaiting activation: ${data.fullName.trim()} (${data.companyName?.trim() || "Existing Host"}).`,
        })),
      });
    }

    await logAuditEvent({
      userId: createdUser.user_id,
      action: "USER_REGISTERED_PENDING",
      entityName: "User",
      entityId: createdUser.user_id,
    });

    return NextResponse.json(
      {
        ok: true,
        status: "PENDING",
        message:
          "Registration submitted as PENDING. A LEAP Coordinator or Admin must activate your account before you can sign in.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Registration error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed" },
      { status: 500 }
    );
  }
}

