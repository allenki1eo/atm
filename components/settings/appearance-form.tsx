"use client"

import * as React from "react"
import { Building2Icon, CheckIcon, RotateCcwIcon } from "lucide-react"
import { useSession } from "next-auth/react"
import { toast } from "sonner"
import { Area, AreaChart, ResponsiveContainer } from "recharts"

import { useColorTheme } from "@/components/theme/color-theme-provider"
import { ModeButtons } from "@/components/theme/mode-buttons"
import {
  BASE_IDS,
  BASE_THEMES,
  COLOR_IDS,
  COLOR_THEMES,
  RADIUS_OPTIONS,
  type ColorThemeState,
} from "@/lib/theme-config"
import { StatusBadge } from "@/components/attendance/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { cn } from "@/lib/utils"

const PREVIEW_DATA = [
  { a: 18, b: 8 },
  { a: 22, b: 11 },
  { a: 19, b: 9 },
  { a: 26, b: 12 },
  { a: 24, b: 10 },
  { a: 30, b: 14 },
  { a: 28, b: 11 },
]

export function AppearanceForm() {
  const { theme, setTheme, mounted } = useColorTheme()
  const { data: session } = useSession()
  const isAdmin = (session?.user as { role?: string } | undefined)?.role === "admin"

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Muonekano</h1>
        <p className="text-sm text-muted-foreground">
          Chagua rangi, kijivu cha msingi, pembeni, na hali ya mwanga. Mabadiliko
          yanaonekana mara moja kwenye skrini zote na yanahifadhiwa kwa akaunti
          yako kwenye kifaa hiki. Usipochagua, unafuata chaguo-msingi la kampuni.
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-3">
            <div>
              <h3 className="text-sm font-medium">Rangi</h3>
              <p className="text-xs text-muted-foreground">
                Rangi kuu ya vitufe, viungo, na chati.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
              {COLOR_IDS.map((id) => {
                const item = COLOR_THEMES[id]
                const selected = mounted && theme.color === id
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTheme({ color: id })}
                    aria-pressed={selected}
                    className={cn(
                      "flex items-center gap-3 rounded-lg border bg-card p-3 text-left outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring",
                      selected && "border-primary ring-1 ring-primary"
                    )}
                  >
                    <span
                      className="flex size-8 shrink-0 items-center justify-center rounded-full border border-foreground/10"
                      style={{ backgroundColor: item.swatch }}
                    >
                      {selected ? (
                        <CheckIcon
                          className={cn(
                            "size-3.5",
                            id === "amber" || id === "orange" ? "text-black" : "text-white"
                          )}
                        />
                      ) : null}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="text-sm font-medium">{item.name}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {item.hint}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <div>
              <h3 className="text-sm font-medium">Msingi</h3>
              <p className="text-xs text-muted-foreground">
                Kijivu cha uso, kadi, na sidebar.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {BASE_IDS.map((id) => {
                const item = BASE_THEMES[id]
                const selected = mounted && theme.base === id
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTheme({ base: id })}
                    aria-pressed={selected}
                    className={cn(
                      "rounded-lg border bg-card px-3 py-2 text-sm outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring",
                      selected && "border-primary ring-1 ring-primary"
                    )}
                  >
                    {item.name}
                  </button>
                )
              })}
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <div>
              <h3 className="text-sm font-medium">Pembeni</h3>
              <p className="text-xs text-muted-foreground">
                Mviringo wa pembe za vitufe na kadi.
              </p>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {RADIUS_OPTIONS.map((value) => {
                const selected = mounted && theme.radius === value
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setTheme({ radius: value })}
                    aria-pressed={selected}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-lg border bg-card px-2 py-3 text-xs outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring",
                      selected && "border-primary ring-1 ring-primary"
                    )}
                  >
                    <span
                      className="size-8 border-2 border-foreground/40 bg-muted"
                      style={{ borderRadius: `${value}rem` }}
                    />
                    {value}
                  </button>
                )
              })}
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <div>
              <h3 className="text-sm font-medium">Hali</h3>
              <p className="text-xs text-muted-foreground">
                Mwanga, giza, au fuata mfumo wa kifaa.
              </p>
            </div>
            <ModeButtons />
          </section>

          <CompanyDefaultSection isAdmin={isAdmin} />
        </div>

        <Card className="lg:sticky lg:top-6" data-appearance-preview>
          <CardHeader>
            <CardTitle>Hakikisho</CardTitle>
            <CardDescription>
              Vitufe, beji, na chati ndogo — beji za mahudhurio zinabaki rangi
              zake.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <Button size="sm">Hifadhi</Button>
              <Button size="sm" variant="outline">
                Ghairi
              </Button>
              <Button size="sm" variant="secondary">
                Safisha
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge>Mpya</Badge>
              <StatusBadge status="present" />
              <StatusBadge status="late" />
              <StatusBadge status="absent" />
              <StatusBadge status="leave" />
              <StatusBadge status="half_day" />
            </div>
            <div className="h-28 w-full min-w-0">
              <ResponsiveContainer width="100%" height={112} minWidth={0}>
                <AreaChart data={PREVIEW_DATA} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="previewA" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="previewB" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--chart-2)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--chart-2)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey="a"
                    stroke="var(--chart-1)"
                    fill="url(#previewA)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="b"
                    stroke="var(--chart-2)"
                    fill="url(#previewB)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function themeLabel(t: Pick<ColorThemeState, "color" | "base" | "radius">) {
  return `${COLOR_THEMES[t.color].name} · ${BASE_THEMES[t.base].name} · ${t.radius}rem`
}

