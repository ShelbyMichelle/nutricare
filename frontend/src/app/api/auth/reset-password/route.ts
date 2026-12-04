import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit.server";
import { jsonError } from "@/lib/api-error";
import { resetPasswordWithToken } from "@/lib/password-reset";

const ResetPasswordSchema = z.object({
  reset_token: z.string().min(1),
  new_password: z.string().min(8).max(128),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const payload = ResetPasswordSchema.parse(body);

    const result = await resetPasswordWithToken(
      payload.reset_token,
      payload.new_password,
    );

    await writeAuditLog({
      actorEmail: null,
      action: "auth.password_reset",
      targetType: "User",
      targetLabel: String(result.userId),
    });

    return NextResponse.json({
      detail: "Password updated successfully. You can log in with your new password.",
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return jsonError(error);
    }

    const message =
      error instanceof Error ? error.message : "Failed to reset password";
    return NextResponse.json({ detail: message }, { status: 400 });
  }
}
