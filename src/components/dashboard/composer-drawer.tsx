import { useState } from "react";
import { Check, ChevronRight, Loader2, Monitor, Save, Sliders, Smartphone } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace";
import { useSaveCampaign, useSegments, useSubscribers, type Campaign } from "@/lib/data";

const pad = (n: number) => String(n).padStart(2, "0");
function splitLocal(iso: string | null) {
  if (!iso) return { date: "", time: "08:00" };
  const d = new Date(iso);
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

export function ComposerDrawer({
  open,
  onOpenChange,
  campaign,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaign: Campaign | null;
}) {
  const { current } = useWorkspace();
  const segments = useSegments(current?.id);
  const subs = useSubscribers(current?.id);
  const save = useSaveCampaign(current?.id);

  const [id, setId] = useState<string | undefined>(campaign?.id);
  const [status, setStatus] = useState(campaign?.status ?? "draft");
  const [title, setTitle] = useState(campaign?.title ?? "");
  const [subject, setSubject] = useState(campaign?.subject ?? "");
  const [snippet, setSnippet] = useState(campaign?.preview_text ?? "");
  const [content, setContent] = useState(campaign?.content ?? "");
  const [segment, setSegment] = useState(campaign?.segment_id ?? "all");
  const initial = splitLocal(campaign?.scheduled_at ?? null);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [device, setDevice] = useState("desktop");
  const [railOpen, setRailOpen] = useState(true);
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  const reach = (subs.data ?? []).filter((s) => s.status === "active").length;

  async function persist(schedule: boolean) {
    let scheduled_at: string | null = null;
    if (schedule) {
      if (!date) { toast.error("Pick a date to schedule this campaign."); return; }
      const when = new Date(`${date}T${time || "08:00"}`);
      if (when.getTime() < Date.now()) { toast.error("Schedule time must be in the future."); return; }
      scheduled_at = when.toISOString();
    } else if (date) {
      scheduled_at = new Date(`${date}T${time || "08:00"}`).toISOString();
    }
    try {
      const row = await save.mutateAsync({
        id,
        title,
        subject,
        preview_text: snippet,
        content,
        segment_id: segment === "all" ? null : segment,
        scheduled_at,
        status: schedule ? "scheduled" : "draft",
      });
      setId(row.id);
      setStatus(row.status);
      setSavedAt(new Date());
      if (schedule) {
        toast.success(`Scheduled for ${new Date(scheduled_at!).toLocaleString()} (no email is sent yet)`);
        onOpenChange(false);
      } else toast.success("Draft saved");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full p-0 sm:max-w-5xl">
        <SheetTitle className="sr-only">Email composer</SheetTitle>

        <div className="flex h-full flex-col">
          <div className="flex items-start gap-3 border-b border-border-strong px-4 py-3.5 pr-12 sm:px-6 sm:pr-14">
            <div className="min-w-0 flex-1 space-y-1.5">
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject line"
                className="h-auto border-0 bg-transparent px-0 text-lg font-semibold shadow-none focus-visible:ring-0"
              />
              <Input
                value={snippet}
                onChange={(e) => setSnippet(e.target.value)}
                placeholder="Preview snippet"
                className="h-auto border-0 bg-transparent px-0 text-sm text-muted-foreground shadow-none focus-visible:ring-0"
              />
            </div>
            <Badge variant={status === "scheduled" ? "brand" : "neutral"} className="mt-1 shrink-0 capitalize">
              {status}
            </Badge>
          </div>

          <div className="flex min-h-0 flex-1">
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex items-center gap-0.5 border-b border-border-strong px-3 py-2 sm:px-6">
                <div className="ml-auto flex items-center gap-2">
                  <Tabs value={device} onValueChange={setDevice}>
                    <TabsList className="h-8">
                      <TabsTrigger value="desktop" className="h-6 gap-1.5 px-2.5 text-xs">
                        <Monitor className="size-3.5" /> Desktop
                      </TabsTrigger>
                      <TabsTrigger value="mobile" className="h-6 gap-1.5 px-2.5 text-xs">
                        <Smartphone className="size-3.5" /> Mobile
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 lg:hidden"
                    onClick={() => setRailOpen((v) => !v)}
                  >
                    <Sliders />
                  </Button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto bg-background px-4 py-6 sm:px-8">
                <div
                  className={cn(
                    "mx-auto rounded-xl bg-card p-6 shadow-card transition-all duration-300",
                    device === "mobile" ? "max-w-sm" : "max-w-2xl",
                  )}
                >
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Campaign title"
                    className="w-full bg-transparent text-2xl font-semibold outline-none placeholder:text-muted-foreground/60"
                  />
                  <textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Start writing your email…"
                    className="mt-3 min-h-[320px] w-full resize-none bg-transparent text-sm leading-relaxed outline-none placeholder:text-muted-foreground/60"
                  />
                  <p className="mt-4 border-t border-border-strong pt-4 text-xs text-muted-foreground">
                    You're receiving this because you subscribed to {current?.name}.
                  </p>
                </div>
              </div>
            </div>

            <aside
              className={cn(
                "shrink-0 overflow-y-auto border-l border-border-strong bg-card transition-all duration-300",
                railOpen ? "w-72 p-4" : "w-0 p-0",
                "hidden lg:block",
              )}
            >
              {railOpen && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Send settings</h3>
                    <Button variant="ghost" size="icon" className="size-7" onClick={() => setRailOpen(false)}>
                      <ChevronRight />
                    </Button>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-muted-foreground">Audience segment</p>
                    <Select value={segment} onValueChange={setSegment}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All active subscribers</SelectItem>
                        {(segments.data ?? []).map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-muted-foreground">Schedule</p>
                    <div className="grid grid-cols-2 gap-2">
                      <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                      <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
                    </div>
                  </div>

                  <div className="rounded-lg bg-brand-soft p-3">
                    <p className="text-xs font-medium text-brand">Estimated reach</p>
                    <p className="mt-1 text-xl font-semibold text-numeric">
                      {subs.isLoading ? "…" : reach.toLocaleString()}
                    </p>
                    <p className="mt-0.5 text-xs text-brand/80">Active subscribers in this workspace</p>
                  </div>
                </div>
              )}
            </aside>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border-strong bg-card px-4 py-3 sm:px-6">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {savedAt ? (
                <>
                  <Check className="size-3.5 text-success" /> Saved at {savedAt.toLocaleTimeString()}
                </>
              ) : id ? (
                "Saved draft"
              ) : (
                "Not saved yet"
              )}
            </span>
            <div className="ml-auto flex gap-2">
              <Button variant="outline" size="sm" disabled={save.isPending} onClick={() => persist(false)}>
                {save.isPending ? <Loader2 className="animate-spin" /> : <Save />} Save draft
              </Button>
              <Button variant="brand" size="sm" disabled={save.isPending} onClick={() => persist(true)}>
                Schedule post
              </Button>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
