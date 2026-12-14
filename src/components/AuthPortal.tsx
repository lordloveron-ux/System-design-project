"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  Lock,
  Shield,
  Loader2,
  BriefcaseBusiness,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";

interface ProgrammeOption {
  programme_id: string;
  name: string;
  level: string;
  faculty: { code: string; name: string };
}

interface HostOption {
  host_id: string;
  name: string;
  sector: string;
}

const SECTORS = [
  "Software & Cloud",
  "Digital Media & UX",
  "Telecommunications",
  "Banking & Finance",
  "Architecture & Engineering",
  "Media & Broadcasting",
  "Other",
];

export default function AuthPortal() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register_student" | "register_host" | "forgot_password">("login");
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberDevice, setRememberDevice] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  // Student fields
  const [studentNumber, setStudentNumber] = useState("");
  const [programmeName, setProgrammeName] = useState("");
  const [yearOfStudy, setYearOfStudy] = useState("3");
  const [programmes, setProgrammes] = useState<ProgrammeOption[]>([]);

  // Host Supervisor fields
  const [existingHosts, setExistingHosts] = useState<HostOption[]>([]);
  const [selectedHostId, setSelectedHostId] = useState("NEW");
  const [position, setPosition] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [sector, setSector] = useState(SECTORS[0]);
  const [address, setAddress] = useState("");
  const [companyContactEmail, setCompanyContactEmail] = useState("");

  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ type: "info" | "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/programmes")
      .then((r) => r.json())
      .then((data) => {
        const list: ProgrammeOption[] = data.programmes || [];
        setProgrammes(list);
        setExistingHosts(data.hosts || []);
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setNotice(null);

    try {
      if (mode === "login") {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            identifier: email.trim(),
            password,
            rememberMe: rememberDevice,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setNotice({ type: "error", text: data.error || "Sign in failed." });
          return;
        }
        router.push("/dashboard");
        router.refresh();
        return;
      }

      if (mode === "forgot_password") {
        const res = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim() }),
        });
        const data = await res.json();
        if (!res.ok) {
          setNotice({ type: "error", text: data.error || "Unable to send reset link." });
          return;
        }
        setDevResetUrl(data.devResetUrl || null);
        setNotice({ type: "success", text: data.message });
        return;
      }

      if (password !== confirmPassword) {
        setNotice({ type: "error", text: "Passwords do not match." });
        return;
      }

      if (mode === "register_student") {
        const cleanProgramme = programmeName.trim();
        const matchedProgramme = programmes.find(
          (p) => p.name.toLowerCase() === cleanProgramme.toLowerCase()
        );
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            role: "STUDENT",
            email,
            password,
            fullName,
            phone,
            studentNumber,
            ...(matchedProgramme
              ? { programmeId: matchedProgramme.programme_id }
              : { programmeName: cleanProgramme }),
            yearOfStudy: Number(yearOfStudy),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setNotice({ type: "error", text: data.error || "Registration failed." });
          return;
        }
        setNotice({ type: "success", text: data.message });
        setPassword("");
        setConfirmPassword("");
        setMode("login");
        return;
      }

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "HOST_SUPERVISOR",
          email,
          password,
          fullName,
          position,
          phone,
          ...(selectedHostId !== "NEW"
            ? { hostId: selectedHostId }
            : {
                companyName,
                sector,
                address,
                contactEmail: companyContactEmail || email,
                contactPhone: phone,
              }),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "error", text: data.error || "Registration failed." });
        return;
      }
      setNotice({ type: "success", text: data.message });
      setPassword("");
      setConfirmPassword("");
      setMode("login");
    } catch {
      setNotice({ type: "error", text: "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  }

  const inputCls =
    "w-full px-3.5 py-2.5 rounded-lg border border-slate-300/90 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 transition";

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row">
      {/* Left Institutional Panel */}
      <div className="lg:w-[44%] p-6 sm:p-8 lg:p-12 flex flex-col justify-between bg-slate-950 border-b lg:border-b-0 lg:border-r border-slate-800/80">
        {/* Top Brand Lockup */}
        <div className="flex items-center gap-3.5">
          <img
            src="/images/limkokwing-logo.png"
            alt="Limkokwing University of Creative Technology — Sierra Leone"
            className="h-11 w-auto rounded-md bg-white p-1 object-contain"
          />
          <div>
            <div className="text-xs font-semibold tracking-wider uppercase text-white">
              Limkokwing University
            </div>
            <div className="text-[11px] text-slate-400">
              Sierra Leone · LEAP Internship Office
            </div>
          </div>
        </div>

        {/* Centered Title & Concise Summary */}
        <div className="my-8 lg:my-auto py-2 lg:py-8 flex flex-col items-center text-center">
          <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-semibold tracking-tight text-white mb-3 leading-[1.18] max-w-md">
            Digital LEAP Internship Management System
          </h1>
          <p className="text-slate-400 text-sm leading-relaxed max-w-sm">
            Official academic portal for student internship placements, supervisor evaluations,
            visitations, and institutional reporting.
          </p>
        </div>

        {/* Bottom Metadata Strip & Footer (compact on mobile) */}
        <div className="hidden sm:block space-y-5">
          <div className="grid grid-cols-3 gap-4 py-3.5 border-y border-slate-800/90">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                Academic Cycle
              </div>
              <div className="text-sm font-medium text-slate-100 mt-1 tabular-nums">
                2026 / 2027
              </div>
            </div>
            <div className="border-l border-slate-800/90 pl-4">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                Access Model
              </div>
              <div className="text-sm font-medium text-slate-100 mt-1">6-Role RBAC</div>
            </div>
            <div className="border-l border-slate-800/90 pl-4">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                Compliance
              </div>
              <div className="text-sm font-medium text-slate-100 mt-1">Audited</div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>© 2026 Limkokwing University</span>
            <span>LEAP Internship Office</span>
          </div>
        </div>
      </div>

      {/* Right Auth Panel */}
      <div className="flex-1 lg:w-[56%] p-6 lg:p-12 flex flex-col items-center justify-center bg-[#F8FAFC] text-slate-900">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.05),0_16px_40px_-12px_rgba(15,23,42,0.08)] border border-slate-200/90 p-6 lg:p-8">
          <div key={`header-${mode}`} className="mb-5 animate-auth-tab-in">
            {(mode === "register_host" || mode === "forgot_password") && (
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setNotice(null);
                  setDevResetUrl(null);
                }}
                className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </button>
            )}
            <h2 className="text-xl font-bold text-slate-900">
              {mode === "login"
                ? "Sign in to LEAP"
                : mode === "register_student"
                ? "Student Registration"
                : mode === "register_host"
                ? "Host Supervisor Registration"
                : "Reset Your Password"}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {mode === "login"
                ? "Enter your university or host organization credentials."
                : mode === "forgot_password"
                ? "Enter your account email and we will send you a 30-minute reset link."
                : "New accounts start as PENDING until activated by a Coordinator or Admin."}
            </p>
          </div>

          {mode !== "register_host" && mode !== "forgot_password" && (
            <div className="relative grid grid-cols-2 p-1 bg-slate-100 rounded-xl mb-6 text-xs font-medium">
              <div
                aria-hidden="true"
                className="absolute top-1 bottom-1 left-1 w-[calc((100%-0.5rem)/2)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out"
                style={{
                  transform: mode === "login" ? "translateX(0%)" : "translateX(100%)",
                }}
              />
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setNotice(null);
                }}
                className={`relative z-10 py-2 rounded-lg transition-colors duration-200 cursor-pointer ${
                  mode === "login" ? "text-slate-900" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register_student");
                  setNotice(null);
                }}
                className={`relative z-10 py-2 rounded-lg transition-colors duration-200 cursor-pointer ${
                  mode === "register_student"
                    ? "text-slate-900"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Student Register
              </button>
            </div>
          )}

          {notice && (
            <div
              className={`mb-4 p-3 rounded-xl border text-xs leading-relaxed animate-auth-tab-in ${
                notice.type === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : notice.type === "error"
                  ? "bg-red-50 border-red-200 text-red-700"
                  : "bg-indigo-50 border-indigo-200 text-indigo-800"
              }`}
            >
              <div>{notice.text}</div>
              {devResetUrl && (
                <a
                  href={devResetUrl}
                  className="mt-1.5 inline-block font-semibold underline text-emerald-900"
                >
                  Open Password Reset Link (Dev Preview)
                </a>
              )}
            </div>
          )}

          <form key={mode} onSubmit={handleSubmit} className="space-y-4 animate-auth-tab-in">
            {(mode === "register_student" || mode === "register_host") && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className={inputCls}
                    placeholder="e.g., Aisha binti Ali"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={inputCls}
                    placeholder="+232 76 123456"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {mode === "login" ? "Email or Student ID" : "Email Address"}
              </label>
              <input
                type={mode === "login" ? "text" : "email"}
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (notice?.type === "error") setNotice(null);
                }}
                className={inputCls}
                placeholder={
                  mode === "login" ? "you@limkokwing.edu.sl or LKW-2026-0118" : "you@limkokwing.edu.sl"
                }
              />
            </div>

            {mode !== "forgot_password" && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={mode === "login" ? 1 : 6}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (notice?.type === "error") setNotice(null);
                      }}
                      onKeyUp={(e) => setCapsLockOn(e.getModifierState("CapsLock"))}
                      className={`${inputCls} pr-10`}
                      placeholder={mode === "login" ? "Enter your password" : "Minimum 6 characters"}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {capsLockOn && (
                    <p className="text-[11px] text-amber-600 font-medium mt-1">
                      Caps Lock is on
                    </p>
                  )}
                </div>

                {(mode === "register_student" || mode === "register_host") && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Confirm Password
                    </label>
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={inputCls}
                      placeholder="Re-enter your password"
                    />
                  </div>
                )}
              </>
            )}

            {mode === "login" && (
              <div className="flex items-center justify-between text-xs pt-0.5">
                <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberDevice}
                    onChange={(e) => setRememberDevice(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Keep me signed in
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMode("forgot_password");
                    setNotice(null);
                    setDevResetUrl(null);
                  }}
                  className="font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {mode === "register_student" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Student ID
                    </label>
                    <input
                      required
                      value={studentNumber}
                      onChange={(e) => setStudentNumber(e.target.value)}
                      className={inputCls}
                      placeholder="LKW-2026-0301"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Year of Study
                    </label>
                    <select
                      value={yearOfStudy}
                      onChange={(e) => setYearOfStudy(e.target.value)}
                      className={inputCls}
                    >
                      <option value="1">Year 1</option>
                      <option value="2">Year 2</option>
                      <option value="3">Year 3</option>
                      <option value="4">Year 4</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Department / Programme
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    list="programme-suggestions"
                    value={programmeName}
                    onChange={(e) => setProgrammeName(e.target.value)}
                    className={inputCls}
                    placeholder="Type your department or programme (e.g., Software Engineering)"
                  />
                  <datalist id="programme-suggestions">
                    {programmes.map((p) => (
                      <option key={p.programme_id} value={p.name}>
                        [{p.faculty.code}] {p.name} ({p.level})
                      </option>
                    ))}
                  </datalist>
                </div>
              </>
            )}

            {mode === "register_host" && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Host Organization
                  </label>
                  <select
                    value={selectedHostId}
                    onChange={(e) => setSelectedHostId(e.target.value)}
                    className={inputCls}
                  >
                    <option value="NEW">+ Register New Host Organization</option>
                    {existingHosts.map((h) => (
                      <option key={h.host_id} value={h.host_id}>
                        {h.name} ({h.sector})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Supervisor Position
                  </label>
                  <input
                    required
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    className={inputCls}
                    placeholder="Engineering Manager"
                  />
                </div>

                {selectedHostId === "NEW" && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Organization Name
                        </label>
                        <input
                          required
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          className={inputCls}
                          placeholder="TechNova Solutions Ltd"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Industry Sector
                        </label>
                        <select
                          value={sector}
                          onChange={(e) => setSector(e.target.value)}
                          className={inputCls}
                        >
                          {SECTORS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Office Address
                        </label>
                        <input
                          required
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          className={inputCls}
                          placeholder="Hill Station, Freetown"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Company Contact Email
                        </label>
                        <input
                          type="email"
                          value={companyContactEmail}
                          onChange={(e) => setCompanyContactEmail(e.target.value)}
                          className={inputCls}
                          placeholder="hr@company.sl (optional)"
                        />
                      </div>
                    </div>
                  </>
                )}
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-medium text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Lock className="w-3.5 h-3.5" />}
              {mode === "login"
                ? "Sign In"
                : mode === "register_student"
                ? "Submit Student Registration"
                : mode === "register_host"
                ? "Submit Host Supervisor Registration"
                : "Send Password Reset Link"}
            </button>
          </form>
        </div>

        {mode !== "register_host" && mode !== "forgot_password" && (
          <button
            type="button"
            onClick={() => {
              setMode("register_host");
              setNotice(null);
            }}
            className="mt-3 w-full max-w-md bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-left transition group cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0 group-hover:bg-slate-200/70 transition">
                <BriefcaseBusiness className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  Industry Partner / Host Supervisor
                </div>
                <div className="text-[11px] text-slate-500">
                  Register a company supervisor account
                </div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 group-hover:translate-x-0.5 transition shrink-0" />
          </button>
        )}

        <div className="mt-5 flex items-center gap-1.5 text-[11px] text-slate-500">
          <Shield className="w-3.5 h-3.5 text-slate-400" />
          <span>Authorized university &amp; host partner access only • Sessions are audited</span>
        </div>
      </div>
    </div>
  );
}
