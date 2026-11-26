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
  return fallback;
}

export function jsonError(error: unknown, status = 400) {
  return NextResponse.json(
    { detail: errorMessage(error) },
    { status: errorStatus(error, status) },
  );
}
