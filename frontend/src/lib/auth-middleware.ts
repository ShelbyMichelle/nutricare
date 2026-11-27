import { NextRequest, NextResponse } from "next/server";
import { readRequestUser } from "@/lib/request-user";
import type { TokenPayload } from "@/lib/jwt";
import { isAdminUser } from "@/lib/patient-access";

/**
 * Next.js stand-ins for Base44/TanStack Start auth middlewares.
 *
 * Base44 handed handlers a lazy `context.getBase44()` client. NutriCare uses
 * session cookies + JWT via `readRequestUser(request)` instead — no Base44
 * SDK and no TanStack Start middleware pipeline.
 */

export class UnauthorizedError extends Error {
  status = 401 as const;
  code = "UNAUTHORIZED" as const;

  constructor(message = "Unauthorized") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export function unauthorizedJson(message = "Unauthorized") {
  return NextResponse.json({ error: message }, { status: 401 });
}

/** Throw if the request has no valid session (server-function style). */
export async function requireUser(request: NextRequest): Promise<TokenPayload> {
  const user = await readRequestUser(request);
  if (!user) throw new UnauthorizedError();
  return user;
}

/**
 * Route-handler style: return a 401 response or the authenticated claims.
 *   const auth = await requireUserRoute(request);
 *   if (auth instanceof NextResponse) return auth;
 *   // auth.userId, auth.email
 */
export async function requireUserRoute(
  request: NextRequest,
): Promise<TokenPayload | NextResponse> {
  const user = await readRequestUser(request);
  if (!user) return unauthorizedJson();
  return user;
}

/** Route-handler style: require a signed-in platform administrator. */
export async function requireAdminRoute(
  request: NextRequest,
): Promise<TokenPayload | NextResponse> {
  const user = await readRequestUser(request);
  if (!user) return unauthorizedJson();
  if (!(await isAdminUser(user.userId))) {
    return NextResponse.json({ detail: "Administrator access only" }, { status: 403 });
  }
  return user;
}

export function isUnauthorizedResponse(
  value: TokenPayload | NextResponse,
): value is NextResponse {
  return value instanceof NextResponse;
}
