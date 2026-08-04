import { CallOutcome, LeadStatus, Role } from "@prisma/client";
import { email, phone, text } from "./validation.js";

export function leadStatusForOutcome(outcome: CallOutcome): LeadStatus | undefined {
  const statuses: Partial<Record<CallOutcome, LeadStatus>> = {
    INTERESTED: LeadStatus.INTERESTED,
    NOT_INTERESTED: LeadStatus.NOT_INTERESTED,
    CALLBACK: LeadStatus.CALLBACK_SCHEDULED,
    WRONG_NUMBER: LeadStatus.DEAD,
  };
  return statuses[outcome];
}

export function canApproveUsers(role: Role) { return role === Role.ADMIN; }

export function parseLeadImportRows(rows: Record<string, unknown>[]) {
  const errors: string[] = [];
  const leads: Array<{ firstName: string; lastName: string; phone: string; email?: string; source: string }> = [];
  rows.forEach((row, index) => {
    const normalized = Object.fromEntries(Object.entries(row).map(([key, value]) => [key.trim().toLowerCase().replace(/\s+/g, " "), String(value ?? "").trim()]));
    try {
      leads.push({ firstName: text(normalized["first name"], "First name", { max: 100 }), lastName: text(normalized["last name"], "Last name", { max: 100 }), phone: phone(normalized.phone), email: normalized.email ? email(normalized.email) : undefined, source: text(normalized.source, "Source", { max: 100 }) });
    } catch (error) { errors.push(`Row ${index + 2}: ${error instanceof Error ? error.message : "invalid data"}`); }
  });
  return { leads, errors };
}
