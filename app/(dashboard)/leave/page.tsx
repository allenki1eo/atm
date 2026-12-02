"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  CalendarDays, Plus, CheckCircle2, XCircle, Clock, Loader2,
  Printer, FileText, Scissors, AlertTriangle, Info,
} from "lucide-react";
import {
  Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import type { ColumnDef, FilterFn } from "@tanstack/react-table";
import { DataTable, inListFilter, type DataTableFacet } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { toast } from "@/hooks/use-toast";
import { formatDate } from "@/lib/utils";

interface LeaveRequest {
  id: string;
  employee_id: string;
  employee_name: string;
  start_date: string;
  end_date: string;
  days: number;
  leave_type: string | null;
  employee_phone: string | null;
  reason: string | null;
  status: "pending_supervisor" | "pending_hr" | "approved" | "denied" | "pending";
  submitted_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
}

interface LeaveBalance {
  employee_id: string;
  year: number;
  allowed_days: number;
  used_days: number;
}

interface LeaveData {
  requests: LeaveRequest[];
  balance: LeaveBalance | null;
}

interface BalanceRow {
  id: string;
  name: string;
  department: string | null;
  type: string;
  allowed_days: number;
  used_days: number;
  carryover_days: number;
}

const LEAVE_TYPES = [
  { value: "annual",           label: "Likizo ya Mwaka" },
  { value: "sick",             label: "Likizo ya Ugonjwa" },
  { value: "maternity",        label: "Likizo ya Uzazi" },
  { value: "wedding",          label: "Ruhusa ya Harusi" },
  { value: "unpaid",           label: "Likizo bila Malipo" },
  { value: "emergency",        label: "Dharura au Ruhusa Ingine" },
  { value: "manual_deduction", label: "Marekebisho ya Mkono" },
] as const;

const leaveRequestSchema = z.object({
  employee_id: z.string().min(1),
  start_date:  z.string().min(1, "Tarehe ya kuanza inahitajika"),
  end_date:    z.string().min(1, "Tarehe ya kuisha inahitajika"),
  leave_type:  z.string().min(1, "Chagua aina ya likizo"),
  employee_phone: z.string().optional(),
  reason:      z.string().optional(),
});
type LeaveRequestForm = z.infer<typeof leaveRequestSchema>;

const reviewSchema = z.object({
  review_note: z.string().optional(),
  _action: z.enum(["approved", "denied"]).optional(),
}).superRefine((val, ctx) => {
  if (val._action === "denied" && !val.review_note?.trim()) {
    ctx.addIssue({ code: "custom", path: ["review_note"], message: "Sababu ya kukataa inahitajika" });
  }
});
type ReviewForm = z.infer<typeof reviewSchema>;

const statusConfig = {
  pending:            { label: "Kwa Msimamizi", icon: Clock,        variant: "warning"     as const },
  pending_supervisor: { label: "Kwa Msimamizi", icon: Clock,        variant: "warning"     as const },
  pending_hr:         { label: "Kwa HR",        icon: Clock,        variant: "info"        as const },
  approved:           { label: "Imeidhinishwa", icon: CheckCircle2, variant: "success"     as const },
  denied:             { label: "Imekataliwa",   icon: XCircle,      variant: "destructive" as const },
};

function StatusBadge({ status }: { status: LeaveRequest["status"] }) {
  const cfg = statusConfig[status];
  return (
    <Badge variant={cfg.variant} className="flex items-center gap-1 w-fit">
      <cfg.icon className="h-3 w-3" />
      {cfg.label}
    </Badge>
  );
}

function calcDays(start: string, end: string): number {
  if (!start || !end) return 0;
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  if (isNaN(s) || isNaN(e) || e < s) return 0;
  return Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
}

export default function LeavePage() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();

  const role    = (session?.user as { role?: string })?.role ?? "employee";
  const userId  = session?.user?.id;
  const isEmployee  = role === "employee";
  const isHROrAdmin = role === "hr" || role === "admin";
  const canReview   = isHROrAdmin || role === "supervisor";

  const [activeTab, setActiveTab] = useState<"requests" | "balances" | "mine">("requests");
  const [requestDialogOpen, setRequestDialogOpen] = useState(false);
  const [reviewDialogOpen,  setReviewDialogOpen]  = useState(false);
  const [reviewTarget,  setReviewTarget]  = useState<LeaveRequest | null>(null);
  const [reviewAction,  setReviewAction]  = useState<"approved" | "denied">("approved");
  const [deductOpen,    setDeductOpen]    = useState(false);
  const [deductTarget,  setDeductTarget]  = useState<BalanceRow | null>(null);
  const [deductDays,    setDeductDays]    = useState("");
  const [deductReason,  setDeductReason]  = useState("");

  // ── Queries ────────────────────────────────────────────────────────────────

  const { data, isLoading } = useQuery({
    queryKey: ["leave"],
    queryFn: async () => {
      const res = await fetch("/api/leave");
      if (!res.ok) throw new Error("Failed");
      return res.json() as Promise<LeaveData>;
    },
    enabled: !!session,
  });

  const { data: balances, isLoading: balancesLoading } = useQuery({
    queryKey: ["leave-balances"],
    queryFn: async () => {
      const res = await fetch("/api/leave/balances");
      if (!res.ok) throw new Error("Failed");
      return res.json() as Promise<BalanceRow[]>;
    },
    enabled: isHROrAdmin,
  });

  const requests = (data?.requests ?? []).filter((r) => r.leave_type !== "manual_deduction");
  const balance  = data?.balance;

  // ── Forms ──────────────────────────────────────────────────────────────────

  const {
    register, handleSubmit, watch, reset,
    formState: { errors },
  } = useForm<LeaveRequestForm>({
    resolver: zodResolver(leaveRequestSchema),
    defaultValues: { employee_id: userId ?? "", leave_type: "" },
  });

  const watchedStart   = watch("start_date");
  const watchedEnd     = watch("end_date");
  const daysRequested  = calcDays(watchedStart ?? "", watchedEnd ?? "");
  const remaining      = balance ? balance.allowed_days - balance.used_days : 28;

  const {
    register: registerReview, handleSubmit: handleReviewSubmit,
    reset: resetReview, formState: { errors: reviewErrors },
  } = useForm<ReviewForm>({ resolver: zodResolver(reviewSchema) });

  // ── Mutations ──────────────────────────────────────────────────────────────

  const requestMutation = useMutation({
    mutationFn: async (data: LeaveRequestForm) => {
      const res = await fetch("/api/leave", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave"] });
      queryClient.invalidateQueries({ queryKey: ["leave-balances"] });
      setRequestDialogOpen(false);
      reset();
      toast({ title: "Ombi la likizo limetumwa" });
    },
    onError: (err: Error) => toast({ title: "Hitilafu", description: err.message, variant: "destructive" }),
  });

  const reviewMutation = useMutation({
    mutationFn: async ({ id, status, review_note }: { id: string; status: "approved" | "denied"; review_note?: string }) => {
      const res = await fetch(`/api/leave/${id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, review_note }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed");
      return json;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["leave"] });
      queryClient.invalidateQueries({ queryKey: ["leave-balances"] });
      setReviewDialogOpen(false);
      setReviewTarget(null);
      resetReview();
      toast({ title: vars.status === "approved" ? "Ombi limeidhinishwa" : "Ombi limekataliwa" });
    },
    onError: (err: Error) => toast({ title: "Hitilafu", description: err.message, variant: "destructive" }),
  });

  const deductMutation = useMutation({
    mutationFn: async () => {
      const days = parseInt(deductDays);
      if (!deductTarget || !days || days <= 0) throw new Error("Jaza sehemu zote");
      const res = await fetch("/api/leave/balances", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employee_id: deductTarget.id, days, reason: deductReason }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Hitilafu");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave-balances"] });
      queryClient.invalidateQueries({ queryKey: ["leave"] });
      setDeductOpen(false);
      setDeductTarget(null);
      setDeductDays("");
      setDeductReason("");
      toast({ title: "Siku zimekatwa kutoka bakaa" });
    },
    onError: (err: Error) => toast({ title: "Hitilafu", description: err.message, variant: "destructive" }),
  });

  // ── Helpers ────────────────────────────────────────────────────────────────

  const openReview = (req: LeaveRequest, action: "approved" | "denied") => {
    setReviewTarget(req); setReviewAction(action);
    resetReview({ review_note: "", _action: action });
    setReviewDialogOpen(true);
  };

  const openRequest = () => {
    reset({ employee_id: userId ?? "", start_date: "", end_date: "", leave_type: "", employee_phone: "", reason: "" });
    setRequestDialogOpen(true);
  };

  const leaveTypeLabel = (val: string | null) =>
    LEAVE_TYPES.find((t) => t.value === val)?.label ?? val ?? "—";

  const openDeduct = (row: BalanceRow) => {
    setDeductTarget(row);
    setDeductDays("");
    setDeductReason("");
    setDeductOpen(true);
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  const canReviewRow = (req: LeaveRequest) =>
    (role === "supervisor" && (req.status === "pending_supervisor" || req.status === "pending")) ||
    (isHROrAdmin && req.status === "pending_hr");

  const requestColumns = (showEmployee: boolean): ColumnDef<LeaveRequest, unknown>[] => [
    ...(showEmployee
      ? [{
          accessorKey: "employee_name",
          meta: { label: "Mfanyakazi", className: "font-medium" },
          header: ({ column }) => <DataTableColumnHeader column={column} title="Mfanyakazi" />,
        } satisfies ColumnDef<LeaveRequest, unknown>]
      : []),
    {
      id: "leave_type",
      accessorFn: (req) => req.leave_type ?? "",
      filterFn: inListFilter as FilterFn<LeaveRequest>,
      meta: { label: "Aina", className: "text-sm text-muted-foreground" },
      header: ({ column }) => <DataTableColumnHeader column={column} title="Aina" />,
      cell: ({ row }) => leaveTypeLabel(row.original.leave_type),
    },
    {
      accessorKey: "start_date",
      meta: { label: "Tarehe", className: "text-sm text-muted-foreground" },
      header: ({ column }) => <DataTableColumnHeader column={column} title="Tarehe" />,
      cell: ({ row }) => (
        <>{formatDate(row.original.start_date)} — {formatDate(row.original.end_date)}</>
      ),
    },
    {
      accessorKey: "days",
      meta: { label: "Siku" },
      header: ({ column }) => <DataTableColumnHeader column={column} title="Siku" />,
      cell: ({ row }) => <Badge variant="secondary">{row.original.days} siku</Badge>,
    },
    {
      id: "status",
      accessorFn: (req) => (req.status === "pending" ? "pending_supervisor" : req.status),
      filterFn: inListFilter as FilterFn<LeaveRequest>,
      meta: { label: "Hali" },
      header: ({ column }) => <DataTableColumnHeader column={column} title="Hali" />,
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    ...(canReview
      ? [{
          id: "actions",
          enableHiding: false,
          meta: { className: "w-32" },
          header: () => null,
          cell: ({ row }) => {
            const req = row.original;
            return (
              <div className="flex items-center gap-1">
                {canReviewRow(req) && (
                  <>
                    <Button size="sm" variant="ghost"
                      className="h-7 text-xs text-success-foreground hover:text-success-foreground hover:bg-success"
                      onClick={() => openReview(req, "approved")}>
                      <CheckCircle2 className="h-3 w-3 mr-1" />Idhinisha
                    </Button>
                    <Button size="sm" variant="ghost"
                      className="h-7 text-xs text-destructive hover:text-destructive"
                      onClick={() => openReview(req, "denied")}>
                      <XCircle className="h-3 w-3 mr-1" />Kataa
                    </Button>
                  </>
                )}
                {req.status === "approved" && (
                  <Button size="sm" variant="ghost" className="h-7 text-xs"
                    onClick={() => window.open(`/leave/print/${req.id}`, "_blank")}>
                    <Printer className="h-3 w-3 mr-1" />Chapisha
                  </Button>
                )}
              </div>
            );
          },
        } satisfies ColumnDef<LeaveRequest, unknown>]
      : []),
  ];

  const requestFacets = (rows: LeaveRequest[]): DataTableFacet[] => {
    const count = (fn: (r: LeaveRequest) => string) => {
      const m = new Map<string, number>();
      for (const r of rows) m.set(fn(r), (m.get(fn(r)) ?? 0) + 1);
      return m;
    };
    const statuses = count((r) => (r.status === "pending" ? "pending_supervisor" : r.status));
    const types = count((r) => r.leave_type ?? "");
    return [
      {
        columnId: "status",
        title: "Hali",
        options: Array.from(statuses.entries()).map(([value, n]) => ({
          value,
          label: statusConfig[value as LeaveRequest["status"]]?.label ?? value,
          count: n,
        })),
      },
      {
        columnId: "leave_type",
        title: "Aina",
        options: Array.from(types.entries()).map(([value, n]) => ({
          value,
          label: value ? leaveTypeLabel(value) : "—",
          count: n,
        })),
      },
    ];
  };

  const renderRequestsTable = (rows: LeaveRequest[], showEmployee = false, key = "requests") => (
    <DataTable
      key={key}
      columns={requestColumns(showEmployee)}
      data={rows}
      getRowId={(req) => req.id}
      loading={isLoading}
      searchColumn={showEmployee ? "employee_name" : undefined}
      searchPlaceholder="Tafuta mfanyakazi..."
      facets={requestFacets(rows)}
      emptyText="Hakuna maombi"
    />
  );

  const renderBalancesTable = () => {
    const rows = balances ?? [];
    return (
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mfanyakazi</TableHead>
                <TableHead className="hidden sm:table-cell">Idara</TableHead>
                <TableHead className="text-center">Ziliruhusiwa</TableHead>
                <TableHead className="text-center">Zilizotumika</TableHead>
                <TableHead className="text-center">Zilizobaki</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {balancesLoading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Inapakia...</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Hakuna wafanyakazi</TableCell></TableRow>
              ) : rows.map((row) => {
                const rem = row.allowed_days + row.carryover_days - row.used_days;
                const remColor = rem <= 0 ? "text-danger-foreground" : rem <= 7 ? "text-warning-foreground" : "text-success-foreground";
                return (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.name}</TableCell>
                    <TableCell className="hidden sm:table-cell text-muted-foreground text-sm">
                      {row.department ?? "—"}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="secondary">{row.allowed_days + row.carryover_days}</Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant={row.used_days > 0 ? "warning" : "secondary"}>{row.used_days}</Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className={`font-bold text-base ${remColor}`}>{rem}</span>
                    </TableCell>
                    <TableCell>
                      <Button size="sm" variant="ghost"
                        className="h-7 text-xs text-danger-foreground hover:text-danger-foreground hover:bg-danger"
                        onClick={() => openDeduct(row)}>
                        <Scissors className="h-3 w-3 mr-1" />Kata Siku
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Card>
    );
  };

  // ── Employee view ──────────────────────────────────────────────────────────

  if (isEmployee) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-muted-foreground" />
              <h1 className="text-2xl font-bold">Likizo Yangu</h1>
            </div>
            <p className="text-muted-foreground mt-1">Omba na fuatilia likizo yako</p>
          </div>
          <Button onClick={openRequest} className="w-full sm:w-auto">
            <Plus className="h-4 w-4 mr-2" />Omba Likizo
          </Button>
        </div>

        <Card className="border-info-foreground/25 bg-info/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <CalendarDays className="h-4 w-4" />Siku za Likizo Zilizobaki
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-2">
              <span className="text-4xl font-bold text-info-foreground">
                {balance ? balance.allowed_days - balance.used_days : 28}
              </span>
              <span className="text-xl text-muted-foreground mb-1">/ {balance?.allowed_days ?? 28}</span>
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              Siku {balance?.used_days ?? 0} zimetumika mwaka huu
            </p>
          </CardContent>
        </Card>

        <Card className="border-warning-foreground/25 bg-warning/60">
          <CardContent className="p-4 flex items-start gap-3">
            <Info className="h-5 w-5 text-warning-foreground shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-warning-foreground">
                How leave days are counted
              </p>
              <p className="text-xs text-warning-foreground">
                The system counts working days only. Weekends and registered
                public holidays are excluded after submission, so the final
                approved days can be lower than the calendar-day estimate.
                Requests may be rejected if your balance is too low or the
                dates are invalid.
              </p>
            </div>
          </CardContent>
        </Card>

        <div>
          <h2 className="text-base font-semibold mb-3 flex items-center gap-2">
            <FileText className="h-4 w-4" />Maombi Yangu
          </h2>
          {renderRequestsTable(requests, false)}
        </div>

        {renderRequestDialog()}
      </div>
    );
  }

  // ── HR / Admin / Supervisor view ───────────────────────────────────────────

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-muted-foreground" />
            <h1 className="text-2xl font-bold">Usimamizi wa Likizo</h1>
          </div>
          <p className="text-muted-foreground mt-1">Kagua maombi na bakaa za likizo za wafanyakazi</p>
        </div>
        <Button onClick={openRequest} className="w-full sm:w-auto">
          <Plus className="h-4 w-4 mr-2" />Omba Likizo Yangu
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2">
        <Card>
          <CardContent className="p-3">
            <p className="text-xl font-bold text-warning-foreground">
              {requests.filter((r) => r.status === "pending_supervisor" || r.status === "pending").length}
            </p>
            <p className="text-xs text-muted-foreground">Kwa Msimamizi</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <p className="text-xl font-bold text-info-foreground">{requests.filter((r) => r.status === "pending_hr").length}</p>
            <p className="text-xs text-muted-foreground">Kwa HR</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <p className="text-xl font-bold text-success-foreground">{requests.filter((r) => r.status === "approved").length}</p>
            <p className="text-xs text-muted-foreground">Imeidhinishwa</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b">
        {(["requests", "balances", "mine"] as const).map((tab) => (
          <button key={tab}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => setActiveTab(tab)}>
            {tab === "requests" ? "Maombi" : tab === "balances" ? "Bakaa za Siku" : "Likizo Zangu"}
          </button>
        ))}
      </div>

      {activeTab === "requests" && renderRequestsTable(requests, true)}
      {activeTab === "balances" && renderBalancesTable()}
      {activeTab === "mine" && renderRequestsTable(
        requests.filter((r) => r.reviewed_by === userId || r.employee_id === userId), false, "mine"
      )}

      {renderRequestDialog()}

      {/* Review dialog */}
      <Dialog open={reviewDialogOpen} onOpenChange={(o) => { setReviewDialogOpen(o); if (!o) { setReviewTarget(null); resetReview(); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {reviewAction === "approved"
                ? <CheckCircle2 className="h-5 w-5 text-success-foreground" />
                : <XCircle className="h-5 w-5 text-destructive" />}
              {reviewAction === "approved" ? "Idhinisha Ombi" : "Kataa Ombi"}
            </DialogTitle>
            <DialogDescription>
              Ombi la {reviewTarget?.employee_name} — {reviewTarget?.days} siku
              ({reviewTarget && formatDate(reviewTarget.start_date)} — {reviewTarget && formatDate(reviewTarget.end_date)})
            </DialogDescription>
          </DialogHeader>

          {reviewTarget && (
            <div className="rounded-lg border bg-muted/30 p-3 text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Mfanyakazi</span>
                <span className="font-medium">{reviewTarget.employee_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Siku</span>
                <span className="font-medium">{reviewTarget.days}</span>
              </div>
              {reviewTarget.reason && (
                <div className="pt-1 border-t">
                  <span className="text-muted-foreground text-xs">Sababu:</span>
                  <p className="text-xs mt-0.5">{reviewTarget.reason}</p>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleReviewSubmit((d) => {
            if (!reviewTarget) return;
            reviewMutation.mutate({ id: reviewTarget.id, status: reviewAction, review_note: d.review_note });
          })} className="space-y-4">
            <input type="hidden" {...registerReview("_action")} value={reviewAction} />
            <div className="space-y-2">
              <Label>
                {reviewAction === "denied"
                  ? <><span>Sababu ya Kukataa</span> <span className="text-destructive">*</span></>
                  : "Maelezo (hiari)"}
              </Label>
              <Textarea
                placeholder={reviewAction === "denied" ? "Eleza sababu ya kukataa..." : "Ongeza maelezo..."}
                {...registerReview("review_note")} rows={3}
              />
              {reviewErrors.review_note && <p className="text-xs text-destructive">{reviewErrors.review_note.message}</p>}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setReviewDialogOpen(false)}>Ghairi</Button>
              <Button type="submit" disabled={reviewMutation.isPending}
                variant={reviewAction === "denied" ? "destructive" : "default"}
                className={reviewAction === "approved" ? "bg-green-600 hover:bg-green-700" : ""}>
                {reviewMutation.isPending
                  ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Inashughulikia...</>
                  : reviewAction === "approved" ? "Idhinisha" : "Kataa"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Manual deduction dialog */}
      <Dialog open={deductOpen} onOpenChange={(o) => { setDeductOpen(o); if (!o) setDeductTarget(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Scissors className="h-5 w-5 text-danger-foreground" />
              Kata Siku za Likizo
            </DialogTitle>
            <DialogDescription>
              Ongeza makato ya mkono kwa siku ambazo hazikurekodiwa kwenye mfumo (likizo za karatasi).
            </DialogDescription>
          </DialogHeader>

          {deductTarget && (
            <div className="space-y-4 py-1">
              <div className="rounded-lg border bg-muted/30 p-3 text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Mfanyakazi</span>
                  <span className="font-semibold">{deductTarget.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Siku Zilizobaki</span>
                  <span className={`font-semibold ${
                    (deductTarget.allowed_days + deductTarget.carryover_days - deductTarget.used_days) <= 0
                      ? "text-danger-foreground" : "text-success-foreground"
                  }`}>
                    {deductTarget.allowed_days + deductTarget.carryover_days - deductTarget.used_days}
                  </span>
                </div>
              </div>

              {(deductTarget.allowed_days + deductTarget.carryover_days - deductTarget.used_days) <= 0 && (
                <div className="flex items-start gap-2 text-warning-foreground bg-warning border border-warning-foreground/25 rounded-lg p-3 text-xs">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>Mfanyakazi huyu hana siku za likizo zilizobaki. Makato yataweka bakaa kwenye hasi.</span>
                </div>
              )}

              <div className="space-y-1">
                <Label>Idadi ya Siku za Kukata <span className="text-destructive">*</span></Label>
                <Input type="number" min="1" step="1" placeholder="e.g. 5"
                  value={deductDays} onChange={(e) => setDeductDays(e.target.value)} />
              </div>

              <div className="space-y-1">
                <Label>Sababu <span className="text-destructive">*</span></Label>
                <Textarea placeholder="e.g. Likizo ya mwaka 2024 iliyochukuliwa kabla ya mfumo..."
                  value={deductReason} onChange={(e) => setDeductReason(e.target.value)} rows={2} />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDeductOpen(false)}>Ghairi</Button>
            <Button variant="destructive"
              disabled={deductMutation.isPending || !deductDays || parseInt(deductDays) <= 0 || !deductReason.trim()}
              onClick={() => deductMutation.mutate()}>
              {deductMutation.isPending
                ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Inashughulikia...</>
                : <><Scissors className="h-4 w-4 mr-2" />Kata Siku</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );

  function renderRequestDialog() {
    return (
      <Sheet open={requestDialogOpen} onOpenChange={(o) => { setRequestDialogOpen(o); if (!o) reset(); }}>
        <SheetContent side="right" className="w-full gap-0 overflow-y-auto px-4 pb-4 sm:max-w-md">
          <SheetHeader className="px-0">
            <SheetTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5" />Omba Likizo
            </SheetTitle>
            <SheetDescription>
              Jaza taarifa za ombi lako la likizo. Weekends and registered
              holidays are excluded by the server before the request is saved.
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleSubmit((d) => requestMutation.mutate({ ...d, employee_id: userId ?? "" }))} className="space-y-4">
            <div className="space-y-2">
              <Label>Aina ya Likizo <span className="text-destructive">*</span></Label>
              <div className="grid grid-cols-1 gap-1.5">
                {LEAVE_TYPES.filter((t) => t.value !== "manual_deduction").map((lt) => (
                  <label key={lt.value}
                    className="flex items-center gap-2 cursor-pointer rounded-md border px-3 py-2 text-sm hover:bg-muted/50 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                    <input type="radio" value={lt.value} {...register("leave_type")} className="accent-primary" />
                    {lt.label}
                  </label>
                ))}
              </div>
              {errors.leave_type && <p className="text-xs text-destructive">{errors.leave_type.message}</p>}
            </div>

            <div className="space-y-2">
              <Label>Nambari ya Simu</Label>
              <Input placeholder="+255712345678" {...register("employee_phone")} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Tarehe ya Kuanza</Label>
                <Input type="date" {...register("start_date")} />
                {errors.start_date && <p className="text-xs text-destructive">{errors.start_date.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Tarehe ya Kuisha</Label>
                <Input type="date" {...register("end_date")} />
                {errors.end_date && <p className="text-xs text-destructive">{errors.end_date.message}</p>}
              </div>
            </div>

            {daysRequested > 0 && (
              <div className="rounded-lg border bg-info/50 p-3 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Makadirio ya siku:</span>
                  <Badge variant="info">{daysRequested} siku</Badge>
                </div>
                <div className="flex justify-between items-center mt-1">
                  <span className="text-muted-foreground">Bakaa iliyobaki:</span>
                  <Badge variant={daysRequested > remaining ? "destructive" : "success"}>
                    {remaining - daysRequested} / {balance?.allowed_days ?? 28}
                  </Badge>
                </div>
                {daysRequested > remaining && (
                  <p className="text-xs text-destructive mt-1">
                    Siku zilizoomba zinazidi bakaa yako ({remaining} siku zilizobaki)
                  </p>
                )}
                <p className="text-xs text-muted-foreground mt-2">
                  This is a calendar-day estimate. The submitted request is
                  recalculated as working days only, excluding weekends and
                  registered holidays.
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label>Maelezo (hiari)</Label>
              <Textarea placeholder="Eleza sababu ya likizo yako..." {...register("reason")} rows={2} />
            </div>

            <SheetFooter className="px-0 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setRequestDialogOpen(false)}>Ghairi</Button>
              <Button type="submit" disabled={requestMutation.isPending || daysRequested > remaining}>
                {requestMutation.isPending
                  ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Inatuma...</>
                  : "Tuma Ombi"}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    );
  }
}
