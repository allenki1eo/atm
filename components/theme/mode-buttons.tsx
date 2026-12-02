"use client";

import * as React from "react";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import { useColorTheme } from "@/components/theme/color-theme-provider";
import { cn } from "@/lib/utils";
import type { ModeId } from "@/lib/theme-config";

export const MODES: { id: ModeId; label: string; icon: React.ElementType }[] = [
  { id: "light", label: "Mwanga", icon: SunIcon },
  { id: "dark", label: "Giza", icon: MoonIcon },
  { id: "system", label: "Mfumo", icon: MonitorIcon },
];

export function ModeButtons({ compact = false }: { compact?: boolean }) {
  const { theme, resolvedTheme } = useTheme();
  const { setMode, mounted } = useColorTheme();

  return (
    <div className={cn("grid grid-cols-3", compact ? "gap-1" : "gap-2")}>
      {MODES.map((mode) => {
        const Icon = mode.icon;
        const selected = mounted && theme === mode.id;
        return (
          <Button
            key={mode.id}
            type="button"
            size="sm"
            variant={selected ? (compact ? "secondary" : "default") : compact ? "ghost" : "outline"}
            className={cn(compact ? "h-8 gap-1 px-2 text-xs" : "gap-2")}
            aria-pressed={selected}
            onClick={() => setMode(mode.id)}
            title={
              mode.id === "system" && mounted && resolvedTheme
                ? `Mfumo (${resolvedTheme === "dark" ? "giza" : "mwanga"})`
                : mode.label
            }
          >
            <Icon className={compact ? "size-3.5" : "size-4"} />
            {mode.label}
          </Button>
        );
      })}
    </div>
  );
}
