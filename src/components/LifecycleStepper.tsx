import { CheckCircle2, Circle } from "lucide-react";

interface LifecycleStepperProps {
  hasApplications: boolean;
  hasPlacement: boolean;
  hasLogs: boolean;
  hasVisitations: boolean;
  hasAssessments: boolean;
  hasApprovedReport: boolean;
}

export function LifecycleStepper({
  hasApplications,
  hasPlacement,
  hasLogs,
  hasVisitations,
  hasAssessments,
  hasApprovedReport,
}: LifecycleStepperProps) {
  const steps = [
    { label: "Registration", done: true },
    { label: "Application", done: hasApplications },
    { label: "Placement", done: hasPlacement },
    { label: "Supervision Logs", done: hasLogs },
    { label: "Visitation", done: hasVisitations },
    { label: "Assessment & Report", done: hasAssessments || hasApprovedReport },
  ];

  return (
    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-slate-900">
          LEAP Internship Lifecycle Progress
        </h2>
        <span className="text-xs text-slate-500">
          {steps.filter((s) => s.done).length} of {steps.length} stages active
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {steps.map((step, idx) => (
          <div
            key={step.label}
            className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
              step.done
                ? "bg-indigo-50/70 border-indigo-200 text-indigo-900"
                : "bg-slate-50 border-slate-200 text-slate-500"
            }`}
          >
            {step.done ? (
              <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
            ) : (
              <Circle className="w-4 h-4 text-slate-300 shrink-0" />
            )}
            <div>
              <div className="text-[10px] uppercase tracking-wider opacity-70">
                Stage {idx + 1}
              </div>
              <div className="font-medium">{step.label}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

