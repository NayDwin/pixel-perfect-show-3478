import Papa from "papaparse";

/** What a CSV column maps to. `custom` stores the value under `custom_fields[key]`. */
export type ColumnTarget =
  | { kind: "email" }
  | { kind: "first_name" }
  | { kind: "last_name" }
  | { kind: "name" } // full name, split into first/last
  | { kind: "status" }
  | { kind: "tags" } // comma/semicolon separated tag names
  | { kind: "custom"; key: string }
  | { kind: "skip" };

export type DuplicateMode = "skip" | "merge";

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_ROWS = 10_000;
export const STATUSES = ["active", "unsubscribed", "bounced", "suppressed"] as const;
type Status = (typeof STATUSES)[number];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ParsedCsv {
  headers: string[];
  rows: Record<string, string>[];
}

export function parseCsvText(text: string): ParsedCsv {
  const res = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });
  const headers = (res.meta.fields ?? []).filter((h) => h !== "");
  if (!headers.length) throw new Error("The file has no header row.");
  const dupHeader = headers.find((h, i) => headers.findIndex((x) => x.toLowerCase() === h.toLowerCase()) !== i);
  if (dupHeader) throw new Error(`The column "${dupHeader}" appears more than once.`);
  if (res.data.length > MAX_ROWS) throw new Error(`The file has ${res.data.length} rows; the limit is ${MAX_ROWS}.`);
  const rows = res.data.map((r) => {
    const out: Record<string, string> = {};
    for (const h of headers) out[h] = (r[h] ?? "").toString();
    return out;
  });
  return { headers, rows };
}

/** "Certificate ID" -> "certificate_id" */
export const toFieldKey = (h: string) =>
  h
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "field";

export function guessTarget(header: string): ColumnTarget {
  const k = toFieldKey(header);
  if (["email", "e_mail", "email_address", "mail"].includes(k)) return { kind: "email" };
  if (["first_name", "firstname", "first", "given_name"].includes(k)) return { kind: "first_name" };
  if (["last_name", "lastname", "last", "surname", "family_name"].includes(k)) return { kind: "last_name" };
  if (["name", "full_name", "fullname"].includes(k)) return { kind: "name" };
  if (k === "status") return { kind: "status" };
  if (["tag", "tags"].includes(k)) return { kind: "tags" };
  return { kind: "custom", key: k };
}

export interface ExistingSub {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  custom_fields: Record<string, unknown>;
}

export interface PlannedRow {
  line: number; // 1-based CSV data row number (header = row 1, so first data row = 2)
  email: string;
  first_name: string | null;
  last_name: string | null;
  status: Status;
  custom_fields: Record<string, string>;
  tags: string[];
}

export type RowOutcome =
  | { kind: "new"; row: PlannedRow }
  | { kind: "existing"; row: PlannedRow; existing: ExistingSub }
  | { kind: "duplicate"; line: number; email: string; reason: string }
  | { kind: "invalid"; line: number; email: string; reason: string };

export interface ImportPlan {
  total: number;
  outcomes: RowOutcome[];
  counts: { new: number; existing: number; duplicate: number; invalid: number };
}

export function validateMapping(mapping: Record<string, ColumnTarget>): string | null {
  const targets = Object.values(mapping);
  const emails = targets.filter((t) => t.kind === "email").length;
  if (emails === 0) return "Choose which column holds the email address.";
  if (emails > 1) return "Only one column can be mapped to Email.";
  for (const k of ["first_name", "last_name", "name", "status"] as const)
    if (targets.filter((t) => t.kind === k).length > 1) return `Only one column can be mapped to ${k.replace("_", " ")}.`;
  if (targets.some((t) => t.kind === "name") && targets.some((t) => t.kind === "first_name" || t.kind === "last_name"))
    return "Map either Full name or First/Last name, not both.";
  const keys = targets.flatMap((t) => (t.kind === "custom" ? [t.key] : []));
  const bad = keys.find((k) => !/^[a-z0-9_]{1,50}$/.test(k));
  if (bad !== undefined) return `Custom field name "${bad}" may only use a–z, 0–9 and _.`;
  const dup = keys.find((k, i) => keys.indexOf(k) !== i);
  if (dup) return `Two columns are mapped to the same custom field "${dup}".`;
  return null;
}

