"use client";

import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar, type ShellUser } from "@/components/layout/app-sidebar";
import { SiteHeader } from "@/components/layout/site-header";
import { OfflineBanner } from "@/components/layout/offline-banner";

interface DashboardShellProps {
  user: ShellUser;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export function DashboardShell({ user, defaultOpen = true, children }: DashboardShellProps) {
  return (
    <SidebarProvider
      defaultOpen={defaultOpen}
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 64)",
          "--header-height": "calc(var(--spacing) * 12)",
        } as React.CSSProperties
      }
    >
      <AppSidebar user={user} variant="inset" />
      <SidebarInset className="min-w-0">
        <SiteHeader role={user.role} />
        <OfflineBanner />
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="mx-auto w-full max-w-7xl p-4 lg:p-6">{children}</div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
