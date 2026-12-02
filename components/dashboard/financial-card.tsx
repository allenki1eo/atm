"use client";

import { useQuery } from "@tanstack/react-query";
import { TrendingUp, TrendingDown, DollarSign, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";

interface FinancialCardProps {
  employeeId: string;
  onRequestAdvance?: () => void;
}

export function FinancialCard({ employeeId, onRequestAdvance }: FinancialCardProps) {
  const now = new Date();

  const { data, isLoading } = useQuery({
    queryKey: ["payroll", "current", employeeId, now.getFullYear(), now.getMonth() + 1],
    queryFn: async () => {
      const res = await fetch(
        `/api/payroll/current?employee_id=${employeeId}&year=${now.getFullYear()}&month=${now.getMonth() + 1}`
      );
      if (!res.ok) throw new Error("Failed to fetch payroll data");
      return res.json();
    },
    staleTime: 60000,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-32" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!data) return null;

  const { financial, attendance, employee, period } = data;
  const isPositive = financial.net_amount >= 0;
  const totalOvertime = financial.total_overtime ?? 0;
  const baseGross = financial.base_gross ?? financial.gross_amount - totalOvertime;
  const salaryAdvances = financial.salary_advances ?? Math.max(0, financial.total_advances - (financial.food_advance_amount ?? 0));
  const foodAdvanceAmount = financial.food_advance_amount ?? 0;
  const monthName = new Date(period.year, period.month - 1, 1).toLocaleString("default", {
    month: "long",
    year: "numeric",
  });

  return (
    <Card className={cn("border-l-4", isPositive ? "border-l-green-500" : "border-l-red-500")}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Financial Summary</CardTitle>
          <Badge variant={isPositive ? "success" : "destructive"}>
            {monthName}
          </Badge>
        </div>
        <CardDescription>Muhtasari wa mapato ya mwezi huu</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Net balance - hero number */}
        <div className={cn(
          "rounded-lg p-4 text-center",
          isPositive ? "bg-success" : "bg-danger"
        )}>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-1">
            Bakaa ya Wazi
          </p>
          <div className="flex items-center justify-center gap-2">
            {isPositive ? (
              <TrendingUp className="h-5 w-5 text-success-foreground" />
            ) : (
              <TrendingDown className="h-5 w-5 text-danger-foreground" />
            )}
            <p className={cn(
              "text-3xl font-bold",
              isPositive ? "text-success-foreground" : "text-danger-foreground"
            )}>
              {formatCurrency(Math.abs(financial.net_amount))}
            </p>
          </div>
          {!isPositive && (
            <p className="text-xs text-danger-foreground mt-1">Deni kwa kampuni</p>
          )}
        </div>

        {/* Breakdown */}
        <div className="space-y-2">
          <div className="flex justify-between items-center text-sm">
            <span className="text-muted-foreground">
              {employee.type === "casual"
                ? `Siku ${attendance.effective_days} × ${formatCurrency(financial.daily_rate)}/siku`
                : "Mshahara wa mwezi"}
            </span>
            <span className="font-medium text-success-foreground">
              <ArrowUpRight className="h-3 w-3 inline" />
              {formatCurrency(baseGross)}
            </span>
          </div>

          {employee.type === "casual" && totalOvertime > 0 && (
            <div className="flex justify-between items-center text-sm">
              <span className="text-muted-foreground">Overtime cash</span>
              <span className="font-medium text-success-foreground">
                <ArrowUpRight className="h-3 w-3 inline" />
                {formatCurrency(totalOvertime)}
              </span>
            </div>
          )}

          <div className="flex justify-between items-center text-sm">
            <span className="text-muted-foreground">Jumla kabla ya makato</span>
            <span className="font-medium text-success-foreground">
              {formatCurrency(financial.gross_amount)}
            </span>
          </div>

          {salaryAdvances > 0 && (
            <div className="flex justify-between items-center text-sm">
              <span className="text-muted-foreground">Salary advance</span>
              <span className="font-medium text-danger-foreground">
                <ArrowDownRight className="h-3 w-3 inline" />
                -{formatCurrency(salaryAdvances)}
              </span>
            </div>
          )}

          {foodAdvanceAmount > 0 && (
            <div className="flex justify-between items-center text-sm">
              <span className="text-muted-foreground">Food advance</span>
              <span className="font-medium text-danger-foreground">
                <ArrowDownRight className="h-3 w-3 inline" />
                -{formatCurrency(foodAdvanceAmount)}
              </span>
            </div>
          )}

          <div className="border-t pt-2 flex justify-between items-center text-sm font-semibold">
            <span>Malipo ya Wazi</span>
            <span className={isPositive ? "text-success-foreground" : "text-danger-foreground"}>
              {formatCurrency(financial.net_amount)}
            </span>
          </div>
        </div>

        {/* Attendance summary */}
        <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/30 p-3">
          <div className="text-center">
            <p className="text-lg font-bold text-success-foreground">{attendance.present}</p>
            <p className="text-xs text-muted-foreground">Alikuwepo</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-bold text-warning-foreground">{attendance.late}</p>
            <p className="text-xs text-muted-foreground">Alichelewa</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-bold text-danger-foreground">{attendance.absent}</p>
            <p className="text-xs text-muted-foreground">Hakuwepo</p>
          </div>
        </div>

        {employee.type !== "casual" && totalOvertime > 0 && (
          <div className="rounded-lg border border-info-foreground/25 bg-info/50 p-3 space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-info-foreground">
              Malipo ya Ziada (Overtime)
            </p>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Overtime cash — malipo tofauti</span>
              <span className="font-bold text-info-foreground">{formatCurrency(totalOvertime)}</span>
            </div>
            <p className="text-xs text-muted-foreground">Haiingizwi kwenye payslip</p>
          </div>
        )}

        {onRequestAdvance && (
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={onRequestAdvance}
          >
            <DollarSign className="h-4 w-4 mr-2" />
            Angalia Salary Advance
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
