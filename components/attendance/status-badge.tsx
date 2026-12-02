import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * Attendance status colours are semantic and fixed: they never follow the
 * user's theme colour (see --present / --late / --absent / --leave tokens).
 */
export type AttendanceStatus = "present" | "late" | "absent" | "half_day" | "leave";

export const STATUS_LABEL: Record<AttendanceStatus, string> = {
  present: "Alikuwepo",
  late: "Alichelewa",
  absent: "Hakuwepo",
  half_day: "Nusu Siku",
  leave: "Likizo",
};

export const STATUS_TONE: Record<AttendanceStatus | "pending", string> = {
  present: "border-transparent bg-present text-present-foreground",
  late: "border-transparent bg-late text-late-foreground",
  absent: "border-transparent bg-absent text-absent-foreground",
  half_day: "border-transparent bg-half text-half-foreground",
  leave: "border-transparent bg-leave text-leave-foreground",
  pending: "border-transparent bg-pending text-pending-foreground",
};

export function StatusBadge({
  status,
  className,
}: {
  status: string | null | undefined;
  className?: string;
}) {
  const key = (status && status in STATUS_LABEL ? status : null) as AttendanceStatus | null;
  return (
    <Badge
      variant="outline"
      className={cn("rounded-md px-1.5 font-medium", STATUS_TONE[key ?? "pending"], className)}
    >
      {key ? STATUS_LABEL[key] : "Bado"}
    </Badge>
  );
}
