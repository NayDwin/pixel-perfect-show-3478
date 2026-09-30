import { useState } from "react";
import { Eye, Loader2, Pencil } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useWorkspace } from "@/lib/workspace";
import { formatDate, useCampaigns, useEngagement, type Campaign } from "@/lib/data";

const statusVariant = {
  sent: "success",
  sending: "brand",
  scheduled: "brand",
  draft: "neutral",
  cancelled: "warning",
} as const;

function delivery(c: Campaign) {
  if (c.sent_at) return formatDate(c.sent_at);
  if (c.status === "scheduled" && c.scheduled_at) return formatDate(c.scheduled_at, true);
  return `Edited ${formatDate(c.updated_at)}`;
}

export function BroadcastsTable({ onEdit }: { onEdit: (c: Campaign) => void }) {
  const [preview, setPreview] = useState<Campaign | null>(null);
  const { current, canEdit } = useWorkspace();
  const { data, isLoading, error } = useCampaigns(current?.id);
  const eng = useEngagement(current?.id);
  const rows = (data ?? []).slice(0, 10);

  const rate = (id: string, key: "opened" | "clicked") => {
    const c = eng.data?.byCampaign[id];
    return c && c.sent ? `${((c[key] / c.sent) * 100).toFixed(1)}%` : "—";
  };

  return (
    <section className="surface-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-strong px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="text-base font-semibold">Recent broadcasts</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Sent, scheduled and in-progress drafts
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
        </div>
      ) : error ? (
        <p className="px-5 py-10 text-center text-sm text-destructive">
          Couldn't load campaigns: {(error as Error).message}
        </p>
      ) : rows.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted-foreground">
          No campaigns yet. Use “Create Campaign” to write your first one.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="min-w-[280px]">Campaign</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="whitespace-nowrap">Delivery</TableHead>
                <TableHead className="text-right">Open</TableHead>
                <TableHead className="text-right">Clicks</TableHead>
                <TableHead className="w-[120px] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((b) => (
                <TableRow key={b.id} className="group transition-colors hover:bg-muted/50">
                  <TableCell className="py-3">
                    <p className="font-medium">{b.title}</p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                      {b.subject || "No subject yet"}
                    </p>
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant[b.status]} className="capitalize">
                      {b.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                    {delivery(b)}
                  </TableCell>
                  <TableCell className="text-right text-sm text-numeric">{rate(b.id, "opened")}</TableCell>
                  <TableCell className="text-right text-sm text-numeric">{rate(b.id, "clicked")}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-0.5 opacity-0 transition-opacity duration-200 focus-within:opacity-100 group-hover:opacity-100">
                      <IconAction label="Quick preview" onClick={() => setPreview(b)}>
                        <Eye />
                      </IconAction>
                      {canEdit && b.status !== "sent" && (
                        <IconAction label="Edit" onClick={() => onEdit(b)}>
                          <Pencil />
                        </IconAction>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={preview !== null} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{preview?.title}</DialogTitle>
            <DialogDescription>{preview?.subject || "No subject yet"}</DialogDescription>
          </DialogHeader>
          <div className="max-h-[50vh] overflow-y-auto whitespace-pre-wrap rounded-lg border border-border-strong bg-background p-4 text-sm leading-relaxed text-muted-foreground">
            {preview?.content || "This campaign has no content yet."}
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function IconAction({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8" onClick={onClick}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
