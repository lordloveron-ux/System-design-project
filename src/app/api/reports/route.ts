import { NextResponse } from "next/server";
import { z } from "zod";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createNotification, logAuditEvent } from "@/lib/audit";
import { sendWorkflowEmail } from "@/lib/mailer";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let where = {};
  if (user.role === "STUDENT") {
    where = { placement: { application: { student: { user_id: user.userId } } } };
  } else if (user.role === "ACADEMIC_SUPERVISOR") {
    where = { placement: { supervisor: { user_id: user.userId } } };
  } else if (user.role === "HOST_SUPERVISOR") {
    where = { placement: { host_supervisor: { user_id: user.userId } } };
  }

  const reports = await prisma.report.findMany({
    where,
    include: {
      placement: {
        include: {
          application: {
            include: {
              student: true,
              opportunity: { include: { host: true } },
            },
          },
        },
      },
    },
    orderBy: { submitted_at: "desc" },
  });

  return NextResponse.json({ reports });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["STUDENT"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const formData = await request.formData();
  const placementId = String(formData.get("placementId") || "");
  const reportType = String(formData.get("reportType") || "");
  const file = formData.get("file");

  if (!["WEEKLY", "MIDTERM", "FINAL"].includes(reportType)) {
    return NextResponse.json({ error: "Invalid report_type." }, { status: 400 });
  }

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Please attach a PDF or DOCX file." }, { status: 400 });
  }

  const ext = path.extname(file.name).toLowerCase();
  const validExt = ext === ".pdf" || ext === ".docx";
  const validMime = !file.type || ALLOWED_MIME_TYPES.has(file.type);
  if (!validExt || !validMime) {
    return NextResponse.json(
      { error: "Only PDF (.pdf) or DOCX (.docx) files are allowed." },
      { status: 400 }
    );
  }
  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: "File exceeds maximum allowed size of 5 MB." },
      { status: 400 }
    );
  }

  const placement = await prisma.placement.findUnique({
    where: { placement_id: placementId },
    include: {
      application: { include: { student: true } },
      supervisor: true,
    },
  });
  if (!placement || placement.application.student.user_id !== user!.userId) {
    return NextResponse.json(
      { error: "Placement not found or you do not own this placement." },
      { status: 403 }
    );
  }

  const uploadDir = path.join(process.cwd(), "public", "uploads", "reports");
  await mkdir(uploadDir, { recursive: true });
  const safeName = `${Date.now()}-${crypto.randomUUID()}${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(uploadDir, safeName), buffer);

  const fileUrl = `/uploads/reports/${safeName}`;

  const report = await prisma.report.create({
    data: {
      placement_id: placementId,
      report_type: reportType as "WEEKLY" | "MIDTERM" | "FINAL",
      file_url: fileUrl,
      status: "SUBMITTED",
    },
  });

  await createNotification({
    userId: placement.supervisor.user_id,
    message: `${placement.application.student.full_name} uploaded a ${reportType} report for review.`,
  });

  await logAuditEvent({
    userId: user!.userId,
    action: "REPORT_UPLOADED",
    entityName: "Report",
    entityId: report.report_id,
  });

  return NextResponse.json({ report }, { status: 201 });
}

const reviewReportSchema = z.object({
  reportId: z.string().uuid(),
  status: z.enum(["REVIEWED", "REVISION_REQUESTED"]),
  feedback: z.string().optional(),
});

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["ACADEMIC_SUPERVISOR", "HOST_SUPERVISOR", "COORDINATOR"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = reviewReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review payload" }, { status: 400 });
  }

  const existing = await prisma.report.findUnique({
    where: { report_id: parsed.data.reportId },
    include: {
      placement: {
        include: {
          supervisor: true,
          host_supervisor: true,
          application: {
            include: {
              student: { include: { user: { select: { email: true } } } },
            },
          },
        },
      },
    },
  });
  if (!existing) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  if (
    user!.role === "ACADEMIC_SUPERVISOR" &&
    existing.placement.supervisor.user_id !== user!.userId
  ) {
    return NextResponse.json({ error: "You are not assigned to this placement." }, { status: 403 });
  }
  if (
    user!.role === "HOST_SUPERVISOR" &&
    existing.placement.host_supervisor.user_id !== user!.userId
  ) {
    return NextResponse.json({ error: "You are not assigned to this placement." }, { status: 403 });
  }

  const report = await prisma.report.update({
    where: { report_id: parsed.data.reportId },
    data: {
      status: parsed.data.status,
      feedback: parsed.data.feedback?.trim() || null,
    },
  });

  await createNotification({
    userId: existing.placement.application.student.user_id,
    message: `Your ${existing.report_type} report was marked ${parsed.data.status}.`,
  });

  await logAuditEvent({
    userId: user!.userId,
    action: `REPORT_${parsed.data.status}`,
    entityName: "Report",
    entityId: report.report_id,
  });

  void sendWorkflowEmail(
    existing.placement.application.student.user.email,
    `Internship Report ${parsed.data.status === "REVIEWED" ? "Reviewed" : "Needs Revision"}`,
    `Report Status: ${parsed.data.status.replaceAll("_", " ")}`,
    `Your <strong>${existing.report_type}</strong> internship report was marked <strong>${parsed.data.status.replaceAll("_", " ")}</strong>.${
      parsed.data.feedback?.trim()
        ? `<br/><br/><strong>Supervisor Feedback:</strong> ${parsed.data.feedback.trim()}`
        : ""
    }`
  );

  return NextResponse.json({ report });
}

