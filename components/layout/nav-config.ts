import {
  CalendarDays,
  CalendarRange,
  ClipboardEdit,
  ClipboardList,
  Calendar,
  Building2,
  Clock,
  DollarSign,
  HandCoins,
  LayoutDashboard,
  Megaphone,
  MessageSquareWarning,
  Palette,
  Palmtree,
  Settings,
  Shield,
  Upload,
  UserCircle,
  UserCog,
  Users,
  UserX,
  Wallet,
} from "lucide-react";

export type Role = "admin" | "hr" | "supervisor" | "employee";
export type BadgeKey = "announcements" | "complaints" | "corrections";

export interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
  roles: Role[];
  badgeKey?: BadgeKey;
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

const ALL: Role[] = ["supervisor", "hr", "admin", "employee"];
const STAFF: Role[] = ["supervisor", "hr", "admin"];
const HR: Role[] = ["hr", "admin"];

/** Single source of truth for the sidebar, breadcrumbs and the ⌘K menu. */
export const NAV_GROUPS: NavGroup[] = [
  {
    id: "main",
    label: "Menyu Kuu",
    items: [{ href: "/", label: "Dashibodi", icon: LayoutDashboard, roles: STAFF }],
  },
  {
    id: "attendance",
    label: "Mahudhurio",
    items: [
      { href: "/attendance/today", label: "Leo", icon: ClipboardList, roles: STAFF },
      { href: "/attendance/history", label: "Historia", icon: Calendar, roles: STAFF },
      { href: "/attendance/master-roll", label: "Master Roll", icon: Shield, roles: HR },
      { href: "/attendance/bulk", label: "Weka Wingi", icon: CalendarRange, roles: ["admin"] },
      { href: "/attendance/edit", label: "Hariri", icon: CalendarDays, roles: ["admin"] },
      { href: "/attendance/import", label: "Ingiza", icon: Upload, roles: ["admin"] },
      { href: "/attendance/corrections", label: "Marekebisho", icon: ClipboardEdit, roles: STAFF, badgeKey: "corrections" },
    ],
  },
  {
    id: "employees",
    label: "Wafanyakazi",
    items: [
      { href: "/employees", label: "Wafanyakazi", icon: Users, roles: HR },
      { href: "/former-employees", label: "Wafanyakazi wa Zamani", icon: UserX, roles: HR },
      { href: "/companies", label: "Makampuni na Sehemu", icon: Building2, roles: ["admin"] },
      { href: "/holidays", label: "Sikukuu", icon: CalendarDays, roles: HR },
      { href: "/users", label: "Watumiaji wa Mfumo", icon: UserCog, roles: ["admin"] },
    ],
  },
  {
    id: "payroll",
    label: "Mishahara",
    items: [
      { href: "/payroll/periods", label: "Vipindi vya Mshahara", icon: Wallet, roles: HR },
      { href: "/payroll/casual", label: "Mshahara wa Vibarua", icon: DollarSign, roles: HR },
      { href: "/overtime", label: "Saa za Ziada", icon: Clock, roles: ["hr", "admin", "supervisor"] },
      { href: "/advances", label: "Mikopo ya Mshahara", icon: HandCoins, roles: HR },
    ],
  },
  {
    id: "communication",
    label: "Mawasiliano",
    items: [
      { href: "/leave", label: "Likizo", icon: Palmtree, roles: ALL },
      { href: "/announcements", label: "Matangazo", icon: Megaphone, roles: ALL, badgeKey: "announcements" },
      { href: "/complaints", label: "Malalamiko", icon: MessageSquareWarning, roles: ["hr", "admin", "employee"], badgeKey: "complaints" },
    ],
  },
  {
    id: "account",
    label: "Akaunti",
    items: [
      { href: "/settings", label: "Mipangilio", icon: Settings, roles: ALL },
      { href: "/me", label: "Akaunti Yangu", icon: UserCircle, roles: ALL },
    ],
  },
];

/** Pages that are not in the sidebar but still need a breadcrumb title. */
const EXTRA_PAGES: { href: string; label: string; parent: string; icon: React.ElementType }[] = [
  { href: "/settings/appearance", label: "Muonekano", parent: "/settings", icon: Palette },
];

export const ROLE_LABEL: Record<string, string> = {
  admin: "Admin",
  hr: "HR",
  supervisor: "Msimamizi",
  employee: "Mfanyakazi",
};

export function navForRole(role: string): NavGroup[] {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.roles.includes(role as Role)),
  })).filter((group) => group.items.length > 0);
}

export function isActivePath(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/settings") return pathname === "/settings";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export interface Crumb {
  /** Omitted for group labels, which are not pages. */
  href?: string;
  label: string;
}

/** Breadcrumbs: group label, then the page (plus parent for nested pages). */
export function breadcrumbsFor(pathname: string): Crumb[] {
  const extra = EXTRA_PAGES.find((p) => p.href === pathname);
  if (extra) {
    return [...breadcrumbsFor(extra.parent), { href: extra.href, label: extra.label }];
  }
  let best: { group: NavGroup; item: NavItem } | null = null;
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      const matches =
        item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
      if (matches && (!best || item.href.length > best.item.href.length)) {
        best = { group, item };
      }
    }
  }
  if (!best) return [{ href: "/", label: "AtWork" }];
  if (best.group.id === "main") return [{ href: "/", label: best.item.label }];
  if (best.item.label === best.group.label) return [{ href: best.item.href, label: best.item.label }];
  return [{ label: best.group.label }, { href: best.item.href, label: best.item.label }];
}
