import { db } from "@/lib/db";
import { isBaseId, isColorId, isRadius, type ColorThemeState } from "@/lib/theme-config";

/** Company-wide default theme, stored as JSON in the existing app_settings table. */
export const COMPANY_THEME_SETTING_KEY = "ui_theme_default";

export type CompanyTheme = Pick<ColorThemeState, "color" | "base" | "radius">;

/** Strict validation: returns null unless every field is a known option. */
export function validateCompanyTheme(raw: unknown): CompanyTheme | null {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  const radius = Number(v.radius);
  if (!isColorId(v.color) || !isBaseId(v.base) || !isRadius(radius)) return null;
  return { color: v.color, base: v.base, radius };
}

export async function getCompanyTheme(): Promise<{ theme: CompanyTheme | null; updated_at: string | null }> {
  try {
    const result = await db.execute({
      sql: "SELECT value, updated_at FROM app_settings WHERE key = ?",
      args: [COMPANY_THEME_SETTING_KEY],
    });
    const row = result.rows[0] as unknown as { value: string | null; updated_at: string | null } | undefined;
    if (!row?.value) return { theme: null, updated_at: row?.updated_at ?? null };
    return { theme: validateCompanyTheme(JSON.parse(row.value)), updated_at: row.updated_at ?? null };
  } catch {
    // Table missing (migrations not run yet) or bad JSON: no company default.
    return { theme: null, updated_at: null };
  }
}
