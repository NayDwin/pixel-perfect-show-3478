import { describe, expect, it } from "vitest";
import { buildPlan, guessTarget, mergeUpdate, parseCsvText, validateMapping, type ColumnTarget } from "./csv-import";

const csvText = `Email,Name,Course,Batch,Certificate ID,Date,Tags,Status
a@x.com,Aye Aye,Math,B1,C-1,2026-01-01,"VIP, Alumni",
bad-email,Bo,Math,,,,,
,No Email,Math,,,,,
A@X.com,Dup,Sci,,,,,
old@x.com,Old Person,Sci,B2,,,,
,,,,,,,
c@x.com,Cee,,,,,,weird
`;

const auto = (headers: string[]) => Object.fromEntries(headers.map((h) => [h, guessTarget(h)])) as Record<string, ColumnTarget>;

describe("csv import plan", () => {
  const csv = parseCsvText(csvText);
  const mapping = auto(csv.headers);
  const plan = buildPlan(csv, mapping, [
    { id: "1", email: "old@x.com", first_name: "Old", last_name: null, custom_fields: { course: "Art", keep: "yes" } },
  ]);

  it("auto-maps columns", () => {
    expect(mapping["Certificate ID"]).toEqual({ kind: "custom", key: "certificate_id" });
    expect(mapping["Email"]?.kind).toBe("email");
    expect(validateMapping(mapping)).toBeNull();
  });
  it("classifies every row", () => {
    expect(plan.counts).toEqual({ new: 1, existing: 1, duplicate: 1, invalid: 4 });
    const reasons = plan.outcomes.filter((o) => o.kind === "invalid").map((o) => (o as { reason: string }).reason);
    expect(reasons).toEqual(["Invalid email format", "Missing email", "Empty row", 'Unknown status "weird"']);
  });
  it("keeps custom fields and tags", () => {
    const n = plan.outcomes.find((o) => o.kind === "new")!;
    if (n.kind !== "new") throw new Error();
    expect(n.row.custom_fields).toEqual({ course: "Math", batch: "B1", certificate_id: "C-1", date: "2026-01-01" });
    expect(n.row.tags).toEqual(["VIP", "Alumni"]);
    expect(n.row.first_name).toBe("Aye");
  });
  it("merge preserves existing data", () => {
    const e = plan.outcomes.find((o) => o.kind === "existing")!;
    if (e.kind !== "existing") throw new Error();
    expect(mergeUpdate(e.existing, e.row)).toEqual({
      custom_fields: { course: "Sci", keep: "yes", batch: "B2" },
      last_name: "Person",
    });
  });
  it("rejects bad mappings", () => {
    expect(validateMapping({ a: { kind: "skip" } })).toMatch(/email/);
  });
});
