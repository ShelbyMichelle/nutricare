"use client";

import {
  cachePatient,
  cachePatientList,
  cachePatientRecords,
  getCachedPatient,
  getCachedPatientRecords,
  listCachedPatients,
  mergeCachedEntity,
} from "@/lib/offline/cache";
import { isBrowserOnline } from "@/lib/offline/db";
import {
  collectionFromEntity,
  enqueueOutbox,
  entityFromPath,
  isQueueablePath,
  listPendingOutbox,
  markOutboxFailed,
  markOutboxSyncing,
  removeOutbox,
} from "@/lib/offline/outbox";

type SyncListener = (state: {
  online: boolean;
  pending: number;
  syncing: boolean;
  lastError?: string | null;
}) => void;

let syncing = false;
let lastError: string | null = null;
const listeners = new Set<SyncListener>();

async function pendingCount() {
  const { countPendingOutbox } = await import("@/lib/offline/outbox");
  return countPendingOutbox();
}

async function emit() {
  const pending = await pendingCount();
  const state = {
    online: isBrowserOnline(),
    pending,
    syncing,
    lastError,
  };
  for (const listener of listeners) listener(state);
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("nutricare-offline", { detail: state }),
    );
  }
}

export function subscribeOfflineSync(listener: SyncListener) {
  listeners.add(listener);
  void emit();
  return () => listeners.delete(listener);
}

function networkError(err: unknown) {
  if (!isBrowserOnline()) return true;
  if (err instanceof TypeError) return true;
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return (
      msg.includes("failed to fetch") ||
      msg.includes("network") ||
      msg.includes("offline")
    );
  }
  return false;
}

async function parseError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { detail?: string };
    if (data.detail) return data.detail;
  } catch {
    // ignore
  }
  return `Request failed (${response.status})`;
}

export async function offlineAwareRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const method = (init?.method ?? "GET").toUpperCase();
  const online = isBrowserOnline();

  if (online) {
    try {
      const headers = new Headers(init?.headers);
      if (init?.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      const response = await fetch(path, {
        ...init,
        headers,
        credentials: "include",
        cache: "no-store",
      });
      if (!response.ok) {
        const error = new Error(await parseError(response)) as Error & {
          status: number;
        };
        error.status = response.status;
        throw error;
      }
      if (response.status === 204) {
        await maybeUpdateCacheAfterMutation(path, method, undefined);
        return undefined as T;
      }
      const data = (await response.json()) as T;
      if (method === "GET") {
        await maybeCacheRead(path, method, data);
      } else {
        await maybeUpdateCacheAfterMutation(path, method, data);
      }
      return data;
    } catch (err) {
      if (!networkError(err)) throw err;
      // fall through to offline handling
    }
  }

  if (method === "GET") {
    const cached = await readFromCache<T>(path);
    if (cached !== null) return cached;
    throw Object.assign(new Error("You are offline and this data is not cached yet."), {
      status: 503,
    });
  }

  if (!isQueueablePath(path)) {
    throw Object.assign(
      new Error("This action needs a network connection."),
      { status: 503 },
    );
  }

  return enqueueMutation<T>(path, method as "POST" | "PATCH" | "DELETE", init);
}

async function readFromCache<T>(path: string): Promise<T | null> {
  const url = new URL(path, "http://local");
  const bare = url.pathname;
  const patientId = url.searchParams.get("patient_id");

  if (bare === "/api/patients") {
    return { items: await listCachedPatients() } as T;
  }
  if (bare.startsWith("/api/patients/")) {
    const id = bare.split("/").pop()!;
    const patient = await getCachedPatient(id);
    return (patient as T) ?? null;
  }

  const entityPaths: Array<{
    prefix: string;
    collection:
      | "assessments"
      | "diagnoses"
      | "interventions"
      | "monitoring"
      | "evaluations";
  }> = [
    { prefix: "/api/assessments", collection: "assessments" },
    { prefix: "/api/nutrition-diagnoses", collection: "diagnoses" },
    { prefix: "/api/interventions", collection: "interventions" },
    { prefix: "/api/monitoring-records", collection: "monitoring" },
    { prefix: "/api/evaluations", collection: "evaluations" },
  ];

  for (const item of entityPaths) {
    if (bare === item.prefix) {
      if (!patientId) return { items: [] } as T;
      const records = await getCachedPatientRecords(patientId);
      const list = (records?.[item.collection] as unknown[]) ?? [];
      return { items: list } as T;
    }
    if (bare.startsWith(`${item.prefix}/`)) {
      const id = bare.split("/").pop()!;
      // search all cached patient records
      const { getOfflineDb } = await import("@/lib/offline/db");
      const all = await getOfflineDb().records.toArray();
      for (const row of all) {
        const list = (row.payload[item.collection] as Record<string, unknown>[]) ?? [];
        const found = list.find((entry) => String(entry.id) === id);
        if (found) return found as T;
      }
      return null;
    }
  }

  return null;
}

async function maybeCacheRead(path: string, method: string, data: unknown) {
  if (method !== "GET" || !data) return;
  const url = new URL(path, "http://local");
  const bare = url.pathname;

  if (bare === "/api/patients" && data && typeof data === "object" && "items" in data) {
    await cachePatientList(
      (data as { items: Array<Record<string, unknown>> }).items,
    );
    return;
  }
  if (bare.startsWith("/api/patients/") && data && typeof data === "object") {
    await cachePatient(data as Record<string, unknown>);
  }
}

