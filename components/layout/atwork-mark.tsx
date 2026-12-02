import { cn } from "@/lib/utils";

/** AtWork mark: a check inside a rounded badge. Inherits currentColor. */
export function AtWorkMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("size-4", className)}
    >
      <path d="M4 12.5 9 17.5 20 6.5" />
    </svg>
  );
}
