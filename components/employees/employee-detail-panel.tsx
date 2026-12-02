"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  CalendarDays,
  History,
  Pencil,
  Phone,
  UserCheck,
  UserRound,
  UserX,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AttendanceCalendar } from "@/components/attendance/attendance-calendar";
import { EmployeeHistoryList } from "@/components/employees/employee-history-list";
import { EmployeeActionsMenu, type EmployeeAction } from "@/components/employees/employee-actions";
import {
  locationLabel,
  type Employee,
  type EmployeeHistoryResponse,
} from "@/components/employees/employee-utils";
import { formatCurrency } from "@/lib/utils";

const OVERTIME_LABEL: Record<string, string> = {
  none: "Hakuna overtime",
  all_days: "Siku zote",
  holidays_only: "Likizo tu",
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

function Row({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

function YesNo({ on }: { on: boolean }) {
  return on ? (
    <Badge variant="success">Ndiyo</Badge>
  ) : (
    <span className="text-muted-foreground">Hapana</span>
  );
}

/** Empty state for the detail column before an employee is picked. */
export function EmployeeDetailEmpty() {
  return (
    <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted-foreground">
      <UserRound className="size-8 opacity-40" />
      <p className="font-medium text-foreground">Chagua mfanyakazi</p>
      <p>Bonyeza jina kwenye orodha kuona mahudhurio, mshahara na historia yake.</p>
    </div>
  );
}

interface EmployeeDetailPanelProps {
  employee: Employee;
  canManage: boolean;
  supervisorName: string;
  companyName?: string | null;
  sectionName?: string | null;
  actions: EmployeeAction[];
  onEdit?: () => void;
  onShowHistory?: () => void;
}

/**
 * Read-only detail for one employee (sidebar-15 style right column):
 * profile, this month's attendance calendar, pay setup and history.
 * Every change still goes through the existing dialogs/sheets.
 */
export function EmployeeDetailPanel({
  employee: emp,
  canManage,
  supervisorName,
  companyName,
  sectionName,
  actions,
  onEdit,
  onShowHistory,
}: EmployeeDetailPanelProps) {
  const { data: history, isLoading: historyLoading } = useQuery({
    queryKey: ["employee-history", emp.id],
    queryFn: async () => {
      const res = await fetch(`/api/employees/history?employee_id=${emp.id}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed");
      return json as EmployeeHistoryResponse;
    },
    enabled: canManage,
  });

  const inactive = emp.active === 0;

  return (
    <div className="flex flex-col">
      {/* Header */}
      <div className="flex items-start gap-3 p-4" data-detail-header>
        <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
          {initials(emp.name)}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold leading-tight">{emp.name}</h2>
          <p className="truncate text-xs text-muted-foreground">
            {emp.department || "Bila idara"} · {emp.type === "casual" ? "Mkataba" : "Kudumu"}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {inactive ? (
              <Badge variant="warning"><UserX /> Inactive</Badge>
            ) : (
              <Badge variant="success"><UserCheck /> Active</Badge>
            )}
          </div>
        </div>
        {canManage && <EmployeeActionsMenu title={emp.name} actions={actions} />}
      </div>

      {canManage && (
        <div className="flex gap-2 px-4 pb-4">
          {!inactive && onEdit && (
            <Button size="sm" variant="outline" className="flex-1" onClick={onEdit}>
              <Pencil /> Hariri
            </Button>
          )}
          {onShowHistory && (
            <Button size="sm" variant="outline" className="flex-1" onClick={onShowHistory}>
              <History /> Historia kamili
            </Button>
          )}
        </div>
      )}

      <Separator />

      <div className="space-y-0.5 px-4 py-3">
        <Row label={<><Phone className="mr-1 inline size-3.5" />Simu</>} value={<span className="font-mono text-xs">{emp.phone}</span>} />
        <Row label="Msimamizi" value={supervisorName} />
        <Row
          label="Kampuni / sehemu"
          value={
            <span className="inline-flex items-center gap-1">
              <Building2 className="size-3.5 text-muted-foreground" />
              {locationLabel(companyName, sectionName)}
            </span>
          }
        />
      </div>

      <Separator />

      <Tabs defaultValue="attendance" className="p-4">
        <TabsList className="w-full">
          <TabsTrigger value="attendance"><CalendarDays /> Mahudhurio</TabsTrigger>
          <TabsTrigger value="pay"><Wallet /> Mshahara</TabsTrigger>
          {canManage && <TabsTrigger value="history"><History /> Historia</TabsTrigger>}
        </TabsList>

        <TabsContent value="attendance" className="pt-2">
          <AttendanceCalendar employeeId={emp.id} />
        </TabsContent>

        <TabsContent value="pay" className="space-y-3 pt-2">
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">
              {emp.type === "casual" ? "Kiwango cha siku" : "Mshahara wa mwezi"}
            </p>
            <p className="text-2xl font-semibold tabular-nums">
              {emp.type === "casual"
                ? formatCurrency(emp.daily_rate)
                : formatCurrency(emp.monthly_salary)}
            </p>
            <p className="text-xs text-muted-foreground">
              Overtime: {OVERTIME_LABEL[emp.overtime_rule] ?? emp.overtime_rule}
            </p>
          </div>
          <div className="rounded-lg border px-3 py-1">
            <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Makato
            </p>
            <Row label="Food advance" value={emp.food_advance_amount ? formatCurrency(emp.food_advance_amount) : "—"} />
            <Row label="NSSF (10%)" value={<YesNo on={!!emp.deduct_nssf} />} />
            <Row label="COTWU" value={<YesNo on={!!emp.deduct_cotwu} />} />
            <Row label="Fadhila" value={<YesNo on={!!emp.deduct_fadhila} />} />
            <Row label="HESLB" value={emp.heslb_amount ? formatCurrency(emp.heslb_amount) : "—"} />
            <Row label="WCF" value={emp.wcf_amount ? formatCurrency(emp.wcf_amount) : "—"} />
          </div>
          <Button variant="link" size="sm" className="px-0" asChild>
            <Link href={emp.type === "casual" ? "/payroll/casual" : "/payroll/periods"}>
              Fungua mishahara →
            </Link>
          </Button>
        </TabsContent>

        {canManage && (
          <TabsContent value="history" className="pt-2">
            <EmployeeHistoryList history={history} loading={historyLoading} compact />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
