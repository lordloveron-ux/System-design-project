"use client";

import { useRef, useState } from "react";
import { AlertTriangle, KeyRound, Pencil, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import type { UserRole, UserStatus } from "@/lib/types";

export interface HostRow {
  host_id: string;
  name: string;
  sector: string;
  address: string;
  contact_email: string;
  mou_status: "NONE" | "PENDING" | "SIGNED";
  host_supervisors: Array<{
    host_supervisor_id: string;
    full_name: string;
    position: string;
    user: { email: string; status: string };
  }>;
  _count: { opportunities: number };
}

export interface AdminUserRow {
  user_id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  last_login: string | null;
  student: { full_name: string; student_number: string } | null;
  coordinator: { full_name: string } | null;
  academic_supervisor: { full_name: string } | null;
  host_supervisor: { full_name: string } | null;
}

export interface FacultyRow {
  faculty_id: string;
  code: string;
  name: string;
}

export interface ProgrammeRow {
  programme_id: string;
  faculty_id?: string;
  name: string;
  level: "DIPLOMA" | "BACHELOR" | "MASTER";
  faculty: { faculty_id?: string; code: string; name: string };
}

export function HostsPanel({
  hosts,
  canManage,
  busy,
  onAction,
}: {
  hosts: HostRow[];
  canManage: boolean;
  busy: boolean;
  onAction: (url: string, method: string, body: unknown, msg: string) => Promise<boolean>;
}) {
  const [hostForm, setHostForm] = useState({
    name: "",
    sector: "",
    address: "",
    contactEmail: "",
    mouStatus: "PENDING" as "NONE" | "PENDING" | "SIGNED",
  });
  const [supForm, setSupForm] = useState({
    hostId: hosts[0]?.host_id || "",
    fullName: "",
    position: "",
    email: "",
    password: "",
  });

  return (
    <div className="space-y-6">
      {canManage && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
            <h3 className="font-semibold text-sm">Add Host Organization</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                placeholder="Company Name"
                value={hostForm.name}
                onChange={(e) => setHostForm({ ...hostForm, name: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <input
                placeholder="Sector"
                value={hostForm.sector}
                onChange={(e) => setHostForm({ ...hostForm, sector: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <input
                placeholder="Contact Email"
                value={hostForm.contactEmail}
                onChange={(e) => setHostForm({ ...hostForm, contactEmail: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <select
                value={hostForm.mouStatus}
                onChange={(e) =>
                  setHostForm({
                    ...hostForm,
                    mouStatus: e.target.value as "NONE" | "PENDING" | "SIGNED",
                  })
                }
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="NONE">MoU: NONE</option>
                <option value="PENDING">MoU: PENDING</option>
                <option value="SIGNED">MoU: SIGNED</option>
              </select>
            </div>
            <input
              placeholder="Office Address"
              value={hostForm.address}
              onChange={(e) => setHostForm({ ...hostForm, address: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <button
              disabled={busy}
              onClick={async () => {
                const ok = await onAction("/api/hosts", "POST", hostForm, "Host organization added.");
                if (ok) setHostForm({ ...hostForm, name: "", sector: "", address: "", contactEmail: "" });
              }}
              className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium cursor-pointer"
            >
              Create Host Organization
            </button>
          </div>

          <div className="bg-white p-5 rounded-lg border border-slate-200 space-y-3">
            <h3 className="font-semibold text-sm text-slate-900">Add Host Supervisor</h3>
            <select
              value={supForm.hostId || hosts[0]?.host_id || ""}
              disabled={hosts.length === 0}
              onChange={(e) => setSupForm({ ...supForm, hostId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm disabled:bg-slate-50 disabled:text-slate-400"
            >
              {hosts.length === 0 ? (
                <option value="">Add a host organization first</option>
              ) : (
                hosts.map((h) => (
                  <option key={h.host_id} value={h.host_id}>
                    {h.name}
                  </option>
                ))
              )}
            </select>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                placeholder="Full Name"
                value={supForm.fullName}
                onChange={(e) => setSupForm({ ...supForm, fullName: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <input
                placeholder="Position"
                value={supForm.position}
                onChange={(e) => setSupForm({ ...supForm, position: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <input
                placeholder="Email"
                value={supForm.email}
                onChange={(e) => setSupForm({ ...supForm, email: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <input
                type="password"
                placeholder="Initial Password (6+ chars)"
                value={supForm.password}
                onChange={(e) => setSupForm({ ...supForm, password: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <button
              disabled={busy || hosts.length === 0}
              onClick={async () => {
                const ok = await onAction(
                  "/api/hosts",
                  "PATCH",
                  {
                    action: "ADD_SUPERVISOR",
                    hostId: supForm.hostId || hosts[0]?.host_id,
                    fullName: supForm.fullName,
                    position: supForm.position,
                    email: supForm.email,
                    password: supForm.password,
                  },
                  "Host supervisor added."
                );
                if (ok) setSupForm({ ...supForm, fullName: "", position: "", email: "", password: "" });
              }}
              className="px-4 py-2 rounded-md bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium cursor-pointer transition"
            >
              Add Host Supervisor
            </button>
          </div>
        </div>
      )}

      <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-medium uppercase tracking-wider text-slate-500">
            <tr>
              <th className="p-3">Organization</th>
              <th className="p-3">Sector</th>
              <th className="p-3">Supervisors</th>
              <th className="p-3">MoU Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {hosts.length === 0 ? (
              <tr>
                <td colSpan={4} className="p-6 text-center text-sm text-slate-500">
                  No host organizations added yet.
                </td>
              </tr>
            ) : (
              hosts.map((h) => (
              <tr key={h.host_id}>
                <td className="p-3">
                  <div className="font-medium">{h.name}</div>
                  <div className="text-xs text-slate-500">{h.contact_email}</div>
                </td>
                <td className="p-3 text-slate-600">{h.sector}</td>
                <td className="p-3 text-xs">
                  {h.host_supervisors.length === 0
                    ? "None"
                    : h.host_supervisors.map((s) => `${s.full_name} (${s.position})`).join(", ")}
                </td>
                <td className="p-3">
                  {canManage ? (
                    <select
                      value={h.mou_status}
                      onChange={(e) =>
                        onAction(
                          "/api/hosts",
                          "PATCH",
                          { action: "UPDATE_MOU", hostId: h.host_id, mouStatus: e.target.value },
                          `MoU status updated for ${h.name}`
                        )
                      }
                      className="px-2 py-1 border border-slate-300 rounded text-xs"
                    >
                      <option value="NONE">NONE</option>
                      <option value="PENDING">PENDING</option>
                      <option value="SIGNED">SIGNED</option>
                    </select>
                  ) : (
                    <Badge text={h.mou_status} />
                  )}
                </td>
              </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminPanel({
  users,
  faculties,
  programmes,
  busy,
  onAction,
}: {
  users: AdminUserRow[];
  faculties: FacultyRow[];
  programmes: ProgrammeRow[];
  busy: boolean;
  onAction: (url: string, method: string, body: unknown, msg: string) => Promise<boolean>;
}) {
  const [userSearch, setUserSearch] = useState("");
  const [resetTarget, setResetTarget] = useState<{ userId: string; email: string } | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    userId: string;
    name: string;
    email: string;
  } | null>(null);
  const [staffForm, setStaffForm] = useState({
    role: "COORDINATOR" as "COORDINATOR" | "ACADEMIC_SUPERVISOR" | "MANAGEMENT" | "ADMIN",
    fullName: "",
    email: "",
    password: "",
    phone: "",
    office: "LEAP Office, Freetown",
    facultyId: faculties[0]?.faculty_id || "",
    maxStudents: "10",
  });
  const [facForm, setFacForm] = useState({ code: "", name: "" });
  const [editingFacultyId, setEditingFacultyId] = useState<string | null>(null);
  const [progForm, setProgForm] = useState({
    facultyId: faculties[0]?.faculty_id || "",
    name: "",
    level: "BACHELOR" as "DIPLOMA" | "BACHELOR" | "MASTER",
  });
  const [editingProgrammeId, setEditingProgrammeId] = useState<string | null>(null);
  const masterSectionRef = useRef<HTMLDivElement>(null);

  function scrollToMasterForm() {
    masterSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="space-y-6">
      {/* Master Data */}
      <div ref={masterSectionRef} className="grid grid-cols-1 lg:grid-cols-2 gap-4 scroll-mt-6">
        <div
          className={`bg-white p-5 rounded-xl border space-y-3 transition ${
            editingFacultyId ? "border-indigo-400 ring-2 ring-indigo-500/15" : "border-slate-200"
          }`}
        >
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-sm">
              {editingFacultyId ? "Edit Faculty" : "Add Faculty"}
            </h3>
            {editingFacultyId && (
              <span className="text-[11px] font-medium text-indigo-600">Editing mode</span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              placeholder="Code (e.g. FBM)"
              value={facForm.code}
              onChange={(e) => setFacForm({ ...facForm, code: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <input
              placeholder="Faculty Name"
              value={facForm.name}
              onChange={(e) => setFacForm({ ...facForm, name: e.target.value })}
              className="col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              disabled={busy}
              onClick={async () => {
                if (editingFacultyId) {
                  const ok = await onAction(
                    "/api/admin/master",
                    "PATCH",
                    { kind: "FACULTY", facultyId: editingFacultyId, ...facForm },
                    "Faculty updated."
                  );
                  if (ok) {
                    setEditingFacultyId(null);
                    setFacForm({ code: "", name: "" });
                  }
                } else {
                  const ok = await onAction(
                    "/api/admin/master",
                    "POST",
                    { kind: "FACULTY", ...facForm },
                    "Faculty created."
                  );
                  if (ok) setFacForm({ code: "", name: "" });
                }
              }}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer"
            >
              {editingFacultyId ? "Save Faculty Changes" : "Add Faculty"}
            </button>
            {editingFacultyId && (
              <button
                type="button"
                onClick={() => {
                  setEditingFacultyId(null);
                  setFacForm({ code: "", name: "" });
                }}
                className="px-3 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </div>

        <div
          className={`bg-white p-5 rounded-xl border space-y-3 transition ${
            editingProgrammeId ? "border-indigo-400 ring-2 ring-indigo-500/15" : "border-slate-200"
          }`}
        >
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-sm">
              {editingProgrammeId ? "Edit Programme" : "Add Programme"}
            </h3>
            {editingProgrammeId && (
              <span className="text-[11px] font-medium text-indigo-600">Editing mode</span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={progForm.facultyId || faculties[0]?.faculty_id || ""}
              onChange={(e) => setProgForm({ ...progForm, facultyId: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              {faculties.map((f) => (
                <option key={f.faculty_id} value={f.faculty_id}>
                  {f.code} - {f.name}
                </option>
              ))}
            </select>
            <select
              value={progForm.level}
              onChange={(e) =>
                setProgForm({
                  ...progForm,
                  level: e.target.value as "DIPLOMA" | "BACHELOR" | "MASTER",
                })
              }
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              <option value="DIPLOMA">DIPLOMA</option>
              <option value="BACHELOR">BACHELOR</option>
              <option value="MASTER">MASTER</option>
            </select>
          </div>
          <input
            placeholder="Programme Name"
            value={progForm.name}
            onChange={(e) => setProgForm({ ...progForm, name: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <div className="flex items-center gap-2">
            <button
              disabled={busy}
              onClick={async () => {
                if (editingProgrammeId) {
                  const ok = await onAction(
                    "/api/admin/master",
                    "PATCH",
                    {
                      kind: "PROGRAMME",
                      programmeId: editingProgrammeId,
                      facultyId: progForm.facultyId || faculties[0]?.faculty_id,
                      name: progForm.name,
                      level: progForm.level,
                    },
                    "Programme updated."
                  );
                  if (ok) {
                    setEditingProgrammeId(null);
                    setProgForm({ ...progForm, name: "" });
                  }
                } else {
                  const ok = await onAction(
                    "/api/admin/master",
                    "POST",
                    {
                      kind: "PROGRAMME",
                      facultyId: progForm.facultyId || faculties[0]?.faculty_id,
                      name: progForm.name,
                      level: progForm.level,
                    },
                    "Programme created."
                  );
                  if (ok) setProgForm({ ...progForm, name: "" });
                }
              }}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
            >
              {editingProgrammeId ? "Save Programme Changes" : "Add Programme"}
            </button>
            {editingProgrammeId && (
              <button
                type="button"
                onClick={() => {
                  setEditingProgrammeId(null);
                  setProgForm({ ...progForm, name: "" });
                }}
                className="px-3 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Faculties & Programmes list */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
        <h3 className="font-semibold text-sm">
          Master Data: Faculties ({faculties.length}) &amp; Programmes ({programmes.length})
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Faculties
            </div>
            <div className="space-y-1.5">
              {faculties.map((f) => (
                <div
                  key={f.faculty_id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/80 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-semibold text-indigo-700 mr-2">{f.code}</span>
                    <span className="text-slate-800">{f.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingFacultyId(f.faculty_id);
                      setFacForm({ code: f.code, name: f.name });
                      scrollToMasterForm();
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-medium shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    Edit
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Programmes
            </div>
            <div className="space-y-1.5">
              {programmes.map((p) => (
                <div
                  key={p.programme_id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/80 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-slate-500 mr-1.5">[{p.faculty.code}]</span>
                    <span className="text-slate-800">{p.name}</span>
                    <span className="ml-1.5 text-[10px] font-medium text-slate-500">({p.level})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const matchedFac =
                        p.faculty_id ||
                        p.faculty.faculty_id ||
                        faculties.find((f) => f.code === p.faculty.code)?.faculty_id ||
                        faculties[0]?.faculty_id ||
                        "";
                      setEditingProgrammeId(p.programme_id);
                      setProgForm({
                        facultyId: matchedFac,
                        name: p.name,
                        level: p.level,
                      });
                      scrollToMasterForm();
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-medium shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    Edit
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* User & Role Management */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
        <h3 className="font-semibold text-sm">
          Create Staff Account (LEAP Coordinator, Academic Supervisor, Management, Admin)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <select
            value={staffForm.role}
            onChange={(e) =>
              setStaffForm({
                ...staffForm,
                role: e.target.value as "COORDINATOR" | "ACADEMIC_SUPERVISOR" | "MANAGEMENT" | "ADMIN",
              })
            }
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          >
            <option value="COORDINATOR">LEAP Coordinator</option>
            <option value="ACADEMIC_SUPERVISOR">Academic Supervisor</option>
            <option value="MANAGEMENT">University Management</option>
            <option value="ADMIN">System Admin</option>
          </select>
          <input
            placeholder="Full Name"
            value={staffForm.fullName}
            onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            type="email"
            placeholder="Email (@limkokwing.edu.sl)"
            value={staffForm.email}
            onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <input
            type="password"
            placeholder="Password (min 6 chars)"
            value={staffForm.password}
            onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            placeholder="Phone (optional)"
            value={staffForm.phone}
            onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          {staffForm.role === "COORDINATOR" && (
            <input
              placeholder="Office Location"
              value={staffForm.office}
              onChange={(e) => setStaffForm({ ...staffForm, office: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          )}
          {staffForm.role === "ACADEMIC_SUPERVISOR" && (
            <>
              <select
                value={staffForm.facultyId || faculties[0]?.faculty_id || ""}
                onChange={(e) => setStaffForm({ ...staffForm, facultyId: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                {faculties.map((f) => (
                  <option key={f.faculty_id} value={f.faculty_id}>
                    {f.code} - {f.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={50}
                placeholder="Max Students (default 10)"
                value={staffForm.maxStudents}
                onChange={(e) => setStaffForm({ ...staffForm, maxStudents: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </>
          )}
        </div>
        <button
          disabled={busy}
          onClick={async () => {
            const ok = await onAction(
              "/api/admin/users",
              "POST",
              {
                ...staffForm,
                facultyId:
                  staffForm.role === "ACADEMIC_SUPERVISOR"
                    ? staffForm.facultyId || faculties[0]?.faculty_id
                    : undefined,
                maxStudents: Number(staffForm.maxStudents || 10),
              },
              `${staffForm.role} account created and activated.`
            );
            if (ok) {
              setStaffForm({ ...staffForm, fullName: "", email: "", password: "", phone: "" });
            }
          }}
          className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium cursor-pointer"
        >
          Create Staff Account
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="font-semibold text-sm">User &amp; Role Management (Soft-Suspend Only)</span>
          <input
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="Filter users by email or name..."
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs w-full sm:w-64"
          />
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-3">Email</th>
              <th className="p-3">Name</th>
              <th className="p-3">Role</th>
              <th className="p-3">Status</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users
              .filter((u) => {
                const q = userSearch.toLowerCase().trim();
                if (!q) return true;
                const fullName =
                  u.student?.full_name ||
                  u.coordinator?.full_name ||
                  u.academic_supervisor?.full_name ||
                  u.host_supervisor?.full_name ||
                  "";
                return u.email.toLowerCase().includes(q) || fullName.toLowerCase().includes(q);
              })
              .map((u) => {
              const name =
                u.student?.full_name ||
                u.coordinator?.full_name ||
                u.academic_supervisor?.full_name ||
                u.host_supervisor?.full_name ||
                "—";
              return (
                <tr key={u.user_id}>
                  <td className="p-3 font-mono text-xs">{u.email}</td>
                  <td className="p-3">{name}</td>
                  <td className="p-3">
                    <select
                      value={u.role}
                      disabled={busy}
                      onChange={(e) =>
                        onAction(
                          "/api/admin/users",
                          "PATCH",
                          { userId: u.user_id, role: e.target.value },
                          `Updated role for ${u.email}`
                        )
                      }
                      className="px-2 py-1 border border-slate-300 rounded text-xs"
                    >
                      <option value="STUDENT">STUDENT</option>
                      <option value="COORDINATOR">COORDINATOR</option>
                      <option value="ACADEMIC_SUPERVISOR">ACADEMIC_SUPERVISOR</option>
                      <option value="HOST_SUPERVISOR">HOST_SUPERVISOR</option>
                      <option value="MANAGEMENT">MANAGEMENT</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                  </td>
                  <td className="p-3">
                    <select
                      value={u.status}
                      disabled={busy}
                      onChange={(e) =>
                        onAction(
                          "/api/admin/users",
                          "PATCH",
                          { userId: u.user_id, status: e.target.value },
                          `Updated status for ${u.email}`
                        )
                      }
                      className="px-2 py-1 border border-slate-300 rounded text-xs"
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="SUSPENDED">SUSPENDED</option>
                    </select>
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setResetTarget({ userId: u.user_id, email: u.email });
                          setResetPassword("");
                          setResetError(null);
                        }}
                        className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer"
                      >
                        Reset Password
                      </button>
                      {u.role === "STUDENT" && (
                        <button
                          type="button"
                          disabled={busy}
                          title={`Delete student ${u.email}`}
                          aria-label={`Delete student ${u.email}`}
                          onClick={() =>
                            setDeleteTarget({ userId: u.user_id, name, email: u.email })
                          }
                          className="p-1.5 rounded border border-red-200 bg-white hover:bg-red-50 text-red-600 cursor-pointer transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-xl border border-slate-200 shadow-xl p-6 space-y-4 animate-auth-tab-in">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Reset User Password</h3>
                  <p className="text-xs text-slate-500">{resetTarget.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (resetPassword.length < 6) {
                  setResetError("Please enter at least 6 characters.");
                  return;
                }
                const ok = await onAction(
                  "/api/admin/users",
                  "PATCH",
                  { userId: resetTarget.userId, newPassword: resetPassword },
                  `Password updated for ${resetTarget.email}.`
                );
                if (ok) {
                  setResetTarget(null);
                  setResetPassword("");
                }
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  New Temporary Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoFocus
                  value={resetPassword}
                  onChange={(e) => {
                    setResetPassword(e.target.value);
                    setResetError(null);
                  }}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
                {resetError && <p className="text-xs text-red-600 mt-1">{resetError}</p>}
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer"
                >
                  Save New Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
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
                    {deleteTarget.name} · {deleteTarget.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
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
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Keep Account
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const ok = await onAction(
                    "/api/admin/users",
                    "DELETE",
                    { userId: deleteTarget.userId },
                    `Student account for ${deleteTarget.name} has been removed.`
                  );
                  if (ok) setDeleteTarget(null);
                }}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-medium cursor-pointer"
              >
                Delete Student
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

