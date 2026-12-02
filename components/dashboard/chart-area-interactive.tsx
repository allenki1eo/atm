"use client";

import * as React from "react";
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts";

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface TrendDay {
  date: string;
  present: number;
  late: number;
  absent: number;
}

const chartConfig = {
  present: { label: "Walikuwepo", color: "var(--chart-1)" },
  late: { label: "Walichelewa", color: "var(--chart-2)" },
} satisfies ChartConfig;

const RANGES = [
  { id: 90, label: "Miezi 3" },
  { id: 30, label: "Siku 30" },
  { id: 7, label: "Siku 7" },
] as const;

const MONTHS = ["Jan", "Feb", "Mac", "Apr", "Mei", "Jun", "Jul", "Ago", "Sep", "Okt", "Nov", "Des"];

function shortDate(value: string) {
  const [, m, d] = value.split("-").map(Number);
  return `${d} ${MONTHS[(m ?? 1) - 1]}`;
}

export function ChartAreaInteractive({
  data,
  scopeLabel,
}: {
  data: TrendDay[];
  scopeLabel?: string;
}) {
  const [range, setRange] = React.useState<number>(30);
  const filtered = React.useMemo(() => data.slice(-range), [data, range]);
  const label = RANGES.find((r) => r.id === range)?.label ?? "";

  return (
    <Card className="@container/card">
      <CardHeader className="relative grid auto-rows-min grid-cols-1 items-start gap-1.5 space-y-0 p-5 sm:grid-cols-[1fr_auto]">
        <CardTitle className="text-base font-semibold">Mahudhurio</CardTitle>
        <CardDescription>
          Walikuwepo na walichelewa kwa {label.toLowerCase()} zilizopita
          {scopeLabel ? ` · ${scopeLabel}` : ""}
        </CardDescription>
        <CardAction className="col-start-1 row-span-1 row-start-3 justify-self-start sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:justify-self-end">
          <div className="inline-flex rounded-md border p-0.5" role="group" aria-label="Kipindi">
            {RANGES.map((r) => (
              <Button
                key={r.id}
                type="button"
                size="sm"
                variant={range === r.id ? "secondary" : "ghost"}
                aria-pressed={range === r.id}
                className={cn("h-7 rounded-sm px-2.5 text-xs", range !== r.id && "text-muted-foreground")}
                onClick={() => setRange(r.id)}
              >
                {r.label}
              </Button>
            ))}
          </div>
        </CardAction>
      </CardHeader>
      <CardContent className="px-2 pb-4 pt-0 sm:px-6">
        {filtered.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">Hakuna data ya mahudhurio bado</p>
        ) : (
          <ChartContainer config={chartConfig} className="aspect-auto h-[250px] w-full">
            <AreaChart data={filtered} margin={{ left: 0, right: 8 }}>
              <defs>
                <linearGradient id="fillPresent" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-present)" stopOpacity={0.6} />
                  <stop offset="95%" stopColor="var(--color-present)" stopOpacity={0.05} />
                </linearGradient>
                <linearGradient id="fillLate" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-late)" stopOpacity={0.5} />
                  <stop offset="95%" stopColor="var(--color-late)" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={32}
                tickFormatter={shortDate}
              />
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent labelFormatter={(v) => shortDate(String(v))} indicator="dot" />}
              />
              <Area dataKey="late" type="natural" fill="url(#fillLate)" stroke="var(--color-late)" stackId="a" />
              <Area dataKey="present" type="natural" fill="url(#fillPresent)" stroke="var(--color-present)" stackId="a" />
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
