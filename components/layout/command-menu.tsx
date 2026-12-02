"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MonitorIcon, MoonIcon, Palette, SearchIcon, SunIcon } from "lucide-react";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { useColorTheme } from "@/components/theme/color-theme-provider";
import { navForRole } from "@/components/layout/nav-config";
import type { ModeId } from "@/lib/theme-config";

/** ⌘K / Ctrl+K menu over the real navigation for the signed-in role. */
export function CommandMenu({ role }: { role: string }) {
  const [open, setOpen] = React.useState(false);
  const router = useRouter();
  const { setMode } = useColorTheme();
  const groups = navForRole(role);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const run = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  const modes: { id: ModeId; label: string; icon: React.ElementType }[] = [
    { id: "light", label: "Mwanga", icon: SunIcon },
    { id: "dark", label: "Giza", icon: MoonIcon },
    { id: "system", label: "Mfumo", icon: MonitorIcon },
  ];

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="h-8 w-8 justify-center gap-2 rounded-md bg-muted/40 px-0 font-normal text-muted-foreground shadow-none sm:w-52 sm:justify-start sm:px-2.5"
        aria-label="Tafuta"
      >
        <SearchIcon className="size-4" />
        <span className="hidden sm:inline">Tafuta...</span>
        <kbd className="pointer-events-none ml-auto hidden h-5 select-none items-center gap-0.5 rounded border bg-background px-1.5 font-mono text-[10px] font-medium sm:inline-flex">
          <span className="text-xs">⌘</span>K
        </kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Tafuta ukurasa au amri..." />
        <CommandList>
          <CommandEmpty>Hakuna kilichopatikana.</CommandEmpty>
          {groups.map((group) => (
            <CommandGroup key={group.id} heading={group.label}>
              {group.items.map((item) => (
                <CommandItem
                  key={item.href}
                  value={`${group.label} ${item.label}`}
                  onSelect={() => run(() => router.push(item.href))}
                >
                  <item.icon />
                  <span>{item.label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
          <CommandSeparator />
          <CommandGroup heading="Muonekano">
            <CommandItem value="Muonekano rangi theme" onSelect={() => run(() => router.push("/settings/appearance"))}>
              <Palette />
              <span>Chagua rangi</span>
            </CommandItem>
            {modes.map((mode) => (
              <CommandItem key={mode.id} value={`Hali ${mode.label}`} onSelect={() => run(() => setMode(mode.id))}>
                <mode.icon />
                <span>Hali: {mode.label}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
