// Every admin action is recorded: who, when, what and why (Addendum A §6).
import { and, desc, eq, lt } from "drizzle-orm";
import { db } from "../db/index.js";
import { auditLog } from "../db/schema.js";

export type Actor = { id: string; email: string };
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type AuditInput = {
  action: string;
  targetType: "store" | "product" | "order" | "setting" | "academy";
  targetId: string;
  reason?: string | null;
  details?: Record<string, unknown>;
};

/** Writes one audit entry. Pass the transaction so the change and its record succeed or fail together. */
export async function recordAudit(tx: Tx, actor: Actor, entry: AuditInput) {
  await tx.insert(auditLog).values({
    actorId: actor.id,
    actorEmail: actor.email,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    reason: entry.reason ?? null,
    details: entry.details ?? null,
  });
}

export async function listAudit(filter: { targetType?: string | undefined; targetId?: string | undefined; before?: Date | undefined; limit: number }) {
  const conditions = [
    filter.targetType ? eq(auditLog.targetType, filter.targetType) : undefined,
    filter.targetId ? eq(auditLog.targetId, filter.targetId) : undefined,
    filter.before ? lt(auditLog.createdAt, filter.before) : undefined,
  ].filter((c) => c !== undefined);
  return db
    .select()
    .from(auditLog)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(auditLog.createdAt))
    .limit(filter.limit);
}
