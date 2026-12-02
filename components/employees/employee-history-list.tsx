"use client";

import { ArrowRightLeft, Loader2, UserCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn, formatDate } from "@/lib/utils";
import {
  locationLabel,
  statusLabel,
  type EmployeeHistoryResponse,
} from "@/components/employees/employee-utils";

/** Status (inactive/rejoined) events and company/section transfers. */
export function EmployeeHistoryList({
  history,
  loading,
  compact = false,
}: {
  history?: EmployeeHistoryResponse;
  loading: boolean;
  /** Single column (for the narrow detail panel). */
  compact?: boolean;
}) {
  return (
    <>
    {loading ? (
      <div className="py-8 text-center text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" />
        Inapakia historia...
      </div>
    ) : (
      <div className={cn("grid gap-5", !compact && "md:grid-cols-2")}>
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold">Status</h3>
          </div>
          {(history?.status_events?.length ?? 0) === 0 ? (
            <p className="rounded-md border p-3 text-sm text-muted-foreground">
              Hakuna status history bado.
            </p>
          ) : (
            <div className="space-y-2">
              {history?.status_events.map((event) => (
                <div key={event.id} className="rounded-md border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <Badge
                      variant={
                        event.action === "deactivated"
                          ? "warning"
                          : event.action === "rejoined"
                            ? "success"
                            : "secondary"
                      }
                    >
                      {statusLabel(event.action)}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(event.changed_at)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm">{event.note ?? "Status changed"}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Na: {event.changed_by_name ?? "System"}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold">Transfers</h3>
          </div>
          {(history?.transfers?.length ?? 0) === 0 ? (
            <p className="rounded-md border p-3 text-sm text-muted-foreground">
              Hakuna transfer history bado.
            </p>
          ) : (
            <div className="space-y-2">
              {history?.transfers.map((transfer) => (
                <div key={transfer.id} className="rounded-md border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <Badge variant="info">Transfer</Badge>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(transfer.changed_at)}
                    </span>
                  </div>
                  <div className="mt-3 grid gap-2 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">Kutoka</p>
                      <p className="font-medium">
                        {locationLabel(transfer.from_company_name, transfer.from_section_name)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Kwenda</p>
                      <p className="font-medium">
                        {locationLabel(transfer.to_company_name, transfer.to_section_name)}
                      </p>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Na: {transfer.changed_by_name ?? "System"}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    )}
    </>
  );
}
