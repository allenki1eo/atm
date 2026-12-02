"use client";

import { useMemo } from "react";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useTodayAttendance } from "@/hooks/use-attendance";
import { useAttendanceVisibility } from "@/hooks/use-attendance-visibility";
import { cn } from "@/lib/utils";

export interface Sparklines {
  all: number[];
  present: number[];
  late: number[];
  absent: number[];
}

type Tone = "primary" | "present" | "late" | "absent";

const TONE_BADGE: Record<Tone, string> = {
  primary: "border-primary/30 text-primary",
  present: "border-transparent bg-present text-present-foreground",
  late: "border-transparent bg-late text-late-foreground",
  absent: "border-transparent bg-absent text-absent-foreground",
};

function delta(series?: number[]) {
  if (!series || series.length < 2) return null;
  return series[series.length - 1] - series[series.length - 2];
}

function DeltaBadge({ value, tone }: { value: number | null; tone: Tone }) {
  if (value === null) return null;
  const Icon = value > 0 ? TrendingUp : value < 0 ? TrendingDown : Minus;
  return (
    <Badge variant="outline" className={cn("gap-1 rounded-md px-1.5 font-medium", TONE_BADGE[tone])}>
      <Icon className="size-3" />
      {value > 0 ? `+${value}` : value}
    </Badge>
  );
}

/**
 * dashboard-01 style KPI cards. Counts come from today's attendance and
 * respect the same hidden sections/employees filter as before.
 */
export function SectionCards({ sparklines }: { sparklines?: Sparklines }) {
  const { data: records, isLoading } = useTodayAttendance();
  const { hidden } = useAttendanceVisibility();

  const counts = useMemo(() => {
    const visible = (records ?? [])
      .filter((r) => !hidden.sections.includes(r.section_id ?? ""))
      .filter((r) => !hidden.employees.includes(r.employee_id));
    const total = visible.length;
    const present = visible.filter((r) => r.status === "present").length;
    const late = visible.filter((r) => r.status === "late").length;
    const absent = visible.filter((r) => r.status === "absent").length;
    const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
    const unmarked = visible.filter((r) => !r.status).length;
    return { total, present, late, absent, rate, unmarked };
  }, [records, hidden]);

  const cards: {
    label: string;
    value: number;
    tone: Tone;
    delta: number | null;
    headline: string;
    detail: string;
  }[] = [
    {
      label: "Jumla ya wafanyakazi",
      value: counts.total,
      tone: "primary",
      delta: null,
      headline: counts.unmarked > 0 ? `${counts.unmarked} bado hawajawekewa alama` : "Wote wamewekewa alama",
      detail: "Wafanyakazi wanaoonekana leo",
    },
    {
      label: "Walikuwepo",
      value: counts.present,
      tone: "present",
      delta: delta(sparklines?.present),
      headline: `${counts.rate}% kiwango cha mahudhurio`,
      detail: "Ikilinganishwa na jana",
    },
    {
      label: "Walichelewa",
      value: counts.late,
      tone: "late",
      delta: delta(sparklines?.late),
      headline: counts.late > 0 ? "Wanahitaji ufuatiliaji" : "Hakuna aliyechelewa",
      detail: "Ikilinganishwa na jana",
    },
    {
      label: "Hawakuwepo",
      value: counts.absent,
      tone: "absent",
      delta: delta(sparklines?.absent),
      headline: counts.absent > 0 ? "Angalia sababu za kutokuwepo" : "Hakuna aliyekosekana",
      detail: "Ikilinganishwa na jana",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <Card
          key={card.label}
          className="@container/card bg-gradient-to-t from-primary/5 to-card shadow-xs dark:bg-card"
          data-slot="card"
        >
          <CardHeader className="relative grid auto-rows-min grid-cols-[1fr_auto] items-start gap-1.5 space-y-0 p-5 pb-3">
            <CardDescription>{card.label}</CardDescription>
            <CardTitle className="text-3xl font-semibold tabular-nums tracking-tight">
              {isLoading ? "—" : card.value}
            </CardTitle>
            <CardAction>
              <DeltaBadge value={card.delta} tone={card.tone} />
            </CardAction>
          </CardHeader>
          <CardFooter className="flex-col items-start gap-1 p-5 pt-0 text-sm">
            <div className="line-clamp-1 font-medium">{card.headline}</div>
            <div className="text-muted-foreground">{card.detail}</div>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}
