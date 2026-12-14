export const ACADEMIC_WEIGHT = 0.6;
export const HOST_WEIGHT = 0.4;

export interface GradeResult {
  finalScore: number | null;
  letter: string;
  result: "PASS" | "FAIL" | "PENDING";
}

export function calculateFinalGrade(
  academicScore: number | null,
  hostScore: number | null
): GradeResult {
  if (academicScore === null || hostScore === null) {
    return { finalScore: null, letter: "—", result: "PENDING" };
  }

  const finalScore = Number(
    (academicScore * ACADEMIC_WEIGHT + hostScore * HOST_WEIGHT).toFixed(2)
  );

  let letter = "F";
  if (finalScore >= 80) letter = "A";
  else if (finalScore >= 75) letter = "A-";
  else if (finalScore >= 70) letter = "B+";
  else if (finalScore >= 65) letter = "B";
  else if (finalScore >= 60) letter = "B-";
  else if (finalScore >= 55) letter = "C+";
  else if (finalScore >= 50) letter = "C";
  else if (finalScore >= 40) letter = "D";

  return {
    finalScore,
    letter,
    result: finalScore >= 50 ? "PASS" : "FAIL",
  };
}

export interface PlacementGradeRow {
  placementId: string;
  studentName: string;
  studentNumber: string;
  companyName: string;
  opportunityTitle: string;
  academicScore: number | null;
  hostScore: number | null;
  finalScore: number | null;
  letter: string;
  result: "PASS" | "FAIL" | "PENDING";
}

export function buildPlacementGrades(
  assessments: Array<{
    placement_id: string;
    assessor_role: string;
    score: string | number;
    placement: {
      application: {
        student: { full_name: string; student_number?: string };
        opportunity: { title?: string; host: { name: string } };
      };
    };
  }>
): PlacementGradeRow[] {
  const map = new Map<
    string,
    {
      placementId: string;
      studentName: string;
      studentNumber: string;
      companyName: string;
      opportunityTitle: string;
      academicScore: number | null;
      hostScore: number | null;
    }
  >();

  for (const a of assessments) {
    const existing = map.get(a.placement_id) || {
      placementId: a.placement_id,
      studentName: a.placement.application.student.full_name,
      studentNumber: a.placement.application.student.student_number || "—",
      companyName: a.placement.application.opportunity.host.name,
      opportunityTitle: a.placement.application.opportunity.title || "Internship",
      academicScore: null,
      hostScore: null,
    };

    const numericScore = Number(a.score);
    if (a.assessor_role === "ACADEMIC_SUPERVISOR") {
      existing.academicScore = numericScore;
    } else if (a.assessor_role === "HOST_SUPERVISOR") {
      existing.hostScore = numericScore;
    }
    map.set(a.placement_id, existing);
  }

  return Array.from(map.values()).map((row) => ({
    ...row,
    ...calculateFinalGrade(row.academicScore, row.hostScore),
  }));
}

