"use client";

import { useState, useEffect, useCallback } from "react";
import {
  LogOut,
  Users,
  Briefcase,
  Building2,
  ClipboardList,
  MapPin,
  Award,
  FileText,
  BarChart3,
  LayoutDashboard,
  Download,
  Search,
  Bell,
  Loader2,
  Shield,
  Menu,
  X,
  UploadCloud,
  Printer,
  KeyRound,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import { ROLE_LABELS, type SessionUser } from "@/lib/types";
import { buildPlacementGrades } from "@/lib/grades";
import { Badge, StatCard } from "@/components/ui/Badge";
import { LifecycleStepper } from "@/components/LifecycleStepper";
import { StudentOverview } from "@/components/StudentOverview";
import { ManagementCharts } from "@/components/ManagementCharts";
import { CertificateModal, type CertificateData } from "@/components/CertificateModal";
import {
  HostsPanel,
  AdminPanel,
  type HostRow,
  type AdminUserRow,
  type FacultyRow,
  type ProgrammeRow,
} from "@/components/AdminAndHostsPanels";

type TabKey =
  | "overview"
  | "students"
  | "hosts"
  | "opportunities"
  | "placements"
  | "supervisions"
  | "visits"
  | "assessments"
  | "reports"
  | "analytics"
  | "admin";

interface StudentRow {
  student_id: string;
  student_number: string;
  full_name: string;
  year_of_study: number;
  internship_status: string;
  user: { user_id: string; email: string; status: "PENDING" | "ACTIVE" | "SUSPENDED" };
  programme: { name: string; level: string; faculty: { code: string } };
}

interface OpportunityRow {
  opportunity_id: string;
  title: string;
  description: string;
  slots: number;
  start_date: string;
  end_date: string;
  status: string;
  host: { name: string; sector: string; address: string; mou_status: string };
}

interface ApplicationRow {
  application_id: string;
  status: string;
  cover_letter: string | null;
  applied_at: string;
  student: { full_name: string; student_number: string };
  opportunity: { title: string; host: { name: string } };
}

interface PlacementRow {
  placement_id: string;
  supervisor_id: string;
  start_date: string;
  end_date: string;
  status: string;
  supervisor: { full_name: string };
  host_supervisor: { full_name: string; position: string; host: { name: string } };
  application: {
    student: { full_name: string; student_number: string };
    opportunity: { title: string };
  };
}

interface SupervisorOption {
  supervisor_id: string;
  full_name: string;
  faculty: { code: string };
}

interface SupervisionRow {
  supervision_id: string;
  week_no: number;
  comments: string;
  supervised_at: string;
  supervisor: { full_name: string };
  placement: {
    application: {
      student: { full_name: string };
      opportunity: { title: string; host: { name: string } };
    };
  };
}

interface StudentLogbookRow {
  logbook_id: string;
  week_no: number;
  activities: string;
  hours_worked: number;
  status: string;
  supervisor_note: string | null;
  submitted_at: string;
  placement: {
    application: {
      student: { full_name: string };
      opportunity: { title: string; host: { name: string } };
    };
  };
}

interface VisitRow {
  visit_id: string;
  visit_date: string;
  visit_type: "ONSITE" | "VIRTUAL";
  findings: string | null;
  status: string;
  supervisor: { full_name: string };
  placement: {
    application: {
      student: { full_name: string };
      opportunity: { host: { name: string } };
    };
  };
}

interface AssessmentRow {
  assessment_id: string;
  placement_id: string;
  assessor_role: string;
  score: string;
  comments: string | null;
  assessed_at: string;
  assessor: { email: string };
  placement: {
    application: {
      student: { full_name: string; student_number?: string };
      opportunity: { title?: string; host: { name: string } };
    };
  };
}

interface ReportRow {
  report_id: string;
  report_type: "WEEKLY" | "MIDTERM" | "FINAL";
  file_url: string;
  status: string;
  feedback: string | null;
  submitted_at: string;
  placement: {
    application: {
      student: { full_name: string };
      opportunity: { host: { name: string } };
    };
  };
}

interface NotificationRow {
  notification_id: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

interface AnalyticsData {
  summary: {
    totalStudents: number;
    activeStudents: number;
    totalHosts: number;
    openOpportunities: number;
    totalApplications: number;
    activePlacements: number;
    completedPlacements: number;
    completedVisits: number;
    reviewedReports: number;
    avgScore: string;
  };
  facultyBreakdown: Array<{
    code: string;
    faculty: string;
    studentCount: number;
    placedCount: number;
  }>;
  auditLogs: Array<{
    log_id: string;
    action: string;
    entity_name: string;
    created_at: string;
    user: { email: string; role: string } | null;
  }>;
}

export default function DashboardShell({ user }: { user: SessionUser }) {
  const [tab, setTab] = useState<TabKey>("overview");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showNotifs, setShowNotifs] = useState(false);

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunityRow[]>([]);
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [placements, setPlacements] = useState<PlacementRow[]>([]);
  const [supervisors, setSupervisors] = useState<SupervisorOption[]>([]);
  const [supervisions, setSupervisions] = useState<SupervisionRow[]>([]);
  const [logbooks, setLogbooks] = useState<StudentLogbookRow[]>([]);
  const [visits, setVisits] = useState<VisitRow[]>([]);
  const [assessments, setAssessments] = useState<AssessmentRow[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [hosts, setHosts] = useState<HostRow[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRow[]>([]);
  const [faculties, setFaculties] = useState<FacultyRow[]>([]);
  const [programmes, setProgrammes] = useState<ProgrammeRow[]>([]);
  const [myProfile, setMyProfile] = useState<{
    student?: {
      student_number: string;
      year_of_study: number;
      internship_status: string;
      programme: { name: string; faculty: { code: string; name: string } };
    } | null;
  } | null>(null);
  const [selectedHostId, setSelectedHostId] = useState("");

  // Inline review forms
  const [activeVisitId, setActiveVisitId] = useState<string | null>(null);
  const [visitFindingsDraft, setVisitFindingsDraft] = useState("");
  const [activeReportRevisionId, setActiveReportRevisionId] = useState<string | null>(null);
  const [reportFeedbackDraft, setReportFeedbackDraft] = useState("");

  // Creation forms
  const [oppForm, setOppForm] = useState({
    title: "",
    description: "",
    slots: "2",
    startDate: "2026-09-01",
    endDate: "2026-12-18",
  });
  const [coverLetter, setCoverLetter] = useState("");
  const [applyingOppId, setApplyingOppId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [supForm, setSupForm] = useState({
    placementId: "",
    weekNo: "2",
    comments: "",
  });
  const [logbookForm, setLogbookForm] = useState({
    placementId: "",
    weekNo: "1",
    hoursWorked: "40",
    activities: "",
  });
  const [activeLogbookRevisionId, setActiveLogbookRevisionId] = useState<string | null>(null);
  const [logbookNoteDraft, setLogbookNoteDraft] = useState("");
  const [visitForm, setVisitForm] = useState({
    placementId: "",
    visitType: "VIRTUAL" as "ONSITE" | "VIRTUAL",
    visitDate: "2026-11-30T10:00",
    findings: "",
  });
  const [assessmentForm, setAssessmentForm] = useState({
    placementId: "",
    score: "88.5",
    comments: "",
  });
  const [reportForm, setReportForm] = useState({
    placementId: "",
    reportType: "FINAL" as "WEEKLY" | "MIDTERM" | "FINAL",
  });
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [certificateData, setCertificateData] = useState<CertificateData | null>(null);
  const [placementStatusFilter, setPlacementStatusFilter] = useState<"ALL" | "ACTIVE" | "COMPLETED" | "TERMINATED">("ALL");
  const [visitStatusFilter, setVisitStatusFilter] = useState<"ALL" | "SCHEDULED" | "COMPLETED" | "CANCELLED">("ALL");
  const [reportStatusFilter, setReportStatusFilter] = useState<"ALL" | "SUBMITTED" | "REVIEWED" | "REVISION_REQUESTED">("ALL");
  const [deleteStudentTarget, setDeleteStudentTarget] = useState<{
    userId: string;
    fullName: string;
    email: string;
  } | null>(null);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const safeReadJson = useCallback(async (res: Response, requireOk = false): Promise<Record<string, any>> => {
    const contentType = res.headers.get("content-type") || "";
    if ((requireOk && !res.ok) || !contentType.includes("application/json")) {
      return {};
    }
    try {
      return await res.json();
    } catch {
      return {};
    }
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const requests: Promise<Response>[] = [
        fetch("/api/postings"),
        fetch("/api/applications"),
        fetch("/api/placements"),
        fetch("/api/logs"),
        fetch("/api/visitations"),
        fetch("/api/assessments"),
        fetch("/api/reports"),
        fetch("/api/notifications"),
        fetch("/api/auth/me"),
        fetch("/api/logbooks"),
        fetch("/api/programmes"),
      ];

      const canSeeStudents = ["COORDINATOR", "MANAGEMENT", "ACADEMIC_SUPERVISOR", "ADMIN"].includes(user.role);
      const canSeeAnalytics = ["COORDINATOR", "MANAGEMENT", "ADMIN"].includes(user.role);
      const canSeeHosts = ["COORDINATOR", "MANAGEMENT", "ADMIN"].includes(user.role);
      const isAdmin = user.role === "ADMIN";

      if (canSeeStudents) requests.push(fetch("/api/students"));
      if (canSeeAnalytics) requests.push(fetch("/api/analytics"));
      if (canSeeHosts) requests.push(fetch("/api/hosts"));
      if (isAdmin) {
        requests.push(fetch("/api/admin/users"));
        requests.push(fetch("/api/admin/master"));
      }

      const responses = await Promise.all(requests);
      const jsons = await Promise.all(responses.map((r) => safeReadJson(r, true)));

      setOpportunities(jsons[0].opportunities || []);
      setApplications(jsons[1].applications || []);
      setPlacements(jsons[2].placements || []);
      setSupervisors(jsons[2].supervisors || []);
      setSupervisions(jsons[3].supervisions || []);
      setVisits(jsons[4].visits || []);
      setAssessments(jsons[5].assessments || []);
      setReports(jsons[6].reports || []);
      setNotifications(jsons[7].notifications || []);
      setMyProfile(jsons[8].profile || null);
      setLogbooks(jsons[9]?.logbooks || []);
      setFaculties(jsons[10]?.faculties || []);
      setProgrammes(jsons[10]?.programmes || []);

      let idx = 11;
      if (canSeeStudents) {
        setStudents(jsons[idx]?.students || []);
        idx++;
      }
      if (canSeeAnalytics) {
        setAnalytics(jsons[idx]?.totalStudents !== undefined ? (jsons[idx] as AnalyticsData) : null);
        idx++;
      }
      if (canSeeHosts) {
        const hostList: HostRow[] = jsons[idx]?.hosts || [];
        setHosts(hostList);
        if (hostList.length > 0) {
          setSelectedHostId((prev) => prev || hostList[0].host_id);
        }
        idx++;
      }
      if (isAdmin) {
        setAdminUsers(jsons[idx]?.users || []);
        setFaculties(jsons[idx + 1]?.faculties || []);
        setProgrammes(jsons[idx + 1]?.programmes || []);
      }
    } catch (err) {
      console.warn("Failed loading dashboard data:", err);
    }
  }, [user.role, safeReadJson]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (placements.length > 0) {
      const firstId = placements[0].placement_id;
      setSupForm((f) => (f.placementId ? f : { ...f, placementId: firstId }));
      setLogbookForm((f) => (f.placementId ? f : { ...f, placementId: firstId }));
      setVisitForm((f) => (f.placementId ? f : { ...f, placementId: firstId }));
      setAssessmentForm((f) => (f.placementId ? f : { ...f, placementId: firstId }));
      setReportForm((f) => (f.placementId ? f : { ...f, placementId: firstId }));
    }
  }, [placements]);

  async function apiAction(url: string, method: string, body: unknown, successMsg: string) {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await safeReadJson(res);
      if (!res.ok) {
        setError(data.error || `Action failed (${res.status})`);
        return false;
      }
      setMessage(successMsg);
      await loadAll();
      return true;
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/");
    }
  }

  function downloadCsv(filename: string, rows: string[][]) {
    const csv = rows.map((r) => r.map((v) => `"${v.replaceAll('"', '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportAnalyticsCsv() {
    if (!analytics) return;
    downloadCsv("leap-management-report.csv", [
      ["Faculty Code", "Faculty Name", "Students", "Placed / Completed"],
      ...analytics.facultyBreakdown.map((f) => [
        f.code,
        f.faculty,
        String(f.studentCount),
        String(f.placedCount),
      ]),
    ]);
  }

  function exportGradesCsv() {
    const grades = buildPlacementGrades(assessments);
    downloadCsv("leap-student-grades.csv", [
      ["Student Name", "Student #", "Host Organization", "Academic (60%)", "Host (40%)", "Final %", "Grade", "Result"],
      ...grades.map((g) => [
        g.studentName,
        g.studentNumber,
        g.companyName,
        g.academicScore !== null ? String(g.academicScore) : "Pending",
        g.hostScore !== null ? String(g.hostScore) : "Pending",
        g.finalScore !== null ? String(g.finalScore) : "-",
        g.letter,
        g.result,
      ]),
    ]);
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const navItems: Array<{ key: TabKey; label: string; icon: React.ReactNode; show: boolean }> = [
    { key: "overview", label: "Overview", icon: <LayoutDashboard className="w-4 h-4" />, show: true },
    {
      key: "students",
      label: "Students & Accounts",
      icon: <Users className="w-4 h-4" />,
      show: ["COORDINATOR", "MANAGEMENT", "ACADEMIC_SUPERVISOR", "ADMIN"].includes(user.role),
    },
    {
      key: "hosts",
      label: "Hosts & Supervisors",
      icon: <Building2 className="w-4 h-4" />,
      show: ["COORDINATOR", "MANAGEMENT", "ADMIN"].includes(user.role),
    },
    {
      key: "opportunities",
      label: "Opportunities & Apps",
      icon: <Briefcase className="w-4 h-4" />,
      show: ["STUDENT", "HOST_SUPERVISOR", "COORDINATOR", "MANAGEMENT", "ADMIN"].includes(user.role),
    },
    { key: "placements", label: "Placements", icon: <Building2 className="w-4 h-4" />, show: true },
    { key: "supervisions", label: "Supervisions", icon: <ClipboardList className="w-4 h-4" />, show: true },
    { key: "visits", label: "Visits", icon: <MapPin className="w-4 h-4" />, show: true },
    { key: "assessments", label: "Assessments", icon: <Award className="w-4 h-4" />, show: true },
    { key: "reports", label: "Reports", icon: <FileText className="w-4 h-4" />, show: true },
    {
      key: "analytics",
      label: "Management Reports",
      icon: <BarChart3 className="w-4 h-4" />,
      show: ["COORDINATOR", "MANAGEMENT", "ADMIN"].includes(user.role),
    },
    {
      key: "admin",
      label: "Admin & Master Data",
      icon: <Shield className="w-4 h-4" />,
      show: user.role === "ADMIN",
    },
  ];

  const q = searchQuery.toLowerCase().trim();
  const filteredStudents = students.filter(
    (s) =>
      !q ||
      s.full_name.toLowerCase().includes(q) ||
      s.student_number.toLowerCase().includes(q) ||
      s.programme.name.toLowerCase().includes(q)
  );
  const filteredOpps = opportunities.filter(
    (o) =>
      !q ||
      o.title.toLowerCase().includes(q) ||
      o.host.name.toLowerCase().includes(q)
  );
  const filteredPlacements = placements.filter((pl) => {
    const matchesStatus =
      placementStatusFilter === "ALL" || pl.status === placementStatusFilter;
    const matchesQuery =
      !q ||
      pl.application.student.full_name.toLowerCase().includes(q) ||
      pl.application.student.student_number.toLowerCase().includes(q) ||
      pl.application.opportunity.title.toLowerCase().includes(q) ||
      pl.host_supervisor.host.name.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });
  const filteredVisits = visits.filter((v) => {
    const matchesStatus = visitStatusFilter === "ALL" || v.status === visitStatusFilter;
    const matchesQuery =
      !q ||
      v.placement.application.student.full_name.toLowerCase().includes(q) ||
      v.placement.application.opportunity.host.name.toLowerCase().includes(q) ||
      (v.findings || "").toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });
  const filteredReports = reports.filter((r) => {
    const matchesStatus = reportStatusFilter === "ALL" || r.status === reportStatusFilter;
    const matchesQuery =
      !q ||
      r.placement.application.student.full_name.toLowerCase().includes(q) ||
      r.placement.application.opportunity.host.name.toLowerCase().includes(q) ||
      r.report_type.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  function openCertificateForPlacement(pl: PlacementRow) {
    const acad = assessments.find(
      (a) => a.placement_id === pl.placement_id && a.assessor_role === "ACADEMIC_SUPERVISOR"
    );
    const host = assessments.find(
      (a) => a.placement_id === pl.placement_id && a.assessor_role === "HOST_SUPERVISOR"
    );
    setCertificateData({
      studentName: pl.application.student.full_name,
      studentNumber: pl.application.student.student_number,
      opportunityTitle: pl.application.opportunity.title,
      companyName: pl.host_supervisor.host.name,
      academicSupervisor: pl.supervisor.full_name,
      hostSupervisor: pl.host_supervisor.full_name,
      startDate: pl.start_date,
      endDate: pl.end_date,
      academicScore: acad ? Number(acad.score) : null,
      hostScore: host ? Number(host.score) : null,
    });
  }

  const initials = user.fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Mobile Top Bar */}
      <div className="lg:hidden print:hidden bg-slate-950 text-white px-4 py-3 flex items-center justify-between border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <img
            src="/images/limkokwing-logo.png"
            alt="Limkokwing University"
            className="h-8 w-auto rounded bg-white p-0.5 object-contain"
          />
          <span className="text-sm font-semibold">LEAP Portal</span>
        </div>
        <button
          onClick={() => setMobileNavOpen((o) => !o)}
          className="p-1.5 rounded-lg bg-slate-900 text-slate-200 cursor-pointer"
          aria-label="Toggle navigation"
        >
          {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      <aside
        className={`${
          mobileNavOpen ? "flex" : "hidden"
        } print:hidden lg:flex lg:w-64 bg-slate-950 text-slate-200 flex-col justify-between p-4 shrink-0 border-r border-slate-900`}
      >
        <div>
          <div className="hidden lg:flex items-center gap-2.5 px-2 pb-4 mb-4 border-b border-slate-800">
            <img
              src="/images/limkokwing-logo.png"
              alt="Limkokwing University"
              className="h-10 w-auto rounded bg-white p-0.5 object-contain"
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">Limkokwing</div>
              <div className="text-[11px] text-indigo-400 font-medium">LEAP System</div>
            </div>
          </div>

          <div className="px-2 py-2.5 mb-4 rounded-xl bg-slate-900/80 border border-slate-800/80 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
              {initials || "U"}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{user.fullName}</div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[10px] text-indigo-300 font-medium">
                  {ROLE_LABELS[user.role]}
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              </div>
            </div>
          </div>

          <nav className="space-y-0.5">
            {navItems
              .filter((item) => item.show)
              .map((item) => (
                <button
                  key={item.key}
                  onClick={() => {
                    setTab(item.key);
                    setSearchQuery("");
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-[13px] transition cursor-pointer ${
                    tab === item.key
                      ? "bg-slate-900 text-white font-medium border-l-2 border-indigo-400"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
          </nav>
        </div>

        <button
          onClick={handleLogout}
          className="mt-6 flex items-center gap-2 px-3 py-2 rounded-md text-[13px] text-slate-400 hover:text-white hover:bg-slate-900 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </aside>

      <main className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="bg-white border-b border-slate-200 px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900">
              {navItems.find((n) => n.key === tab)?.label}
            </h1>
            <p className="text-xs text-slate-500">
              Digital LEAP Internship Management System · {user.email}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {["students", "opportunities", "placements", "visits", "reports"].includes(tab) && (
              <div className="relative w-full sm:w-60">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Filter ${tab}...`}
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 focus:bg-white border border-slate-200 focus:border-slate-400 rounded-md text-xs text-slate-900 focus:outline-none transition"
                />
              </div>
            )}

            <div className="relative">
              <button
                onClick={async () => {
                  const next = !showNotifs;
                  setShowNotifs(next);
                  if (next && unreadCount > 0) {
                    await fetch("/api/notifications", { method: "PATCH" });
                    await loadAll();
                  }
                }}
                className="relative p-2 rounded-md bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer transition"
                title="Notifications"
              >
                <Bell className="w-4 h-4 text-slate-600" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 px-1.5 py-0.2 bg-red-600 text-white text-[10px] rounded-full tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-lg shadow-lg p-3 z-20 space-y-2">
                  <div className="text-xs font-semibold text-slate-700">Notifications</div>
                  {notifications.length === 0 ? (
                    <div className="text-xs text-slate-500 py-2">No notifications.</div>
                  ) : (
                    notifications.slice(0, 5).map((n) => (
                      <div key={n.notification_id} className="text-xs p-2 rounded bg-slate-50 border border-slate-100">
                        <div>{n.message}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {new Date(n.created_at).toLocaleString()}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <button
              onClick={() => setShowPasswordModal(true)}
              className="print:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium transition cursor-pointer"
              title="Change password"
            >
              <KeyRound className="w-3.5 h-3.5 text-slate-500" />
              Password
            </button>
          </div>
        </header>

        <div className="p-6 lg:p-8 max-w-6xl w-full flex-1">

        {message && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between animate-auth-tab-in">
            <span>{message}</span>
            <button onClick={() => setMessage(null)} className="text-xs underline cursor-pointer">
              Dismiss
            </button>
          </div>
        )}
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center justify-between animate-auth-tab-in">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-xs underline cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        <div key={tab} className="animate-auth-tab-in">
        {/* OVERVIEW */}
        {tab === "overview" && (
          <div className="space-y-6">
            {user.role === "STUDENT" && myProfile?.student && (
              <StudentOverview
                fullName={user.fullName}
                studentNumber={myProfile.student.student_number}
                facultyCode={myProfile.student.programme.faculty.code}
                programmeName={myProfile.student.programme.name}
                yearOfStudy={myProfile.student.year_of_study}
                internshipStatus={myProfile.student.internship_status}
                placement={placements[0]}
                hasAcademicAssessment={assessments.some(
                  (a) => a.assessor_role === "ACADEMIC_SUPERVISOR"
                )}
                hasHostAssessment={assessments.some((a) => a.assessor_role === "HOST_SUPERVISOR")}
                academicScore={(() => {
                  const found = assessments.find((a) => a.assessor_role === "ACADEMIC_SUPERVISOR");
                  return found ? Number(found.score) : null;
                })()}
                hostScore={(() => {
                  const found = assessments.find((a) => a.assessor_role === "HOST_SUPERVISOR");
                  return found ? Number(found.score) : null;
                })()}
                hasReviewedFinalReport={reports.some(
                  (r) => r.report_type === "FINAL" && r.status === "REVIEWED"
                )}
                onNavigate={(target) => setTab(target)}
                onOpenCertificate={
                  placements[0] ? () => openCertificateForPlacement(placements[0]) : undefined
                }
              />
            )}

            {["COORDINATOR", "ADMIN"].includes(user.role) && (
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-amber-800 mb-2">
                  Pending Action Queue
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <button
                    onClick={() => setTab("students")}
                    className="bg-white p-3 rounded-lg border border-amber-200 text-left hover:border-amber-400 cursor-pointer"
                  >
                    <div className="text-slate-500">Pending Student Accounts</div>
                    <div className="text-lg font-bold text-slate-900">
                      {students.filter((s) => s.user.status === "PENDING").length}
                    </div>
                  </button>
                  <button
                    onClick={() => setTab("opportunities")}
                    className="bg-white p-3 rounded-lg border border-amber-200 text-left hover:border-amber-400 cursor-pointer"
                  >
                    <div className="text-slate-500">Pending Applications</div>
                    <div className="text-lg font-bold text-slate-900">
                      {applications.filter((a) => a.status === "PENDING").length}
                    </div>
                  </button>
                  <button
                    onClick={() => setTab("reports")}
                    className="bg-white p-3 rounded-lg border border-amber-200 text-left hover:border-amber-400 cursor-pointer"
                  >
                    <div className="text-slate-500">Submitted Reports</div>
                    <div className="text-lg font-bold text-slate-900">
                      {reports.filter((r) => r.status === "SUBMITTED").length}
                    </div>
                  </button>
                </div>
              </div>
            )}

            {user.role === "ACADEMIC_SUPERVISOR" && (
              <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">Academic Supervision Load</span>
                  <span className="font-mono text-slate-600">
                    {placements.filter((p) => p.status === "ACTIVE").length} / 10 max interns
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 rounded-full"
                    style={{
                      width: `${Math.min(
                        100,
                        placements.filter((p) => p.status === "ACTIVE").length * 10
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {user.role === "HOST_SUPERVISOR" && (
              <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-wider text-indigo-600 font-semibold">
                    Host Organization Workspace
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">
                    Manage your company&apos;s internship postings, intern logs, and evaluations
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setTab("opportunities")}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium cursor-pointer"
                  >
                    Manage Opportunities
                  </button>
                  <button
                    onClick={() => setTab("assessments")}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium cursor-pointer"
                  >
                    Submit Assessment
                  </button>
                </div>
              </div>
            )}

            <LifecycleStepper
              hasApplications={applications.length > 0}
              hasPlacement={placements.length > 0}
              hasLogs={supervisions.length > 0}
              hasVisitations={visits.length > 0}
              hasAssessments={assessments.length > 0}
              hasApprovedReport={reports.some((r) => r.status === "REVIEWED")}
            />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard label="Open Opportunities" value={opportunities.filter((o) => o.status === "OPEN").length} />
              <StatCard label="Applications" value={applications.length} />
              {user.role !== "STUDENT" && <StatCard label="Placements" value={placements.length} />}
              <StatCard label="Supervisions" value={supervisions.length} />
              {user.role !== "STUDENT" && <StatCard label="Visits" value={visits.length} />}
              {user.role !== "STUDENT" && <StatCard label="Assessments" value={assessments.length} />}
              <StatCard label="Reports" value={reports.length} />
              {analytics && <StatCard label="Avg Score" value={`${analytics.summary.avgScore}%`} />}
            </div>

            {["COORDINATOR", "MANAGEMENT", "ADMIN"].includes(user.role) && analytics && (
              <ManagementCharts
                facultyBreakdown={analytics.facultyBreakdown}
                avgScore={
                  assessments.length > 0
                    ? (
                        assessments.reduce((acc, a) => acc + Number(a.score), 0) / assessments.length
                      ).toFixed(2)
                    : "0"
                }
                activePlacements={placements.filter((p) => p.status === "ACTIVE").length}
                completedPlacements={placements.filter((p) => p.status === "COMPLETED").length}
                totalApplications={applications.length}
                reviewedReports={reports.filter((r) => r.status === "REVIEWED").length}
              />
            )}

            <div className="bg-white rounded-lg border border-slate-200 p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    University Faculties &amp; Programmes
                  </h3>
                  <p className="text-xs text-slate-500">
                    Academic directory and distribution configured by System Administration
                  </p>
                </div>
                {user.role === "ADMIN" && (
                  <button
                    type="button"
                    onClick={() => setTab("admin")}
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    Manage in Admin &amp; Master Data →
                  </button>
                )}
              </div>

              {/* Academic Directory Statistics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                    Total Faculties
                  </div>
                  <div className="text-xl font-semibold text-slate-900 mt-0.5 tabular-nums">
                    {faculties.length}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                    Total Programmes
                  </div>
                  <div className="text-xl font-semibold text-slate-900 mt-0.5 tabular-nums">
                    {programmes.length}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                    Bachelor / Diploma
                  </div>
                  <div className="text-xl font-semibold text-slate-900 mt-0.5 tabular-nums">
                    {programmes.filter((p) => p.level === "BACHELOR" || p.level === "DIPLOMA").length}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                    Master
                  </div>
                  <div className="text-xl font-semibold text-slate-900 mt-0.5 tabular-nums">
                    {programmes.filter((p) => p.level === "MASTER").length}
                  </div>
                </div>
              </div>

              {faculties.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No faculties or programmes added yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {faculties.map((f) => {
                    const facProgrammes = programmes.filter((p) => p.faculty.code === f.code);
                    return (
                      <div
                        key={f.faculty_id}
                        className="rounded-lg border border-slate-200 bg-slate-50/40 p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-200/80">
                          <div>
                            <span className="inline-block font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                              {f.code}
                            </span>
                            <h4 className="text-xs font-semibold text-slate-900 mt-1.5 leading-snug">
                              {f.name}
                            </h4>
                          </div>
                          <span className="text-[11px] font-medium text-slate-500 tabular-nums shrink-0">
                            {facProgrammes.length} prog.
                          </span>
                        </div>

                        {facProgrammes.length === 0 ? (
                          <p className="text-[11px] text-slate-400">
                            No programmes added under this faculty yet.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {facProgrammes.map((p) => (
                              <div
                                key={p.programme_id}
                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-white border border-slate-200/80 text-xs"
                              >
                                <span className="text-slate-800 truncate">{p.name}</span>
                                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                                  {p.level}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* STUDENTS */}
        {tab === "students" && (
          <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="p-3">Student #</th>
                  <th className="p-3">Name</th>
                  <th className="p-3">Programme</th>
                  <th className="p-3">Year</th>
                  <th className="p-3">Internship</th>
                  <th className="p-3">Account Status</th>
                  {["COORDINATOR", "ADMIN"].includes(user.role) && <th className="p-3">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={["COORDINATOR", "ADMIN"].includes(user.role) ? 7 : 6}
                      className="p-6 text-center text-sm text-slate-500"
                    >
                      {students.length === 0
                        ? "No student accounts registered yet."
                        : "No student accounts match your search."}
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((s) => (
                  <tr key={s.student_id}>
                    <td className="p-3 font-mono text-xs">{s.student_number}</td>
                    <td className="p-3 font-medium">{s.full_name}</td>
                    <td className="p-3 text-slate-600">
                      [{s.programme.faculty.code}] {s.programme.name}
                    </td>
                    <td className="p-3">Yr {s.year_of_study}</td>
                    <td className="p-3">
                      <Badge text={s.internship_status} />
                    </td>
                    <td className="p-3">
                      <Badge text={s.user.status} />
                    </td>
                    {["COORDINATOR", "ADMIN"].includes(user.role) && (
                      <td className="p-3 flex gap-1.5">
                        <button
                          disabled={busy}
                          onClick={() =>
                            apiAction(
                              "/api/students",
                              "PATCH",
                              { userId: s.user.user_id, status: "ACTIVE" },
                              `Activated ${s.full_name}`
                            )
                          }
                          className="px-2 py-1 rounded bg-emerald-600 text-white text-xs cursor-pointer"
                        >
                          Activate
                        </button>
                        <button
                          disabled={busy}
                          onClick={() =>
                            apiAction(
                              "/api/students",
                              "PATCH",
                              { userId: s.user.user_id, status: "SUSPENDED" },
                              `Suspended ${s.full_name}`
                            )
                          }
                          className="px-2 py-1 rounded bg-red-600 text-white text-xs cursor-pointer"
                        >
                          Suspend
                        </button>
                        {user.role === "ADMIN" && (
                          <button
                            type="button"
                            disabled={busy}
                            title={`Delete ${s.full_name}`}
                            aria-label={`Delete ${s.full_name}`}
                            onClick={() =>
                              setDeleteStudentTarget({
                                userId: s.user.user_id,
                                fullName: s.full_name,
                                email: s.user.email,
                              })
                            }
                            className="p-1.5 rounded border border-red-200 bg-white hover:bg-red-50 text-red-600 cursor-pointer transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* HOSTS & SUPERVISORS */}
        {tab === "hosts" && (
          <HostsPanel
            hosts={hosts}
            canManage={["COORDINATOR", "ADMIN"].includes(user.role)}
            busy={busy}
            onAction={apiAction}
          />
        )}

        {/* OPPORTUNITIES & APPLICATIONS */}
        {tab === "opportunities" && (
          <div className="space-y-6">
            {["HOST_SUPERVISOR", "COORDINATOR", "ADMIN"].includes(user.role) && (
              <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
                <h3 className="font-semibold">Publish Internship Opportunity</h3>
                {["COORDINATOR", "ADMIN"].includes(user.role) && hosts.length > 0 && (
                  <select
                    value={selectedHostId}
                    onChange={(e) => setSelectedHostId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    {hosts.map((h) => (
                      <option key={h.host_id} value={h.host_id}>
                        Host: {h.name}
                      </option>
                    ))}
                  </select>
                )}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <input
                    placeholder="Title"
                    value={oppForm.title}
                    onChange={(e) => setOppForm({ ...oppForm, title: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="Slots"
                    value={oppForm.slots}
                    onChange={(e) => setOppForm({ ...oppForm, slots: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                  <input
                    type="date"
                    value={oppForm.startDate}
                    onChange={(e) => setOppForm({ ...oppForm, startDate: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                  <input
                    type="date"
                    value={oppForm.endDate}
                    onChange={(e) => setOppForm({ ...oppForm, endDate: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <textarea
                  placeholder="Role description..."
                  value={oppForm.description}
                  onChange={(e) => setOppForm({ ...oppForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  rows={2}
                />
                <button
                  disabled={busy}
                  onClick={async () => {
                    const ok = await apiAction(
                      "/api/postings",
                      "POST",
                      {
                        ...oppForm,
                        slots: Number(oppForm.slots),
                        ...(selectedHostId ? { hostId: selectedHostId } : {}),
                      },
                      "Internship opportunity published."
                    );
                    if (ok) setOppForm({ ...oppForm, title: "", description: "" });
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium cursor-pointer"
                >
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Publish Opportunity
                </button>
              </div>
            )}

            <div>
              <h2 className="text-lg font-semibold mb-3">Internship Opportunities</h2>
              {filteredOpps.length === 0 ? (
                <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-sm text-slate-500 space-y-2">
                  <div>
                    {opportunities.length === 0
                      ? "No open internship opportunities have been posted yet. Once a Host Supervisor, Coordinator, or Admin publishes an opportunity, it will appear here."
                      : "No internship opportunities match your search."}
                  </div>
                  {opportunities.length > 0 && searchQuery.trim() !== "" && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
                    >
                      Clear search
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredOpps.map((o) => (
                    <div key={o.opportunity_id} className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-semibold text-slate-900">{o.title}</h3>
                          <p className="text-xs text-slate-500">
                            {o.host.name} ({o.host.sector}) • MoU: {o.host.mou_status} • Slots: {o.slots}
                          </p>
                        </div>
                        <Badge text={o.status} />
                      </div>
                      <p className="text-sm text-slate-600">{o.description}</p>
                      <p className="text-xs text-slate-400">
                        {String(o.start_date).slice(0, 10)} → {String(o.end_date).slice(0, 10)}
                      </p>
                      {["HOST_SUPERVISOR", "COORDINATOR", "ADMIN"].includes(user.role) && (
                        <div className="flex items-center gap-2 pt-1">
                          <span className="text-xs text-slate-500">Status:</span>
                          <select
                            value={o.status}
                            disabled={busy}
                            onChange={(e) =>
                              apiAction(
                                "/api/postings",
                                "PATCH",
                                { opportunityId: o.opportunity_id, status: e.target.value },
                                `Updated ${o.title} to ${e.target.value}`
                              )
                            }
                            className="px-2 py-1 border border-slate-300 rounded text-xs"
                          >
                            <option value="OPEN">OPEN</option>
                            <option value="CLOSED">CLOSED</option>
                            <option value="FILLED">FILLED</option>
                          </select>
                        </div>
                      )}
                      {user.role === "STUDENT" && o.status === "OPEN" && (() => {
                        const alreadyApplied = applications.some(
                          (a) =>
                            a.opportunity.title === o.title &&
                            a.student.full_name === user.fullName &&
                            a.status !== "WITHDRAWN"
                        );
                        if (alreadyApplied) {
                          return (
                            <span className="inline-block px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium">
                              Applied ✓
                            </span>
                          );
                        }
                        if (applyingOppId === o.opportunity_id) {
                          return (
                            <div className="pt-2 border-t border-slate-100 space-y-2">
                              <textarea
                                rows={2}
                                placeholder="Write a brief cover note explaining why you're a great fit..."
                                value={coverLetter}
                                onChange={(e) => setCoverLetter(e.target.value)}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                              />
                              <div className="flex gap-2">
                                <button
                                  disabled={busy}
                                  onClick={async () => {
                                    const ok = await apiAction(
                                      "/api/applications",
                                      "POST",
                                      { opportunityId: o.opportunity_id, coverLetter },
                                      `Applied to ${o.title}`
                                    );
                                    if (ok) {
                                      setApplyingOppId(null);
                                      setCoverLetter("");
                                    }
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer"
                                >
                                  Submit Application
                                </button>
                                <button
                                  onClick={() => {
                                    setApplyingOppId(null);
                                    setCoverLetter("");
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          );
                        }
                        return (
                          <button
                            onClick={() => {
                              setApplyingOppId(o.opportunity_id);
                              setCoverLetter("");
                            }}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer transition"
                          >
                            Apply Now
                          </button>
                        );
                      })()}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h2 className="text-lg font-semibold mb-3">Applications</h2>
              <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="p-3">Opportunity</th>
                      <th className="p-3">Student</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {applications.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="p-6 text-center text-sm text-slate-500">
                          No applications submitted yet.
                        </td>
                      </tr>
                    ) : (
                      applications.map((a) => (
                      <tr key={a.application_id}>
                        <td className="p-3">
                          <div className="font-medium">{a.opportunity.title}</div>
                          <div className="text-xs text-slate-500">{a.opportunity.host.name}</div>
                        </td>
                        <td className="p-3 text-slate-600">
                          {a.student.full_name} ({a.student.student_number})
                        </td>
                        <td className="p-3">
                          <Badge text={a.status} />
                        </td>
                        <td className="p-3 flex gap-2">
                          {["COORDINATOR", "ADMIN"].includes(user.role) &&
                            a.status === "PENDING" && (
                              <>
                                <button
                                  disabled={busy}
                                  onClick={() =>
                                    apiAction(
                                      "/api/applications",
                                      "PATCH",
                                      { applicationId: a.application_id, status: "APPROVED" },
                                      "Application approved and placement created."
                                    )
                                  }
                                  className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs cursor-pointer"
                                >
                                  Approve
                                </button>
                                <button
                                  disabled={busy}
                                  onClick={() =>
                                    apiAction(
                                      "/api/applications",
                                      "PATCH",
                                      { applicationId: a.application_id, status: "REJECTED" },
                                      "Application rejected."
                                    )
                                  }
                                  className="px-2.5 py-1 rounded bg-red-600 text-white text-xs cursor-pointer"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                          {user.role === "STUDENT" && a.status === "PENDING" && (
                            <button
                              disabled={busy}
                              onClick={() =>
                                apiAction(
                                  "/api/applications",
                                  "PATCH",
                                  { applicationId: a.application_id, status: "WITHDRAWN" },
                                  "Application withdrawn."
                                )
                              }
                              className="px-2.5 py-1 rounded bg-slate-700 text-white text-xs cursor-pointer"
                            >
                              Withdraw
                            </button>
                          )}
                        </td>
                      </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* PLACEMENTS */}
        {tab === "placements" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="text-xs text-slate-500">
                Showing <span className="font-semibold text-slate-900 tabular-nums">{filteredPlacements.length}</span> of{" "}
                <span className="tabular-nums">{placements.length}</span> placement(s)
              </div>
              <select
                value={placementStatusFilter}
                onChange={(e) =>
                  setPlacementStatusFilter(
                    e.target.value as "ALL" | "ACTIVE" | "COMPLETED" | "TERMINATED"
                  )
                }
                className="px-3 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-700"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="TERMINATED">TERMINATED</option>
              </select>
            </div>

            <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="p-3">Student</th>
                    <th className="p-3">Role &amp; Host</th>
                    <th className="p-3">Academic Supervisor</th>
                    <th className="p-3">Host Supervisor</th>
                    <th className="p-3">Readiness</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPlacements.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-sm text-slate-500">
                        {placements.length === 0
                          ? "No placements created yet."
                          : "No placements match your search or status filter."}
                      </td>
                    </tr>
                  ) : (
                    filteredPlacements.map((pl) => (
                  <tr key={pl.placement_id}>
                    <td className="p-3">
                      <div className="font-medium">{pl.application.student.full_name}</div>
                      <div className="text-xs text-slate-500">{pl.application.student.student_number}</div>
                    </td>
                    <td className="p-3">
                      <div className="font-medium">{pl.application.opportunity.title}</div>
                      <div className="text-xs text-slate-500">{pl.host_supervisor.host.name}</div>
                    </td>
                    <td className="p-3">
                      {user.role === "COORDINATOR" ? (
                        <select
                          value={pl.supervisor_id}
                          onChange={(e) =>
                            apiAction(
                              "/api/placements",
                              "PATCH",
                              { placementId: pl.placement_id, supervisorId: e.target.value },
                              "Academic supervisor updated."
                            )
                          }
                          className="px-2 py-1 border border-slate-300 rounded text-xs"
                        >
                          {supervisors.map((sup) => (
                            <option key={sup.supervisor_id} value={sup.supervisor_id}>
                              {sup.full_name} ({sup.faculty.code})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span>{pl.supervisor.full_name}</span>
                      )}
                    </td>
                    <td className="p-3 text-xs">
                      {pl.host_supervisor.full_name} ({pl.host_supervisor.position})
                    </td>
                    <td className="p-3 text-[11px]">
                      {(() => {
                        const hasFinal = reports.some(
                          (r) =>
                            r.report_type === "FINAL" &&
                            r.status === "REVIEWED" &&
                            r.placement.application.student.full_name ===
                              pl.application.student.full_name
                        );
                        const hasAcad = assessments.some(
                          (a) =>
                            a.assessor_role === "ACADEMIC_SUPERVISOR" &&
                            a.placement.application.student.full_name ===
                              pl.application.student.full_name
                        );
                        const hasHost = assessments.some(
                          (a) =>
                            a.assessor_role === "HOST_SUPERVISOR" &&
                            a.placement.application.student.full_name ===
                              pl.application.student.full_name
                        );
                        const readyCount = [hasFinal, hasAcad, hasHost].filter(Boolean).length;
                        return (
                          <span
                            className={`font-medium ${
                              readyCount === 3 ? "text-emerald-700" : "text-slate-500"
                            }`}
                          >
                            {readyCount}/3 ({hasFinal ? "Report ✓" : "Report ○"} ·{" "}
                            {hasAcad ? "Acad ✓" : "Acad ○"} · {hasHost ? "Host ✓" : "Host ○"})
                          </span>
                        );
                      })()}
                    </td>
                    <td className="p-3">
                      <Badge text={pl.status} />
                    </td>
                    <td className="p-3 flex gap-1.5">
                      {user.role === "COORDINATOR" && pl.status === "ACTIVE" && (
                        <button
                          disabled={busy}
                          onClick={() =>
                            apiAction(
                              "/api/placements",
                              "PATCH",
                              { placementId: pl.placement_id, status: "COMPLETED" },
                              "Placement marked COMPLETED."
                            )
                          }
                          className="px-2.5 py-1 rounded bg-indigo-600 text-white text-xs cursor-pointer"
                        >
                          Complete
                        </button>
                      )}
                      {pl.status === "COMPLETED" && (
                        <button
                          type="button"
                          onClick={() => openCertificateForPlacement(pl)}
                          className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
                        >
                          Certificate
                        </button>
                      )}
                    </td>
                  </tr>
                  ))
                )}
              </tbody>
            </table>
            </div>
          </div>
        )}

        {/* SUPERVISIONS & STUDENT LOGBOOKS */}
        {tab === "supervisions" && (
          <div className="space-y-6">
            {user.role === "STUDENT" && placements.length > 0 && (
              <div className="bg-white p-5 rounded-lg border border-slate-200 space-y-3">
                <h3 className="font-semibold text-sm text-slate-900">
                  Submit Weekly Activity Logbook
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <select
                    value={logbookForm.placementId}
                    onChange={(e) =>
                      setLogbookForm({ ...logbookForm, placementId: e.target.value })
                    }
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    {placements.map((p) => (
                      <option key={p.placement_id} value={p.placement_id}>
                        {p.application.opportunity.title} ({p.host_supervisor.host.name})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={52}
                    placeholder="Week #"
                    value={logbookForm.weekNo}
                    onChange={(e) => setLogbookForm({ ...logbookForm, weekNo: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                  <input
                    type="number"
                    min={1}
                    max={80}
                    placeholder="Hours Worked"
                    value={logbookForm.hoursWorked}
                    onChange={(e) =>
                      setLogbookForm({ ...logbookForm, hoursWorked: e.target.value })
                    }
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <textarea
                  placeholder="Describe tasks completed, skills learned, and key outputs this week..."
                  value={logbookForm.activities}
                  onChange={(e) => setLogbookForm({ ...logbookForm, activities: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  rows={3}
                />
                <button
                  disabled={busy}
                  onClick={async () => {
                    const ok = await apiAction(
                      "/api/logbooks",
                      "POST",
                      {
                        ...logbookForm,
                        weekNo: Number(logbookForm.weekNo),
                        hoursWorked: Number(logbookForm.hoursWorked),
                      },
                      `Week ${logbookForm.weekNo} logbook submitted.`
                    );
                    if (ok) {
                      setLogbookForm({
                        ...logbookForm,
                        weekNo: String(Math.min(52, Number(logbookForm.weekNo || 1) + 1)),
                        activities: "",
                      });
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
                >
                  Submit Weekly Logbook
                </button>
              </div>
            )}

            <div className="space-y-3">
              <h3 className="font-semibold text-sm text-slate-900">Student Weekly Logbooks</h3>
              {logbooks.length === 0 ? (
                <div className="bg-white p-6 rounded-lg border border-slate-200 text-center text-sm text-slate-500">
                  No student weekly logbooks submitted yet.
                </div>
              ) : (
                logbooks.map((lb) => (
                  <div
                    key={lb.logbook_id}
                    className="bg-white p-4 rounded-lg border border-slate-200 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm font-semibold text-slate-900">
                        Week {lb.week_no} • {lb.placement.application.student.full_name} (
                        {lb.placement.application.opportunity.host.name})
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-500 tabular-nums">
                          {lb.hours_worked} hrs
                        </span>
                        <Badge text={lb.status} />
                      </div>
                    </div>
                    <p className="text-sm text-slate-700">{lb.activities}</p>
                    {lb.supervisor_note && (
                      <div className="text-xs bg-slate-50 p-2 rounded border border-slate-100">
                        <span className="font-semibold">Supervisor Note:</span> {lb.supervisor_note}
                      </div>
                    )}
                    {["ACADEMIC_SUPERVISOR", "HOST_SUPERVISOR", "COORDINATOR"].includes(
                      user.role
                    ) &&
                      lb.status !== "SIGNED_OFF" && (
                        <div>
                          {activeLogbookRevisionId === lb.logbook_id ? (
                            <div className="flex flex-col sm:flex-row gap-2 pt-1">
                              <input
                                value={logbookNoteDraft}
                                onChange={(e) => setLogbookNoteDraft(e.target.value)}
                                placeholder="Enter supervisor note / revision feedback..."
                                className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                              />
                              <button
                                disabled={busy}
                                onClick={async () => {
                                  const ok = await apiAction(
                                    "/api/logbooks",
                                    "PATCH",
                                    {
                                      logbookId: lb.logbook_id,
                                      status: "REVISION_REQUESTED",
                                      supervisorNote:
                                        logbookNoteDraft || "Please expand on your weekly tasks.",
                                    },
                                    "Revision requested on weekly logbook."
                                  );
                                  if (ok) {
                                    setActiveLogbookRevisionId(null);
                                    setLogbookNoteDraft("");
                                  }
                                }}
                                className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs cursor-pointer"
                              >
                                Send Revision Request
                              </button>
                              <button
                                onClick={() => setActiveLogbookRevisionId(null)}
                                className="px-3 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-xs cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="flex gap-2">
                              <button
                                disabled={busy}
                                onClick={() =>
                                  apiAction(
                                    "/api/logbooks",
                                    "PATCH",
                                    {
                                      logbookId: lb.logbook_id,
                                      status: "SIGNED_OFF",
                                      supervisorNote: "Verified and signed off.",
                                    },
                                    `Week ${lb.week_no} logbook signed off.`
                                  )
                                }
                                className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs cursor-pointer"
                              >
                                Sign Off
                              </button>
                              <button
                                disabled={busy}
                                onClick={() => {
                                  setActiveLogbookRevisionId(lb.logbook_id);
                                  setLogbookNoteDraft("");
                                }}
                                className="px-2.5 py-1 rounded bg-amber-600 text-white text-xs cursor-pointer"
                              >
                                Request Revision
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                  </div>
                ))
              )}
            </div>

            {user.role === "ACADEMIC_SUPERVISOR" && placements.length > 0 && (
              <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
                <h3 className="font-semibold">Record Weekly Supervision</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <select
                    value={supForm.placementId}
                    onChange={(e) => setSupForm({ ...supForm, placementId: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    {placements.map((p) => (
                      <option key={p.placement_id} value={p.placement_id}>
                        {p.application.student.full_name} ({p.host_supervisor.host.name})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={52}
                    placeholder="Week #"
                    value={supForm.weekNo}
                    onChange={(e) => setSupForm({ ...supForm, weekNo: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <textarea
                  placeholder="Supervision comments & progress notes..."
                  value={supForm.comments}
                  onChange={(e) => setSupForm({ ...supForm, comments: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  rows={2}
                />
                <button
                  disabled={busy}
                  onClick={async () => {
                    const ok = await apiAction(
                      "/api/logs",
                      "POST",
                      { ...supForm, weekNo: Number(supForm.weekNo) },
                      "Supervision record saved."
                    );
                    if (ok) setSupForm({ ...supForm, comments: "" });
                  }}
                  className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium cursor-pointer"
                >
                  Save Supervision
                </button>
              </div>
            )}

            <div className="space-y-3">
              {supervisions.length === 0 ? (
                <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
                  No supervision notes recorded yet.
                </div>
              ) : (
                supervisions.map((s) => (
                <div key={s.supervision_id} className="bg-white p-4 rounded-xl border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <span>
                      Week {s.week_no} • {s.placement.application.student.full_name} (
                      {s.placement.application.opportunity.host.name})
                    </span>
                    <span className="text-xs font-normal text-slate-400">
                      {new Date(s.supervised_at).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700">{s.comments}</p>
                  <div className="text-xs text-slate-500">Supervisor: {s.supervisor.full_name}</div>
                </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* VISITS */}
        {tab === "visits" && (
          <div className="space-y-6">
            {user.role === "ACADEMIC_SUPERVISOR" && placements.length > 0 && (
              <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
                <h3 className="font-semibold">Schedule Onsite / Virtual Visit</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <select
                    value={visitForm.placementId}
                    onChange={(e) => setVisitForm({ ...visitForm, placementId: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    {placements.map((p) => (
                      <option key={p.placement_id} value={p.placement_id}>
                        {p.application.student.full_name} @ {p.host_supervisor.host.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={visitForm.visitType}
                    onChange={(e) =>
                      setVisitForm({
                        ...visitForm,
                        visitType: e.target.value as "ONSITE" | "VIRTUAL",
                      })
                    }
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="VIRTUAL">Virtual Visit</option>
                    <option value="ONSITE">Onsite Visit</option>
                  </select>
                  <input
                    type="datetime-local"
                    value={visitForm.visitDate}
                    onChange={(e) => setVisitForm({ ...visitForm, visitDate: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <button
                  disabled={busy}
                  onClick={() => apiAction("/api/visitations", "POST", visitForm, "Visit scheduled.")}
                  className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium cursor-pointer"
                >
                  Schedule Visit
                </button>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs text-slate-500">
                  Showing <span className="font-semibold text-slate-900 tabular-nums">{filteredVisits.length}</span> of{" "}
                  <span className="tabular-nums">{visits.length}</span> visit(s)
                </div>
                <select
                  value={visitStatusFilter}
                  onChange={(e) =>
                    setVisitStatusFilter(
                      e.target.value as "ALL" | "SCHEDULED" | "COMPLETED" | "CANCELLED"
                    )
                  }
                  className="px-3 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-700"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="SCHEDULED">SCHEDULED</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>
              {filteredVisits.length === 0 ? (
                <div className="bg-white p-8 rounded-lg border border-slate-200 text-center text-sm text-slate-500">
                  {visits.length === 0
                    ? "No onsite or virtual visits scheduled yet."
                    : "No visits match your search or status filter."}
                </div>
              ) : (
                filteredVisits.map((v) => (
                <div key={v.visit_id} className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="font-semibold text-sm">
                      {v.visit_type} Visit • {v.placement.application.student.full_name} @{" "}
                      {v.placement.application.opportunity.host.name}
                    </div>
                    <Badge text={v.status} />
                  </div>
                  <p className="text-xs text-slate-500">
                    Supervisor: {v.supervisor.full_name} • Date:{" "}
                    {new Date(v.visit_date).toLocaleString()}
                  </p>
                  {v.findings && <p className="text-sm text-slate-700">{v.findings}</p>}
                  {user.role === "ACADEMIC_SUPERVISOR" && v.status === "SCHEDULED" && (
                    <div>
                      {activeVisitId === v.visit_id ? (
                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <input
                            value={visitFindingsDraft}
                            onChange={(e) => setVisitFindingsDraft(e.target.value)}
                            placeholder="Enter visit findings..."
                            className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                          />
                          <button
                            disabled={busy}
                            onClick={async () => {
                              const ok = await apiAction(
                                "/api/visitations",
                                "PATCH",
                                {
                                  visitId: v.visit_id,
                                  status: "COMPLETED",
                                  findings: visitFindingsDraft,
                                },
                                "Visit marked completed."
                              );
                              if (ok) {
                                setActiveVisitId(null);
                                setVisitFindingsDraft("");
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs cursor-pointer"
                          >
                            Save & Complete
                          </button>
                          <button
                            onClick={() => setActiveVisitId(null)}
                            className="px-3 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            setActiveVisitId(v.visit_id);
                            setVisitFindingsDraft("");
                          }}
                          className="px-3 py-1 rounded bg-emerald-600 text-white text-xs cursor-pointer"
                        >
                          Complete & Log Findings
                        </button>
                      )}
                    </div>
                  )}
                </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ASSESSMENTS */}
        {tab === "assessments" && (
          <div className="space-y-6">
            {["ACADEMIC_SUPERVISOR", "HOST_SUPERVISOR"].includes(user.role) &&
              placements.length > 0 && (
                <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
                  <h3 className="font-semibold">Submit Assessment (0–100 Decimal Score)</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <select
                      value={assessmentForm.placementId}
                      onChange={(e) =>
                        setAssessmentForm({ ...assessmentForm, placementId: e.target.value })
                      }
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    >
                      {placements.map((p) => (
                        <option key={p.placement_id} value={p.placement_id}>
                          {p.application.student.full_name} ({p.host_supervisor.host.name})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      max={100}
                      placeholder="Score (0-100)"
                      value={assessmentForm.score}
                      onChange={(e) =>
                        setAssessmentForm({ ...assessmentForm, score: e.target.value })
                      }
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <textarea
                    placeholder="Evaluation comments..."
                    value={assessmentForm.comments}
                    onChange={(e) =>
                      setAssessmentForm({ ...assessmentForm, comments: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    rows={2}
                  />
                  <button
                    disabled={busy}
                    onClick={() =>
                      apiAction(
                        "/api/assessments",
                        "POST",
                        {
                          placementId: assessmentForm.placementId,
                          score: Number(assessmentForm.score),
                          comments: assessmentForm.comments,
                        },
                        "Assessment submitted."
                      )
                    }
                    className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium cursor-pointer"
                  >
                    Submit Assessment
                  </button>
                </div>
              )}

            {assessments.length > 0 && (
              <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs uppercase tracking-wider text-indigo-600 font-semibold">
                    Combined Evaluation Average
                  </div>
                  <div className="text-xs text-slate-500">
                    Based on {assessments.length} submitted evaluation(s)
                  </div>
                </div>
                <div className="text-2xl font-bold text-indigo-600">
                  {(
                    assessments.reduce((acc, a) => acc + Number(a.score), 0) / assessments.length
                  ).toFixed(2)}
                  %
                </div>
              </div>
            )}

            {assessments.length === 0 ? (
              <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
                No assessments submitted yet.
              </div>
            ) : (
              <>
                <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
                  <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="font-semibold text-sm text-slate-900">
                      Final Internship Grades (60% Academic / 40% Host)
                    </h3>
                    <span className="text-[11px] text-slate-500">Pass threshold: 50%</span>
                  </div>
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="p-3">Student</th>
                        <th className="p-3">Host Organization</th>
                        <th className="p-3">Academic (60%)</th>
                        <th className="p-3">Host (40%)</th>
                        <th className="p-3">Final Score</th>
                        <th className="p-3">Grade</th>
                        <th className="p-3">Result</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {buildPlacementGrades(assessments).map((g) => (
                        <tr key={g.placementId}>
                          <td className="p-3 font-medium text-slate-900">{g.studentName}</td>
                          <td className="p-3 text-slate-600">{g.companyName}</td>
                          <td className="p-3 tabular-nums">
                            {g.academicScore !== null ? `${g.academicScore}%` : "Pending"}
                          </td>
                          <td className="p-3 tabular-nums">
                            {g.hostScore !== null ? `${g.hostScore}%` : "Pending"}
                          </td>
                          <td className="p-3 font-semibold text-slate-900 tabular-nums">
                            {g.finalScore !== null ? `${g.finalScore}%` : "—"}
                          </td>
                          <td className="p-3 font-semibold text-indigo-600">{g.letter}</td>
                          <td className="p-3">
                            <Badge text={g.result} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {assessments.map((a) => (
                    <div key={a.assessment_id} className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-semibold text-sm">{a.placement.application.student.full_name}</div>
                          <div className="text-xs text-slate-500">
                            {a.assessor_role.replaceAll("_", " ")} • {a.assessor.email}
                          </div>
                        </div>
                        <div className="text-lg font-bold text-indigo-600 tabular-nums">{a.score}%</div>
                      </div>
                      {a.comments && <p className="text-sm text-slate-700">{a.comments}</p>}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* REPORTS */}
        {tab === "reports" && (
          <div className="space-y-6">
            {user.role === "STUDENT" && placements.length > 0 && (
              <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
                <h3 className="font-semibold">Upload Internship Report (PDF or DOCX, max 5 MB)</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <select
                    value={reportForm.placementId}
                    onChange={(e) => setReportForm({ ...reportForm, placementId: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    {placements.map((p) => (
                      <option key={p.placement_id} value={p.placement_id}>
                        {p.application.opportunity.title} ({p.host_supervisor.host.name})
                      </option>
                    ))}
                  </select>
                  <select
                    value={reportForm.reportType}
                    onChange={(e) =>
                      setReportForm({
                        ...reportForm,
                        reportType: e.target.value as "WEEKLY" | "MIDTERM" | "FINAL",
                      })
                    }
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="WEEKLY">WEEKLY</option>
                    <option value="MIDTERM">MIDTERM</option>
                    <option value="FINAL">FINAL</option>
                  </select>
                </div>
                <label className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-slate-300 hover:border-indigo-400 rounded-xl bg-slate-50/70 cursor-pointer transition">
                  <UploadCloud className="w-6 h-6 text-indigo-500 mb-1.5" />
                  <span className="text-xs font-medium text-slate-700">
                    {reportFile
                      ? `${reportFile.name} (${(reportFile.size / (1024 * 1024)).toFixed(2)} MB)`
                      : "Click to select PDF or DOCX file (Max 5 MB)"}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={(e) => setReportFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
                <button
                  disabled={busy}
                  onClick={async () => {
                    if (!reportFile) {
                      setError("Please select a PDF or DOCX file (max 5 MB).");
                      return;
                    }
                    const lowerName = reportFile.name.toLowerCase();
                    if (!lowerName.endsWith(".pdf") && !lowerName.endsWith(".docx")) {
                      setError("Only PDF (.pdf) or DOCX (.docx) files are allowed.");
                      return;
                    }
                    if (reportFile.size > 5 * 1024 * 1024) {
                      setError("File exceeds maximum allowed size of 5 MB.");
                      return;
                    }
                    setError(null);
                    setBusy(true);
                    try {
                      const fd = new FormData();
                      fd.append("placementId", reportForm.placementId);
                      fd.append("reportType", reportForm.reportType);
                      fd.append("file", reportFile);
                      const res = await fetch("/api/reports", { method: "POST", body: fd });
                      const data = await res.json();
                      if (!res.ok) {
                        setError(data.error || "Upload failed");
                      } else {
                        setMessage("Report uploaded.");
                        setReportFile(null);
                        await loadAll();
                      }
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium cursor-pointer disabled:opacity-50"
                >
                  Upload Report
                </button>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs text-slate-500">
                  Showing <span className="font-semibold text-slate-900 tabular-nums">{filteredReports.length}</span> of{" "}
                  <span className="tabular-nums">{reports.length}</span> report(s)
                </div>
                <select
                  value={reportStatusFilter}
                  onChange={(e) =>
                    setReportStatusFilter(
                      e.target.value as "ALL" | "SUBMITTED" | "REVIEWED" | "REVISION_REQUESTED"
                    )
                  }
                  className="px-3 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-700"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="SUBMITTED">SUBMITTED</option>
                  <option value="REVIEWED">REVIEWED</option>
                  <option value="REVISION_REQUESTED">REVISION REQUESTED</option>
                </select>
              </div>
              {filteredReports.length === 0 ? (
                <div className="bg-white p-8 rounded-lg border border-slate-200 text-center text-sm text-slate-500">
                  {reports.length === 0
                    ? "No reports submitted yet."
                    : "No reports match your search or status filter."}
                </div>
              ) : (
                filteredReports.map((r) => (
                <div key={r.report_id} className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-sm">
                        {r.report_type} Report • {r.placement.application.student.full_name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {r.placement.application.opportunity.host.name}
                      </div>
                    </div>
                    <Badge text={r.status} />
                  </div>
                  <div className="text-xs text-indigo-600 break-all">{r.file_url}</div>
                  {r.feedback && (
                    <div className="text-xs bg-slate-50 p-2 rounded">
                      <span className="font-semibold">Feedback:</span> {r.feedback}
                    </div>
                  )}
                  {["ACADEMIC_SUPERVISOR", "HOST_SUPERVISOR", "COORDINATOR"].includes(user.role) &&
                    r.status === "SUBMITTED" && (
                      <div className="space-y-2 pt-1">
                        {activeReportRevisionId === r.report_id ? (
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              value={reportFeedbackDraft}
                              onChange={(e) => setReportFeedbackDraft(e.target.value)}
                              placeholder="Enter revision feedback..."
                              className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                            />
                            <button
                              disabled={busy}
                              onClick={async () => {
                                const ok = await apiAction(
                                  "/api/reports",
                                  "PATCH",
                                  {
                                    reportId: r.report_id,
                                    status: "REVISION_REQUESTED",
                                    feedback: reportFeedbackDraft,
                                  },
                                  "Revision requested."
                                );
                                if (ok) {
                                  setActiveReportRevisionId(null);
                                  setReportFeedbackDraft("");
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs cursor-pointer"
                            >
                              Send Revision Request
                            </button>
                            <button
                              onClick={() => setActiveReportRevisionId(null)}
                              className="px-3 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-xs cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex gap-2">
                            <button
                              disabled={busy}
                              onClick={() =>
                                apiAction(
                                  "/api/reports",
                                  "PATCH",
                                  {
                                    reportId: r.report_id,
                                    status: "REVIEWED",
                                    feedback: "Reviewed and accepted.",
                                  },
                                  "Report marked reviewed."
                                )
                              }
                              className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs cursor-pointer"
                            >
                              Mark Reviewed
                            </button>
                            <button
                              onClick={() => {
                                setActiveReportRevisionId(r.report_id);
                                setReportFeedbackDraft("");
                              }}
                              className="px-2.5 py-1 rounded bg-amber-600 text-white text-xs cursor-pointer"
                            >
                              Request Revision
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                </div>
              ))
              )}
            </div>
          </div>
        )}

        {/* ANALYTICS */}
        {tab === "analytics" && analytics && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-600">
                University-wide KPIs, faculty placement breakdown, and immutable audit trail
              </p>
              <div className="flex gap-2 print:hidden">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-medium cursor-pointer hover:bg-slate-50"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save PDF
                </button>
                <button
                  onClick={exportAnalyticsCsv}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-medium cursor-pointer hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Faculty CSV
                </button>
                <button
                  onClick={exportGradesCsv}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Grades CSV
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <StatCard label="Total Students" value={students.length} />
              <StatCard
                label="Active Students"
                value={students.filter((s) => s.user.status === "ACTIVE").length}
              />
              <StatCard label="Host Orgs" value={hosts.length} />
              <StatCard
                label="Active Placements"
                value={placements.filter((p) => p.status === "ACTIVE").length}
              />
              <StatCard
                label="Avg Score"
                value={`${
                  assessments.length > 0
                    ? (
                        assessments.reduce((acc, a) => acc + Number(a.score), 0) /
                        assessments.length
                      ).toFixed(2)
                    : "0.00"
                }%`}
              />
            </div>

            <ManagementCharts
              facultyBreakdown={analytics.facultyBreakdown}
              avgScore={
                assessments.length > 0
                  ? (
                      assessments.reduce((acc, a) => acc + Number(a.score), 0) / assessments.length
                    ).toFixed(2)
                  : "0"
              }
              activePlacements={placements.filter((p) => p.status === "ACTIVE").length}
              completedPlacements={placements.filter((p) => p.status === "COMPLETED").length}
              totalApplications={applications.length}
              reviewedReports={reports.filter((r) => r.status === "REVIEWED").length}
            />

            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
              <div className="p-4 border-b border-slate-200 font-semibold text-sm">
                Faculty Placement Breakdown
              </div>
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="p-3">Code</th>
                    <th className="p-3">Faculty</th>
                    <th className="p-3">Students</th>
                    <th className="p-3">Placed / Completed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.facultyBreakdown.map((f) => (
                    <tr key={f.code}>
                      <td className="p-3 font-mono text-xs">{f.code}</td>
                      <td className="p-3 font-medium">{f.faculty}</td>
                      <td className="p-3">{f.studentCount}</td>
                      <td className="p-3">{f.placedCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
              <div className="p-4 border-b border-slate-200 font-semibold text-sm">
                Student Final Grades (60% Academic / 40% Host)
              </div>
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="p-3">Student</th>
                    <th className="p-3">Organization</th>
                    <th className="p-3">Academic (60%)</th>
                    <th className="p-3">Host (40%)</th>
                    <th className="p-3">Final %</th>
                    <th className="p-3">Grade</th>
                    <th className="p-3">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {buildPlacementGrades(assessments).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-4 text-center text-slate-500">
                        No assessments recorded yet.
                      </td>
                    </tr>
                  ) : (
                    buildPlacementGrades(assessments).map((g) => (
                      <tr key={g.placementId}>
                        <td className="p-3 font-medium">{g.studentName}</td>
                        <td className="p-3 text-slate-600">{g.companyName}</td>
                        <td className="p-3 tabular-nums">
                          {g.academicScore !== null ? `${g.academicScore}%` : "Pending"}
                        </td>
                        <td className="p-3 tabular-nums">
                          {g.hostScore !== null ? `${g.hostScore}%` : "Pending"}
                        </td>
                        <td className="p-3 font-semibold tabular-nums">
                          {g.finalScore !== null ? `${g.finalScore}%` : "—"}
                        </td>
                        <td className="p-3 font-semibold text-indigo-600">{g.letter}</td>
                        <td className="p-3">{g.result}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
              <div className="p-4 border-b border-slate-200 font-semibold text-sm">
                Recent Audit Trail
              </div>
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="p-3">Action</th>
                    <th className="p-3">Entity</th>
                    <th className="p-3">Actor</th>
                    <th className="p-3">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-6 text-center text-slate-500">
                        No audit events recorded yet.
                      </td>
                    </tr>
                  ) : (
                    analytics.auditLogs.map((log) => (
                      <tr key={log.log_id}>
                        <td className="p-3 font-mono">{log.action}</td>
                        <td className="p-3">{log.entity_name}</td>
                        <td className="p-3">
                          {log.user ? `${log.user.email} (${log.user.role})` : "System"}
                        </td>
                        <td className="p-3 text-slate-500">
                          {new Date(log.created_at).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ADMIN & MASTER DATA */}
        {tab === "admin" && user.role === "ADMIN" && (
          <AdminPanel
            users={adminUsers}
            faculties={faculties}
            programmes={programmes}
            busy={busy}
            onAction={apiAction}
          />
        )}
        </div>
        </div>

        {certificateData && (
          <CertificateModal
            data={certificateData}
            onClose={() => setCertificateData(null)}
          />
        )}

        {deleteStudentTarget && (
          <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl p-6 space-y-4 animate-auth-tab-in">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Delete Student Account?
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {deleteStudentTarget.fullName} · {deleteStudentTarget.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteStudentTarget(null)}
                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200/80 rounded-lg p-3">
                This will permanently remove the student&apos;s account along with their internship
                applications, placement records, and submitted reports. This action cannot be undone.
              </p>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDeleteStudentTarget(null)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Keep Account
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const ok = await apiAction(
                      "/api/admin/users",
                      "DELETE",
                      { userId: deleteStudentTarget.userId },
                      `Student account for ${deleteStudentTarget.fullName} has been removed.`
                    );
                    if (ok) setDeleteStudentTarget(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-medium cursor-pointer"
                >
                  Delete Student
                </button>
              </div>
            </div>
          </div>
        )}

        {showPasswordModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4 animate-auth-tab-in">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">Change Password</h3>
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (passwordForm.newPassword !== passwordForm.confirmPassword) {
                    setError("New passwords do not match.");
                    return;
                  }
                  const ok = await apiAction(
                    "/api/auth/password",
                    "POST",
                    {
                      currentPassword: passwordForm.currentPassword,
                      newPassword: passwordForm.newPassword,
                    },
                    "Password updated successfully."
                  );
                  if (ok) {
                    setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
                    setShowPasswordModal(false);
                  }
                }}
                className="space-y-3"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Current Password
                  </label>
                  <input
                    type="password"
                    required
                    value={passwordForm.currentPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    New Password (min 6 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={passwordForm.newPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={passwordForm.confirmPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowPasswordModal(false)}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer"
                  >
                    Update Password
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
