import { redirect } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  ClipboardList,
  HandCoins,
  Palmtree,
  Users,
  Wallet,
  UserCircle,
  FileText,
} from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getTodayDate, formatCurrency } from "@/lib/utils";
import { SectionCards } from "@/components/dashboard/section-cards";
import { ChartAreaInteractive } from "@/components/dashboard/chart-area-interactive";
import { PayrollChart, type PayrollMonthData } from "@/components/dashboard/payroll-chart";
import { StatusBadge } from "@/components/attendance/status-badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type DayData = { date: string; present: number; late: number; absent: number };
type AttRow = { date: string; status: string; count: number };
type RecentAttRow = {
  id: string;
  employee_name: string;
  section_name: string | null;
  company_name: string | null;
  status: string;
  date: string;
  marked_at: string | null;
};

const TREND_DAYS = 90;

function buildTrend(rows: AttRow[], startDate: Date): DayData[] {
  const map = new Map<string, DayData>();
  for (let i = 0; i < TREND_DAYS; i++) {
    const d = new Date(startDate);
    d.setDate(startDate.getDate() + i);
    const key = d.toISOString().split("T")[0];
    map.set(key, { date: key, present: 0, late: 0, absent: 0 });
  }
  for (const row of rows) {
    const entry = map.get(row.date);
    if (entry) {
      if (row.status === "present") entry.present = row.count;
      else if (row.status === "late") entry.late = row.count;
      else if (row.status === "absent") entry.absent = row.count;
    }
  }
  return Array.from(map.values());
}

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const role = (session.user as { role: string }).role;
  const userId = session.user.id!;
  const employeeId =
    (session.user as { employeeId?: string | null }).employeeId ?? null;
  const today = getTodayDate();
  const now = new Date();

  // 90 days feeds the dashboard chart (3 months / 30 days / 7 days views);
  // the KPI cards compare the last two days of the same series.
  const trendStartDate = new Date(now);
  trendStartDate.setDate(now.getDate() - (TREND_DAYS - 1));
  const trendStart = trendStartDate.toISOString().split("T")[0];

  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const datePrefix = `${currentYear}-${String(currentMonth).padStart(2, "0")}`;
  const monthNames = [
    "Jan","Feb","Mac","Apr","Mei","Jun",
    "Jul","Ago","Sep","Okt","Nov","Des",
  ];

  const formattedDate = new Intl.DateTimeFormat("sw-TZ", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Dar_es_Salaam",
  }).format(now);

  // ── Today's attendance counts ──────────────────────────────────────────────
  let totalEmployees = 0;
  let presentToday = 0;
  let lateToday = 0;
  let absentToday = 0;

  // ── Charts ─────────────────────────────────────────────────────────────────
  let attendanceTrend: DayData[] = [];
  let payrollTrend: PayrollMonthData[] = [];

  // ── Pending action items ───────────────────────────────────────────────────
  let pendingCorrections = 0;
  let pendingLeaves = 0;
  let pendingAdvances = 0;

  // ── Recent attendance records (management view) ────────────────────────────
  let recentAttendance: RecentAttRow[] = [];

  // ── Employee personal stats (role=employee) ────────────────────────────────
  let myPresent = 0;
  let myLate = 0;
  let myAbsent = 0;
  let myEarnings = 0;
  let myDailyRate = 0;
  let myEmployeeType = "";
  let myAttendanceRate = 0;

  try {
    if (role === "supervisor") {
      // ── Supervisor: scoped to their team ────────────────────────────────
      const empResult = await db.execute({
        sql: "SELECT COUNT(*) as count FROM employees WHERE supervisor_id = ? AND active = 1",
        args: [userId],
      });
      totalEmployees = (empResult.rows[0] as unknown as { count: number }).count;

      const attResult = await db.execute({
        sql: `SELECT status, COUNT(*) as count
              FROM attendance a
              JOIN employees e ON e.id = a.employee_id
              WHERE e.supervisor_id = ? AND a.date = ? AND e.active = 1
              GROUP BY status`,
        args: [userId, today],
      });
      for (const row of attResult.rows as unknown as {
        status: string;
        count: number;
      }[]) {
        if (row.status === "present") presentToday = row.count;
        else if (row.status === "late") lateToday = row.count;
        else if (row.status === "absent") absentToday = row.count;
      }

      const trendResult = await db.execute({
        sql: `SELECT a.date, a.status, COUNT(*) as count
              FROM attendance a
              JOIN employees e ON e.id = a.employee_id
              WHERE e.supervisor_id = ? AND a.date >= ? AND a.date <= ? AND e.active = 1
              GROUP BY a.date, a.status
              ORDER BY a.date`,
        args: [userId, trendStart, today],
      });
      attendanceTrend = buildTrend(
        trendResult.rows as unknown as AttRow[],
        trendStartDate
      );

      const corrResult = await db.execute({
        sql: `SELECT COUNT(*) as count
              FROM attendance_corrections ac
              JOIN employees e ON e.id = ac.employee_id
              WHERE e.supervisor_id = ? AND ac.status = 'pending'`,
        args: [userId],
      });
      pendingCorrections = (
        corrResult.rows[0] as unknown as { count: number }
      ).count;

      const leaveResult = await db.execute({
        sql: `SELECT COUNT(*) as count
              FROM leave_requests lr
              JOIN employees e ON e.id = lr.employee_id
              WHERE lr.status IN ('pending_supervisor','pending')
                AND (
                  e.supervisor_id = ?
                  OR e.section_id IN (
                    SELECT section_id FROM supervisor_sections WHERE supervisor_id = ?
                  )
                )`,
        args: [userId, userId],
      });
      pendingLeaves = (
        leaveResult.rows[0] as unknown as { count: number }
      ).count;

      const recentResult = await db.execute({
        sql: `SELECT a.id, e.name as employee_name,
                     s.name as section_name, c.name as company_name,
                     a.status, a.date, a.marked_at
              FROM attendance a
              JOIN employees e ON e.id = a.employee_id
              LEFT JOIN sections s ON s.id = e.section_id
              LEFT JOIN companies c ON c.id = e.company_id
              WHERE a.date = ? AND e.supervisor_id = ?
              ORDER BY a.marked_at DESC
              LIMIT 10`,
        args: [today, userId],
      });
      recentAttendance = recentResult.rows as unknown as RecentAttRow[];
    } else if (role === "admin" || role === "hr") {
      // ── Admin / HR: company-wide ─────────────────────────────────────────
      const empResult = await db.execute(
        "SELECT COUNT(*) as count FROM employees WHERE active = 1"
      );
      totalEmployees = (empResult.rows[0] as unknown as { count: number }).count;

      const attResult = await db.execute({
        sql: `SELECT a.status, COUNT(*) as count
              FROM attendance a
              JOIN employees e ON e.id = a.employee_id
              WHERE a.date = ? AND e.active = 1
              GROUP BY a.status`,
        args: [today],
      });
      for (const row of attResult.rows as unknown as {
        status: string;
        count: number;
      }[]) {
        if (row.status === "present") presentToday = row.count;
        else if (row.status === "late") lateToday = row.count;
        else if (row.status === "absent") absentToday = row.count;
      }

      const trendResult = await db.execute({
        sql: `SELECT a.date, a.status, COUNT(*) as count
              FROM attendance a
              JOIN employees e ON e.id = a.employee_id
              WHERE a.date >= ? AND a.date <= ? AND e.active = 1
              GROUP BY a.date, a.status
              ORDER BY a.date`,
        args: [trendStart, today],
      });
      attendanceTrend = buildTrend(
        trendResult.rows as unknown as AttRow[],
        trendStartDate
      );

      const sixMonthsAgo = new Date(now);
      sixMonthsAgo.setMonth(now.getMonth() - 5);
      const pyResult = await db.execute({
        sql: `SELECT ps.month, ps.year, COALESCE(SUM(ps.gross_amount), 0) as total
              FROM payslips ps
              JOIN employees e ON e.id = ps.employee_id
              WHERE e.type = 'casual'
                AND (ps.year > ? OR (ps.year = ? AND ps.month >= ?))
              GROUP BY ps.year, ps.month
              ORDER BY ps.year, ps.month`,
        args: [
          sixMonthsAgo.getFullYear(),
          sixMonthsAgo.getFullYear(),
          sixMonthsAgo.getMonth() + 1,
        ],
      });

      const projResult = await db.execute({
        sql: `SELECT COALESCE(SUM(att.a_days * e.daily_rate), 0) as projected
              FROM (
                SELECT employee_id,
                  SUM(
                    CASE status
                      WHEN 'present' THEN 1
                      WHEN 'late'    THEN 1
                      WHEN 'half_day' THEN 0.5
                      ELSE 0
                    END
                  ) as a_days
                FROM attendance
                WHERE date LIKE ?
                GROUP BY employee_id
              ) att
              JOIN employees e ON e.id = att.employee_id
              WHERE e.type = 'casual' AND e.active = 1`,
        args: [`${datePrefix}%`],
      });
      const projected = Math.round(
        (projResult.rows[0] as unknown as { projected: number }).projected
      );

      const payrollMap = new Map<string, PayrollMonthData>();
      for (const row of pyResult.rows as unknown as {
        month: number;
        year: number;
        total: number;
      }[]) {
        payrollMap.set(`${row.year}-${row.month}`, {
          month: row.month,
          year: row.year,
          label: `${monthNames[row.month - 1]} ${row.year}`,
          total: Math.round(row.total),
          projected: false,
        });
      }
      if (!payrollMap.has(`${currentYear}-${currentMonth}`)) {
        payrollMap.set(`${currentYear}-${currentMonth}`, {
          month: currentMonth,
          year: currentYear,
          label: `${monthNames[currentMonth - 1]} ${currentYear}`,
          total: projected,
          projected: true,
        });
      }
      payrollTrend = Array.from(payrollMap.values()).sort((a, b) =>
        a.year !== b.year ? a.year - b.year : a.month - b.month
      );

      const [corrRes, leaveRes, advRes] = await Promise.all([
        db.execute(
          "SELECT COUNT(*) as count FROM attendance_corrections WHERE status = 'pending'"
        ),
        db.execute(
          "SELECT COUNT(*) as count FROM leave_requests WHERE status = 'pending_hr'"
        ),
        db.execute(
          "SELECT COUNT(*) as count FROM advance_requests WHERE status = 'pending'"
        ),
      ]);
      pendingCorrections = (
        corrRes.rows[0] as unknown as { count: number }
      ).count;
      pendingLeaves = (leaveRes.rows[0] as unknown as { count: number }).count;
      pendingAdvances = (advRes.rows[0] as unknown as { count: number }).count;

      const recentResult = await db.execute({
        sql: `SELECT a.id, e.name as employee_name,
                     s.name as section_name, c.name as company_name,
                     a.status, a.date, a.marked_at
              FROM attendance a
              JOIN employees e ON e.id = a.employee_id
              LEFT JOIN sections s ON s.id = e.section_id
              LEFT JOIN companies c ON c.id = e.company_id
              WHERE a.date = ?
              ORDER BY a.marked_at DESC
              LIMIT 10`,
        args: [today],
      });
      recentAttendance = recentResult.rows as unknown as RecentAttRow[];
    } else if (role === "employee" && employeeId) {
      // ── Employee: personal stats for this month ──────────────────────────
      const empRow = await db.execute({
        sql: `SELECT type, daily_rate, monthly_salary FROM employees WHERE id = ?`,
        args: [employeeId],
      });
      if (empRow.rows.length > 0) {
        const emp = empRow.rows[0] as unknown as {
          type: string;
          daily_rate: number;
          monthly_salary: number;
        };
        myEmployeeType = emp.type;
        myDailyRate = emp.daily_rate;

        const myAtt = await db.execute({
          sql: `SELECT status, COUNT(*) as count
                FROM attendance
                WHERE employee_id = ? AND date LIKE ?
                GROUP BY status`,
          args: [employeeId, `${datePrefix}%`],
        });
        for (const row of myAtt.rows as unknown as {
          status: string;
          count: number;
        }[]) {
          if (row.status === "present") myPresent = row.count;
          else if (row.status === "late") myLate = row.count;
          else if (row.status === "absent") myAbsent = row.count;
        }

        const workedDays = myPresent + myLate;
        const totalMarked = myPresent + myLate + myAbsent;
        myAttendanceRate =
          totalMarked > 0 ? Math.round((workedDays / totalMarked) * 100) : 0;

        myEarnings =
          emp.type === "casual"
            ? Math.round(workedDays * emp.daily_rate)
            : emp.monthly_salary;
      }
    }
  } catch {
    // DB may not be initialised yet on first boot
  }

  const unmarked = Math.max(
    0,
    totalEmployees - presentToday - lateToday - absentToday
  );
  const isManagement =
    role === "admin" || role === "hr" || role === "supervisor";

  const last7 = attendanceTrend.slice(-7);
  const sparklines = {
    all:     last7.map((d) => d.present + d.late + d.absent),
    present: last7.map((d) => d.present),
    late:    last7.map((d) => d.late),
    absent:  last7.map((d) => d.absent),
  };
  const isHrAdmin = role === "admin" || role === "hr";
  const firstName = session.user.name?.split(" ")[0] ?? "";

  const pendingItems = [
    pendingCorrections > 0 && {
      href: "/attendance/corrections",
      icon: AlertTriangle,
      count: pendingCorrections,
      title: "Marekebisho ya mahudhurio",
      detail: "Yanasubiri uamuzi",
    },
    pendingLeaves > 0 && {
      href: "/leave",
      icon: Palmtree,
      count: pendingLeaves,
      title: "Maombi ya likizo",
      detail: "Yanasubiri idhini",
    },
    pendingAdvances > 0 && role !== "supervisor" && {
      href: "/advances",
      icon: HandCoins,
      count: pendingAdvances,
      title: "Mikopo ya mshahara",
      detail: "Inasubiri idhini",
    },
  ].filter(Boolean) as {
    href: string;
    icon: React.ElementType;
    count: number;
    title: string;
    detail: string;
  }[];

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      {/* ── Page header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {firstName ? `Habari, ${firstName}` : "Habari"}
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground first-letter:uppercase">{formattedDate}</p>
        </div>
        {isManagement && (
          <Button asChild size="sm" className="self-start sm:self-auto">
            <Link href="/attendance/today">
              <ClipboardList />
              Weka mahudhurio ya leo
            </Link>
          </Button>
        )}
      </div>

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* MANAGEMENT VIEW (admin / hr / supervisor)                           */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {isManagement && (
        <>
          {/* KPI cards: counted client-side after applying visibility filters */}
          <SectionCards sparklines={sparklines} />

          {pendingItems.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {pendingItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/50"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <item.icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{item.title}</span>
                    <span className="block text-xs text-muted-foreground">{item.detail}</span>
                  </span>
                  <Badge className="rounded-md tabular-nums">{item.count}</Badge>
                </Link>
              ))}
            </div>
          )}

          <ChartAreaInteractive
            data={attendanceTrend}
            scopeLabel={role === "supervisor" ? "timu yako" : undefined}
          />

          <div className="grid gap-4 md:gap-6 lg:grid-cols-3">
            {/* Recent attendance */}
            <Card className="lg:col-span-2">
              <CardHeader className="grid grid-cols-[1fr_auto] items-start gap-1.5 space-y-0 p-5">
                <CardTitle className="text-base font-semibold">Mahudhurio ya leo</CardTitle>
                <CardDescription>
                  {recentAttendance.length > 0
                    ? `Rekodi ${recentAttendance.length} za karibuni`
                    : "Bado hakuna mahudhurio yaliyowekwa leo"}
                </CardDescription>
                <CardAction>
                  <Button asChild size="sm" variant="outline">
                    <Link href="/attendance/today">Ona zote</Link>
                  </Button>
                </CardAction>
              </CardHeader>
              <CardContent className="px-0 pb-2">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-muted/50">
                      <TableRow>
                        <TableHead className="pl-5">Mfanyakazi</TableHead>
                        <TableHead className="hidden md:table-cell">Sehemu</TableHead>
                        <TableHead>Hali</TableHead>
                        <TableHead className="hidden pr-5 text-right sm:table-cell">Saa</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recentAttendance.length > 0 ? (
                        recentAttendance.map((row) => (
                          <TableRow key={row.id}>
                            <TableCell className="pl-5 font-medium">{row.employee_name}</TableCell>
                            <TableCell className="hidden text-muted-foreground md:table-cell">
                              {row.section_name ?? row.company_name ?? "—"}
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={row.status} />
                            </TableCell>
                            <TableCell className="hidden pr-5 text-right tabular-nums text-muted-foreground sm:table-cell">
                              {row.marked_at
                                ? new Intl.DateTimeFormat("en-GB", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                    timeZone: "Africa/Dar_es_Salaam",
                                  }).format(new Date(row.marked_at))
                                : "—"}
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                            Hakuna mahudhurio yaliyowekwa leo.{" "}
                            <Link href="/attendance/today" className="text-primary underline-offset-4 hover:underline">
                              Weka sasa
                            </Link>
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>

            <div className="flex flex-col gap-4 md:gap-6">
              {isHrAdmin && (
                <Card>
                  <CardHeader className="p-5 pb-2">
                    <CardTitle className="text-base font-semibold">Mishahara ya vibarua</CardTitle>
                    <CardDescription>Miezi 6. Mwezi huu ni makadirio.</CardDescription>
                  </CardHeader>
                  <CardContent className="px-3 pb-4">
                    <PayrollChart data={payrollTrend} />
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader className="p-5 pb-3">
                  <CardTitle className="text-base font-semibold">Njia za haraka</CardTitle>
                  <CardDescription>
                    {unmarked > 0
                      ? `${unmarked} bado hawajawekewa alama leo`
                      : "Wote wamewekewa alama leo"}
                  </CardDescription>
                </CardHeader>
                <CardFooter className="flex flex-wrap gap-2 p-5 pt-0">
                  <Button asChild size="sm" variant="outline">
                    <Link href="/attendance/today">
                      <ClipboardList />
                      Leo
                    </Link>
                  </Button>
                  {isHrAdmin && (
                    <>
                      <Button asChild size="sm" variant="outline">
                        <Link href="/payroll/periods">
                          <Wallet />
                          Wa kudumu
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <Link href="/payroll/casual">
                          <Wallet />
                          Vibarua
                        </Link>
                      </Button>
                    </>
                  )}
                  <Button asChild size="sm" variant="outline">
                    <Link href="/me">
                      <UserCircle />
                      Akaunti yangu
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            </div>
          </div>
        </>
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* EMPLOYEE VIEW (employees are normally redirected to /me)            */}
      {/* ════════════════════════════════════════════════════════════════════ */}
      {role === "employee" && (
        <div className="flex flex-col gap-4">
          {employeeId ? (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { label: "Alikuwepo", value: myPresent, tone: "text-present-foreground" },
                  { label: "Alichelewa", value: myLate, tone: "text-late-foreground" },
                  { label: "Hakuwepo", value: myAbsent, tone: "text-absent-foreground" },
                ].map((s) => (
                  <Card key={s.label}>
                    <CardHeader className="p-5">
                      <CardDescription>{s.label}</CardDescription>
                      <CardTitle className={`text-3xl font-semibold tabular-nums ${s.tone}`}>{s.value}</CardTitle>
                      <p className="text-xs text-muted-foreground">siku mwezi huu</p>
                    </CardHeader>
                  </Card>
                ))}
                <Card>
                  <CardHeader className="p-5">
                    <CardDescription>{myEmployeeType === "casual" ? "Mapato" : "Mshahara"}</CardDescription>
                    <CardTitle className="text-2xl font-semibold tabular-nums">{formatCurrency(myEarnings)}</CardTitle>
                    <p className="text-xs text-muted-foreground">
                      {myEmployeeType === "casual"
                        ? `Siku ${myPresent + myLate} × ${formatCurrency(myDailyRate)}`
                        : "mshahara wa mwezi"}
                    </p>
                  </CardHeader>
                </Card>
              </div>

              {myPresent + myLate + myAbsent > 0 && (
                <Card>
                  <CardContent className="p-5">
                    <div className="mb-2 flex items-center justify-between">
                      <p className="text-sm font-medium">Kiwango cha mahudhurio mwezi huu</p>
                      <Badge variant="outline" className="rounded-md">{myAttendanceRate}%</Badge>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-muted">
                      <div className="h-2.5 rounded-full bg-primary transition-all" style={{ width: `${myAttendanceRate}%` }} />
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      Siku {myPresent + myLate} kati ya {myPresent + myLate + myAbsent} zilizowekewa alama
                    </p>
                  </CardContent>
                </Card>
              )}

              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  { icon: Calendar, title: "Kalenda ya mahudhurio", detail: "Angalia mwezi na omba marekebisho", cta: "Fungua kalenda" },
                  { icon: FileText, title: "Hati za mshahara", detail: "Pakua hati zako za mshahara", cta: "Ona hati" },
                  { icon: HandCoins, title: "Mkopo wa mshahara", detail: "Omba au fuatilia mkopo", cta: "Omba mkopo" },
                ].map((q) => (
                  <Card key={q.title}>
                    <CardHeader className="p-5 pb-2">
                      <CardTitle className="flex items-center gap-2 text-base font-semibold">
                        <q.icon className="size-4" />
                        {q.title}
                      </CardTitle>
                      <CardDescription>{q.detail}</CardDescription>
                    </CardHeader>
                    <CardFooter className="p-5 pt-2">
                      <Button asChild size="sm" variant="outline">
                        <Link href="/me">{q.cta}</Link>
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            </>
          ) : (
            <Card>
              <CardContent className="p-8 text-center text-muted-foreground">
                <Users className="mx-auto mb-3 h-10 w-10 opacity-30" />
                <p className="font-medium">Hakuna rekodi ya mfanyakazi iliyounganishwa</p>
                <p className="mt-1 text-xs">Wasiliana na HR waunganishe wasifu wako.</p>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
