"use client";

import * as React from "react";
import Link from "next/link";
import {
  type ColumnDef,
  type ColumnFiltersState,
  type FilterFn,
  type SortingState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { CalendarDays, MoreHorizontal, PencilLine, Search, Users, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DataTableColumnHeader } from "@/components/data-table/column-header";
import { DataTableFacetedFilter, type FacetOption } from "@/components/data-table/faceted-filter";
import { DataTableViewOptions } from "@/components/data-table/view-options";
import { DataTablePagination } from "@/components/data-table/pagination";
import { addDays, formatDays } from "@/lib/overtime";

export interface HistoryRow {
  employee_id: string;
  employee_name: string;
  department: string;
  company_id: string | null;
  company_name: string | null;
  present: number;
  absent: number;
  late: number;
  half_day: number;
  total: number;
  overtime_hours: number;
  overtime_days: number;
  days_worked: number;
}

/** Employees with a blank department are grouped under their own bucket. */
export const NO_DEPARTMENT = "__none__";
export const NO_COMPANY = "__none__";
export const departmentKey = (d: string | null | undefined) => d?.trim() || NO_DEPARTMENT;
export const departmentLabel = (k: string) => (k === NO_DEPARTMENT ? "Bila Idara" : k);

type StatusFlag = "clean" | "late" | "absent" | "half" | "overtime" | "none";

const STATUS_OPTIONS: { value: StatusFlag; label: string }[] = [
  { value: "clean", label: "Safi (bila kukosa)" },
  { value: "late", label: "Alichelewa" },
  { value: "absent", label: "Alikosa siku" },
  { value: "half", label: "Nusu siku" },
  { value: "overtime", label: "Ana overtime" },
  { value: "none", label: "Hakuna rekodi" },
];

export function statusFlags(r: HistoryRow): StatusFlag[] {
  if (r.total === 0 && r.overtime_days === 0) return ["none"];
  const flags: StatusFlag[] = [];
  if (r.absent > 0) flags.push("absent");
  if (r.late > 0) flags.push("late");
  if (r.half_day > 0) flags.push("half");
  if (r.overtime_days > 0) flags.push("overtime");
  if (r.absent === 0 && r.late === 0 && r.total > 0) flags.push("clean");
  return flags;
}

function SummaryBadge({ row }: { row: HistoryRow }) {
  const flags = statusFlags(row);
  if (flags.includes("none"))
    return <Badge variant="outline" className="rounded-md border-transparent bg-pending text-pending-foreground">Hakuna rekodi</Badge>;
  if (flags.includes("absent"))
    return <Badge variant="outline" className="rounded-md border-transparent bg-danger text-danger-foreground">Alikosa {row.absent}</Badge>;
  if (flags.includes("late"))
    return <Badge variant="outline" className="rounded-md border-transparent bg-warning text-warning-foreground">Alichelewa {row.late}</Badge>;
  return <Badge variant="outline" className="rounded-md border-transparent bg-success text-success-foreground">Safi</Badge>;
}

function Count({ value, tone }: { value: number; tone: string }) {
  return (
    <span className={cn("tabular-nums", value > 0 ? tone : "text-muted-foreground/60")}>
      {formatDays(value)}
    </span>
  );
}

const inList: FilterFn<HistoryRow> = (row, columnId, value: string[]) =>
  !value?.length || value.includes(String(row.getValue(columnId)));

const anyFlag: FilterFn<HistoryRow> = (row, _columnId, value: string[]) =>
  !value?.length || statusFlags(row.original).some((f) => value.includes(f));

const nameSearch: FilterFn<HistoryRow> = (row, _columnId, value: string) => {
  const q = String(value ?? "").trim().toLowerCase();
  if (!q) return true;
  const r = row.original;
  return [r.employee_name, r.department, r.company_name]
    .filter(Boolean)
    .some((s) => String(s).toLowerCase().includes(q));
};

function RowActions({ row, onOpen }: { row: HistoryRow; onOpen: (r: HistoryRow) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="data-[state=open]:bg-muted"
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal />
          <span className="sr-only">Vitendo</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuLabel className="truncate">{row.employee_name}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => onOpen(row)}>
          <CalendarDays /> Ona kalenda
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/attendance/edit">
            <PencilLine /> Hariri mahudhurio
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/employees">
            <Users /> Wafanyakazi
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function buildColumns(onOpen: (r: HistoryRow) => void): ColumnDef<HistoryRow>[] {
  const num = (
    key: "present" | "late" | "absent" | "half_day" | "overtime_days" | "days_worked",
    title: string,
    tone: string,
    short = title
  ): ColumnDef<HistoryRow> => ({
    accessorKey: key,
    meta: { label: title },
    header: ({ column }) => <DataTableColumnHeader column={column} title={short} align="right" />,
    cell: ({ row }) => (
      <div className="text-right">
        <Count value={row.original[key]} tone={tone} />
      </div>
    ),
    footer: ({ table }) => (
      <div className="text-right tabular-nums">
        {formatDays(addDays(...table.getFilteredRowModel().rows.map((r) => r.original[key])))}
      </div>
    ),
  });

  return [
    {
      accessorKey: "employee_name",
      meta: { label: "Mfanyakazi" },
      enableHiding: false,
      filterFn: nameSearch,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Mfanyakazi" />,
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => onOpen(row.original)}
          className="block max-w-[220px] truncate text-left font-medium underline-offset-4 hover:text-primary hover:underline"
          title={row.original.employee_name}
        >
          {row.original.employee_name}
        </button>
      ),
      footer: () => <span className="font-medium">Jumla</span>,
    },
    {
      id: "department",
      accessorFn: (r) => departmentKey(r.department),
      meta: { label: "Idara" },
      filterFn: inList,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Idara" />,
      cell: ({ getValue }) => (
        <span className="text-muted-foreground">{departmentLabel(String(getValue()))}</span>
      ),
      sortingFn: (a, b) => {
        const x = a.getValue<string>("department");
        const y = b.getValue<string>("department");
        if (x === NO_DEPARTMENT) return 1;
        if (y === NO_DEPARTMENT) return -1;
        return x.localeCompare(y);
      },
    },
    {
      id: "company",
      accessorFn: (r) => r.company_id ?? NO_COMPANY,
      meta: { label: "Kampuni" },
      filterFn: inList,
      header: ({ column }) => <DataTableColumnHeader column={column} title="Kampuni" />,
      cell: ({ row }) => (
        <span className="block max-w-[180px] truncate text-muted-foreground" title={row.original.company_name ?? undefined}>
          {row.original.company_name ?? "—"}
        </span>
      ),
      sortingFn: (a, b) =>
        (a.original.company_name ?? "").localeCompare(b.original.company_name ?? ""),
    },
    {
      id: "status",
      accessorFn: (r) => statusFlags(r).join(","),
      meta: { label: "Hali" },
      filterFn: anyFlag,
      enableSorting: false,
      header: () => "Hali",
      cell: ({ row }) => <SummaryBadge row={row.original} />,
    },
    num("present", "Alikuwepo", "text-success-foreground", "Wapo"),
    num("late", "Alichelewa", "text-warning-foreground", "Chelewa"),
    num("absent", "Hakuwepo", "text-danger-foreground", "Kukosa"),
    num("half_day", "Nusu siku", "text-info-foreground", "Nusu"),
    num("overtime_days", "Overtime (siku)", "text-success-foreground", "OT"),
    num("days_worked", "Siku za kazi", "font-medium text-foreground", "Siku"),
    {
      id: "actions",
      enableHiding: false,
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <RowActions row={row.original} onOpen={onOpen} />
        </div>
      ),
    },
  ];
}

