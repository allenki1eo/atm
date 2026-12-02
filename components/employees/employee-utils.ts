import { z } from "zod";

export interface Employee {
  id: string;
  name: string;
  phone: string;
  type: "casual" | "fulltime";
  department: string;
  supervisor_id: string;
  company_id: string | null;
  section_id: string | null;
  daily_rate: number;
  monthly_salary: number;
  food_advance_amount: number;
  overtime_rule: string;
  active: number;
  deduct_nssf: number;
  deduct_cotwu: number;
  deduct_fadhila: number;
  heslb_amount: number;
  wcf_amount: number;
}

export interface Company {
  id: string;
  name: string;
}

export interface Section {
  id: string;
  name: string;
  company_id: string;
}

export interface SupervisorUser {
  id: string;
  name: string;
  role: string;
  employee_id: string | null;
}

export interface ImportResult {
  row: number;
  name: string;
  phone: string;
  status: "success" | "error";
  error?: string;
  smsSent?: boolean;
}

export interface ImportSummary {
  total: number;
  succeeded: number;
  failed: number;
  smsSent: number;
}

export interface EmployeeStatusEvent {
  id: string;
  action: "created" | "deactivated" | "rejoined";
  from_active: number | null;
  to_active: number;
  note: string | null;
  changed_by_name: string | null;
  changed_at: string;
}

export interface EmployeeTransfer {
  id: string;
  from_company_name: string | null;
  from_section_name: string | null;
  to_company_name: string | null;
  to_section_name: string | null;
  changed_by_name: string | null;
  changed_at: string;
  note: string | null;
}

export interface EmployeeHistoryResponse {
  status_events: EmployeeStatusEvent[];
  transfers: EmployeeTransfer[];
}

export const nanToZero = (v: unknown) => (typeof v === "number" && isNaN(v) ? 0 : v);

export const employeeSchema = z
  .object({
    name: z.string().min(2, "Name required"),
    phone: z.string().min(7, "Valid phone required"),
    type: z.enum(["casual", "fulltime"]),
    department: z.string().optional(),
    supervisor_id: z.string().optional(),
    company_id: z.string().optional(),
    section_id: z.string().optional(),
    daily_rate: z.preprocess(nanToZero, z.number().min(0).optional()),
    monthly_salary: z.preprocess(nanToZero, z.number().min(0).optional()),
    food_advance_amount: z.preprocess(nanToZero, z.number().optional()),
    overtime_rule: z.enum(["all_days", "holidays_only", "none"]).optional(),
    deduct_nssf: z.boolean().optional(),
    deduct_cotwu: z.boolean().optional(),
    deduct_fadhila: z.boolean().optional(),
    heslb_amount: z.preprocess(nanToZero, z.number().min(0).optional()),
    wcf_amount: z.preprocess(nanToZero, z.number().min(0).optional()),
  })
  .superRefine((data, ctx) => {
    if (data.type === "casual" && !(data.daily_rate && data.daily_rate > 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["daily_rate"],
        message: "Weka kiwango cha siku (TZS)",
      });
    }
    if (data.type === "fulltime" && !(data.monthly_salary && data.monthly_salary > 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["monthly_salary"],
        message: "Weka mshahara wa mwezi (TZS)",
      });
    }
  });

export type EmployeeForm = {
  name: string;
  phone: string;
  type: "casual" | "fulltime";
  department?: string;
  supervisor_id?: string;
  company_id?: string;
  section_id?: string;
  daily_rate?: number;
  monthly_salary?: number;
  food_advance_amount?: number;
  overtime_rule?: "all_days" | "holidays_only" | "none";
  deduct_nssf?: boolean;
  deduct_cotwu?: boolean;
  deduct_fadhila?: boolean;
  heslb_amount?: number;
  wcf_amount?: number;
};

export async function downloadTemplate() {
  const res = await fetch("/api/employees/import/template");
  if (!res.ok) return;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "atwork_employees_template.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function parseCSVPreview(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  return lines.slice(1).map((line) => {
    const values = line.split(",").map((v) => v.trim());
    const record: Record<string, string> = {};
    headers.forEach((h, i) => { record[h] = values[i] ?? ""; });
    return record;
  });
}

export function employeeToPayload(emp: Employee, active = emp.active) {
  return {
    id: emp.id,
    name: emp.name,
    phone: emp.phone,
    type: emp.type,
    department: emp.department ?? "",
    supervisor_id: emp.supervisor_id ?? "",
    company_id: emp.company_id ?? "",
    section_id: emp.section_id ?? "",
    daily_rate: emp.daily_rate ?? 0,
    monthly_salary: emp.monthly_salary ?? 0,
    food_advance_amount: emp.food_advance_amount ?? 0,
    overtime_rule: emp.overtime_rule ?? "none",
    active,
    deduct_nssf: !!emp.deduct_nssf,
    deduct_cotwu: !!emp.deduct_cotwu,
    deduct_fadhila: !!emp.deduct_fadhila,
    heslb_amount: emp.heslb_amount ?? 0,
    wcf_amount: emp.wcf_amount ?? 0,
  };
}

export function statusLabel(action: EmployeeStatusEvent["action"]) {
  if (action === "created") return "Ameongezwa";
  if (action === "rejoined") return "Amerejoin";
  return "Amewekwa inactive";
}

export function locationLabel(company?: string | null, section?: string | null) {
  if (company && section) return `${company} / ${section}`;
  if (company) return company;
  if (section) return section;
  return "Hakuna kampuni/sehemu";
}
