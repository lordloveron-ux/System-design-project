import { prisma } from "./db";

export async function logAuditEvent(params: {
  userId?: string | null;
  action: string;
  entityName: string;
  entityId?: string | null;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        user_id: params.userId ?? null,
        action: params.action,
        entity_name: params.entityName,
        entity_id: params.entityId ?? null,
      },
    });
  } catch (err) {
    console.error("Audit log write failed:", err);
  }
}

export async function createNotification(params: {
  userId: string;
  message: string;
}): Promise<void> {
  try {
    await prisma.notification.create({
      data: {
        user_id: params.userId,
        message: params.message,
      },
    });
  } catch (err) {
    console.error("Notification write failed:", err);
  }
}

