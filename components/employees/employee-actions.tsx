"use client";

import { Fragment } from "react";
import type { LucideIcon } from "lucide-react";
import { MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface EmployeeAction {
  id: string;
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  disabled?: boolean;
  tone?: "default" | "success" | "warning" | "destructive";
  /** Start a new group (separator above). */
  separated?: boolean;
}

const TONE: Record<NonNullable<EmployeeAction["tone"]>, string> = {
  default: "",
  success: "text-success-foreground focus:text-success-foreground [&_svg]:!text-success-foreground",
  warning: "text-warning-foreground focus:text-warning-foreground [&_svg]:!text-warning-foreground",
  destructive: "",
};

/** Row actions for an employee as a compact "⋯" menu. */
export function EmployeeActionsMenu({
  title,
  actions,
  className,
}: {
  title: string;
  actions: EmployeeAction[];
  className?: string;
}) {
  if (actions.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className={cn("data-[state=open]:bg-muted", className)}
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal />
          <span className="sr-only">Vitendo vya {title}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuLabel className="truncate">{title}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {actions.map((a) => (
          <Fragment key={a.id}>
            {a.separated && <DropdownMenuSeparator />}
            <DropdownMenuItem
              disabled={a.disabled}
              variant={a.tone === "destructive" ? "destructive" : "default"}
              className={TONE[a.tone ?? "default"]}
              onSelect={() => a.onSelect()}
            >
              <a.icon />
              {a.label}
            </DropdownMenuItem>
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