interface HistoryTableProps {
  rows: HistoryRow[];
  companies: { id: string; name: string }[];
  isLoading: boolean;
  onOpen: (row: HistoryRow) => void;
  /** Reports the filtered + sorted rows (all pages) so the page can step through them. */
  onOrderedRowsChange?: (rows: HistoryRow[]) => void;
  toolbarExtra?: React.ReactNode;
  caption?: React.ReactNode;
}

export function HistoryTable({
  rows,
  companies,
  isLoading,
  onOpen,
  onOrderedRowsChange,
  toolbarExtra,
  caption,
}: HistoryTableProps) {
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "department", desc: false },
    { id: "employee_name", desc: false },
  ]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({
    half_day: false,
  });
  const [pagination, setPagination] = React.useState({ pageIndex: 0, pageSize: 20 });

  // When the employee scope changes (month, Master Roll toggle, visibility),
  // go back to page 1 so we never sit on a page past the end of the data.
  const scopeKey = React.useMemo(() => rows.map((r) => r.employee_id).join("|"), [rows]);
  const [prevScopeKey, setPrevScopeKey] = React.useState(scopeKey);
  if (scopeKey !== prevScopeKey) {
    setPrevScopeKey(scopeKey);
    setPagination((p) => (p.pageIndex === 0 ? p : { ...p, pageIndex: 0 }));
  }

  const columns = React.useMemo(() => buildColumns(onOpen), [onOpen]);

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting, columnFilters, columnVisibility, pagination },
    getRowId: (r) => r.employee_id,
    onSortingChange: setSorting,
    onColumnFiltersChange: (u) => {
      setColumnFilters(u);
      setPagination((p) => ({ ...p, pageIndex: 0 }));
    },
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    autoResetPageIndex: false,
  });

  // Rows can stop matching the active filters after a refetch (e.g. a request
  // approved out of a status filter) without the row ids changing. Pull the
  // page back into range so we never show an empty page past the end.
  const pageCount = table.getPageCount();
  if (pagination.pageIndex > 0 && pagination.pageIndex >= pageCount) {
    setPagination((p) => ({ ...p, pageIndex: Math.max(0, pageCount - 1) }));
  }

  const orderedRows = table.getPrePaginationRowModel().rows;
  const orderKey = orderedRows.map((r) => r.id).join("|");
  const lastKey = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (lastKey.current === orderKey) return;
    lastKey.current = orderKey;
    onOrderedRowsChange?.(orderedRows.map((r) => r.original));
  }, [orderKey, orderedRows, onOrderedRowsChange]);

  // Facet options with counts over all rows in scope.
  const facet = React.useMemo(() => {
    const dept = new Map<string, number>();
    const comp = new Map<string, number>();
    const status = new Map<string, number>();
    for (const r of rows) {
      const d = departmentKey(r.department);
      dept.set(d, (dept.get(d) ?? 0) + 1);
      const c = r.company_id ?? NO_COMPANY;
      comp.set(c, (comp.get(c) ?? 0) + 1);
      for (const f of statusFlags(r)) status.set(f, (status.get(f) ?? 0) + 1);
    }
    const companyName = (id: string) =>
      id === NO_COMPANY
        ? "Bila kampuni"
        : companies.find((c) => c.id === id)?.name ??
          rows.find((r) => r.company_id === id)?.company_name ??
          id;
    const deptOptions: FacetOption[] = Array.from(dept.entries())
      .sort(([a], [b]) => (a === NO_DEPARTMENT ? 1 : b === NO_DEPARTMENT ? -1 : a.localeCompare(b)))
      .map(([value, count]) => ({ value, label: departmentLabel(value), count }));
    const compOptions: FacetOption[] = Array.from(comp.entries())
      .map(([value, count]) => ({ value, label: companyName(value), count }))
      .sort((a, b) => a.label.localeCompare(b.label));
    const statusOptions: FacetOption[] = STATUS_OPTIONS.map((o) => ({
      ...o,
      count: status.get(o.value) ?? 0,
    }));
    return { deptOptions, compOptions, statusOptions };
  }, [rows, companies]);

  const search = (table.getColumn("employee_name")?.getFilterValue() as string) ?? "";
  const isFiltered = columnFilters.length > 0;
  const pageRows = table.getRowModel().rows;
  const visibleCols = table.getVisibleLeafColumns().length;

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Tafuta jina, idara, kampuni..."
              value={search}
              onChange={(e) => table.getColumn("employee_name")?.setFilterValue(e.target.value)}
              className="h-8 pl-8"
            />
          </div>
          {facet.compOptions.length > 1 && (
            <DataTableFacetedFilter column={table.getColumn("company")} title="Kampuni" options={facet.compOptions} />
          )}
          <DataTableFacetedFilter column={table.getColumn("department")} title="Idara" options={facet.deptOptions} />
          <DataTableFacetedFilter column={table.getColumn("status")} title="Hali" options={facet.statusOptions} />
          {isFiltered && (
            <Button variant="ghost" size="sm" className="h-8" onClick={() => table.resetColumnFilters()}>
              Futa <X />
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {toolbarExtra}
          <DataTableViewOptions table={table} />
        </div>
      </div>

      {caption}

      {/* Desktop / tablet table */}
      <div className="hidden overflow-hidden rounded-lg border md:block">
        <Table>
          <TableHeader className="bg-muted/50">
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((h) => (
                  <TableHead key={h.id} className={cn(h.column.id === "actions" && "w-10")}>
                    {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={visibleCols}>
                    <Skeleton className="h-5 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : pageRows.length ? (
              pageRows.map((row) => (
                <TableRow
                  key={row.id}
                  className="cursor-pointer"
                  onClick={(e) => {
                    // Clicks on buttons/menus inside the row handle themselves.
                    if ((e.target as HTMLElement).closest("button,a,[role=menuitem]")) return;
                    onOpen(row.original);
                  }}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={visibleCols} className="h-24 text-center text-muted-foreground">
                  Hakuna wafanyakazi
                </TableCell>
              </TableRow>
            )}
          </TableBody>
          {!isLoading && pageRows.length > 0 && (
            <TableFooter>
              {table.getFooterGroups().map((fg) => (
                <TableRow key={fg.id}>
                  {fg.headers.map((h) => (
                    <TableCell key={h.id}>
                      {h.isPlaceholder ? null : flexRender(h.column.columnDef.footer, h.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableFooter>
          )}
        </Table>
      </div>

      {/* Mobile list */}
      <div className="flex flex-col gap-2 md:hidden">
        {isLoading ? (
          Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-lg" />)
        ) : pageRows.length ? (
          pageRows.map((row) => {
            const r = row.original;
            return (
              <div
                key={row.id}
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("button,a,[role=menuitem]")) return;
                  onOpen(r);
                }}
                onKeyDown={(e) => e.key === "Enter" && onOpen(r)}
                className="rounded-lg border bg-card p-3 text-left shadow-xs transition-colors hover:bg-muted/50"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{r.employee_name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {departmentLabel(departmentKey(r.department))}
                      {r.company_name && ` · ${r.company_name}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <SummaryBadge row={r} />
                    <RowActions row={r} onOpen={onOpen} />
                  </div>
                </div>
                <div className="mt-2 grid grid-cols-4 gap-1 text-center text-xs">
                  {[
                    ["Alikuwepo", r.present, "text-success-foreground"],
                    ["Chelewa", r.late, "text-warning-foreground"],
                    ["Hakuwepo", r.absent, "text-danger-foreground"],
                    ["Siku", r.days_worked, "font-semibold text-foreground"],
                  ].map(([label, value, tone]) => (
                    <div key={label as string} className="rounded-md bg-muted/50 px-1 py-1.5">
                      <div className="text-sm">
                        <Count value={value as number} tone={tone as string} />
                      </div>
                      <div className="text-[10px] text-muted-foreground">{label}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        ) : (
          <div className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
            Hakuna wafanyakazi
          </div>
        )}
      </div>

      <DataTablePagination table={table} />
    </div>
  );
}
