import type { NextRequest } from "next/server";
import { AUTH_COOKIE } from "@/lib/session-cookie";
import { verifyToken, type TokenPayload } from "@/lib/jwt";

function tokensFromCookieHeader(header: string | null) {
  const tokens: string[] = [];
  for (const part of (header ?? "").split(";")) {
    const trimmed = part.trim();
    if (!trimmed.startsWith(`${AUTH_COOKIE}=`)) continue;
    const raw = trimmed.slice(`${AUTH_COOKIE}=`.length);
    if (!raw) continue;
    try {
      tokens.push(decodeURIComponent(raw));
    } catch {
      tokens.push(raw);
    }
  }
  return tokens;
}

export async function readRequestUser(
  request: NextRequest,
): Promise<TokenPayload | null> {
  const tokens = tokensFromCookieHeader(request.headers.get("cookie"));
  const authorization = request.headers.get("authorization");
  if (authorization?.startsWith("Bearer ")) {
    const bearer = authorization.slice(7).trim();
    if (bearer) tokens.push(bearer);
  }

  for (const token of tokens) {
    const user = await verifyToken(token);
    if (user) return user;
  }
  return null;
}
