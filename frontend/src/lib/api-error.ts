import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function errorMessage(error: unknown, fallback = "Request failed") {
  if (error instanceof ZodError) {
    return error.issues[0]?.message ?? fallback;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export function errorStatus(error: unknown, fallback = 400) {
  if (
    error &&
    typeof error === "object" &&
    "status" in error &&
    typeof (error as { status?: unknown }).status === "number"
  ) {
    return (error as { status: number }).status;
  }
  if (error instanceof ZodError) return 400;
  // PostgreSQL SQLSTATE codes identify server-side query/schema failures; do
  // not report these as client input errors just because the route catches them.
  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string" &&
    /^[0-9A-Z]{5}$/.test((error as { code: string }).code)
  ) {
    return 500;
  }
  return fallback;
}

export function jsonError(error: unknown, status = 400) {
  return NextResponse.json(
    { detail: errorMessage(error) },
    { status: errorStatus(error, status) },
  );
}
