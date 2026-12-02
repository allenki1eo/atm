"use client";

import Link from "next/link";
import { CheckIcon, PaletteIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { useColorTheme } from "@/components/theme/color-theme-provider";
import { ModeButtons } from "@/components/theme/mode-buttons";
import { COLOR_IDS, COLOR_THEMES } from "@/lib/theme-config";
import { cn } from "@/lib/utils";

const DARK_CHECK = new Set(["amber", "orange"]);

export function ColorSwatches() {
  const { theme, setTheme, mounted } = useColorTheme();
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {COLOR_IDS.map((id) => {
        const item = COLOR_THEMES[id];
        const selected = mounted && theme.color === id;
        return (
          <button
            key={id}
            type="button"
            title={`${item.name} (${item.hint})`}
            aria-label={item.name}
            aria-pressed={selected}
            onClick={() => setTheme({ color: id })}
            className={cn(
              "flex size-7 items-center justify-center rounded-full border border-foreground/10 ring-offset-background outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected && "ring-2 ring-ring ring-offset-2"
            )}
            style={{ backgroundColor: item.swatch }}
          >
            {selected ? (
              <CheckIcon
                className={cn("size-3.5", DARK_CHECK.has(id) ? "text-black" : "text-white")}
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

function SwitcherPanel() {
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <p className="text-xs font-medium">Rangi</p>
        <ColorSwatches />
      </div>
      <div className="flex flex-col gap-1.5">
        <p className="text-xs font-medium">Hali</p>
        <ModeButtons compact />
      </div>
      <Link
        href="/settings/appearance"
        className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        Mipangilio ya muonekano
      </Link>
    </>
  );
}

/** Quick switcher for the sidebar footer. */
export function SidebarThemeSwitcher() {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <Popover>
          <PopoverTrigger asChild>
            <SidebarMenuButton tooltip="Muonekano" data-theme-switcher>
              <PaletteIcon />
              <span>Muonekano</span>
            </SidebarMenuButton>
          </PopoverTrigger>
          <PopoverContent side="top" align="start" sideOffset={8} className="flex w-64 flex-col gap-3 p-3">
            <SwitcherPanel />
          </PopoverContent>
        </Popover>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

/** Same switcher as an icon button for the header. */
export function HeaderThemeSwitcher() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8" aria-label="Chagua rangi">
          <PaletteIcon className="size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="end" sideOffset={8} className="flex w-64 flex-col gap-3 p-3">
        <SwitcherPanel />
      </PopoverContent>
    </Popover>
  );
}
