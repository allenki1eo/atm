import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { ensureDatabase } from "@/lib/db";
import { upsertSetting } from "@/lib/attendance-settings";
import {
  COMPANY_THEME_SETTING_KEY,
  getCompanyTheme,
  validateCompanyTheme,
} from "@/lib/theme-settings";

/** Company default theme (colour, gray base, radius). Any signed-in user can read it. */
export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await ensureDatabase();
  return NextResponse.json(await getCompanyTheme());
}

/** Admin only. Body: { color, base, radius } to set, or { reset: true } to clear. */
export async function PUT(request: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const role = (session.user as { role?: string }).role;
  if (role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await request.json().catch(() => null);
  await ensureDatabase();
  const userId = (session.user as { id?: string }).id ?? null;

  if (body && typeof body === "object" && (body as { reset?: unknown }).reset === true) {
    await upsertSetting(COMPANY_THEME_SETTING_KEY, null, userId);
    return NextResponse.json({ theme: null });
  }

  const theme = validateCompanyTheme(body);
  if (!theme) return NextResponse.json({ error: "Invalid theme" }, { status: 400 });
  await upsertSetting(COMPANY_THEME_SETTING_KEY, JSON.stringify(theme), userId);
  return NextResponse.json({ theme });
}
