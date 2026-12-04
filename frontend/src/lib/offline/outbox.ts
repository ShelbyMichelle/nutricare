"use client";

import { getOfflineDb, type OutboxOp } from "@/lib/offline/db";

export const QUEUEABLE_PREFIXES = [
  "/api/assessments",
  "/api/monitoring-records",
  "/api/nutrition-diagnoses",
  "/api/interventions",
  "/api/evaluations",
] as const;

export function isQueueablePath(path: string) {
  const bare = path.split("?")[0];
  return QUEUEABLE_PREFIXES.some(
    (prefix) => bare === prefix || bare.startsWith(`${prefix}/`),
  );
}

export function entityFromPath(path: string): string {
  const bare = path.split("?")[0];
  if (bare.includes("assessments")) return "Assessment";
  if (bare.includes("monitoring-records")) return "MonitoringRecord";
  if (bare.includes("nutrition-diagnoses")) return "NutritionDiagnosis";
  if (bare.includes("interventions")) return "Intervention";
  if (bare.includes("evaluations")) return "Evaluation";
  return "Unknown";
}

export function collectionFromEntity(entity: string) {
  switch (entity) {
    case "Assessment":
      return "assessments" as const;
    case "MonitoringRecord":
      return "monitoring" as const;
    case "NutritionDiagnosis":
      return "diagnoses" as const;
    case "Intervention":
      return "interventions" as const;
    case "Evaluation":
      return "evaluations" as const;
    default:
      return null;
  }
}

export async function enqueueOutbox(op: Omit<OutboxOp, "id" | "attempts" | "status">) {
  const row: OutboxOp = {
    ...op,
    id: crypto.randomUUID(),
    attempts: 0,
    status: "pending",
  };
  await getOfflineDb().outbox.add(row);
  return row;
}

export async function listPendingOutbox() {
  return getOfflineDb()
    .outbox.where("status")
    .anyOf(["pending", "failed"])
    .sortBy("createdAt");
}

export async function countPendingOutbox() {
  return getOfflineDb()
    .outbox.where("status")
    .anyOf(["pending", "failed", "syncing"])
    .count();
}

export async function markOutboxSyncing(id: string) {
  await getOfflineDb().outbox.update(id, { status: "syncing" });
}

export async function markOutboxFailed(id: string, lastError: string) {
  const row = await getOfflineDb().outbox.get(id);
  await getOfflineDb().outbox.update(id, {
    status: "failed",
    attempts: (row?.attempts ?? 0) + 1,
    lastError,
  });
}

export async function removeOutbox(id: string) {
  await getOfflineDb().outbox.delete(id);
}
