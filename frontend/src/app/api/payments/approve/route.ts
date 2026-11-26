import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { requireUser } from "@/lib/auth-middleware";
import { approvePayment } from "@/lib/server-fns";

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser(request);
    const body = await request.json();
    const result = await approvePayment(
      { userId: user.userId, email: user.email },
      body,
    );
    return NextResponse.json(result);
  } catch (error) {
    return jsonError(error);
  }
}
