"use client";

import { Bar, BarChart, CartesianGrid, Cell, XAxis } from "recharts";

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatCurrency } from "@/lib/utils";

export interface PayrollMonthData {
  month: number;
  year: number;
  label: string;
  total: number;
  projected: boolean;
}

const chartConfig = {
  total: { label: "Mishahara ya vibarua", color: "var(--chart-1)" },
} satisfies ChartConfig;

export function PayrollChart({ data }: { data: PayrollMonthData[] }) {
  if (!data.length) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Hakuna data ya mishahara bado</p>;
  }

  return (
    <ChartContainer config={chartConfig} className="aspect-auto h-[220px] w-full">
      <BarChart data={data} margin={{ left: 0, right: 0, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} tickFormatter={(v: string) => v.split(" ")[0]} />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              hideIndicator
              formatter={(value, _name, item) => (
                <div className="flex w-full justify-between gap-4">
                  <span className="text-muted-foreground">
                    {(item.payload as PayrollMonthData).projected ? "Makadirio" : "Imelipwa"}
                  </span>
                  <span className="font-mono font-medium tabular-nums">{formatCurrency(Number(value))}</span>
                </div>
              )}
            />
          }
        />
        <Bar dataKey="total" radius={6} fill="var(--color-total)">
          {data.map((d) => (
            <Cell key={`${d.year}-${d.month}`} fillOpacity={d.projected ? 0.4 : 1} />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
