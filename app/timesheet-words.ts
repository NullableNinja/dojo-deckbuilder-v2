// The Timesheet in words (docs/proposals/progression-plan.md §3.4): the brass meter's line, "Timesheet 310 / 750 today
// (+2 days banked)", and the payroll's "timesheet" line. One wording for the Ladder, the Standing Orders sheet, the
// "While you were out" slip and the payroll. Tiny and framework-free, so tests and any page can use it.
import packsJson from "../content/packs.json" with { type: "json" };
import type { PayrollLine, TimesheetStatus } from "./career.ts";

const SOURCES = (packsJson.earnRules as { timesheet?: { sources: Record<string, { label: string }> } }).timesheet?.sources ?? {};

/** The source's name as the data gives it ("Ladder auto-battle"). */
export const sourceLabel = (source: string | undefined) => (source && SOURCES[source]?.label) || "Unattended play";

const days = (count: number) => `${count} day${count === 1 ? "" : "s"}`;

/** "310 / 750 today", "+2 days banked" (or "+140 banked" for less than a day), and whether it is full. */
export function meterWords(status: Pick<TimesheetStatus, "used" | "allowance" | "carried" | "bankedDays" | "full">) {
  const bank = status.carried <= 0 ? null : status.bankedDays > 0 ? `+${days(status.bankedDays)} banked` : `+${status.carried} banked`;
  const today = `${status.used} / ${status.allowance} today`;
  return {
    today, bank,
    full: status.full ? "Full until tomorrow" : null,
    sentence: `Timesheet ${today}${bank ? ` (${bank})` : ""}${status.full ? ". Full until tomorrow" : ""}`,
  };
}

/** The payroll's "timesheet" line as words. */
export function timesheetLineWords(line: Pick<PayrollLine, "source" | "charged" | "short" | "unpaid" | "used" | "allowance">) {
  const label = sourceLabel(line.source);
  if (line.unpaid) return `Kept going unpaid · ${label}: no Merit filed`;
  const meter = `${line.used ?? 0} / ${line.allowance ?? 0} today`;
  if ((line.short ?? 0) > 0) return `Timesheet full · ${label}: ${line.short} Merit not paid (${meter})`;
  return `Timesheet · ${label}: ${line.charged ?? 0} Merit charged (${meter})`;
}
