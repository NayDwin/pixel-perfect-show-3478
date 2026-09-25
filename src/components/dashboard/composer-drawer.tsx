import { useState } from "react";
import {
  Bold,
  Check,
  ChevronRight,
  Heading1,
  Heading2,
  Image,
  Italic,
  Minus,
  Monitor,
  MousePointerSquareDashed,
  Send,
  Smartphone,
  Sliders,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { segments } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const tools = [
  { icon: Bold, label: "Bold" },
  { icon: Italic, label: "Italic" },
  { icon: Heading1, label: "Heading 1" },
  { icon: Heading2, label: "Heading 2" },
  { icon: Image, label: "Image block" },
  { icon: MousePointerSquareDashed, label: "Button block" },
  { icon: Minus, label: "Divider" },
];

export function ComposerDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [subject, setSubject] = useState("Three charts that explain the ad-spend slowdown");
  const [snippet, setSnippet] = useState("Plus: the pricing page that doubled conversions.");
  const [device, setDevice] = useState("desktop");
  const [railOpen, setRailOpen] = useState(true);
  const [segment, setSegment] = useState("engaged");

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
            <Badge variant="neutral" className="mt-1 shrink-0">
              Draft
            </Badge>
          </div>

          <div className="flex min-h-0 flex-1">
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex items-center gap-0.5 border-b border-border-strong px-3 py-2 sm:px-6">
                {tools.map((t) => (
                  <Tooltip key={t.label}>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        onClick={() => toast(`${t.label} applied.`)}
                      >
                        <t.icon />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{t.label}</TooltipContent>
                  </Tooltip>
                ))}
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
                  <h1 className="text-2xl font-semibold">The ad-spend slowdown, charted</h1>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    Ad budgets moved again this quarter, and the winners were not the platforms
                    everyone expected. We pulled numbers from 42 independent publishers to see where
                    the money actually landed.
                  </p>
                  <h2 className="mt-6 text-lg font-semibold">1. Newsletters held their CPMs</h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Owned audiences kept pricing power while programmatic inventory fell 14%. The
                    publishers who raised rates did it on open-rate proof, not reach.
                  </p>
                  <div className="mt-5 rounded-lg border border-dashed border-border-strong p-6 text-center text-sm text-muted-foreground">
                    Image block — drop a chart here
                  </div>
                  <Button variant="brand" className="mt-5">
                    Read the full breakdown
                  </Button>
                  <Separator className="my-6" />
                  <p className="text-xs text-muted-foreground">
                    You're receiving this because you subscribed to Acme Media.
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
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      onClick={() => setRailOpen(false)}
                    >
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
                        {segments.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.label} · {s.count}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-muted-foreground">Schedule</p>
                    <div className="grid grid-cols-2 gap-2">
                      <Input type="date" defaultValue="2026-09-28" />
                      <Input type="time" defaultValue="08:00" />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Delivered in each reader's local morning.
                    </p>
                  </div>

                  <div className="rounded-lg bg-brand-soft p-3">
                    <p className="text-xs font-medium text-brand">Estimated reach</p>
                    <p className="mt-1 text-xl font-semibold text-numeric">
                      {segments.find((s) => s.id === segment)?.count}
                    </p>
                    <p className="mt-0.5 text-xs text-brand/80">
                      Based on 30-day engagement history
                    </p>
                  </div>
                </div>
              )}
            </aside>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border-strong bg-card px-4 py-3 sm:px-6">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Check className="size-3.5 text-success" /> Draft saved just now
            </span>
            <div className="ml-auto flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => toast("Test email sent to alex@acmemedia.co")}
              >
                <Send /> Send test
              </Button>
              <Button
                variant="brand"
                size="sm"
                onClick={() => {
                  toast.success("Scheduled for Sep 28, 08:00");
                  onOpenChange(false);
                }}
              >
                Schedule post
              </Button>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
