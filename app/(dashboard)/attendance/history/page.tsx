"use client";

import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AttendanceCalendar } from "@/components/attendance/attendance-calendar";
import { ArrowLeft, ChevronLeft, ChevronRight, Users } from "lucide-react";
import { useVisibleEmployees } from "@/hooks/use-attendance-visibility";
import { MasterRollFilter } from "@/components/attendance/master-roll-filter";
import {
  HistoryTable,
  departmentKey,
  departmentLabel,
  NO_DEPARTMENT,
  type HistoryRow,
} from "@/components/attendance/history-table";

interface Company { id: string; name: string; }
interface EmployeeSummary extends HistoryRow {
  section_id: string | null;
  deduct_nssf?: number | boolean;
  attendance_days: number;
}

const MONTHS = [
  "Januari","Februari","Machi","Aprili","Mei","Juni",
  "Julai","Agosti","Septemba","Oktoba","Novemba","Desemba",
];

export default function AttendanceHistoryPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [selectedEmployee, setSelectedEmployee] = useState<HistoryRow | null>(null);
  const [masterRollOnly, setMasterRollOnly] = useState(false);
  const [orderedRows, setOrderedRows] = useState<HistoryRow[]>([]);

  const { data: companies } = useQuery<Company[]>({
    queryKey: ["companies"],
    queryFn: async () => {
      const r = await fetch("/api/companies");
      return r.json();
    },
  });

  // Same endpoint and key as before for "Kampuni Zote"; company is now a
  // client-side faceted filter in the table toolbar.
  const { data: summaries, isLoading } = useQuery<EmployeeSummary[]>({
    queryKey: ["attendance-summary", "all", year, month],
    queryFn: async () => {
      const params = new URLSearchParams({ year: String(year), month: String(month) });
      const r = await fetch(`/api/attendance/summary?${params}`);
      return r.json();
    },
  });

  // summaries have employee_id not id — remap for the visibility hook
  const summariesAsEmployees = useMemo(
    () => (Array.isArray(summaries) ? summaries : []).map((s) => ({ ...s, id: s.employee_id })),
    [summaries]
  );
  const visibleSummaries = useVisibleEmployees(summariesAsEmployees);
  const scopedSummaries = useMemo(
    () =>
      masterRollOnly
        ? visibleSummaries.filter((e) => Boolean(e.deduct_nssf))
        : visibleSummaries,
    [visibleSummaries, masterRollOnly]
  );

  const years = useMemo(() => {
    const y = now.getFullYear();
    return [y - 1, y, y + 1];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openEmployee = useCallback((row: HistoryRow) => setSelectedEmployee(row), []);

  // Department groups for the employee switcher, in the table's current order.
  const departmentGroups = useMemo(() => {
    const map = new Map<string, HistoryRow[]>();
    for (const emp of orderedRows) {
      const key = departmentKey(emp.department);
      const group = map.get(key);
      if (group) group.push(emp);
      else map.set(key, [emp]);
    }
    return Array.from(map.entries()).sort(([a], [b]) => {
      if (a === NO_DEPARTMENT) return 1;
      if (b === NO_DEPARTMENT) return -1;
      return a.localeCompare(b);
    });
  }, [orderedRows]);

  const currentIndex = selectedEmployee
    ? orderedRows.findIndex((e) => e.employee_id === selectedEmployee.employee_id)
    : -1;
  const goToIndex = (index: number) => {
    const next = orderedRows[index];
    if (next) setSelectedEmployee(next);
  };

  return (
    <>
      {/* ── drill-down view ─────────────────────────────────────────────── */}
      {selectedEmployee && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setSelectedEmployee(null)}>
              <ArrowLeft /> Rudi
            </Button>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold">{selectedEmployee.employee_name}</h1>
              <p className="truncate text-sm text-muted-foreground">
                {selectedEmployee.department}
                {selectedEmployee.company_name && ` · ${selectedEmployee.company_name}`}
              </p>
            </div>
          </div>

          {/* Switch employee without going back to the list */}
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              className="shrink-0"
              aria-label="Mfanyakazi aliyetangulia"
              disabled={currentIndex <= 0}
              onClick={() => goToIndex(currentIndex - 1)}
            >
              <ChevronLeft />
            </Button>
            <Select
              value={currentIndex >= 0 ? selectedEmployee.employee_id : ""}
              onValueChange={(id) => {
                const next = orderedRows.find((e) => e.employee_id === id);
                if (next) setSelectedEmployee(next);
              }}
            >
              <SelectTrigger className="min-w-0 flex-1">
                <SelectValue placeholder={selectedEmployee.employee_name} />
              </SelectTrigger>
              <SelectContent>
                {departmentGroups.map(([dept, members]) => (
                  <SelectGroup key={dept}>
                    <SelectLabel>{departmentLabel(dept)}</SelectLabel>
                    {members.map((m) => (
                      <SelectItem key={m.employee_id} value={m.employee_id}>
                        {m.employee_name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="icon"
              className="shrink-0"
              aria-label="Mfanyakazi anayefuata"
              disabled={currentIndex < 0 || currentIndex >= orderedRows.length - 1}
              onClick={() => goToIndex(currentIndex + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
          {currentIndex >= 0 && orderedRows.length > 1 && (
            <p className="text-center text-xs text-muted-foreground">
              {currentIndex + 1} / {orderedRows.length}
            </p>
          )}

          <Card>
            <CardContent className="pt-4">
              <AttendanceCalendar employeeId={selectedEmployee.employee_id} />
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── list view (kept mounted so filters survive the drill-down) ───── */}
      <div className="space-y-6" hidden={!!selectedEmployee}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Historia ya Mahudhurio</h1>
            <p className="text-sm text-muted-foreground">
              Muhtasari wa mwezi kwa kila mfanyakazi. Bonyeza safu kuona kalenda yake.
            </p>
          </div>
          <div className="flex gap-2">
            <Select value={String(month)} onValueChange={(v) => { setMonth(Number(v)); setSelectedEmployee(null); }}>
              <SelectTrigger className="w-[140px]" aria-label="Mwezi"><SelectValue /></SelectTrigger>
              <SelectContent>
                {MONTHS.map((m, i) => <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={String(year)} onValueChange={(v) => { setYear(Number(v)); setSelectedEmployee(null); }}>
              <SelectTrigger className="w-[100px]" aria-label="Mwaka"><SelectValue /></SelectTrigger>
              <SelectContent>
                {years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        <HistoryTable
          rows={scopedSummaries}
          companies={companies ?? []}
          isLoading={isLoading}
          onOpen={openEmployee}
          onOrderedRowsChange={setOrderedRows}
          toolbarExtra={
            <MasterRollFilter
              onlyMasterRoll={masterRollOnly}
              onChange={(value) => {
                setMasterRollOnly(value);
                setSelectedEmployee(null);
              }}
            />
          }
          caption={
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Users className="size-4" />
              {isLoading
                ? "Inapakia..."
                : `${orderedRows.length} wafanyakazi — ${MONTHS[month - 1]} ${year}`}
            </p>
          }
        />
      </div>
    </>
  );
}
