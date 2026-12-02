"use client";

import { useSyncExternalStore } from "react";

/**
 * Matches a CSS media query. The server snapshot is `false`, so the first
 * client render matches the server HTML and React updates right after.
 */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false
  );
}
