// Dates are stored as UTC midnight for day-precision clinical dates; always display in UTC.
export const fmtDate = (d?: Date | string | null) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : "—";

export const fmtDateTime = (d?: Date | string | null) =>
  d ? new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " UTC" : "—";

export const isoDay = (d: Date | string) => new Date(d).toISOString().slice(0, 10);
export const toDate = (day: string) => new Date(`${day}T00:00:00Z`);

export const fmtNum = (n: number | null | undefined, dp = 0) => (n == null || !Number.isFinite(n) ? "—" : n.toFixed(dp));

export const humanise = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replaceAll("_", " ");
