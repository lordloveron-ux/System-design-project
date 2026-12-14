import React from "react";

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="bg-white px-4 py-3.5 rounded-lg border border-slate-200">
      <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">{label}</div>
      <div className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">{value}</div>
      {hint && <div className="text-[11px] text-slate-400 mt-1">{hint}</div>}
    </div>
  );
}

export function Badge({ text }: { text: string }) {
  const positive = [
    "ACTIVE",
    "APPROVED",
    "COMPLETED",
    "OPEN",
    "PLACED",
    "REVIEWED",
    "SIGNED",
    "SIGNED_OFF",
    "PASS",
  ].includes(text);
  const warn = [
    "PENDING",
    "APPLIED",
    "SUBMITTED",
    "SCHEDULED",
    "REVISION_REQUESTED",
    "NOT_APPLIED",
    "FILLED",
  ].includes(text);
  const cls = positive
    ? "bg-emerald-50/80 text-emerald-700 border-emerald-200/80"
    : warn
    ? "bg-amber-50/80 text-amber-700 border-amber-200/80"
    : "bg-red-50/80 text-red-700 border-red-200/80";
  const dotCls = positive
    ? "bg-emerald-500"
    : warn
    ? "bg-amber-500"
    : "bg-red-500";

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-medium whitespace-nowrap ${cls}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotCls}`} />
      {text.replaceAll("_", " ")}
    </span>
  );
}
