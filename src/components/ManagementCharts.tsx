"use client";

interface FacultyStat {
  code: string;
  faculty: string;
  studentCount: number;
  placedCount: number;
}

export function ManagementCharts({
  facultyBreakdown,
  avgScore,
  activePlacements,
  completedPlacements,
  totalApplications,
  reviewedReports,
}: {
  facultyBreakdown: FacultyStat[];
  avgScore: string;
  activePlacements: number;
  completedPlacements: number;
  totalApplications: number;
  reviewedReports: number;
}) {
  const numericScore = Math.min(100, Math.max(0, Number(avgScore) || 0));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Faculty Placement Progress Bars */}
      <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-slate-200 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm text-slate-900">
            Placement Rate by Faculty
          </h3>
          <span className="text-xs text-slate-500">Placed / Registered Students</span>
        </div>
        <div className="space-y-3">
          {facultyBreakdown.map((f) => {
            const pct =
              f.studentCount > 0 ? Math.round((f.placedCount / f.studentCount) * 100) : 0;
            return (
              <div key={f.code} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">
                    [{f.code}] {f.faculty}
                  </span>
                  <span className="text-slate-600 font-mono">
                    {f.placedCount}/{f.studentCount} ({pct}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Average Assessment Score Gauge & Pipeline Summary */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col justify-between space-y-4">
        <div>
          <h3 className="font-semibold text-sm text-slate-900">Average Assessment Score</h3>
          <p className="text-xs text-slate-500">Combined Host & Academic evaluations</p>
        </div>

        <div className="flex items-center gap-4">
          <div className="relative w-20 h-20 shrink-0">
            <svg viewBox="0 0 36 36" className="w-20 h-20 -rotate-90">
              <path
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="3.5"
              />
              <path
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="#4f46e5"
                strokeWidth="3.5"
                strokeDasharray={`${numericScore}, 100`}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center text-sm font-bold text-slate-900">
              {numericScore}%
            </div>
          </div>

          <div className="space-y-1.5 text-xs text-slate-600 flex-1">
            <div className="flex justify-between">
              <span>Active Placements</span>
              <span className="font-semibold text-slate-900">{activePlacements}</span>
            </div>
            <div className="flex justify-between">
              <span>Completed</span>
              <span className="font-semibold text-emerald-700">{completedPlacements}</span>
            </div>
            <div className="flex justify-between">
              <span>Applications</span>
              <span className="font-semibold text-slate-900">{totalApplications}</span>
            </div>
            <div className="flex justify-between">
              <span>Reviewed Reports</span>
              <span className="font-semibold text-slate-900">{reviewedReports}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

