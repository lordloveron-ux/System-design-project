"use client";

import { ArrowRight, Building2, Calendar, CheckCircle2, Circle, UserCheck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { calculateFinalGrade } from "@/lib/grades";

interface StudentOverviewProps {
  fullName: string;
  studentNumber: string;
  facultyCode: string;
  programmeName: string;
  yearOfStudy: number;
  internshipStatus: string;
  placement?: {
    placement_id: string;
    start_date: string;
    end_date: string;
    status: string;
    supervisor: { full_name: string };
    host_supervisor: { full_name: string; position: string; host: { name: string } };
    application: { opportunity: { title: string } };
  };
  hasAcademicAssessment: boolean;
  hasHostAssessment: boolean;
  academicScore?: number | null;
  hostScore?: number | null;
  hasReviewedFinalReport: boolean;
  onNavigate: (tab: "opportunities" | "reports" | "assessments") => void;
  onOpenCertificate?: () => void;
}

export function StudentOverview({
  fullName,
  studentNumber,
  facultyCode,
  programmeName,
  yearOfStudy,
  internshipStatus,
  placement,
  hasAcademicAssessment,
  hasHostAssessment,
  academicScore = null,
  hostScore = null,
  hasReviewedFinalReport,
  onNavigate,
  onOpenCertificate,
}: StudentOverviewProps) {
  const grade = calculateFinalGrade(academicScore, hostScore);
  const nextStep = !placement
    ? {
        title: "Find & Apply for an Internship",
        desc: "Browse open industry opportunities and submit your application.",
        cta: "Browse Opportunities",
        target: "opportunities" as const,
      }
    : !hasReviewedFinalReport
    ? {
        title: "Upload & Complete Your Final Report",
        desc: "Submit your WEEKLY, MIDTERM, or FINAL report (PDF/DOCX, max 5 MB) for supervisor review.",
        cta: "Go to Reports",
        target: "reports" as const,
      }
    : {
        title: "Review Your Assessment Results",
        desc: "Your final report is reviewed. Check your host and academic supervisor evaluations.",
        cta: "View Assessments",
        target: "assessments" as const,
      };

  return (
    <div className="space-y-4">
      {/* Action-First Next Step Bar */}
      <div className="bg-white border border-slate-200 border-l-4 border-l-indigo-600 p-4 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-indigo-600 font-semibold">
            Recommended Next Step
          </div>
          <div className="text-base font-semibold text-slate-900 mt-0.5">{nextStep.title}</div>
          <p className="text-xs text-slate-500 mt-0.5">{nextStep.desc}</p>
        </div>
        <button
          onClick={() => onNavigate(nextStep.target)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition shrink-0 cursor-pointer"
        >
          {nextStep.cta}
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Student Profile + Active Placement Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white p-5 rounded-lg border border-slate-200 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs uppercase tracking-wider text-indigo-600 font-semibold">
                Student Profile
              </div>
              <div className="text-lg font-bold text-slate-900 mt-0.5">{fullName}</div>
              <div className="text-xs font-mono text-slate-500">{studentNumber}</div>
            </div>
            <Badge text={internshipStatus} />
          </div>
          <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 space-y-1">
            <div>
              <span className="font-semibold text-slate-700">Faculty:</span> {facultyCode}
            </div>
            <div>
              <span className="font-semibold text-slate-700">Programme:</span> {programmeName}
            </div>
            <div>
              <span className="font-semibold text-slate-700">Year of Study:</span> Year {yearOfStudy}
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs uppercase tracking-wider text-emerald-600 font-semibold">
                Current Placement
              </div>
              <div className="text-base font-bold text-slate-900 mt-0.5">
                {placement ? placement.application.opportunity.title : "Not Placed Yet"}
              </div>
            </div>
            {placement && <Badge text={placement.status} />}
          </div>

          {placement ? (
            <div className="space-y-2 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <span>{placement.host_supervisor.host.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  Academic: {placement.supervisor.full_name} • Host: {placement.host_supervisor.full_name}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  {String(placement.start_date).slice(0, 10)} → {String(placement.end_date).slice(0, 10)}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-3">
                <CheckItem label="Final Report Reviewed" done={hasReviewedFinalReport} />
                <CheckItem label="Academic Score" done={hasAcademicAssessment} />
                <CheckItem label="Host Score" done={hasHostAssessment} />
              </div>
              {(academicScore !== null || hostScore !== null) && (
                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div className="text-slate-600">
                    Academic (60%):{" "}
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {academicScore !== null ? `${academicScore}%` : "—"}
                    </span>{" "}
                    · Host (40%):{" "}
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {hostScore !== null ? `${hostScore}%` : "—"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {grade.finalScore !== null ? `${grade.finalScore}% (${grade.letter})` : "Pending"}
                    </span>
                    <Badge text={grade.result} />
                    {placement.status === "COMPLETED" && onOpenCertificate && (
                      <button
                        type="button"
                        onClick={onOpenCertificate}
                        className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-medium cursor-pointer"
                      >
                        Certificate
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Once a Coordinator approves your application, your placement details and supervisors will appear here.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function CheckItem({ label, done }: { label: string; done: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${done ? "text-emerald-700" : "text-slate-400"}`}>
      {done ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Circle className="w-3.5 h-3.5" />}
      {label}
    </span>
  );
}

