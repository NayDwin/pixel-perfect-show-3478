import { useState } from "react";
import { Upload } from "lucide-react";
import { CsvImportDialog } from "@/components/audience/csv-import-dialog";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, MoreHorizontal, Plus, Search } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/dashboard/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useWorkspace } from "@/lib/workspace";
import {
  customFieldEntries,
  formatDate,
  useDeleteSubscriber,
  useSaveSubscriber,
  useSubscribers,
  useTags,
  useSetSubscriberTags,
  type SubscriberWithTags,
  type Subscriber,
  type SubscriberStatus,
} from "@/lib/data";

export const Route = createFileRoute("/_authenticated/subscribers")({
  head: () => ({
    meta: [
      { title: "Subscribers — SIFer Mail" },
      { name: "description", content: "View, add and manage the subscribers in your workspace." },
      { property: "og:title", content: "Subscribers — SIFer Mail" },
      { property: "og:description", content: "Manage your audience in SIFer Mail." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AppShell>
      <SubscribersPage />
    </AppShell>
  ),
});

const statuses: SubscriberStatus[] = ["active", "unsubscribed", "bounced", "suppressed"];
const variant = { active: "success", unsubscribed: "neutral", bounced: "warning", suppressed: "warning" } as const;

type Draft = { id?: string; email: string; first_name: string; last_name: string; status: SubscriberStatus };

function SubscribersPage() {
  const { current, canEdit } = useWorkspace();
  const { data, isLoading, error } = useSubscribers(current?.id);
  const tagsQ = useTags(current?.id);
  const save = useSaveSubscriber(current?.id);
  const del = useDeleteSubscriber(current?.id);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | SubscriberStatus>("all");
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [importing, setImporting] = useState(false);
  const setTags = useSetSubscriberTags(current?.id);
  const [tagging, setTagging] = useState<SubscriberWithTags | null>(null);
  const [picked, setPicked] = useState<string[]>([]);

  async function saveTags() {
    if (!tagging) return;
    try {
      await setTags.mutateAsync({ subscriberId: tagging.id, current: tagging.tags.map((t) => t.id), next: picked });
      toast.success("Tags updated");
      setTagging(null);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const rows = (data ?? []).filter(
    (s) =>
      (filter === "all" || s.status === filter) &&
      (tagFilter === "all" ||
        (tagFilter === "none" ? s.tags.length === 0 : s.tags.some((t) => t.id === tagFilter))) &&
      `${s.email} ${s.first_name ?? ""} ${s.last_name ?? ""}`.toLowerCase().includes(q.toLowerCase()),
  );

  async function submit() {
    if (!draft) return;
    if (!/^\S+@\S+\.\S+$/.test(draft.email.trim())) { toast.error("Enter a valid email address."); return; }
    try {
      await save.mutateAsync(draft);
      toast.success(draft.id ? "Subscriber updated" : "Subscriber added");
      setDraft(null);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function setStatus(s: Subscriber, status: SubscriberStatus) {
    try {
      await save.mutateAsync({ ...s, status, unsubscribed_at: null });
      toast.success(`Marked as ${status}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function remove(s: Subscriber) {
    if (!confirm(`Delete ${s.email}? This cannot be undone.`)) return;
    try {
      await del.mutateAsync(s.id);
      toast.success("Subscriber deleted");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Subscribers</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {data ? `${data.length} total · ${data.filter((s) => s.status === "active").length} active` : " "}
          </p>
        </div>
        {canEdit && current && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setImporting(true)}>
              <Upload /> Import CSV
            </Button>
            <Button
              variant="brand"
              onClick={() => setDraft({ email: "", first_name: "", last_name: "", status: "active" })}
            >
              <Plus /> Add Subscriber
            </Button>
            <CsvImportDialog open={importing} onOpenChange={setImporting} workspaceId={current.id} />
          </div>
        )}
      </div>

      <section className="surface-card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border-strong px-4 py-3 sm:px-5">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email or name" className="pl-8" />
          </div>
          <Select value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {statuses.map((s) => (
                <SelectItem key={s} value={s} className="capitalize">
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={tagFilter} onValueChange={setTagFilter} disabled={tagsQ.isLoading}>
            <SelectTrigger className="w-40" aria-label="Filter by tag">
              <SelectValue placeholder="All tags" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All tags</SelectItem>
              <SelectItem value="none">No tags</SelectItem>
              {(tagsQ.data ?? []).map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {tagsQ.error && <span className="text-xs text-destructive">Couldn't load tags</span>}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : error ? (
          <p className="py-10 text-center text-sm text-destructive">Couldn't load subscribers: {(error as Error).message}</p>
        ) : rows.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            {data?.length ? "No subscribers match your search." : "No subscribers yet. Add your first one."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Email</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Tags</TableHead>
                  <TableHead>Custom fields</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((s) => {
                  const fields = customFieldEntries(s);
                  return (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.email}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {[s.first_name, s.last_name].filter(Boolean).join(" ") || "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={variant[s.status]} className="capitalize">
                        {s.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {s.tags.length ? (
                        <div className="flex max-w-[220px] flex-wrap gap-1">
                          {s.tags.map((t) => (
                            <Badge key={t.id} variant="brand">{t.name}</Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {fields.length ? (
                        <div className="flex max-w-[260px] flex-wrap gap-1 text-xs" title={fields.map(([k, v]) => `${k}: ${v}`).join("\n")}>
                          {fields.slice(0, 2).map(([k, v]) => (
                            <span key={k} className="max-w-[160px] truncate rounded border border-border px-1.5 py-0.5">
                              <span className="text-muted-foreground">{k}:</span> {v}
                            </span>
                          ))}
                          {fields.length > 2 && (
                            <span className="rounded border border-border px-1.5 py-0.5 text-muted-foreground">+{fields.length - 2}</span>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm capitalize text-muted-foreground">{s.source}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(s.subscribed_at)}</TableCell>
                    <TableCell>
                      {canEdit && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for ${s.email}`}>
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() =>
                                setDraft({
                                  id: s.id,
                                  email: s.email,
                                  first_name: s.first_name ?? "",
                                  last_name: s.last_name ?? "",
                                  status: s.status,
                                })
                              }
                            >
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                setTagging(s);
                                setPicked(s.tags.map((t) => t.id));
                              }}
                            >
                              Manage tags
                            </DropdownMenuItem>
                            {statuses
                              .filter((st) => st !== s.status)
                              .map((st) => (
                                <DropdownMenuItem key={st} onClick={() => setStatus(s, st)} className="capitalize">
                                  Mark as {st}
                                </DropdownMenuItem>
                              ))}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive" onClick={() => remove(s)}>
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <Dialog open={draft !== null} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Edit subscriber" : "Add subscriber"}</DialogTitle>
          </DialogHeader>
          {draft && (
            <div className="space-y-3">
              <Input
                placeholder="Email"
                type="email"
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  placeholder="First name"
                  value={draft.first_name}
                  onChange={(e) => setDraft({ ...draft, first_name: e.target.value })}
                />
                <Input
                  placeholder="Last name"
                  value={draft.last_name}
                  onChange={(e) => setDraft({ ...draft, last_name: e.target.value })}
                />
              </div>
              <Select value={draft.status} onValueChange={(v) => setDraft({ ...draft, status: v as SubscriberStatus })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statuses.map((s) => (
                    <SelectItem key={s} value={s} className="capitalize">
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <Button variant="brand" onClick={submit} disabled={save.isPending}>
              {save.isPending && <Loader2 className="animate-spin" />} Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={tagging !== null} onOpenChange={(o) => !o && setTagging(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Tags for {tagging?.email}</DialogTitle>
          </DialogHeader>
          {tagsQ.isLoading ? (
            <div className="flex justify-center py-6 text-muted-foreground">
              <Loader2 className="size-5 animate-spin" />
            </div>
          ) : !tagsQ.data?.length ? (
            <p className="py-4 text-sm text-muted-foreground">
              No tags yet.{" "}
              <Link to="/tags" className="underline underline-offset-2">
                Create one on the Tags page
              </Link>
              .
            </p>
          ) : (
            <div className="max-h-72 space-y-1 overflow-y-auto">
              {tagsQ.data.map((t) => (
                <label key={t.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                  <Checkbox
                    checked={picked.includes(t.id)}
                    onCheckedChange={(c) =>
                      setPicked((p) => (c ? [...new Set([...p, t.id])] : p.filter((x) => x !== t.id)))
                    }
                  />
                  {t.name}
                </label>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setTagging(null)}>
              Cancel
            </Button>
            <Button variant="brand" onClick={saveTags} disabled={setTags.isPending || !tagsQ.data?.length}>
              {setTags.isPending && <Loader2 className="animate-spin" />} Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
