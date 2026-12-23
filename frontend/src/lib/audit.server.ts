import { lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { auditLogs } from "@/lib/schema";

/** Activity log entries are kept for up to 2 years (privacy policy, section 4). */
export const AUDIT_RETENTION_DAYS = 730;
let lastPrune = 0;

/** Deletes activity log entries older than the retention period, at most once an hour per server. */
export async function pruneOldAuditLogs(now = Date.now()) {
  if (now - lastPrune < 60 * 60 * 1000) return;
  lastPrune = now;
  await db.delete(auditLogs).where(lt(auditLogs.createdAt, new Date(now - AUDIT_RETENTION_DAYS * 24 * 60 * 60 * 1000)));
}

/** Server-side audit write used by admin clinical-reference operations. */
export async function writeAuditLog(args: {
  actorEmail: string | null | undefined;
  actorRole?: string | null;
  action: string;
  targetType?: string | null;
  targetLabel?: string | null;
  details?: string | null;
}) {
  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    actorEmail: args.actorEmail ?? null,
    actorRole: args.actorRole ?? null,
    action: args.action,
    targetType: args.targetType ?? null,
    targetLabel: args.targetLabel ?? null,
    details: args.details ?? null,
  });
  await pruneOldAuditLogs();
}
