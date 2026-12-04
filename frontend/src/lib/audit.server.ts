import { db } from "@/lib/db";
import { auditLogs } from "@/lib/schema";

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
}
