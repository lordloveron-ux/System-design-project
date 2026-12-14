"use client";

import { Printer, X } from "lucide-react";
import { calculateFinalGrade } from "@/lib/grades";

export interface CertificateData {
  studentName: string;
  studentNumber: string;
  opportunityTitle: string;
  companyName: string;
  academicSupervisor: string;
  hostSupervisor: string;
  startDate: string;
  endDate: string;
  academicScore: number | null;
  hostScore: number | null;
}

export function CertificateModal({
  data,
  onClose,
}: {
  data: CertificateData;
  onClose: () => void;
}) {
  const grade = calculateFinalGrade(data.academicScore, data.hostScore);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 print:static print:bg-white print:p-0">
      <div className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden print:shadow-none print:border-2 print:border-slate-900">
        {/* Top Action Bar (hidden when printing) */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between print:hidden">
          <span className="text-xs font-semibold text-slate-700">
            Internship Completion Certificate &amp; Transcript
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md hover:bg-slate-200 text-slate-500 cursor-pointer"
              aria-label="Close certificate"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document */}
        <div className="p-8 sm:p-10 space-y-6 text-slate-900">
          <div className="flex items-center justify-between border-b-2 border-slate-900 pb-5">
            <div className="flex items-center gap-3.5">
              <img
                src="/images/limkokwing-logo.png"
                alt="Limkokwing University"
                className="h-14 w-auto object-contain"
              />
              <div>
                <div className="text-sm font-bold tracking-wider uppercase">
                  Limkokwing University of Creative Technology
                </div>
                <div className="text-xs text-slate-600">
                  Sierra Leone · Digital LEAP Internship Office
                </div>
              </div>
            </div>
            <div className="text-right text-[11px] text-slate-500">
              <div>Academic Cycle</div>
              <div className="font-semibold text-slate-900 tabular-nums">2026 / 2027</div>
            </div>
          </div>

          <div className="text-center space-y-2 py-2">
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo-700">
              Official Completion Record
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Certificate of Industrial Internship
            </h2>
            <p className="text-xs text-slate-600 max-w-lg mx-auto leading-relaxed">
              This is to certify that the student named below has successfully completed the
              supervised Limkokwing LEAP Industrial Internship Programme.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                Student Name
              </div>
              <div className="text-sm font-semibold text-slate-900 mt-0.5">{data.studentName}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                Student ID
              </div>
              <div className="text-sm font-mono font-semibold text-slate-900 mt-0.5">
                {data.studentNumber}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                Host Organization
              </div>
              <div className="font-medium text-slate-900 mt-0.5">{data.companyName}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                Internship Role
              </div>
              <div className="font-medium text-slate-900 mt-0.5">{data.opportunityTitle}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                Placement Period
              </div>
              <div className="font-medium text-slate-900 mt-0.5 tabular-nums">
                {String(data.startDate).slice(0, 10)} → {String(data.endDate).slice(0, 10)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                Supervisors
              </div>
              <div className="font-medium text-slate-900 mt-0.5">
                {data.academicSupervisor} (Academic) · {data.hostSupervisor} (Host)
              </div>
            </div>
          </div>

          {/* 60/40 Grade Transcript */}
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="bg-slate-900 text-white px-4 py-2 text-[11px] font-semibold uppercase tracking-wider">
              Assessment Transcript (60% Academic / 40% Host)
            </div>
            <div className="grid grid-cols-5 divide-x divide-slate-200 text-center py-3 text-xs">
              <div>
                <div className="text-[10px] text-slate-500 uppercase">Academic (60%)</div>
                <div className="font-semibold text-slate-900 mt-1 tabular-nums">
                  {data.academicScore !== null ? `${data.academicScore}%` : "—"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500 uppercase">Host (40%)</div>
                <div className="font-semibold text-slate-900 mt-1 tabular-nums">
                  {data.hostScore !== null ? `${data.hostScore}%` : "—"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500 uppercase">Final Score</div>
                <div className="font-bold text-slate-900 mt-1 tabular-nums">
                  {grade.finalScore !== null ? `${grade.finalScore}%` : "—"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500 uppercase">Grade</div>
                <div className="font-bold text-indigo-700 mt-1">{grade.letter}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500 uppercase">Result</div>
                <div
                  className={`font-bold mt-1 ${
                    grade.result === "PASS"
                      ? "text-emerald-700"
                      : grade.result === "FAIL"
                      ? "text-red-700"
                      : "text-slate-500"
                  }`}
                >
                  {grade.result}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 pt-6 text-xs text-slate-600">
            <div>
              <div className="border-t border-slate-400 pt-2 font-medium text-slate-900">
                LEAP Internship Coordinator
              </div>
              <div className="text-[11px] text-slate-500">Limkokwing University</div>
            </div>
            <div>
              <div className="border-t border-slate-400 pt-2 font-medium text-slate-900">
                Dean / University Management
              </div>
              <div className="text-[11px] text-slate-500">
                Issued: {new Date().toLocaleDateString()}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
