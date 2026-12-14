export type UserRole =
  | "STUDENT"
  | "COORDINATOR"
  | "ACADEMIC_SUPERVISOR"
  | "HOST_SUPERVISOR"
  | "MANAGEMENT"
  | "ADMIN";

export type UserStatus = "PENDING" | "ACTIVE" | "SUSPENDED";

export interface SessionUser {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: UserStatus;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  STUDENT: "Student",
  COORDINATOR: "LEAP Coordinator",
  ACADEMIC_SUPERVISOR: "Academic Supervisor",
  HOST_SUPERVISOR: "Host Supervisor",
  MANAGEMENT: "University Management",
  ADMIN: "System Admin",
};