function CompanyDefaultSection({ isAdmin }: { isAdmin: boolean }) {
  const { theme, mounted, companyTheme, hasOverride, resetToCompany, setCompanyTheme } =
    useColorTheme()
  const [saving, setSaving] = React.useState(false)

  const save = async (body: object, success: string) => {
    setSaving(true)
    try {
      const res = await fetch("/api/settings/theme", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "Imeshindikana kuhifadhi")
      setCompanyTheme(data.theme ? { ...data.theme } : null)
      toast.success(success)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Imeshindikana kuhifadhi")
    } finally {
      setSaving(false)
    }
  }

  const sameAsCompany =
    !!companyTheme &&
    companyTheme.color === theme.color &&
    companyTheme.base === theme.base &&
    companyTheme.radius === theme.radius

  return (
    <section className="flex flex-col gap-3" data-company-theme>
      <div>
        <h3 className="flex items-center gap-2 text-sm font-medium">
          <Building2Icon className="size-4 text-muted-foreground" />
          Chaguo-msingi la kampuni
        </h3>
        <p className="text-xs text-muted-foreground">
          Vivinjari vipya na watumiaji ambao hawajachagua wanapata mwonekano huu.
        </p>
      </div>
      <div className="flex flex-col gap-3 rounded-lg border p-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground">Kampuni:</span>
          {companyTheme ? (
            <Badge variant="secondary">{themeLabel(companyTheme)}</Badge>
          ) : (
            <Badge variant="outline">Haijawekwa (Emerald)</Badge>
          )}
        </div>
        {mounted && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-muted-foreground">
              {hasOverride
                ? "Unatumia chaguo lako mwenyewe kwenye kifaa hiki."
                : "Unafuata chaguo-msingi la kampuni."}
            </span>
            {hasOverride && (
              <Button variant="outline" size="sm" onClick={resetToCompany}>
                <RotateCcwIcon />
                Fuata kampuni
              </Button>
            )}
          </div>
        )}
        {isAdmin && (
          <div className="flex flex-wrap gap-2 border-t pt-3">
            <Button
              size="sm"
              disabled={saving || !mounted || sameAsCompany}
              onClick={() =>
                save(
                  { color: theme.color, base: theme.base, radius: theme.radius },
                  "Chaguo-msingi la kampuni limehifadhiwa"
                )
              }
            >
              Weka huu kuwa chaguo-msingi
            </Button>
            {companyTheme && (
              <Button
                size="sm"
                variant="ghost"
                disabled={saving}
                onClick={() => save({ reset: true }, "Chaguo-msingi la kampuni limeondolewa")}
              >
                Ondoa chaguo-msingi
              </Button>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
