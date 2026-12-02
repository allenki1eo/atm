/** Device-level copy read by /atwork-theme.js before first paint. */
export const THEME_STORAGE_KEY = "atwork-theme"

/** Per-user preference (localStorage for now; DB-backed is a follow-up). */
export function userThemeKey(userId: string) {
  return `atwork-theme:${userId}`
}

export const COLOR_IDS = [
  "emerald",
  "indigo",
  "violet",
  "rose",
  "orange",
  "amber",
  "zinc",
] as const

export type ColorId = (typeof COLOR_IDS)[number]

export const BASE_IDS = ["neutral", "slate", "stone", "zinc"] as const
export type BaseId = (typeof BASE_IDS)[number]

export const RADIUS_OPTIONS = [0, 0.3, 0.5, 0.75, 1] as const
export type RadiusValue = (typeof RADIUS_OPTIONS)[number]

export const MODE_IDS = ["light", "dark", "system"] as const
export type ModeId = (typeof MODE_IDS)[number]

export type ColorThemeState = {
  color: ColorId
  base: BaseId
  radius: RadiusValue
  mode?: ModeId
}

export const DEFAULT_THEME: ColorThemeState = {
  color: "emerald",
  base: "neutral",
  radius: 0.5,
}

export const COLOR_THEMES: Record<
  ColorId,
  { id: ColorId; name: string; hint: string; swatch: string }
> = {
  emerald: {
    id: "emerald",
    name: "Miti",
    hint: "Emerald",
    swatch: "oklch(0.48 0.14 163.2)",
  },
  indigo: {
    id: "indigo",
    name: "Bahari",
    hint: "Indigo / bluu",
    swatch: "oklch(0.546 0.245 262.881)",
  },
  violet: {
    id: "violet",
    name: "Zambarau",
    hint: "Violet",
    swatch: "oklch(0.541 0.281 293.009)",
  },
  rose: {
    id: "rose",
    name: "Waridi",
    hint: "Rose",
    swatch: "oklch(0.51 0.21 17.3)",
  },
  orange: {
    id: "orange",
    name: "Chungwa",
    hint: "Orange",
    swatch: "oklch(0.705 0.213 47.604)",
  },
  amber: {
    id: "amber",
    name: "Kaharabu",
    hint: "Amber",
    swatch: "oklch(0.769 0.188 70.08)",
  },
  zinc: {
    id: "zinc",
    name: "Zinki",
    hint: "Neutral",
    swatch: "oklch(0.21 0.006 285.885)",
  },
}

export const BASE_THEMES: Record<BaseId, { id: BaseId; name: string }> = {
  neutral: { id: "neutral", name: "Neutral" },
  slate: { id: "slate", name: "Slate" },
  stone: { id: "stone", name: "Stone" },
  zinc: { id: "zinc", name: "Zinc" },
}

export function isColorId(value: unknown): value is ColorId {
  return COLOR_IDS.includes(value as ColorId)
}

export function isBaseId(value: unknown): value is BaseId {
  return BASE_IDS.includes(value as BaseId)
}

export function isRadius(value: unknown): value is RadiusValue {
  return RADIUS_OPTIONS.includes(value as RadiusValue)
}

export function parseTheme(raw: unknown): ColorThemeState {
  const value = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {}
  return {
    color: isColorId(value.color) ? value.color : DEFAULT_THEME.color,
    base: isBaseId(value.base) ? value.base : DEFAULT_THEME.base,
    radius: isRadius(Number(value.radius)) ? (Number(value.radius) as RadiusValue) : DEFAULT_THEME.radius,
    mode: MODE_IDS.includes(value.mode as ModeId) ? (value.mode as ModeId) : undefined,
  }
}

export function applyColorTheme(state: ColorThemeState) {
  if (typeof document === "undefined") return
  const root = document.documentElement
  root.dataset.color = state.color
  root.dataset.base = state.base
  root.dataset.radius = String(state.radius)
  root.style.setProperty("--radius", `${state.radius}rem`)
}

export function readThemeFromDom(): ColorThemeState {
  if (typeof document === "undefined") return DEFAULT_THEME
  const root = document.documentElement
  return parseTheme({
    color: root.dataset.color,
    base: root.dataset.base,
    radius: root.dataset.radius ? Number(root.dataset.radius) : undefined,
  })
}

export function readStoredTheme(): ColorThemeState {
  if (typeof window === "undefined") return DEFAULT_THEME
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY)
    return parseTheme(raw ? JSON.parse(raw) : null)
  } catch {
    return DEFAULT_THEME
  }
}

export function readUserTheme(userId: string): ColorThemeState | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(userThemeKey(userId))
    return raw ? parseTheme(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

export function persistTheme(state: ColorThemeState, userId?: string) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(state))
    if (userId) {
      window.localStorage.setItem(userThemeKey(userId), JSON.stringify(state))
    }
  } catch {
    // storage full or blocked: the theme still applies for this session
  }
}

