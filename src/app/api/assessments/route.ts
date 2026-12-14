import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logAuditEvent } from "@/lib/audit";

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

  const assessments = await prisma.assessment.findMany({
    where,
    include: {
      assessor: { select: { email: true, role: true } },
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
    orderBy: { assessed_at: "desc" },
  });

  return NextResponse.json({ assessments });
}

const createAssessmentSchema = z.object({
  placementId: z.string().uuid(),
  score: z.coerce.number().min(0).max(100),
  comments: z.string().max(2000).optional(),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!hasRole(user, ["ACADEMIC_SUPERVISOR", "HOST_SUPERVISOR"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createAssessmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Score must be between 0 and 100." }, { status: 400 });
  }

  const placement = await prisma.placement.findUnique({
    where: { placement_id: parsed.data.placementId },
    include: { supervisor: true, host_supervisor: true },
  });
  if (!placement) {
    return NextResponse.json({ error: "Placement not found" }, { status: 404 });
  }
  if (placement.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "Assessments are only allowed on ACTIVE placements." },
      { status: 400 }
    );
  }

  const assessorRole =
    user!.role === "ACADEMIC_SUPERVISOR" ? "ACADEMIC_SUPERVISOR" : "HOST_SUPERVISOR";

  const isAssigned =
    assessorRole === "ACADEMIC_SUPERVISOR"
      ? placement.supervisor.user_id === user!.userId
      : placement.host_supervisor.user_id === user!.userId;

  if (!isAssigned) {
    return NextResponse.json(
      { error: "You are not the assigned supervisor for this placement." },
      { status: 403 }
    );
  }

  const existing = await prisma.assessment.findUnique({
    where: {
      placement_id_assessor_role: {
        placement_id: parsed.data.placementId,
        assessor_role: assessorRole,
      },
    },
  });
  if (existing) {
    return NextResponse.json(
      { error: `An assessment for ${assessorRole} has already been submitted for this placement.` },
      { status: 409 }
    );
  }

  const assessment = await prisma.assessment.create({
    data: {
      placement_id: parsed.data.placementId,
      assessor_user_id: user!.userId,
      assessor_role: assessorRole,
      score: parsed.data.score,
      comments: parsed.data.comments?.trim() || null,
    },
  });

  await logAuditEvent({
    userId: user!.userId,
    action: "ASSESSMENT_SUBMITTED",
    entityName: "Assessment",
    entityId: assessment.assessment_id,
  });

  return NextResponse.json({ assessment }, { status: 201 });
}

