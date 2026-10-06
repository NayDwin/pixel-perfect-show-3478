import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, FileUp, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTags } from "@/lib/data";
import {
  MAX_FILE_BYTES,
  buildPlan,
  chunk,
  guessTarget,
  mergeUpdate,
  parseCsvText,
  toFieldKey,
  validateMapping,
  type ColumnTarget,
  type DuplicateMode,
  type ExistingSub,
  type ImportPlan,
  type ParsedCsv,
  type PlannedRow,
} from "@/lib/csv-import";

type Step = "upload" | "map" | "preview" | "confirm" | "importing" | "done";
interface Issue { line: number; email: string; reason: string }
interface Result { imported: number; updated: number; unchanged: number; skipped: number; failed: number; issues: Issue[] }

const TARGET_OPTIONS = [
  ["email", "Email"],
  ["first_name", "First name"],
  ["last_name", "Last name"],
  ["name", "Full name"],
  ["status", "Status"],
  ["tags", "Tags"],
  ["custom", "Custom field"],
  ["skip", "Don't import"],
] as const;

async function fetchExisting(workspaceId: string): Promise<ExistingSub[]> {
  const out: ExistingSub[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("subscribers")
      .select("id, email, first_name, last_name, custom_fields")
      .eq("workspace_id", workspaceId)
      .order("id")
      .range(from, from + 999);
    if (error) throw error;
    out.push(...(data ?? []).map((d) => ({ ...d, custom_fields: (d.custom_fields ?? {}) as Record<string, unknown> })));
    if (!data || data.length < 1000) return out;
  }
}