export function buildPlan(
  csv: ParsedCsv,
  mapping: Record<string, ColumnTarget>,
  existing: ExistingSub[],
): ImportPlan {
  const byEmail = new Map(existing.map((e) => [e.email.toLowerCase(), e]));
  const seen = new Map<string, number>();
  const outcomes: RowOutcome[] = [];

  csv.rows.forEach((raw, i): void => {
    const line = i + 2;
    const row: PlannedRow = { line, email: "", first_name: null, last_name: null, status: "active", custom_fields: {}, tags: [] };
    let statusRaw = "";
    for (const h of csv.headers) {
      const t = mapping[h] ?? { kind: "skip" };
      const v = (raw[h] ?? "").trim();
      switch (t.kind) {
        case "email": row.email = v.toLowerCase(); break;
        case "first_name": row.first_name = v || null; break;
        case "last_name": row.last_name = v || null; break;
        case "name": {
          const parts = v.split(/\s+/).filter(Boolean);
          row.first_name = parts[0] ?? null;
          row.last_name = parts.length > 1 ? parts.slice(1).join(" ") : null;
          break;
        }
        case "status": statusRaw = v.toLowerCase(); break;
        case "tags":
          row.tags = [...new Set(v.split(/[,;|]/).map((s) => s.trim().replace(/\s+/g, " ")).filter(Boolean))].slice(0, 20);
          break;
        case "custom": if (v) row.custom_fields[t.key] = v; break;
      }
    }

    const allEmpty = csv.headers.every((h) => !(raw[h] ?? "").trim());
    if (allEmpty) return void outcomes.push({ kind: "invalid", line, email: "", reason: "Empty row" });
    if (!row.email) return void outcomes.push({ kind: "invalid", line, email: "", reason: "Missing email" });
    if (!EMAIL_RE.test(row.email) || row.email.length > 254)
      return void outcomes.push({ kind: "invalid", line, email: row.email, reason: "Invalid email format" });
    if (statusRaw) {
      if (!(STATUSES as readonly string[]).includes(statusRaw))
        return void outcomes.push({ kind: "invalid", line, email: row.email, reason: `Unknown status "${statusRaw}"` });
      row.status = statusRaw as Status;
    }
    if (row.tags.some((t) => t.length > 50))
      return void outcomes.push({ kind: "invalid", line, email: row.email, reason: "Tag name longer than 50 characters" });

    const first = seen.get(row.email);
    if (first !== undefined)
      return void outcomes.push({ kind: "duplicate", line, email: row.email, reason: `Same email as row ${first} in this file` });
    seen.set(row.email, line);

    const ex = byEmail.get(row.email);
    outcomes.push(ex ? { kind: "existing", row, existing: ex } : { kind: "new", row });
  });

  const counts = { new: 0, existing: 0, duplicate: 0, invalid: 0 };
  for (const o of outcomes) counts[o.kind]++;
  return { total: csv.rows.length, outcomes, counts };
}

/**
 * Merge for an existing subscriber: only fills/overwrites custom field keys present
 * (non-empty) in the CSV, keeps every other key; fills names only when currently empty.
 * Never changes email or status. Returns null when nothing would change.
 */
export function mergeUpdate(ex: ExistingSub, row: PlannedRow) {
  const custom_fields = { ...(ex.custom_fields ?? {}), ...row.custom_fields };
  const patch: { custom_fields?: Record<string, unknown>; first_name?: string; last_name?: string } = {};
  if (JSON.stringify(custom_fields) !== JSON.stringify(ex.custom_fields ?? {})) patch.custom_fields = custom_fields;
  if (!ex.first_name && row.first_name) patch.first_name = row.first_name;
  if (!ex.last_name && row.last_name) patch.last_name = row.last_name;
  return Object.keys(patch).length ? patch : null;
}

export const chunk = <T,>(arr: T[], size: number) =>
  Array.from({ length: Math.ceil(arr.length / size) }, (_, i) => arr.slice(i * size, i * size + size));
