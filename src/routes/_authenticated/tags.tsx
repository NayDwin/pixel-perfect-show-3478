import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2, MoreHorizontal, Plus, Search, Tag as TagIcon } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/dashboard/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useWorkspace } from "@/lib/workspace";
import { formatDate, useDeleteTag, useSaveTag, useTagsWithCounts } from "@/lib/data";

export const Route = createFileRoute("/_authenticated/tags")({
  head: () => ({
    meta: [
      { title: "Tags — SIFer Mail" },
      { name: "description", content: "Create, rename and delete the tags used to organise your subscribers." },
      { property: "og:title", content: "Tags — SIFer Mail" },
      { property: "og:description", content: "Organise your audience with tags in SIFer Mail." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AppShell>
      <TagsPage />
    </AppShell>
  ),
});

type TagRow = { id: string; name: string; count: number; created_at: string };

function TagsPage() {
  const { current, canEdit } = useWorkspace();
  const { data, isLoading, error } = useTagsWithCounts(current?.id);
  const save = useSaveTag(current?.id);
  const del = useDeleteTag(current?.id);
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState<{ id?: string; name: string } | null>(null);
  const [toDelete, setToDelete] = useState<TagRow | null>(null);

  const rows = (data ?? []).filter((t) => t.name.toLowerCase().includes(q.toLowerCase()));

  async function submit() {
    if (!draft) return;
    try {
      const name = await save.mutateAsync({ ...draft, existing: data ?? [] });
      toast.success(draft.id ? `Renamed to "${name}"` : `Tag "${name}" created`);
      setDraft(null);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    try {
      await del.mutateAsync(toDelete.id);
      toast.success(`Tag "${toDelete.name}" deleted`);
      setToDelete(null);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Tags</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {data ? `${data.length} tag${data.length === 1 ? "" : "s"} in this workspace` : " "}
          </p>
        </div>
        {canEdit && (
          <Button variant="brand" onClick={() => setDraft({ name: "" })}>
            <Plus /> New Tag
          </Button>
        )}
      </div>

      <section className="surface-card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border-strong px-4 py-3 sm:px-5">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tags" className="pl-8" />
          </div>
          <p className="w-full text-xs text-muted-foreground sm:w-auto">
            Assign tags from the <Link to="/subscribers" className="underline underline-offset-2">Audience</Link> page.
          </p>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : error ? (
          <p className="py-10 text-center text-sm text-destructive">Couldn't load tags: {(error as Error).message}</p>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
            <TagIcon className="size-6" />
            {data?.length ? "No tags match your search." : "No tags yet. Create one to start organising subscribers."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Name</TableHead>
                  <TableHead>Subscribers</TableHead>
                  <TableHead className="hidden sm:table-cell">Created</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell>
                      <Badge variant="brand">{t.name}</Badge>
                    </TableCell>
                    <TableCell className="text-numeric text-sm">{t.count}</TableCell>
                    <TableCell className="hidden text-sm text-muted-foreground sm:table-cell">
                      {formatDate(t.created_at)}
                    </TableCell>
                    <TableCell>
                      {canEdit && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for tag ${t.name}`}>
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => setDraft({ id: t.id, name: t.name })}>Rename</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive" onClick={() => setToDelete(t)}>
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <Dialog open={draft !== null} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Rename tag" : "New tag"}</DialogTitle>
          </DialogHeader>
          {draft && (
            <form
              id="tag-form"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <Input
                autoFocus
                aria-label="Tag name"
                placeholder="Tag name"
                maxLength={50}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </form>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <Button variant="brand" type="submit" form="tag-form" disabled={save.isPending || !draft?.name.trim()}>
              {save.isPending && <Loader2 className="animate-spin" />} Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={toDelete !== null} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete tag "{toDelete?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              {toDelete?.count
                ? `It will be removed from ${toDelete.count} subscriber${toDelete.count === 1 ? "" : "s"}. `
                : ""}
              The subscribers themselves are not deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
              disabled={del.isPending}
            >
              {del.isPending && <Loader2 className="animate-spin" />} Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
