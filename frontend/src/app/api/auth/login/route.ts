import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { jsonError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { maybeBeginMfa } from "@/lib/mfa.server";
import { comparePassword } from "@/lib/password";
import { users } from "@/lib/schema";
import { LoginSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const payload = LoginSchema.parse(body);
    const email = payload.email.toLowerCase().trim();

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user?.hashedPassword) {
      return NextResponse.json(
        { detail: "Invalid email or password" },
        { status: 401 },
      );
    }

    const valid = await comparePassword(payload.password, user.hashedPassword);
    if (!valid) {
      return NextResponse.json(
        { detail: "Invalid email or password" },
        { status: 401 },
      );
    }

    const result = await maybeBeginMfa(request, user);
    return result.response;
  } catch (error) {
    return jsonError(error);
  }
}