export function CsvImportDialog({
  open,
  onOpenChange,
  workspaceId,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  workspaceId: string;
}) {
  const qc = useQueryClient();
  const tagsQ = useTags(workspaceId);
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>("upload");
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [csv, setCsv] = useState<ParsedCsv | null>(null);
  const [mapping, setMapping] = useState<Record<string, ColumnTarget>>({});
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [mode, setMode] = useState<DuplicateMode>("skip");
  const [extraTag, setExtraTag] = useState("none");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Result | null>(null);

  const mappingError = useMemo(() => (csv ? validateMapping(mapping) : null), [csv, mapping]);

  function reset() {
    setStep("upload"); setBusy(false); setFileName(""); setFileError(null); setCsv(null);
    setMapping({}); setPlan(null); setMode("skip"); setExtraTag("none"); setProgress(0); setResult(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function close(o: boolean) {
    if (step === "importing") return; // don't allow closing mid-import
    if (!o) reset();
    onOpenChange(o);
  }

  async function onFile(file: File | undefined) {
    setFileError(null);
    if (!file) return;
    if (!/\.csv$/i.test(file.name) && !/csv|comma-separated/i.test(file.type)) return setFileError("Please choose a .csv file.");
    if (file.size === 0) return setFileError("This file is empty.");
    if (file.size > MAX_FILE_BYTES) return setFileError("The file is larger than 5 MB.");
    setBusy(true);
    try {
      const parsed = parseCsvText(await file.text());
      if (!parsed.rows.length) throw new Error("The file has a header row but no data rows.");
      setCsv(parsed);
      setFileName(file.name);
      setMapping(Object.fromEntries(parsed.headers.map((h) => [h, guessTarget(h)])));
      setStep("map");
    } catch (e) {
      setFileError((e as Error).message || "Couldn't read this file.");
    } finally {
      setBusy(false);
    }
  }

  async function toPreview() {
    if (!csv || mappingError) return;
    setBusy(true);
    try {
      // Read-only: loads this workspace's existing emails to detect duplicates.
      const existing = await fetchExisting(workspaceId);
      setPlan(buildPlan(csv, mapping, existing));
      setStep("preview");
    } catch (e) {
      toast.error(`Couldn't check existing subscribers: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  const extraTagName = tagsQ.data?.find((t) => t.id === extraTag)?.name;
  const toInsert = plan?.outcomes.flatMap((o) => (o.kind === "new" ? [o.row] : [])) ?? [];
  const toMerge = plan?.outcomes.flatMap((o) => (o.kind === "existing" ? [o] : [])) ?? [];
  const issues: Issue[] =
    plan?.outcomes.flatMap((o) => (o.kind === "invalid" || o.kind === "duplicate" ? [{ line: o.line, email: o.email, reason: o.reason }] : [])) ?? [];

  async function runImport() {
    if (!plan) return;
    setStep("importing");
    setProgress(0);
    const res: Result = { imported: 0, updated: 0, unchanged: 0, skipped: issues.length, failed: 0, issues: [...issues] };
    if (mode === "skip")
      for (const o of toMerge) {
        res.skipped++;
        res.issues.push({ line: o.row.line, email: o.row.email, reason: "Already in this workspace (skipped)" });
      }
    const totalSteps = toInsert.length + (mode === "merge" ? toMerge.length : 0) + 1;
    let done = 0;
    const tick = (n: number) => setProgress(Math.round(((done += n) / totalSteps) * 100));

    try {
      // 1. Resolve tag names -> ids (case-insensitive), creating missing tags in this workspace.
      const tagRows: PlannedRow[] = [...toInsert, ...(mode === "merge" ? toMerge.map((o) => o.row) : [])];
      const wanted = new Map<string, string>();
      for (const r of tagRows) for (const t of r.tags) if (!wanted.has(t.toLowerCase())) wanted.set(t.toLowerCase(), t);
      const tagId = new Map<string, string>();
      if (wanted.size) {
        const { data: cur, error } = await supabase.from("tags").select("id, name").eq("workspace_id", workspaceId);
        if (error) throw error;
        for (const t of cur ?? []) tagId.set(t.name.toLowerCase(), t.id);
        const missing = [...wanted].filter(([k]) => !tagId.has(k)).map(([, name]) => ({ workspace_id: workspaceId, name }));
        if (missing.length) {
          const { data: created, error: cErr } = await supabase.from("tags").insert(missing).select("id, name");
          if (cErr) throw new Error(`Couldn't create tags: ${cErr.message}`);
          for (const t of created ?? []) tagId.set(t.name.toLowerCase(), t.id);
        }
      }
      const links: { subscriber_id: string; tag_id: string }[] = [];
      const addLinks = (subId: string, r: PlannedRow) => {
        const ids = new Set(r.tags.map((t) => tagId.get(t.toLowerCase())).filter(Boolean) as string[]);
        if (extraTag !== "none") ids.add(extraTag);
        for (const id of ids) links.push({ subscriber_id: subId, tag_id: id });
      };

      // 2. Insert new subscribers in batches of 200; fall back to row-by-row when a batch fails.
      const insertRow = (r: PlannedRow) => ({
        workspace_id: workspaceId,
        email: r.email,
        first_name: r.first_name,
        last_name: r.last_name,
        status: r.status,
        source: "csv",
        custom_fields: r.custom_fields,
        unsubscribed_at: r.status === "active" ? null : new Date().toISOString(),
      });
      for (const batch of chunk(toInsert, 200)) {
        const { data, error } = await supabase.from("subscribers").insert(batch.map(insertRow)).select("id, email");
        if (!error && data) {
          const idByEmail = new Map(data.map((d) => [d.email, d.id]));
          for (const r of batch) {
            const id = idByEmail.get(r.email);
            if (id) { res.imported++; addLinks(id, r); }
          }
        } else {
          for (const r of batch) {
            const one = await supabase.from("subscribers").insert(insertRow(r)).select("id").single();
            if (one.error) {
              res.failed++;
              res.issues.push({
                line: r.line,
                email: r.email,
                reason: one.error.code === "23505" ? "Already exists (added by someone else meanwhile)" : one.error.message,
              });
            } else { res.imported++; addLinks(one.data.id, r); }
          }
        }
        tick(batch.length);
      }

      // 3. Merge into existing subscribers (only when chosen).
      if (mode === "merge") {
        for (const batch of chunk(toMerge, 20)) {
          await Promise.all(
            batch.map(async ({ row, existing }) => {
              const patch = mergeUpdate(existing, row);
              if (patch) {
                const { data, error } = await supabase
                  .from("subscribers")
                  .update(patch as Database["public"]["Tables"]["subscribers"]["Update"])
                  .eq("id", existing.id)
                  .eq("workspace_id", workspaceId)
                  .select("id");
                if (error || !data?.length) {
                  res.failed++;
                  res.issues.push({ line: row.line, email: row.email, reason: error?.message ?? "Not allowed to update" });
                  return;
                }
                res.updated++;
              } else res.unchanged++;
              addLinks(existing.id, row);
            }),
          );
          tick(batch.length);
        }
      }

      // 4. Tag links — duplicates are ignored by the (subscriber_id, tag_id) primary key.
      for (const batch of chunk(links, 500)) {
        const { error } = await supabase
          .from("subscriber_tags")
          .upsert(batch, { onConflict: "subscriber_id,tag_id", ignoreDuplicates: true });
        if (error) res.issues.push({ line: 0, email: "", reason: `Some tags couldn't be applied: ${error.message}` });
      }
      tick(1);
    } catch (e) {
      res.issues.push({ line: 0, email: "", reason: `Import stopped: ${(e as Error).message}` });
      toast.error("Import stopped before finishing. See the results for details.");
    }

    res.issues.sort((a, b) => a.line - b.line);
    setResult(res);
    setStep("done");
    qc.invalidateQueries({ queryKey: ["subscribers", workspaceId] });
    qc.invalidateQueries({ queryKey: ["tags", workspaceId] });
    qc.invalidateQueries({ queryKey: ["tags-counts", workspaceId] });
    if (res.imported + res.updated > 0) toast.success(`Imported ${res.imported}, updated ${res.updated}`);
  }

  const sample = (h: string) => csv?.rows.find((r) => r[h]?.trim())?.[h] ?? "";

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import subscribers from CSV</DialogTitle>
          <DialogDescription>
            {step === "upload" && "Step 1 of 4 — choose a file."}
            {step === "map" && `Step 2 of 4 — match columns in ${fileName} (${csv?.rows.length} rows).`}
            {step === "preview" && "Step 3 of 4 — review rows. Nothing has been saved yet."}
            {step === "confirm" && "Step 4 of 4 — confirm the import."}
            {step === "importing" && "Importing… please keep this window open."}
            {step === "done" && "Import finished."}
          </DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); onFile(e.dataTransfer.files[0]); }}
              className="flex w-full flex-col items-center gap-2 rounded-lg border border-dashed border-border-strong px-4 py-10 text-sm text-muted-foreground transition-colors hover:bg-muted"
              disabled={busy}
            >
              {busy ? <Loader2 className="size-6 animate-spin" /> : <FileUp className="size-6" />}
              <span className="font-medium text-foreground">{busy ? "Reading file…" : "Click to choose a CSV file"}</span>
              <span>or drag it here · up to 5 MB / 10,000 rows · first row must be column names</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              aria-label="CSV file"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
            {fileError && (
              <p className="flex items-center gap-1.5 text-sm text-destructive"><AlertCircle className="size-4" /> {fileError}</p>
            )}
          </div>
        )}

        {step === "map" && csv && (
          <div className="space-y-3">
            <div className="overflow-x-auto rounded-md border border-border">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>CSV column</TableHead>
                    <TableHead className="hidden sm:table-cell">Example</TableHead>
                    <TableHead>Import as</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {csv.headers.map((h) => {
                    const t: ColumnTarget = mapping[h] ?? { kind: "skip" };
                    return (
                      <TableRow key={h}>
                        <TableCell className="font-medium">{h}</TableCell>
                        <TableCell className="hidden max-w-[180px] truncate text-sm text-muted-foreground sm:table-cell">{sample(h) || "—"}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-2">
                            <Select
                              value={t.kind}
                              onValueChange={(v) =>
                                setMapping({ ...mapping, [h]: v === "custom" ? { kind: "custom", key: toFieldKey(h) } : ({ kind: v } as ColumnTarget) })
                              }
                            >
                              <SelectTrigger className="w-36" aria-label={`Import ${h} as`}><SelectValue /></SelectTrigger>
                              <SelectContent>
                                {TARGET_OPTIONS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                              </SelectContent>
                            </Select>
                            {t.kind === "custom" && (
                              <Input
                                aria-label={`Custom field name for ${h}`}
                                className="h-9 w-40"
                                value={t.key}
                                onChange={(e) => setMapping({ ...mapping, [h]: { kind: "custom", key: e.target.value.toLowerCase() } })}
                              />
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <p className="text-xs text-muted-foreground">
              Custom fields can be used later for personalisation, e.g. {"{{course}}"}, {"{{batch}}"}, {"{{certificate_id}}"}.
              Tags columns may hold several names separated by commas.
            </p>
            {mappingError && <p className="flex items-center gap-1.5 text-sm text-destructive"><AlertCircle className="size-4" /> {mappingError}</p>}
          </div>
        )}

        {(step === "preview" || step === "confirm") && plan && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {[
                ["Total rows", plan.total],
                ["New", plan.counts.new],
                ["Already exist", plan.counts.existing],
                ["Duplicates in file", plan.counts.duplicate],
                ["Invalid", plan.counts.invalid],
              ].map(([l, n]) => (
                <div key={l} className="rounded-md border border-border px-3 py-2">
                  <div className="text-xs text-muted-foreground">{l}</div>
                  <div className="text-numeric text-lg font-semibold">{n}</div>
                </div>
              ))}
            </div>

            {step === "preview" && (
              <>
                {plan.counts.existing > 0 && (
                  <div className="space-y-2 rounded-md border border-border p-3">
                    <p className="text-sm font-medium">{plan.counts.existing} email(s) are already in this workspace. What should happen?</p>
                    <RadioGroup value={mode} onValueChange={(v) => setMode(v as DuplicateMode)}>
                      <label className="flex items-start gap-2 text-sm">
                        <RadioGroupItem value="skip" className="mt-0.5" />
                        <span><b>Skip them</b> — leave existing subscribers exactly as they are.</span>
                      </label>
                      <label className="flex items-start gap-2 text-sm">
                        <RadioGroupItem value="merge" className="mt-0.5" />
                        <span><b>Add new details</b> — add/update the custom fields from this file, fill in missing names and add tags. Other existing data and status are kept.</span>
                      </label>
                    </RadioGroup>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <Label className="text-sm">Also tag imported subscribers with</Label>
                  <Select value={extraTag} onValueChange={setExtraTag}>
                    <SelectTrigger className="w-44" aria-label="Extra tag"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No extra tag</SelectItem>
                      {(tagsQ.data ?? []).map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <Tabs defaultValue="ok">
                  <TabsList>
                    <TabsTrigger value="ok">Will import ({plan.counts.new + plan.counts.existing})</TabsTrigger>
                    <TabsTrigger value="issues">Skipped ({issues.length})</TabsTrigger>
                  </TabsList>
                  <TabsContent value="ok">
                    <RowsTable rows={plan.outcomes.flatMap((o) => (o.kind === "new" || o.kind === "existing" ? [{ row: o.row, existing: o.kind === "existing" }] : []))} />
                  </TabsContent>
                  <TabsContent value="issues">
                    <IssuesTable issues={issues} empty="Every row is valid." />
                  </TabsContent>
                </Tabs>
              </>
            )}

            {step === "confirm" && (
              <div className="space-y-1 rounded-md border border-border p-3 text-sm">
                <p>• <b>{toInsert.length}</b> new subscriber(s) will be added.</p>
                <p>
                  • <b>{toMerge.length}</b> existing subscriber(s) will be{" "}
                  {mode === "skip" ? "skipped (left unchanged)" : "updated with new details from the file"}.
                </p>
                <p>• <b>{issues.length}</b> row(s) will be skipped because they are invalid or duplicated in the file.</p>
                {extraTagName && <p>• Everyone imported will also get the tag <b>{extraTagName}</b>.</p>}
                <p className="pt-1 text-muted-foreground">No subscribers will be deleted.</p>
              </div>
            )}
          </div>
        )}

        {step === "importing" && (
          <div className="space-y-3 py-6">
            <Progress value={progress} />
            <p className="text-center text-sm text-muted-foreground">{progress}% done</p>
          </div>
        )}

        {step === "done" && result && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="size-5 text-success" />
              <span>
                <b>{result.imported}</b> imported · <b>{result.updated}</b> updated
                {result.unchanged ? <> · <b>{result.unchanged}</b> unchanged</> : null} · <b>{result.skipped}</b> skipped ·{" "}
                <b className={result.failed ? "text-destructive" : ""}>{result.failed}</b> failed
              </span>
            </div>
            <IssuesTable issues={result.issues} empty="No rows were skipped or failed." />
          </div>
        )}

        <DialogFooter className="gap-2">
          {step === "upload" && <Button variant="outline" onClick={() => close(false)}>Cancel</Button>}
          {step === "map" && (
            <>
              <Button variant="outline" onClick={reset}>Choose another file</Button>
              <Button variant="brand" onClick={toPreview} disabled={!!mappingError || busy}>
                {busy && <Loader2 className="animate-spin" />} Preview
              </Button>
            </>
          )}
          {step === "preview" && plan && (
            <>
              <Button variant="outline" onClick={() => setStep("map")}>Back</Button>
              <Button
                variant="brand"
                onClick={() => setStep("confirm")}
                disabled={toInsert.length === 0 && (mode === "skip" || toMerge.length === 0)}
              >
                Continue
              </Button>
            </>
          )}
          {step === "confirm" && (
            <>
              <Button variant="outline" onClick={() => setStep("preview")}>Back</Button>
              <Button variant="brand" onClick={runImport}><Upload /> Confirm import</Button>
            </>
          )}
          {step === "done" && (
            <>
              <Button variant="outline" onClick={reset}>Import another file</Button>
              <Button variant="brand" onClick={() => close(false)}>Done</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RowsTable({ rows }: { rows: { row: PlannedRow; existing: boolean }[] }) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-muted-foreground">No valid rows to import.</p>;
  return (
    <div className="max-h-72 overflow-auto rounded-md border border-border">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-14">Row</TableHead>
            <TableHead>Email</TableHead>
            <TableHead className="hidden sm:table-cell">Name</TableHead>
            <TableHead>Details</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.slice(0, 100).map(({ row, existing }) => (
            <TableRow key={row.line}>
              <TableCell className="text-numeric text-xs text-muted-foreground">{row.line}</TableCell>
              <TableCell className="text-sm">
                {row.email} {existing && <Badge variant="warning" className="ml-1">exists</Badge>}
              </TableCell>
              <TableCell className="hidden text-sm text-muted-foreground sm:table-cell">
                {[row.first_name, row.last_name].filter(Boolean).join(" ") || "—"}
              </TableCell>
              <TableCell className="max-w-[260px] truncate text-xs text-muted-foreground">
                {[
                  row.status !== "active" ? `status: ${row.status}` : "",
                  ...Object.entries(row.custom_fields).map(([k, v]) => `${k}: ${v}`),
                  row.tags.length ? `tags: ${row.tags.join(", ")}` : "",
                ].filter(Boolean).join(" · ") || "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {rows.length > 100 && <p className="p-2 text-center text-xs text-muted-foreground">Showing first 100 of {rows.length} rows.</p>}
    </div>
  );
}

function IssuesTable({ issues, empty }: { issues: Issue[]; empty: string }) {
  if (!issues.length) return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="max-h-72 overflow-auto rounded-md border border-border">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-14">Row</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Reason</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {issues.slice(0, 200).map((i, idx) => (
            <TableRow key={`${i.line}-${idx}`}>
              <TableCell className="text-numeric text-xs text-muted-foreground">{i.line || "—"}</TableCell>
              <TableCell className="text-sm">{i.email || "—"}</TableCell>
              <TableCell className="text-sm text-muted-foreground">{i.reason}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {issues.length > 200 && <p className="p-2 text-center text-xs text-muted-foreground">Showing first 200 of {issues.length}.</p>}
    </div>
  );
}
