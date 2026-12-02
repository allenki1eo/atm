"use client";

import * as React from "react";
import {
  type ColumnDef,
  type ColumnFiltersState,
  type FilterFn,
  type Row,
  type SortingState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DataTableFacetedFilter, type FacetOption } from "@/components/data-table/faceted-filter";
import { DataTableViewOptions } from "@/components/data-table/view-options";
import { DataTablePagination } from "@/components/data-table/pagination";

/** Filter for faceted columns: the cell value must be one of the picked values. */
export const inListFilter: FilterFn<unknown> = (row, columnId, value: string[]) =>
  !value?.length || value.includes(String(row.getValue(columnId) ?? ""));

/** Per-column header/cell classes (e.g. responsive hiding, alignment). */
export type DataTableColumnMeta = {
  label?: string;
  className?: string;
};

export interface DataTableFacet {
  columnId: string;
  title: string;
  options: FacetOption[];
}

interface DataTableProps<TData> {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  getRowId: (row: TData) => string;
  loading?: boolean;
  /** Column whose filter value the search box drives. */
  searchColumn?: string;
  searchPlaceholder?: string;
  facets?: DataTableFacet[];
  toolbarExtra?: React.ReactNode;
  emptyText?: React.ReactNode;
  pageSize?: number;
  initialSorting?: SortingState;
  initialVisibility?: VisibilityState;
  /** Hide the toolbar row entirely (filters live elsewhere on the page). */
  hideToolbar?: boolean;
  className?: string;
  rowClassName?: (row: Row<TData>) => string | undefined;
}

export function DataTable<TData>({
  columns,
  data,
  getRowId,
  loading,
  searchColumn,
  searchPlaceholder = "Tafuta...",
  facets = [],
  toolbarExtra,
  emptyText = "Hakuna rekodi",
  pageSize = 20,
  initialSorting = [],
  initialVisibility = {},
  hideToolbar,
  className,
  rowClassName,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = React.useState<SortingState>(initialSorting);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>(initialVisibility);
  const [pagination, setPagination] = React.useState({ pageIndex: 0, pageSize });

  // When the rows in scope change (other filters, month, refetch after delete),
  // go back to page 1 so we never sit on a page past the end.
  const scopeKey = React.useMemo(() => data.map(getRowId).join("|"), [data, getRowId]);
  const [prevScopeKey, setPrevScopeKey] = React.useState(scopeKey);
  if (scopeKey !== prevScopeKey) {
    setPrevScopeKey(scopeKey);
    setPagination((p) => (p.pageIndex === 0 ? p : { ...p, pageIndex: 0 }));
  }

  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnFilters, columnVisibility, pagination },
    getRowId,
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

  const searchCol = searchColumn ? table.getColumn(searchColumn) : undefined;
  const search = (searchCol?.getFilterValue() as string) ?? "";
  const isFiltered = columnFilters.length > 0;
  const pageRows = table.getRowModel().rows;
  const visibleCols = table.getVisibleLeafColumns().length;
  const total = table.getFilteredRowModel().rows.length;

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {!hideToolbar && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            {searchCol && (
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder={searchPlaceholder}
                  value={search}
                  onChange={(e) => searchCol.setFilterValue(e.target.value)}
                  className="h-8 pl-8"
                />
              </div>
            )}
            {facets.map((f) =>
              f.options.length > 1 ? (
                <DataTableFacetedFilter
                  key={f.columnId}
                  column={table.getColumn(f.columnId)}
                  title={f.title}
                  options={f.options}
                />
              ) : null
            )}
            {isFiltered && (
              <Button variant="ghost" size="sm" className="h-8" onClick={() => table.resetColumnFilters()}>
                Futa <X />
              </Button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {toolbarExtra}
            <DataTableViewOptions table={table} />
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id}>
                  {hg.headers.map((h) => (
                    <TableHead
                      key={h.id}
                      className={(h.column.columnDef.meta as DataTableColumnMeta | undefined)?.className}
                    >
                      {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={visibleCols}>
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : pageRows.length ? (
                pageRows.map((row) => (
                  <TableRow key={row.id} className={rowClassName?.(row)}>
                    {row.getVisibleCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        className={(cell.column.columnDef.meta as DataTableColumnMeta | undefined)?.className}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={visibleCols} className="h-24 text-center text-muted-foreground">
                    {emptyText}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {total > 10 || pagination.pageIndex > 0 ? (
        <DataTablePagination table={table} />
      ) : null}
    </div>
  );
}
