"use client";

import type { UseFormReturn } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type {
  Company,
  Employee,
  EmployeeForm,
  Section,
  SupervisorUser,
} from "@/components/employees/employee-utils";

interface EmployeeFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingEmployee: Employee | null;
  form: UseFormReturn<EmployeeForm>;
  onSubmit: (data: EmployeeForm) => void;
  isPending: boolean;
  supervisors: SupervisorUser[];
  companies?: Company[];
  sections?: Section[];
}

/** Create / edit employee form in a side sheet. Same fields and payload as before. */
export function EmployeeFormSheet({
  open,
  onOpenChange,
  editingEmployee,
  form,
  onSubmit,
  isPending,
  supervisors,
  companies,
  sections,
}: EmployeeFormSheetProps) {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = form;
  const type = watch("type");

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="border-b">
          <SheetTitle>{editingEmployee ? "Hariri Mfanyakazi" : "Ongeza Mfanyakazi Mpya"}</SheetTitle>
          <SheetDescription>
            {editingEmployee
              ? "Sasisha taarifa za mfanyakazi"
              : "Akaunti ya kuingia itaundwa na PIN itatumwa kwa SMS"}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <div className="space-y-2">
            <Label>Jina Kamili</Label>
            <Input placeholder="Juma Salim" {...register("name")} />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label>Nambari ya Simu</Label>
            <Input placeholder="+255712345678" {...register("phone")} />
            {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Aina ya Mfanyakazi</Label>
              <Select
                value={type}
                onValueChange={(v) => setValue("type", v as "casual" | "fulltime")}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="casual">Mkataba (Casual)</SelectItem>
                  <SelectItem value="fulltime">Kudumu (Full-time)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Idara</Label>
              <Input placeholder="Uendeshaji" {...register("department")} />
            </div>
          </div>

          {/* Supervisor assignment */}
          <div className="space-y-2">
            <Label>Msimamizi</Label>
            <Select
              value={watch("supervisor_id") ?? ""}
              onValueChange={(v) => setValue("supervisor_id", v === "none" ? "" : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Chagua msimamizi..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— Hakuna msimamizi —</SelectItem>
                {supervisors.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name} ({s.role})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Company assignment */}
          <div className="space-y-2">
            <Label>Kampuni</Label>
            <Select
              value={watch("company_id") ?? ""}
              onValueChange={(v) => {
                const next = v === "none" ? "" : v;
                setValue("company_id", next);
                // Clear section when company changes
                setValue("section_id", "");
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Chagua kampuni..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— Hakuna kampuni —</SelectItem>
                {(companies ?? []).map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Section assignment (filtered by selected company) */}
          <div className="space-y-2">
            <Label>Sehemu</Label>
            <Select
              value={watch("section_id") ?? ""}
              onValueChange={(v) => setValue("section_id", v === "none" ? "" : v)}
              disabled={!watch("company_id")}
            >
              <SelectTrigger>
                <SelectValue placeholder={watch("company_id") ? "Chagua sehemu..." : "Chagua kampuni kwanza"} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— Hakuna sehemu —</SelectItem>
                {(sections ?? [])
                  .filter((s) => s.company_id === watch("company_id"))
                  .map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          {type === "casual" ? (
            <div className="space-y-2">
              <Label>Kiwango cha Siku (TZS)</Label>
              <Input
                type="number"
                step="1"
                placeholder="15000"
                {...register("daily_rate", { valueAsNumber: true })}
              />
              {errors.daily_rate && (
                <p className="text-xs text-destructive">{errors.daily_rate.message}</p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <Label>Mshahara wa Mwezi (TZS)</Label>
              <Input
                type="number"
                step="1"
                placeholder="800000"
                {...register("monthly_salary", { valueAsNumber: true })}
              />
              {errors.monthly_salary && (
                <p className="text-xs text-destructive">{errors.monthly_salary.message}</p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label>Sheria ya Overtime</Label>
            <Select
              value={watch("overtime_rule") ?? "none"}
              onValueChange={(v) =>
                setValue("overtime_rule", v as "all_days" | "holidays_only" | "none")
              }
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Hakuna Overtime</SelectItem>
                <SelectItem value="all_days">Siku Zote</SelectItem>
                <SelectItem value="holidays_only">Likizo tu</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Deductions section */}
          <div className="space-y-2 rounded-lg border p-3 bg-muted/30">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Makato ya Mishahara</p>
            <div className="space-y-1">
              <Label className="text-xs">Food advance ya mwezi</Label>
              <Select
                value={String(watch("food_advance_amount") ?? 0)}
                onValueChange={(v) => setValue("food_advance_amount", Number(v))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Hakuna</SelectItem>
                  <SelectItem value="20000">TZS 20,000</SelectItem>
                  <SelectItem value="25000">TZS 25,000</SelectItem>
                  <SelectItem value="30000">TZS 30,000</SelectItem>
                  <SelectItem value="35000">TZS 35,000</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" {...register("deduct_nssf")} className="accent-primary" />
                <span>NSSF (10% ya mshahara)</span>
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" {...register("deduct_cotwu")} className="accent-primary" />
                <span>COTWU (kiwango cha kampuni)</span>
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" {...register("deduct_fadhila")} className="accent-primary" />
                <span>Fadhila (TZS 10,000/mwezi)</span>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-1">
              <div className="space-y-1">
                <Label className="text-xs">HESLB (TZS/mwezi)</Label>
                <Input
                  type="number"
                  step="1"
                  min="0"
                  placeholder="0"
                  {...register("heslb_amount", { valueAsNumber: true })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">WCF (TZS/mwezi)</Label>
                <Input
                  type="number"
                  step="1"
                  min="0"
                  placeholder="0"
                  {...register("wcf_amount", { valueAsNumber: true })}
                />
              </div>
            </div>
          </div>

          </div>
          <SheetFooter className="border-t sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Ghairi
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Inahifadhi...</>
              ) : editingEmployee ? "Hifadhi Mabadiliko" : "Ongeza Mfanyakazi"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
