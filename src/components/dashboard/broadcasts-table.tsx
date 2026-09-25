import { useState } from "react";
import { BarChart3, Eye, Pencil } from "lucide-react";
import { toast } from "sonner";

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
import { broadcasts, type Broadcast } from "@/lib/mock-data";

const statusVariant = {
  Sent: "success",
  Scheduled: "brand",
  Draft: "neutral",
} as const;

export function BroadcastsTable({ onEdit }: { onEdit: () => void }) {
  const [preview, setPreview] = useState<Broadcast | null>(null);

  return (
    <section className="surface-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-strong px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="text-base font-semibold">Recent broadcasts</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Sent, scheduled and in-progress drafts
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => toast("Showing all broadcasts soon.")}>
          View all
        </Button>
      </div>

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
            {broadcasts.map((b) => (
              <TableRow key={b.id} className="group transition-colors hover:bg-muted/50">
                <TableCell className="py-3">
                  <p className="font-medium">{b.title}</p>
                  <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{b.subject}</p>
                </TableCell>
                <TableCell>
                  <Badge variant={statusVariant[b.status]}>{b.status}</Badge>
                </TableCell>
                <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                  {b.date}
                </TableCell>
                <TableCell className="text-right text-sm text-numeric">
                  {b.openRate !== null ? `${b.openRate}%` : "—"}
                </TableCell>
                <TableCell className="text-right text-sm text-numeric">
                  {b.clickRate !== null ? `${b.clickRate}%` : "—"}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-0.5 opacity-0 transition-opacity duration-200 focus-within:opacity-100 group-hover:opacity-100">
                    <IconAction label="Quick preview" onClick={() => setPreview(b)}>
                      <Eye />
                    </IconAction>
                    <IconAction label="Edit" onClick={onEdit}>
                      <Pencil />
                    </IconAction>
                    <IconAction
                      label="Analytics"
                      onClick={() => toast(`Opening analytics for “${b.title}”.`)}
                    >
                      <BarChart3 />
                    </IconAction>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={preview !== null} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{preview?.title}</DialogTitle>
            <DialogDescription>{preview?.subject}</DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-border-strong bg-background p-4 text-sm leading-relaxed">
            <p className="font-semibold">Hey reader,</p>
            <p className="mt-2 text-muted-foreground">
              Ad budgets moved again this quarter, and the winners were not the platforms everyone
              expected. We pulled numbers from 42 independent publishers to see where the money
              actually landed — plus a short teardown of the pricing page that doubled one team's
              conversions.
            </p>
            <p className="mt-3 text-muted-foreground">
              Three charts, four takeaways, and one thing we got wrong last month.
            </p>
            <Button variant="brand" size="sm" className="mt-4">
              Read the full issue
            </Button>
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
