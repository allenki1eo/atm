"use client";

import { useState } from "react";
import { useAttendanceVisibility } from "@/hooks/use-attendance-visibility";
import { useSession } from "next-auth/react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import {
  Plus, Search, Users, Pencil, Trash2, Upload, XCircle, Loader2, KeyRound, ShieldCheck, ShieldOff, History, RotateCcw, UserCheck, UserX, ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import {
  employeeSchema,
  employeeToPayload,
  type Company,
  type Employee,
  type EmployeeForm,
  type EmployeeHistoryResponse,
  type Section,
  type SupervisorUser,
} from "@/components/employees/employee-utils";
import { EmployeeFormSheet } from "@/components/employees/employee-form-sheet";
import { EmployeeHistoryList } from "@/components/employees/employee-history-list";
import { ImportEmployeesDialog } from "@/components/employees/import-employees-dialog";
import { EmployeeActionsMenu, type EmployeeAction } from "@/components/employees/employee-actions";
import { EmployeeDetailEmpty, EmployeeDetailPanel } from "@/components/employees/employee-detail-panel";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn, formatCurrency } from "@/lib/utils";

export default function EmployeesPage() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);
  const [roleTarget, setRoleTarget] = useState<{ emp: Employee; action: "promote" | "demote" } | null>(null);
  const [newCredentials, setNewCredentials] = useState<{ name: string; phone: string; pin: string } | null>(null);
  const [resetTarget, setResetTarget] = useState<Employee | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [showResetPw, setShowResetPw] = useState(false);
  const [showInactive, setShowInactive] = useState(false);
  const [historyTarget, setHistoryTarget] = useState<Employee | null>(null);
  const [permDeleteTarget, setPermDeleteTarget] = useState<Employee | null>(null);
  const [permDeleteConfirm, setPermDeleteConfirm] = useState("");

  // Reset PIN state
  const [pinResetTarget, setPinResetTarget] = useState<Employee | null>(null);
  const [pinCurrentData, setPinCurrentData] = useState<{ pin: string | null } | null>(null);
  const [pinCurrentLoading, setPinCurrentLoading] = useState(false);
  const [pinResetResult, setPinResetResult] = useState<{ pin: string; smsSent: boolean } | null>(null);
  const [pinResetSendSms, setPinResetSendSms] = useState(true);
  const [pinResetLoading, setPinResetLoading] = useState(false);

  // CSV import state
  const [importOpen, setImportOpen] = useState(false);

  const role = (session?.user as { role?: string })?.role;
  const isAdmin = role === "admin";
  const canManage = role === "admin" || role === "hr";
  const { hidden } = useAttendanceVisibility();

  const { data: employees, isLoading } = useQuery({
    queryKey: ["employees", showInactive],
    queryFn: async () => {
      const qs = canManage && showInactive ? "?include_inactive=1" : "";
      const res = await fetch(`/api/employees${qs}`);
      if (!res.ok) throw new Error("Failed");
      return res.json() as Promise<Employee[]>;
    },
  });

  const { data: employeeHistory, isLoading: historyLoading } = useQuery({
    queryKey: ["employee-history", historyTarget?.id],
    queryFn: async () => {
      const res = await fetch(`/api/employees/history?employee_id=${historyTarget?.id}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed");
      return json as EmployeeHistoryResponse;
    },
    enabled: !!historyTarget && canManage,
  });

  const { data: allUsers } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const res = await fetch("/api/users");
      if (!res.ok) return [];
      return res.json() as Promise<SupervisorUser[]>;
    },
    enabled: canManage,
  });

  const supervisors = (allUsers ?? []).filter(
    (u) => u.role === "supervisor" || u.role === "admin" || u.role === "hr"
  );

  const { data: companies } = useQuery({
    queryKey: ["companies"],
    queryFn: async () => {
      const res = await fetch("/api/companies");
      if (!res.ok) return [];
      return res.json() as Promise<Company[]>;
    },
    enabled: canManage,
  });

  const { data: sections } = useQuery({
    queryKey: ["sections"],
    queryFn: async () => {
      const res = await fetch("/api/sections");
      if (!res.ok) return [];
      return res.json() as Promise<Section[]>;
    },
    enabled: canManage,
  });

  const form = useForm<EmployeeForm>({
    resolver: zodResolver(employeeSchema) as unknown as Resolver<EmployeeForm>,
    defaultValues: { type: "casual", overtime_rule: "none" },
  });
  const { reset } = form;

  const createMutation = useMutation({
    mutationFn: async (data: EmployeeForm) => {
      const res = await fetch("/api/employees", {
        method: editingEmployee ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingEmployee ? { ...data, id: editingEmployee.id } : data),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed");
      return json;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["employee-history"] });
      setDialogOpen(false);
      setEditingEmployee(null);
      reset();

      if (!editingEmployee && data.pin) {
        // Show credentials dialog for new employee
        setNewCredentials({ name: data.name, phone: data.phone, pin: data.pin });
        toast({
          title: "Mfanyakazi ameongezwa",
          description: data.smsSent
            ? "Akaunti imeundwa. SMS imetumwa kwa mfanyakazi."
            : "Akaunti imeundwa. SMS itumwe baadaye (hakuna muunganiko).",
        });
      } else {
        toast({ title: editingEmployee ? "Employee updated" : "Employee created" });
      }
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch("/api/employees", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["employee-history"] });
      setDeleteTarget(null);
      toast({ title: "Mfanyakazi amewekwa inactive", description: "Historia yake imehifadhiwa." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const rejoinMutation = useMutation({
    mutationFn: async (employee: Employee) => {
      const res = await fetch("/api/employees", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(employeeToPayload(employee, 1)),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Failed");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["employee-history"] });
      toast({ title: "Mfanyakazi amerejoin", description: "Amewekwa active tena." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const permDeleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/employees/${id}/permanent-delete`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Failed");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      setPermDeleteTarget(null);
      setPermDeleteConfirm("");
      toast({ title: "Mfanyakazi amefutwa kabisa", description: "Rekodi zote zimefutwa." });
    },
    onError: (err: Error) => {
      toast({ title: "Hitilafu", description: err.message, variant: "destructive" });
    },
  });

  const roleMutation = useMutation({
    mutationFn: async ({ employeeId, action }: { employeeId: string; action: "promote" | "demote" }) => {
      const res = await fetch(`/api/employees/${employeeId}/role`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Failed");
      return json;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setRoleTarget(null);
      toast({
        title: variables.action === "promote" ? "Amepandishwa cheo" : "Amerejeshwa",
        description:
          variables.action === "promote"
            ? "Mfanyakazi sasa ni supervisor."
            : "Wadhifa umerudishwa kuwa mfanyakazi.",
      });
    },
    onError: (err: Error) => {
      toast({ title: "Hitilafu", description: err.message, variant: "destructive" });
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async ({ employee_id, password }: { employee_id: string; password: string }) => {
      const res = await fetch("/api/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employee_id, password }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "Imeshindwa");
      }
      return res.json();
    },
    onSuccess: () => {
      setResetTarget(null);
      setResetPassword("");
      toast({ title: "Nywila imebadilishwa", description: "Nywila mpya imehifadhiwa." });
    },
    onError: (err: Error) => {
      toast({ title: "Hitilafu", description: err.message, variant: "destructive" });
    },
  });

  const roleByEmployeeId = new Map<string, string>();
  for (const u of allUsers ?? []) {
    if (u.employee_id) roleByEmployeeId.set(u.employee_id, u.role);
  }


  const openEdit = (emp: Employee) => {
    setEditingEmployee(emp);
    reset({
      name: emp.name,
      phone: emp.phone,
      type: emp.type,
      department: emp.department,
      supervisor_id: emp.supervisor_id ?? "",
      company_id: emp.company_id ?? "",
      section_id: emp.section_id ?? "",
      daily_rate: emp.daily_rate,
      monthly_salary: emp.monthly_salary,
      food_advance_amount: emp.food_advance_amount ?? 0,
      overtime_rule: emp.overtime_rule as "all_days" | "holidays_only" | "none",
      deduct_nssf: !!emp.deduct_nssf,
      deduct_cotwu: !!emp.deduct_cotwu,
      deduct_fadhila: !!emp.deduct_fadhila,
      heslb_amount: emp.heslb_amount ?? 0,
      wcf_amount: emp.wcf_amount ?? 0,
    });
    setDialogOpen(true);
  };

  const openCreate = () => {
    setEditingEmployee(null);
    reset({ type: "casual", overtime_rule: "none", food_advance_amount: 0 });
    setDialogOpen(true);
  };

  const visibleEmployees = (employees ?? []).filter(
    (e) =>
      !hidden.employees.includes(e.id) &&
      (!e.section_id || !hidden.sections.includes(e.section_id))
  );

  const filtered = visibleEmployees.filter(
    (e) =>
      e.name.toLowerCase().includes(search.toLowerCase()) ||
      e.department?.toLowerCase().includes(search.toLowerCase()) ||
      e.phone.includes(search)
  );
  const activeEmployees = visibleEmployees.filter((e) => e.active !== 0);
  const inactiveEmployees = visibleEmployees.filter((e) => e.active === 0);

  const onSubmit = (data: EmployeeForm) => {
    const payload = {
      ...data,
      supervisor_id: data.supervisor_id || undefined,
      company_id: data.company_id || undefined,
      section_id: data.section_id || undefined,
      daily_rate: data.type === "casual" ? Math.round(data.daily_rate ?? 0) : 0,
      monthly_salary: data.type === "fulltime" ? Math.round(data.monthly_salary ?? 0) : 0,
      food_advance_amount: Math.round(data.food_advance_amount ?? 0),
    };
    createMutation.mutate(payload);
  };

  const supervisorName = (id: string) =>
    supervisors.find((s) => s.id === id)?.name ?? "—";

  // ── split view selection ────────────────────────────────────────────────
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedEmployee = (employees ?? []).find((e) => e.id === selectedId) ?? null;
  const selectEmployee = (emp: Employee) => setSelectedId(emp.id);

  const openPinDialog = async (emp: Employee) => {
    setPinResetTarget(emp); setPinResetResult(null); setPinResetSendSms(true);
    setPinCurrentData(null); setPinCurrentLoading(true);
    try {
      const r = await fetch(`/api/employees/${emp.id}/reset-pin`);
      const d = await r.json() as { pin?: string | null };
      setPinCurrentData({ pin: d.pin ?? null });
    } catch { setPinCurrentData({ pin: null }); }
    finally { setPinCurrentLoading(false); }
  };

  /** Same actions (and permissions) as the old icon buttons, as one list. */
  const actionsFor = (emp: Employee): EmployeeAction[] => {
    const list: EmployeeAction[] = [
      { id: "history", label: "Historia", icon: History, onSelect: () => setHistoryTarget(emp) },
    ];
    if (emp.active === 0) {
      list.push({
        id: "rejoin", label: "Rejoin", icon: RotateCcw, tone: "success",
        disabled: rejoinMutation.isPending, onSelect: () => rejoinMutation.mutate(emp),
      });
      return list;
    }
    list.push({ id: "edit", label: "Hariri", icon: Pencil, onSelect: () => openEdit(emp) });
    if (isAdmin && roleByEmployeeId.get(emp.id) === "employee") {
      list.push({ id: "promote", label: "Pandisha kuwa supervisor", icon: ShieldCheck, tone: "success", onSelect: () => setRoleTarget({ emp, action: "promote" }) });
    }
    if (isAdmin && roleByEmployeeId.get(emp.id) === "supervisor") {
      list.push({ id: "demote", label: "Rudisha kuwa mfanyakazi", icon: ShieldOff, tone: "warning", onSelect: () => setRoleTarget({ emp, action: "demote" }) });
    }
    list.push({ id: "password", label: "Badilisha Nywila", icon: KeyRound, separated: true, onSelect: () => { setResetTarget(emp); setResetPassword(""); setShowResetPw(false); } });
    if (isAdmin) {
      list.push({ id: "pin", label: "Ona / Weka upya PIN", icon: KeyRound, onSelect: () => { void openPinDialog(emp); } });
    }
    list.push({ id: "deactivate", label: "Weka inactive", icon: Trash2, tone: "destructive", separated: true, onSelect: () => setDeleteTarget(emp) });
    if (isAdmin) {
      list.push({ id: "perm-delete", label: "Futa kabisa", icon: XCircle, tone: "destructive", onSelect: () => { setPermDeleteTarget(emp); setPermDeleteConfirm(""); } });
    }
    return list;
  };

  const detailPanel = (emp: Employee) => (
    <EmployeeDetailPanel
      employee={emp}
      canManage={canManage}
      supervisorName={emp.supervisor_id ? supervisorName(emp.supervisor_id) : "—"}
      companyName={companies?.find((c) => c.id === emp.company_id)?.name}
      sectionName={sections?.find((s) => s.id === emp.section_id)?.name}
      actions={canManage ? actionsFor(emp) : []}
      onEdit={() => openEdit(emp)}
      onShowHistory={canManage ? () => setHistoryTarget(emp) : undefined}
    />
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-muted-foreground" />
            <h1 className="text-2xl font-bold">Wafanyakazi</h1>
          </div>
          <p className="text-muted-foreground mt-1">Dhibiti wafanyakazi wako</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {isAdmin && (
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4 mr-2" />
              Ingiza CSV
            </Button>
          )}
          {canManage && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4 mr-2" />
              Ongeza Mfanyakazi
            </Button>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Tafuta wafanyakazi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        {canManage && (
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
              className="accent-primary"
            />
            <span>Onyesha inactive/rejoined</span>
          </label>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <Card><CardContent className="p-3">
          <p className="text-xl font-bold">{visibleEmployees.length}</p>
          <p className="text-xs text-muted-foreground">Jumla</p>
        </CardContent></Card>
        <Card><CardContent className="p-3">
          <p className="text-xl font-bold text-success-foreground">{activeEmployees.length}</p>
          <p className="text-xs text-muted-foreground">Active</p>
        </CardContent></Card>
        <Link href="/former-employees" className="block">
          <Card className="hover:border-warning-foreground/45 transition-colors cursor-pointer">
            <CardContent className="p-3">
              <p className="text-xl font-bold text-warning-foreground">{inactiveEmployees.length}</p>
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                Inactive <ExternalLink className="h-3 w-3" />
              </p>
            </CardContent>
          </Card>
        </Link>
        <Card><CardContent className="p-3">
          <p className="text-xl font-bold text-info-foreground">
            {visibleEmployees.filter((e) => e.type === "casual").length}
          </p>
          <p className="text-xs text-muted-foreground">Mkataba</p>
        </CardContent></Card>
      </div>

      {/* Inactive employees callout */}
      {canManage && inactiveEmployees.length > 0 && (
        <div className="flex items-center justify-between rounded-lg border border-warning-foreground/25 bg-warning px-4 py-3">
          <div className="flex items-center gap-2 text-sm text-warning-foreground ">
            <UserX className="h-4 w-4 shrink-0" />
            <span>
              <strong>{inactiveEmployees.length}</strong>{" "}
              {inactiveEmployees.length === 1 ? "mfanyakazi amewekwa" : "wafanyakazi wamewekwa"} inactive — wanapatikana katika sehemu ya Wafanyakazi wa Zamani.
            </span>
          </div>
          <Button variant="outline" size="sm" asChild className="shrink-0 border-warning-foreground/35 text-warning-foreground hover:bg-warning ">
            <Link href="/former-employees">
              Wafanyakazi wa Zamani
              <ExternalLink className="h-3 w-3 ml-1" />
            </Link>
          </Button>
        </div>
      )}

      {/* Split view: list + detail panel (detail opens as a sheet below lg) */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(340px,400px)]">
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Jina</TableHead>
                <TableHead>Aina</TableHead>
                <TableHead className="hidden sm:table-cell">Idara</TableHead>
                <TableHead className="hidden 2xl:table-cell">Simu</TableHead>
                <TableHead className="hidden 2xl:table-cell">Msimamizi</TableHead>
                <TableHead className="hidden sm:table-cell lg:hidden xl:table-cell">Kiwango</TableHead>
                {canManage && <TableHead className="w-10"></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    Inapakia...
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    Hakuna wafanyakazi
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((emp) => (
                  <TableRow
                    key={emp.id}
                    data-state={selectedEmployee?.id === emp.id ? "selected" : undefined}
                    className={cn("cursor-pointer", emp.active === 0 && "bg-muted/30 opacity-75")}
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest("button,a,[role=menuitem]")) return;
                      selectEmployee(emp);
                    }}
                  >
                    <TableCell>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium leading-tight">{emp.name}</p>
                          {emp.active === 0 ? (
                            <Badge variant="outline" className="text-xs text-warning-foreground border-warning-foreground/35">
                              <UserX className="h-3 w-3 mr-1" />
                              Inactive
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-xs text-success-foreground border-success-foreground/35">
                              <UserCheck className="h-3 w-3 mr-1" />
                              Active
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground sm:hidden">
                          {emp.type === "casual"
                            ? `${formatCurrency(emp.daily_rate)}/siku`
                            : `${formatCurrency(emp.monthly_salary)}/mwezi`}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={emp.type === "casual" ? "info" : "success"} className="capitalize">
                        {emp.type === "casual" ? "Mkataba" : "Kudumu"}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-muted-foreground">
                      {emp.department ?? "—"}
                    </TableCell>
                    <TableCell className="hidden 2xl:table-cell text-muted-foreground text-xs">
                      {emp.phone}
                    </TableCell>
                    <TableCell className="hidden 2xl:table-cell text-muted-foreground text-xs">
                      {emp.supervisor_id ? supervisorName(emp.supervisor_id) : "—"}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell lg:hidden xl:table-cell text-sm">
                      {emp.type === "casual"
                        ? `${formatCurrency(emp.daily_rate)}/siku`
                        : `${formatCurrency(emp.monthly_salary)}/mwezi`}
                    </TableCell>
                    {canManage && (
                      <TableCell>
                        <EmployeeActionsMenu title={emp.name} actions={actionsFor(emp)} />
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          </div>
        </Card>

        {/* Detail column (lg+) */}
        <aside className="sticky top-[calc(var(--header-height)+1rem)] hidden max-h-[calc(100svh-var(--header-height)-2rem)] overflow-y-auto rounded-xl border bg-card shadow-sm lg:block">
          {selectedEmployee ? detailPanel(selectedEmployee) : <EmployeeDetailEmpty />}
        </aside>
      </div>

      {/* Detail as a sheet on smaller screens */}
      <Sheet open={!isDesktop && !!selectedEmployee} onOpenChange={(open) => { if (!open) setSelectedId(null); }}>
        <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 sm:max-w-md [&_[data-detail-header]]:pr-12">
          <SheetHeader className="sr-only">
            <SheetTitle>{selectedEmployee?.name ?? "Mfanyakazi"}</SheetTitle>
            <SheetDescription>Taarifa za mfanyakazi</SheetDescription>
          </SheetHeader>
          {selectedEmployee && detailPanel(selectedEmployee)}
        </SheetContent>
      </Sheet>

      {/* Create/Edit form */}
      <EmployeeFormSheet
        open={dialogOpen}
        onOpenChange={(open) => { setDialogOpen(open); if (!open) setEditingEmployee(null); }}
        editingEmployee={editingEmployee}
        form={form}
        onSubmit={onSubmit}
        isPending={createMutation.isPending}
        supervisors={supervisors}
        companies={companies}
        sections={sections}
      />

      {/* Delete confirmation dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Weka Mfanyakazi Inactive</DialogTitle>
            <DialogDescription>
              Una uhakika unataka kumweka <strong>{deleteTarget?.name}</strong> inactive? Historia ya mahudhurio, malipo, na status itahifadhiwa.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Ghairi</Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
            >
              {deleteMutation.isPending ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Inahifadhi...</>
              ) : "Ndio, Weka Inactive"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Permanent delete confirmation dialog */}
      <Dialog open={!!permDeleteTarget} onOpenChange={(open) => { if (!open) { setPermDeleteTarget(null); setPermDeleteConfirm(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-destructive">Futa Kabisa Mfanyakazi</DialogTitle>
            <DialogDescription>
              Hatua hii <strong>haiwezi kurudishwa</strong>. Rekodi zote za <strong>{permDeleteTarget?.name}</strong> zitafutwa kabisa — mahudhurio, malipo, likizo, na historia yote.
              <br /><br />
              Andika jina la mfanyakazi hapa chini ili uthibitishe:
              <br />
              <span className="font-mono text-foreground font-semibold">{permDeleteTarget?.name}</span>
            </DialogDescription>
          </DialogHeader>
          <Input
            placeholder="Andika jina hapa..."
            value={permDeleteConfirm}
            onChange={(e) => setPermDeleteConfirm(e.target.value)}
            className="mt-2"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => { setPermDeleteTarget(null); setPermDeleteConfirm(""); }}>Ghairi</Button>
            <Button
              variant="destructive"
              disabled={permDeleteConfirm !== permDeleteTarget?.name || permDeleteMutation.isPending}
              onClick={() => permDeleteTarget && permDeleteMutation.mutate(permDeleteTarget.id)}
            >
              {permDeleteMutation.isPending ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Inafuta...</>
              ) : "Futa Kabisa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset PIN dialog */}
      <Dialog
        open={!!pinResetTarget}
        onOpenChange={(open) => { if (!open) { setPinResetTarget(null); setPinResetResult(null); setPinCurrentData(null); } }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-violet-600" />
              PIN — {pinResetTarget?.name}
            </DialogTitle>
            <DialogDescription>
              {pinResetResult ? "PIN mpya imehifadhiwa." : "PIN ya sasa ya kuingia kwa mfanyakazi."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Current PIN section */}
            {!pinResetResult && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">PIN ya sasa</p>
                <div className="flex items-center justify-between rounded-xl border bg-muted/40 px-4 py-3 min-h-[52px]">
                  {pinCurrentLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  ) : pinCurrentData?.pin ? (
                    <>
                      <span className="font-mono text-2xl font-bold tracking-widest text-foreground">
                        {pinCurrentData.pin}
                      </span>
                      <Button variant="ghost" size="sm" onClick={() => {
                        navigator.clipboard.writeText(pinCurrentData!.pin!);
                        toast({ title: "PIN imenakiliwa" });
                      }}>Nakili</Button>
                    </>
                  ) : (
                    <span className="text-sm text-muted-foreground italic">Haijahifadhiwa — tengeneza mpya</span>
                  )}
                </div>
              </div>
            )}

            {/* New PIN result */}
            {pinResetResult && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">PIN mpya</p>
                <div className="flex items-center justify-between rounded-xl border bg-muted/40 px-4 py-3">
                  <span className="font-mono text-2xl font-bold tracking-widest text-foreground">
                    {pinResetResult.pin}
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => {
                    navigator.clipboard.writeText(pinResetResult!.pin);
                    toast({ title: "PIN imenakiliwa" });
                  }}>Nakili</Button>
                </div>
                {pinResetResult.smsSent ? (
                  <p className="text-xs text-success-foreground mt-2">SMS imetumwa kwa {pinResetTarget?.phone}</p>
                ) : (
                  <p className="text-xs text-muted-foreground mt-2">SMS haikutumwa — toa PIN hii kwa mkono.</p>
                )}
              </div>
            )}

            {/* Generate new PIN controls */}
            {!pinResetResult && (
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pinResetSendSms}
                  onChange={(e) => setPinResetSendSms(e.target.checked)}
                  className="h-4 w-4 rounded border accent-primary"
                />
                <span className="text-sm">Tuma SMS kwa {pinResetTarget?.phone}</span>
              </label>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => { setPinResetTarget(null); setPinResetResult(null); setPinCurrentData(null); }}>
                {pinResetResult ? "Funga" : "Ghairi"}
              </Button>
              {!pinResetResult && (
                <Button
                  disabled={pinResetLoading}
                  onClick={async () => {
                    if (!pinResetTarget) return;
                    setPinResetLoading(true);
                    try {
                      const res = await fetch(`/api/employees/${pinResetTarget.id}/reset-pin`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ sendSms: pinResetSendSms }),
                      });
                      const data = await res.json() as { pin?: string; smsSent?: boolean; error?: string };
                      if (!res.ok || !data.pin) {
                        toast({ title: "Hitilafu", description: data.error ?? "Imeshindwa", variant: "destructive" });
                      } else {
                        setPinResetResult({ pin: data.pin, smsSent: !!data.smsSent });
                      }
                    } finally {
                      setPinResetLoading(false);
                    }
                  }}
                >
                  {pinResetLoading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Inatengeneza...</> : "Tengeneza PIN Mpya"}
                </Button>
              )}
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Employee history dialog */}
      <Sheet open={!!historyTarget} onOpenChange={(open) => { if (!open) setHistoryTarget(null); }}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-2xl">
          <SheetHeader className="border-b">
            <SheetTitle className="flex items-center gap-2">
              <History className="h-5 w-5" />
              Historia ya {historyTarget?.name}
            </SheetTitle>
            <SheetDescription>
              Angalia inactive/rejoined events na transfer kati ya kampuni au sehemu.
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto p-4">

          <EmployeeHistoryList history={employeeHistory} loading={historyLoading} />
          </div>
        </SheetContent>
      </Sheet>

      {/* Promote/Demote confirmation dialog */}
      <Dialog open={!!roleTarget} onOpenChange={(open) => { if (!open) setRoleTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {roleTarget?.action === "promote" ? (
                <><ShieldCheck className="h-5 w-5 text-success-foreground" />Pandisha kuwa Supervisor</>
              ) : (
                <><ShieldOff className="h-5 w-5 text-warning-foreground" />Rudisha kuwa Mfanyakazi</>
              )}
            </DialogTitle>
            <DialogDescription>
              {roleTarget?.action === "promote" ? (
                <>
                  <strong>{roleTarget?.emp.name}</strong> atapata ufikiaji wa dashibodi ya supervisor pamoja na dashibodi yake ya mfanyakazi. Utaweza kumpangia wafanyakazi wa kusimamia.
                </>
              ) : (
                <>
                  <strong>{roleTarget?.emp.name}</strong> hatakuwa tena supervisor. Wafanyakazi aliokuwa akisimamia wataachwa bila supervisor (unaweza kuwapangia mwingine baadaye).
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRoleTarget(null)}>Ghairi</Button>
            <Button
              disabled={roleMutation.isPending}
              onClick={() =>
                roleTarget &&
                roleMutation.mutate({ employeeId: roleTarget.emp.id, action: roleTarget.action })
              }
              className={
                roleTarget?.action === "promote"
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                  : "bg-amber-600 hover:bg-amber-700 text-white"
              }
            >
              {roleMutation.isPending ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Inafanya...</>
              ) : roleTarget?.action === "promote" ? "Ndio, Pandisha" : "Ndio, Rudisha"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset password dialog */}
      <Dialog open={!!resetTarget} onOpenChange={(open) => { if (!open) { setResetTarget(null); setResetPassword(""); } }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-warning-foreground" />
              Badilisha Nywila
            </DialogTitle>
            <DialogDescription>
              Weka nywila mpya kwa <strong>{resetTarget?.name}</strong>.
              Mfanyakazi ataweza kutumia nywila hii kuingia.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label>Nywila / PIN mpya</Label>
            <div className="relative">
              <Input
                type={showResetPw ? "text" : "password"}
                placeholder="Herufi 4+ au nambari"
                value={resetPassword}
                onChange={(e) => setResetPassword(e.target.value)}
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0 top-0 h-full w-10"
                onClick={() => setShowResetPw(!showResetPw)}
              >
                {showResetPw ? "🙈" : "👁"}
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetTarget(null)}>Ghairi</Button>
            <Button
              disabled={resetPassword.length < 4 || resetPasswordMutation.isPending}
              onClick={() => resetTarget && resetPasswordMutation.mutate({ employee_id: resetTarget.id, password: resetPassword })}
            >
              {resetPasswordMutation.isPending
                ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Inahifadhi...</>
                : "Hifadhi Nywila"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New employee credentials dialog */}
      <Dialog open={!!newCredentials} onOpenChange={(open) => { if (!open) setNewCredentials(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-success-foreground" />
              Akaunti Imeundwa
            </DialogTitle>
            <DialogDescription>
              Hifadhi maelezo haya. PIN itaonekana mara moja tu hapa.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Jina</span>
              <span className="font-medium">{newCredentials?.name}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Simu (jina la mtumiaji)</span>
              <span className="font-medium font-mono">{newCredentials?.phone}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">PIN ya Siri</span>
              <span className="font-bold font-mono text-lg tracking-widest text-primary">
                {newCredentials?.pin}
              </span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            PIN pia imetumwa kwa SMS kwa nambari ya mfanyakazi (kama muunganiko ulipatikana).
          </p>
          <DialogFooter>
            <Button onClick={() => setNewCredentials(null)}>Imeeleweka</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ImportEmployeesDialog open={importOpen} onOpenChange={setImportOpen} />
    </div>
  );
}
