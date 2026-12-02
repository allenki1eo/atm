"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CalendarDays, Clock, Plus, Trash2, Loader2, Search, Users } from "lucide-react";
import {
  Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { toast } from "@/hooks/use-toast";
import { formatCurrency, formatDate } from "@/lib/utils";
import { OVERTIME_HOURS_PER_DAY, formatDays, overtimeDaysFromHours } from "@/lib/overtime";

const MONTHS = [
  "Januari","Februari","Machi","Aprili","Mei","Juni",
  "Julai","Agosti","Septemba","Oktoba","Novemba","Desemba",
];

interface OvertimeEntry {
  id: string;
  employee_id: string;
  employee_name: string;
  employee_type: string;
  date: string;
  hours: number;
  amount: number;
  notes: string | null;
  overtime_rule: string;
  attendance_status: string | null;
}

interface Employee {
  id: string;
  name: string;
  type: "casual" | "fulltime";
  department: string | null;
  daily_rate: number;
  monthly_salary: number;
  overtime_rule: string;
}

// Shift presets for casuals (morning=4.5h, afternoon=4.5h, full=9h)
const CASUAL_SHIFTS = [
  { label: "Asubuhi hadi Mchana (nusu siku)", hours: 4.5 },
  { label: "Mchana hadi Usiku (nusu siku)", hours: 4.5 },
  { label: "Siku Nzima (mchana + usiku)", hours: 9 },
];

export default function OvertimePage() {
  const queryClient = useQueryClient();
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(String(now.getMonth() + 1));
  const [selectedYear] = useState(now.getFullYear());
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [detailEmployeeId, setDetailEmployeeId] = useState<string | null>(null);

  // Form state
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [shiftPreset, setShiftPreset] = useState("");
  const [hours, setHours] = useState("");
  const [notes, setNotes] = useState("");

  const { data: employees } = useQuery({
    queryKey: ["employees"],
    queryFn: async () => {
      const res = await fetch("/api/employees");
      if (!res.ok) throw new Error("Failed");
      return res.json() as Promise<Employee[]>;
    },
  });

  const { data: entries, isLoading } = useQuery({
    queryKey: ["overtime", selectedMonth, selectedYear],
    queryFn: async () => {
      const params = new URLSearchParams({ month: selectedMonth, year: String(selectedYear) });
      const res = await fetch(`/api/overtime?${params}`);
      if (!res.ok) throw new Error("Failed");
      return res.json() as Promise<OvertimeEntry[]>;
    },
  });

  const selectedEmployee = employees?.find((e) => e.id === selectedEmployeeId) ?? null;
  const isCasual = selectedEmployee?.type === "casual";

  // Preview amount
  const previewHours = isCasual
    ? (shiftPreset ? parseFloat(shiftPreset) : parseFloat(hours) || 0)
    : parseFloat(hours) || 0;
  const previewAmount = selectedEmployee
    ? isCasual
      ? Math.round((previewHours / OVERTIME_HOURS_PER_DAY) * selectedEmployee.daily_rate)
      : Math.round((selectedEmployee.monthly_salary / 28 / OVERTIME_HOURS_PER_DAY) * previewHours)
    : 0;
  const previewDays = overtimeDaysFromHours(previewHours);
  const existingSelectedHours = (entries ?? [])
    .filter((entry) => entry.employee_id === selectedEmployeeId && entry.date === date)
    .reduce((sum, entry) => sum + entry.hours, 0);

  const addMutation = useMutation({
    mutationFn: async () => {
      const h = previewHours;
      if (!selectedEmployeeId || !date || !h) throw new Error("Jaza sehemu zote");
      const res = await fetch("/api/overtime", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employee_id: selectedEmployeeId, date, hours: h, notes: notes || undefined }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "Hitilafu");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Overtime imewekwa" });
      queryClient.invalidateQueries({ queryKey: ["overtime"] });
      setDialogOpen(false);
      setSelectedEmployeeId("");
      setDate(new Date().toISOString().split("T")[0]);
      setShiftPreset("");
      setHours("");
      setNotes("");
    },
    onError: (e: Error) => toast({ title: "Hitilafu", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch("/api/overtime", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Hitilafu ya kufuta");
      }
    },
    onSuccess: () => {
      toast({ title: "Imefutwa" });
      queryClient.invalidateQueries({ queryKey: ["overtime"] });
    },
    onError: (e: Error) => toast({ title: "Hitilafu", description: e.message, variant: "destructive" }),
  });

  const filtered = (entries ?? []).filter((e) => {
    const matchesSearch =
      e.employee_name.toLowerCase().includes(search.toLowerCase()) ||
      (e.notes ?? "").toLowerCase().includes(search.toLowerCase());
    const hasConflict = !e.attendance_status || e.attendance_status === "absent";
    const matchesType =
      typeFilter === "all" ||
      e.employee_type === typeFilter ||
      (typeFilter === "conflicts" && hasConflict);
    return matchesSearch && matchesType;
  });

  const totalAmount = filtered.reduce((s, e) => s + e.amount, 0);
  const totalHours = filtered.reduce((s, e) => s + e.hours, 0);
  const totalDays = overtimeDaysFromHours(totalHours);
  const employeeCount = new Set(filtered.map((e) => e.employee_id)).size;
  const conflictCount = filtered.filter((e) => !e.attendance_status || e.attendance_status === "absent").length;

  // Count entries per employee to know which names get a detail link
  const employeeEntryCount = filtered.reduce<Record<string, number>>((acc, e) => {
    acc[e.employee_id] = (acc[e.employee_id] ?? 0) + 1;
    return acc;
  }, {});

  const detailEntries = detailEmployeeId
    ? filtered.filter((e) => e.employee_id === detailEmployeeId)
    : [];
  const detailEmployee = detailEntries[0] ?? null;
  const detailTotal = detailEntries.reduce((s, e) => s + e.amount, 0);
  const detailHours = detailEntries.reduce((s, e) => s + e.hours, 0);

  const formatHours = (value: number) =>
    Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, "");
  const formatShift = (value: number) =>
    value === 4.5 ? "4.5 (nusu siku)" : value === 9 ? "9 (siku nzima)" : `${formatHours(value)} saa`;
  const attendanceLabel = (status: string | null) => {
    if (!status) return { label: "Hakuna attendance", variant: "warning" as const };
    if (status === "absent") return { label: "Absent", variant: "destructive" as const };
    if (status === "half_day") return { label: "Nusu siku", variant: "info" as const };
    if (status === "late") return { label: "Late", variant: "warning" as const };
    return { label: "Present", variant: "success" as const };
  };


  const overtimeColumns: ColumnDef<OvertimeEntry, unknown>[] = [
    {
      accessorKey: "employee_name",
      meta: { label: "Mfanyakazi", className: "font-medium" },
      header: ({ column }) => <DataTableColumnHeader column={column} title="Mfanyakazi" />,
      cell: ({ row }) => {
        const entry = row.original;
        return employeeEntryCount[entry.employee_id] > 1 ? (
          <button
            className="text-info-foreground hover:underline text-left"
            onClick={() => setDetailEmployeeId(entry.employee_id)}
          >
            {entry.employee_name}
          </button>
        ) : (
          entry.employee_name
        );
      },
    },
    {
      accessorKey: "employee_type",
      meta: { label: "Aina" },
      header: ({ column }) => <DataTableColumnHeader column={column} title="Aina" />,
      cell: ({ row }) => (
        <Badge variant={row.original.employee_type === "casual" ? "secondary" : "outline"}>
          {row.original.employee_type === "casual" ? "Mkataba" : "Kudumu"}
        </Badge>
      ),
    },
    {
      accessorKey: "date",
      meta: { label: "Tarehe" },
      header: ({ column }) => <DataTableColumnHeader column={column} title="Tarehe" />,
      cell: ({ row }) => formatDate(row.original.date),
    },
    {
      accessorKey: "hours",
      meta: { label: "Saa", className: "text-center" },
      header: ({ column }) => <DataTableColumnHeader column={column} title="Saa" />,
      cell: ({ row }) => (
        <>
          {formatShift(row.original.hours)}
          {row.original.employee_type === "casual" && (
            <p className="text-[11px] text-muted-foreground">
              {formatDays(overtimeDaysFromHours(row.original.hours))} siku
            </p>
          )}
        </>
      ),
    },
    {
      id: "attendance",
      accessorFn: (entry) => entry.attendance_status ?? "",
      enableSorting: false,
      meta: { label: "Attendance", className: "hidden md:table-cell" },
      header: "Attendance",
      cell: ({ row }) => {
        const status = attendanceLabel(row.original.attendance_status);
        return <Badge variant={status.variant}>{status.label}</Badge>;
      },
    },
    {
      accessorKey: "amount",
      meta: { label: "Kiasi", className: "text-right" },
      header: ({ column }) => <DataTableColumnHeader column={column} title="Kiasi" align="right" />,
      cell: ({ row }) => (
        <span className="font-semibold text-info-foreground">{formatCurrency(row.original.amount)}</span>
      ),
    },
    {
      id: "notes",
      accessorFn: (entry) => entry.notes ?? "",
      enableSorting: false,
      meta: { label: "Maelezo", className: "hidden sm:table-cell text-muted-foreground text-sm" },
      header: "Maelezo",
      cell: ({ row }) => {
        const entry = row.original;
        return (
          <div className="space-y-1">
            {(!entry.attendance_status || entry.attendance_status === "absent") && (
              <p className="flex items-center gap-1 text-warning-foreground">
                <AlertTriangle className="h-3 w-3" />
                Angalia attendance
              </p>
            )}
            <p>{entry.notes ?? "—"}</p>
          </div>
        );
      },
    },
    {
      id: "actions",
      enableHiding: false,
      header: () => null,
      cell: ({ row }) => (
        <Button
          size="sm"
          variant="ghost"
          className="text-danger-foreground hover:text-danger-foreground"
          onClick={() => deleteMutation.mutate(row.original.id)}
          disabled={deleteMutation.isPending}
          aria-label="Futa"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-muted-foreground" />
            <h1 className="text-2xl font-bold">Overtime / Ziada ya Kazi</h1>
          </div>
          <p className="text-muted-foreground mt-1">
            Rekodi za kazi za ziada — {MONTHS[parseInt(selectedMonth) - 1]} {selectedYear}
          </p>
        </div>
        <Button onClick={() => setDialogOpen(true)} className="w-full sm:w-auto">
          <Plus className="h-4 w-4 mr-2" />
          Ongeza Overtime
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Tafuta mfanyakazi au maelezo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Aina zote</SelectItem>
            <SelectItem value="casual">Mkataba</SelectItem>
            <SelectItem value="fulltime">Kudumu</SelectItem>
            <SelectItem value="conflicts">Zenye tahadhari</SelectItem>
          </SelectContent>
        </Select>
        <Select value={selectedMonth} onValueChange={setSelectedMonth}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MONTHS.map((m, i) => (
              <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Rekodi</p>
            <p className="text-2xl font-bold">{filtered.length}</p>
            <p className="text-xs text-muted-foreground">{MONTHS[parseInt(selectedMonth) - 1]} {selectedYear}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Wafanyakazi</p>
            </div>
            <p className="text-2xl font-bold">{employeeCount}</p>
            <p className="text-xs text-muted-foreground">wenye overtime</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-muted-foreground" />
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Saa / Siku</p>
            </div>
            <p className="text-2xl font-bold">{formatHours(totalHours)}</p>
            <p className="text-xs text-muted-foreground">{formatDays(totalDays)} siku</p>
          </CardContent>
        </Card>
        <Card className={conflictCount > 0 ? "border-warning-foreground/35" : ""}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Malipo</p>
              {conflictCount > 0 && <Badge variant="warning">{conflictCount} tahadhari</Badge>}
            </div>
            <p className="text-xl font-bold text-info-foreground">{formatCurrency(totalAmount)}</p>
            <p className="text-xs text-muted-foreground">jumla ya overtime</p>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Hakuna rekodi za overtime {MONTHS[parseInt(selectedMonth) - 1]} {selectedYear}
          </CardContent>
        </Card>
      ) : (
        <DataTable
          columns={overtimeColumns}
          data={filtered}
          getRowId={(entry) => entry.id}
          hideToolbar
        />
      )}

      {/* Employee Detail Dialog */}
      <Dialog open={!!detailEmployeeId} onOpenChange={(open) => { if (!open) setDetailEmployeeId(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Overtime — {detailEmployee?.employee_name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-2">
            {detailEntries.map((entry) => (
              <div key={entry.id} className="flex items-start justify-between rounded-lg border p-3 gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{formatDate(entry.date)}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {formatShift(entry.hours)}
                    {entry.notes ? ` — ${entry.notes}` : ""}
                  </p>
                  {(!entry.attendance_status || entry.attendance_status === "absent") && (
                    <Badge variant={attendanceLabel(entry.attendance_status).variant} className="mt-1">
                      {attendanceLabel(entry.attendance_status).label}
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-semibold text-info-foreground">{formatCurrency(entry.amount)}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-danger-foreground hover:text-danger-foreground h-7 w-7 p-0"
                    onClick={() => deleteMutation.mutate(entry.id)}
                    disabled={deleteMutation.isPending}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
            {detailEntries.length > 1 && (
              <div className="flex justify-between items-center border-t pt-2 font-semibold text-sm">
                <span>Jumla ({detailEntries.length} rekodi, {formatHours(detailHours)} saa)</span>
                <span className="text-info-foreground">{formatCurrency(detailTotal)}</span>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailEmployeeId(null)}>Funga</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Dialog */}
      <Sheet open={dialogOpen} onOpenChange={setDialogOpen}>
        <SheetContent side="right" className="w-full gap-0 overflow-y-auto px-4 pb-4 sm:max-w-md">
          <SheetHeader className="px-0">
            <SheetTitle>Ongeza Overtime</SheetTitle>
            <SheetDescription>
              Mfumo utakataa overtime kwenye kipindi kilichofungwa, absent day, au nje ya sheria ya mfanyakazi.
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-4 py-2">
            {/* Employee */}
            <div className="space-y-1">
              <Label>Mfanyakazi</Label>
              <Select value={selectedEmployeeId} onValueChange={(v) => { setSelectedEmployeeId(v); setShiftPreset(""); setHours(""); }}>
                <SelectTrigger>
                  <SelectValue placeholder="Chagua mfanyakazi..." />
                </SelectTrigger>
                <SelectContent>
                  {(employees ?? [])
                    .filter((e) => e.overtime_rule !== "none")
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.name} — {e.type === "casual" ? "Mkataba" : "Kudumu"}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {employees && employees.filter((e) => e.overtime_rule === "none").length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Wafanyakazi wasio na ruhusa ya overtime hawaorodheshwa. Badilisha kwenye ukurasa wa Wafanyakazi.
                </p>
              )}
              {selectedEmployee?.overtime_rule === "holidays_only" && (
                <p className="text-xs text-warning-foreground">
                  Mfanyakazi huyu anaruhusiwa overtime kwenye sikukuu tu.
                </p>
              )}
            </div>

            {/* Date */}
            <div className="space-y-1">
              <Label>Tarehe</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>

            {/* Casual shift selector OR fulltime hours input */}
            {selectedEmployee && (
              <div className="space-y-1">
                {isCasual ? (
                  <>
                    <Label>Kipindi cha Kazi</Label>
                    <Select value={shiftPreset} onValueChange={setShiftPreset}>
                      <SelectTrigger>
                        <SelectValue placeholder="Chagua kipindi..." />
                      </SelectTrigger>
                      <SelectContent>
                        {CASUAL_SHIFTS.map((s) => (
                          <SelectItem key={s.label} value={String(s.hours)}>
                            {s.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </>
                ) : (
                  <>
                    <Label>Idadi ya Saa</Label>
                    <Input
                      type="number"
                      min="0.5"
                      step="0.5"
                      placeholder="e.g. 4.5"
                      value={hours}
                      onChange={(e) => setHours(e.target.value)}
                    />
                  </>
                )}
                {existingSelectedHours > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Tayari kuna {formatHours(existingSelectedHours)} saa za overtime kwa tarehe hii.
                  </p>
                )}
              </div>
            )}

            {/* Notes */}
            <div className="space-y-1">
              <Label>Maelezo (hiari)</Label>
              <Input placeholder="e.g. Kazi ya dharura usiku" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>

            {/* Preview */}
            {previewAmount > 0 && (
              <div className="rounded-lg bg-muted p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    Malipo ya overtime ({formatHours(previewHours)} saa)
                  </span>
                  <span className="font-bold text-info-foreground">{formatCurrency(previewAmount)}</span>
                </div>
                {isCasual && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Hii ni sawa na {formatDays(previewDays)} siku ya mkataba.
                  </p>
                )}
              </div>
            )}
          </div>

          <SheetFooter className="px-0 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Ghairi</Button>
            <Button
              onClick={() => addMutation.mutate()}
              disabled={addMutation.isPending || !selectedEmployeeId || !date || previewAmount <= 0}
            >
              {addMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              Hifadhi
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
