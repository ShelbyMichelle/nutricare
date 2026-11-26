import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { requireUser } from "@/lib/auth-middleware";
import { startTrial } from "@/lib/server-fns";

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const result = await startTrial({
      userId: user.userId,
      email: user.email,
    });
    return NextResponse.json(result, { status: result.created ? 201 : 200 });
  } catch (error) {
    return jsonError(error);
  }
}
