import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { requireUser } from "@/lib/auth-middleware";
import { exportMyData } from "@/lib/server-fns";

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const result = await exportMyData({
      userId: user.userId,
      email: user.email,
    });
    return NextResponse.json(result);
  } catch (error) {
    return jsonError(error);
  }
}