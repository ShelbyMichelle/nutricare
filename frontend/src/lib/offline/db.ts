"use client";

import Dexie, { type EntityTable } from "dexie";

export type CachedPatient = {
  id: string;
  payload: Record<string, unknown>;
  updatedAt: number;
};

export type CachedRecords = {
  patientId: string;
  payload: Record<string, unknown>;
  updatedAt: number;
};

export type OutboxOp = {
  id: string;
  clientOpId: string;
  method: "POST" | "PATCH" | "DELETE";
  path: string;
  body?: unknown;
  entity: string;
  patientId?: string | null;
  tempId?: string | null;
  createdAt: number;
  attempts: number;
  lastError?: string | null;
  status: "pending" | "syncing" | "failed";
};

export type OfflineMeta = {
  key: string;
  value: unknown;
};

class NutriCareOfflineDb extends Dexie {
  patients!: EntityTable<CachedPatient, "id">;
  records!: EntityTable<CachedRecords, "patientId">;
  outbox!: EntityTable<OutboxOp, "id">;
  meta!: EntityTable<OfflineMeta, "key">;

  constructor() {
    super("nutricare-offline");
    this.version(1).stores({
      patients: "id, updatedAt",
      records: "patientId, updatedAt",
      outbox: "id, clientOpId, status, createdAt, patientId",
      meta: "key",
    });
  }
}

let db: NutriCareOfflineDb | null = null;

export function getOfflineDb() {
  if (typeof window === "undefined") {
    throw new Error("Offline database is browser-only.");
  }
  if (!db) db = new NutriCareOfflineDb();
  return db;
}

export function isBrowserOnline() {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine;
}
