"use client";

import * as React from "react";
import { useSession } from "next-auth/react";
import { useTheme } from "next-themes";

import {
  applyColorTheme,
  DEFAULT_THEME,
  persistTheme,
  readStoredTheme,
  readThemeFromDom,
  readUserTheme,
  type ColorThemeState,
  type ModeId,
} from "@/lib/theme-config";

type ColorThemeContextValue = {
  theme: ColorThemeState;
  setTheme: (partial: Partial<ColorThemeState>) => void;
  setMode: (mode: ModeId) => void;
  /** False during SSR and the first client render; gate "selected" UI on it. */
  mounted: boolean;
};

const ColorThemeContext = React.createContext<ColorThemeContextValue>({
  theme: DEFAULT_THEME,
  setTheme: () => {},
  setMode: () => {},
  mounted: false,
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

  // Once we know who is signed in, switch to that user's saved preference.
  React.useEffect(() => {
    if (!userId) return;
    const saved = readUserTheme(userId);
    const next: ColorThemeState = saved ?? {
      ...readThemeFromDom(),
      mode: legacyMode(userId),
    };
    applyColorTheme(next);
    persistTheme(next, userId);
    setThemeState(next);
    if (next.mode) setNextTheme(next.mode);
  }, [userId, setNextTheme]);

  const setTheme = React.useCallback(
    (partial: Partial<ColorThemeState>) => {
      setThemeState((prev) => {
        const next = { ...prev, ...partial };
        applyColorTheme(next);
        persistTheme(next, userId || undefined);
        return next;
      });
    },
    [userId]
  );

  const setMode = React.useCallback(
    (mode: ModeId) => {
      setNextTheme(mode);
      setTheme({ mode });
    },
    [setNextTheme, setTheme]
  );

  const value = React.useMemo(
    () => ({ theme, setTheme, setMode, mounted }),
    [theme, setTheme, setMode, mounted]
  );

  return (
    <ColorThemeContext.Provider value={value}>{children}</ColorThemeContext.Provider>
  );
}

export function useColorTheme() {
  return React.useContext(ColorThemeContext);
}
