import { NextRequest, NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/audit.server";
import { readRequestUser } from "@/lib/request-user";
import { clearSessionCookie } from "@/lib/session-cookie";

export async function POST(request: NextRequest) {
  const user = await readRequestUser(request);
  if (user?.email) {
    await writeAuditLog({
      actorEmail: user.email,
      action: "auth.logout",
      targetType: "User",
      targetLabel: user.email,
    });
  }
  const response = NextResponse.json({ success: true });
  return clearSessionCookie(response);
}
