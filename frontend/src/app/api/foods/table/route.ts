import { NextRequest, NextResponse } from "next/server";
import { isUnauthorizedResponse, requireUserRoute } from "@/lib/auth-middleware";
import table from "@/oc/lib/data/foods/mfct-2019.json";

/**
 * GET /api/foods/table: the Malawian Food Composition Table 2019 for signed-in
 * users. The browser searches and calculates locally, so no food search,
 * recall or meal plan is ever sent to the server.
 */
export async function GET(request: NextRequest) {
  const auth = await requireUserRoute(request);
  if (isUnauthorizedResponse(auth)) return auth;
  return NextResponse.json(table, { headers: { "Cache-Control": "private, max-age=86400" } });
}
