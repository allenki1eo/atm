"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { NavUser } from "@/components/layout/nav-user";
import { SidebarThemeSwitcher } from "@/components/theme/theme-switcher";
import { isActivePath, navForRole, ROLE_LABEL, type BadgeKey } from "@/components/layout/nav-config";
import { AtWorkMark } from "@/components/layout/atwork-mark";

export interface ShellUser {
  name?: string | null;
  email?: string | null;
  role: string;
}

function useNavBadges(role: string) {
  const { data: unreadAnnouncements } = useQuery({
    queryKey: ["sidebar", "announcements-unread"],
    queryFn: async () => {
      const res = await fetch("/api/announcements?unread=1");
      if (!res.ok) return [];
      return (await res.json()) as unknown[];
    },
    refetchInterval: 60_000,
  });

  const { data: openComplaints } = useQuery({
    queryKey: ["sidebar", "complaints-open"],
    queryFn: async () => {
      const res = await fetch("/api/complaints");
      if (!res.ok) return [];
      const rows = (await res.json()) as { status: string; response: string | null; responded_at?: string }[];
      const activeStatuses = ["received", "in_review", "awaiting_employee", "open"];
      if (role === "hr" || role === "admin") {
        return rows.filter((r) => activeStatuses.includes(r.status));
      }
      const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      return rows.filter((r) => {
        if (!["closed", "resolved"].includes(r.status) || !r.response || !r.responded_at) return false;
        return new Date(r.responded_at).getTime() > sevenDaysAgo;
      });
    },
    refetchInterval: 60_000,
    enabled: role === "hr" || role === "admin" || role === "employee",
  });

  const { data: pendingCorrections } = useQuery({
    queryKey: ["sidebar", "corrections-pending"],
    queryFn: async () => {
      const res = await fetch("/api/attendance-corrections?status=pending");
      if (!res.ok) return [];
      return (await res.json()) as unknown[];
    },
    refetchInterval: 60_000,
    enabled: role === "supervisor" || role === "hr" || role === "admin",
  });

  return (key?: BadgeKey) => {
    if (key === "announcements") return unreadAnnouncements?.length ?? 0;
    if (key === "complaints") return openComplaints?.length ?? 0;
    if (key === "corrections") return pendingCorrections?.length ?? 0;
    return 0;
  };
}

export function AppSidebar({
  user,
  ...props
}: { user: ShellUser } & React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();
  const badgeFor = useNavBadges(user.role);
  const groups = navForRole(user.role);
  const { isMobile, setOpenMobile } = useSidebar();
  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="AtWork">
              <Link href={user.role === "employee" ? "/me" : "/"} onClick={closeOnMobile}>
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  <AtWorkMark className="size-4" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">AtWork</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {ROLE_LABEL[user.role] ?? user.role}
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {groups.map((group) => (
          <SidebarGroup key={group.id}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarMenu>
              {group.items.map((item) => {
                const count = badgeFor(item.badgeKey);
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      tooltip={item.label}
                      isActive={isActivePath(pathname, item.href)}
                    >
                      <Link href={item.href} onClick={closeOnMobile}>
                        <item.icon />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                    {count > 0 ? (
                      <SidebarMenuBadge className="rounded-full bg-primary text-primary-foreground peer-data-[active=true]/menu-button:text-primary-foreground">
                        {count > 99 ? "99+" : count}
                      </SidebarMenuBadge>
                    ) : null}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarThemeSwitcher />
        <NavUser user={user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
