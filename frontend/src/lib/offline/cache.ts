"use client";

import { getOfflineDb } from "@/lib/offline/db";

export async function cachePatient(patient: Record<string, unknown>) {
  const id = String(patient.id ?? "");
  if (!id) return;
  await getOfflineDb().patients.put({
    id,
    payload: patient,
    updatedAt: Date.now(),
  });
}

export async function getCachedPatient(id: string) {
  const row = await getOfflineDb().patients.get(id);
  return row?.payload ?? null;
}

export async function cachePatientList(patients: Array<Record<string, unknown>>) {
  const db = getOfflineDb();
  await db.transaction("rw", db.patients, async () => {
    for (const patient of patients) {
      const id = String(patient.id ?? "");
      if (!id) continue;
      await db.patients.put({
        id,
        payload: patient,
        updatedAt: Date.now(),
      });
    }
  });
}

export async function listCachedPatients() {
  const rows = await getOfflineDb().patients.orderBy("updatedAt").reverse().toArray();
  return rows.map((r) => r.payload);
}

export async function cachePatientRecords(
  patientId: string,
  records: Record<string, unknown>,
) {
  await getOfflineDb().records.put({
    patientId,
    payload: records,
    updatedAt: Date.now(),
  });
}

export async function getCachedPatientRecords(patientId: string) {
  const row = await getOfflineDb().records.get(patientId);
  return row?.payload ?? null;
}

export async function mergeCachedEntity(
  patientId: string,
  collection:
    | "assessments"
    | "diagnoses"
    | "interventions"
    | "monitoring"
    | "evaluations",
  entity: Record<string, unknown>,
  mode: "upsert" | "remove",
) {
  const db = getOfflineDb();
  const existing = await db.records.get(patientId);
  const payload = {
    assessments: [] as Record<string, unknown>[],
    diagnoses: [] as Record<string, unknown>[],
    interventions: [] as Record<string, unknown>[],
    monitoring: [] as Record<string, unknown>[],
    evaluations: [] as Record<string, unknown>[],
    ...(existing?.payload ?? {}),
  };
  const list = Array.isArray(payload[collection])
    ? [...(payload[collection] as Record<string, unknown>[])]
    : [];
  const id = String(entity.id ?? "");
  const next =
    mode === "remove"
      ? list.filter((item) => String(item.id) !== id)
      : (() => {
          const idx = list.findIndex((item) => String(item.id) === id);
          if (idx >= 0) {
            const copy = [...list];
            copy[idx] = { ...list[idx], ...entity };
            return copy;
          }
          return [entity, ...list];
        })();
  payload[collection] = next;
  await db.records.put({
    patientId,
    payload,
    updatedAt: Date.now(),
  });
  return payload;
}