async function maybeUpdateCacheAfterMutation(
  path: string,
  method: string,
  data: unknown,
) {
  const bare = path.split("?")[0];
  const entity = entityFromPath(bare);
  const collection = collectionFromEntity(entity);
  if (!collection) return;

  if (method === "DELETE") {
    const id = bare.split("/").pop();
    if (!id) return;
    const { getOfflineDb } = await import("@/lib/offline/db");
    const all = await getOfflineDb().records.toArray();
    for (const row of all) {
      await mergeCachedEntity(row.patientId, collection, { id }, "remove");
    }
    return;
  }

  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    const patientId = String(record.patient_id ?? "");
    if (patientId) {
      await mergeCachedEntity(patientId, collection, record, "upsert");
    }
  }
}

async function enqueueMutation<T>(
  path: string,
  method: "POST" | "PATCH" | "DELETE",
  init?: RequestInit,
): Promise<T> {
  const clientOpId = crypto.randomUUID();
  let body: Record<string, unknown> | undefined;
  if (init?.body && typeof init.body === "string") {
    try {
      body = JSON.parse(init.body) as Record<string, unknown>;
    } catch {
      body = undefined;
    }
  }

  const entity = entityFromPath(path);
  const collection = collectionFromEntity(entity);
  const bare = path.split("?")[0];
  let tempId: string | undefined;
  let optimistic: Record<string, unknown> | undefined;

  if (method === "POST") {
    tempId = crypto.randomUUID();
    optimistic = {
      ...(body ?? {}),
      id: tempId,
      _offline: true,
      _pending_sync: true,
    };
    const patientId = String(body?.patient_id ?? "");
    if (collection && patientId) {
      await mergeCachedEntity(patientId, collection, optimistic, "upsert");
    }
    await enqueueOutbox({
      clientOpId,
      method,
      path: bare,
      body: { ...(body ?? {}), id: tempId, client_op_id: clientOpId },
      entity,
      patientId: patientId || null,
      tempId,
      createdAt: Date.now(),
      lastError: null,
    });
    void emit();
    return optimistic as T;
  }

  if (method === "PATCH") {
    const id = bare.split("/").pop()!;
    optimistic = {
      id,
      ...(body ?? {}),
      _offline: true,
      _pending_sync: true,
    };
    const patientId = String(body?.patient_id ?? "");
    if (collection) {
      if (patientId) {
        await mergeCachedEntity(patientId, collection, optimistic, "upsert");
      } else {
        const { getOfflineDb } = await import("@/lib/offline/db");
        const all = await getOfflineDb().records.toArray();
        for (const row of all) {
          const list =
            (row.payload[collection] as Record<string, unknown>[]) ?? [];
          if (list.some((item) => String(item.id) === id)) {
            await mergeCachedEntity(
              row.patientId,
              collection,
              optimistic,
              "upsert",
            );
            optimistic.patient_id = row.patientId;
            break;
          }
        }
      }
    }
    await enqueueOutbox({
      clientOpId,
      method,
      path: bare,
      body: { ...(body ?? {}), client_op_id: clientOpId },
      entity,
      patientId: String(optimistic.patient_id ?? "") || null,
      tempId: id,
      createdAt: Date.now(),
      lastError: null,
    });
    void emit();
    return optimistic as T;
  }

  // DELETE
  const id = bare.split("/").pop()!;
  if (collection) {
    const { getOfflineDb } = await import("@/lib/offline/db");
    const all = await getOfflineDb().records.toArray();
    for (const row of all) {
      await mergeCachedEntity(row.patientId, collection, { id }, "remove");
    }
  }
  await enqueueOutbox({
    clientOpId,
    method,
    path: bare,
    body: { client_op_id: clientOpId },
    entity,
    patientId: null,
    tempId: id,
    createdAt: Date.now(),
    lastError: null,
  });
  void emit();
  return undefined as T;
}

export async function flushOutbox(): Promise<{
  flushed: number;
  failed: number;
}> {
  if (!isBrowserOnline() || syncing) {
    return { flushed: 0, failed: 0 };
  }
  syncing = true;
  lastError = null;
  await emit();

  let flushed = 0;
  let failed = 0;
  const pending = await listPendingOutbox();

  try {
    for (const op of pending) {
      await markOutboxSyncing(op.id);
      try {
        const headers = new Headers({
          "Idempotency-Key": op.clientOpId,
        });
        if (op.body != null && op.method !== "DELETE") {
          headers.set("Content-Type", "application/json");
        }
        const response = await fetch(op.path, {
          method: op.method,
          headers,
          credentials: "include",
          cache: "no-store",
          body:
            op.method === "DELETE" || op.body == null
              ? undefined
              : JSON.stringify(op.body),
        });
        if (!response.ok) {
          throw new Error(await parseError(response));
        }
        const data =
          response.status === 204 ? undefined : await response.json();
        await maybeUpdateCacheAfterMutation(op.path, op.method, data);
        await removeOutbox(op.id);
        flushed += 1;
      } catch (err) {
        failed += 1;
        lastError = err instanceof Error ? err.message : "Sync failed";
        await markOutboxFailed(op.id, lastError);
        if (!isBrowserOnline()) break;
      }
    }
  } finally {
    syncing = false;
    await emit();
  }

  return { flushed, failed };
}

export function startOfflineSyncListeners() {
  if (typeof window === "undefined") return () => {};
  const onOnline = () => {
    void flushOutbox();
  };
  const onOffline = () => {
    void emit();
  };
  window.addEventListener("online", onOnline);
  window.addEventListener("offline", onOffline);
  void emit();
  if (isBrowserOnline()) void flushOutbox();
  return () => {
    window.removeEventListener("online", onOnline);
    window.removeEventListener("offline", onOffline);
  };
}

/** Cache a full patient ADIME bundle after a successful online fetch. */
export async function persistPatientBundle(
  patientId: string,
  patient: Record<string, unknown> | null,
  records: Record<string, unknown>,
) {
  if (patient) await cachePatient(patient);
  await cachePatientRecords(patientId, records);
}
