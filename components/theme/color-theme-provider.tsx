"use client";

import * as React from "react";
import { useSession } from "next-auth/react";
import { useTheme } from "next-themes";

import {
  applyColorTheme,
  cacheDeviceTheme,
  clearUserOverride,
  DEFAULT_THEME,
  parseTheme,
  persistTheme,
  readCompanyThemeCache,
  readStoredTheme,
  readThemeFromDom,
  readUserOverride,
  writeCompanyThemeCache,
  type ColorThemeState,
  type ModeId,
} from "@/lib/theme-config";

type ColorThemeContextValue = {
  theme: ColorThemeState;
  setTheme: (partial: Partial<ColorThemeState>) => void;
  setMode: (mode: ModeId) => void;
  /** False during SSR and the first client render; gate "selected" UI on it. */
  mounted: boolean;
  /** Company default (set by an admin), or null when none is set. */
  companyTheme: ColorThemeState | null;
  /** True when this user picked their own theme on this browser. */
  hasOverride: boolean;
  /** Drop the user's own choice and follow the company default again. */
  resetToCompany: () => void;
  /** Update the company default locally after an admin saved it. */
  setCompanyTheme: (theme: ColorThemeState | null) => void;
};

const ColorThemeContext = React.createContext<ColorThemeContextValue>({
  theme: DEFAULT_THEME,
  setTheme: () => {},
  setMode: () => {},
  mounted: false,
  companyTheme: null,
  hasOverride: false,
  resetToCompany: () => {},
  setCompanyTheme: () => {},
});

/** Old per-user dark-mode key from the previous theme system. */
function legacyMode(userId: string): ModeId | undefined {
  try {
    const dark = window.localStorage.getItem(`theme-dark-${userId}`);
    if (dark === "true") return "dark";
    if (dark === "false") return "light";
  } catch {
    // ignore
  }
  return undefined;
}

export function ColorThemeProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id ?? "";
  const { setTheme: setNextTheme } = useTheme();
  const [theme, setThemeState] = React.useState<ColorThemeState>(DEFAULT_THEME);
  const [mounted, setMounted] = React.useState(false);

  // First client render: adopt what the pre-paint script already applied.
  React.useLayoutEffect(() => {
    const root = document.documentElement;
    const initial = root.dataset.color ? readThemeFromDom() : readStoredTheme();
    applyColorTheme(initial);
    setThemeState({ ...initial, mode: readStoredTheme().mode });
    setMounted(true);
  }, []);

  const [companyTheme, setCompanyThemeState] = React.useState<ColorThemeState | null>(null);
  const [hasOverride, setHasOverride] = React.useState(false);

  /** Apply the company default (or the built-in one) for a user with no own choice. */
  const applyInherited = React.useCallback(
    (company: ColorThemeState | null, mode: ModeId | undefined) => {
      const next: ColorThemeState = { ...(company ?? DEFAULT_THEME), mode };
      applyColorTheme(next);
      cacheDeviceTheme(next);
      setThemeState(next);
    },
    []
  );

  // Once we know who is signed in: their own choice wins, otherwise the
  // company default (cached, then refreshed from the server).
  React.useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const override = readUserOverride(userId);
    const cachedCompany = readCompanyThemeCache();
    setCompanyThemeState(cachedCompany);
    setHasOverride(!!override);

    if (override) {
      applyColorTheme(override);
      cacheDeviceTheme(override);
      setThemeState(override);
      if (override.mode) setNextTheme(override.mode);
    } else {
      const mode = legacyMode(userId);
      applyInherited(cachedCompany, mode ?? readStoredTheme().mode);
      if (mode) setNextTheme(mode);
    }

    fetch("/api/settings/theme")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { theme?: unknown } | null) => {
        if (cancelled || !data) return;
        const company = data.theme ? parseTheme(data.theme) : null;
        writeCompanyThemeCache(company);
        setCompanyThemeState(company);
        if (!readUserOverride(userId)) applyInherited(company, readStoredTheme().mode);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [userId, setNextTheme, applyInherited]);

  const setTheme = React.useCallback(
    (partial: Partial<ColorThemeState>) => {
      setThemeState((prev) => {
        const next = { ...prev, ...partial };
        applyColorTheme(next);
        persistTheme(next, userId || undefined);
        return next;
      });
      if (userId) setHasOverride(true);
    },
    [userId]
  );

  const resetToCompany = React.useCallback(() => {
    if (!userId) return;
    clearUserOverride(userId);
    setHasOverride(false);
    applyInherited(companyTheme, readStoredTheme().mode);
  }, [userId, companyTheme, applyInherited]);

  const setCompanyTheme = React.useCallback(
    (next: ColorThemeState | null) => {
      writeCompanyThemeCache(next);
      setCompanyThemeState(next);
      if (userId && !readUserOverride(userId)) applyInherited(next, readStoredTheme().mode);
    },
    [userId, applyInherited]
  );

  // Light/dark is remembered by next-themes; changing it alone must not turn
  // the inherited company colours into a personal override.
  const setMode = React.useCallback(
    (mode: ModeId) => {
      setNextTheme(mode);
      if (userId && readUserOverride(userId)) {
        setTheme({ mode });
        return;
      }
      setThemeState((prev) => {
        const next = { ...prev, mode };
        cacheDeviceTheme(next);
        return next;
      });
    },
    [setNextTheme, setTheme, userId]
  );

  const value = React.useMemo(
    () => ({ theme, setTheme, setMode, mounted, companyTheme, hasOverride, resetToCompany, setCompanyTheme }),
    [theme, setTheme, setMode, mounted, companyTheme, hasOverride, resetToCompany, setCompanyTheme]
  );

  return (
    <ColorThemeContext.Provider value={value}>{children}</ColorThemeContext.Provider>
  );
}

export function useColorTheme() {
  return React.useContext(ColorThemeContext);
}
