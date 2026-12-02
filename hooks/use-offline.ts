"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/**
 * Online/offline status. The server snapshot is always "online" so the first
 * client render matches the server HTML (no hydration mismatch); React then
 * re-renders with the real navigator.onLine value.
 */
export function useOffline() {
  const isOffline = useSyncExternalStore(
    subscribe,
    () => !navigator.onLine,
    () => false
  );
  return { isOffline };
}
