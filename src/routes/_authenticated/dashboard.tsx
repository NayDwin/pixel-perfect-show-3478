import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, Plus } from "lucide-react";
import { toast } from "sonner";

import { SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { AppSidebar } from "@/components/dashboard/app-sidebar";
import { TopBar } from "@/components/dashboard/top-bar";
import { MetricCards } from "@/components/dashboard/metric-cards";
import { GrowthChart } from "@/components/dashboard/growth-chart";
import { BroadcastsTable } from "@/components/dashboard/broadcasts-table";
import { ComposerDrawer } from "@/components/dashboard/composer-drawer";
import { useCurrentUser } from "@/hooks/use-current-user";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dispatch — Newsletter dashboard for Acme Media" },
      {
        name: "description",
        content:
          "Track subscriber growth, open rates and revenue, then write and schedule your next newsletter from one clean workspace.",
      },
      { property: "og:title", content: "Dispatch — Newsletter dashboard" },
      {
        property: "og:description",
        content:
          "Subscriber growth, open rates, broadcast performance and a distraction-free email composer in one workspace.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const [composerOpen, setComposerOpen] = useState(false);
  const { profile } = useCurrentUser();
  const name = profile?.display_name ?? "there";

  return (
    <TooltipProvider delayDuration={200}>
      <SidebarProvider>
        <div className="flex min-h-screen w-full bg-background">
          <AppSidebar onCompose={() => setComposerOpen(true)} />

          <div className="flex min-w-0 flex-1 flex-col">
            <TopBar />

            <main className="flex-1 space-y-5 px-4 py-5 sm:px-6 sm:py-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-semibold sm:text-3xl">Good morning, {name}</h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Friday, September 25, 2026 · 2 posts scheduled this week
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    onClick={() => toast("Subscriber import opens a CSV upload flow.")}
                  >
                    <Download /> Import Subscribers
                  </Button>
                  <Button variant="brand" onClick={() => setComposerOpen(true)}>
                    <Plus /> Create Campaign
                  </Button>
                </div>
              </div>

              <MetricCards />
              <GrowthChart />
              <BroadcastsTable onEdit={() => setComposerOpen(true)} />
            </main>
          </div>

          <ComposerDrawer open={composerOpen} onOpenChange={setComposerOpen} />
        </div>
      </SidebarProvider>
    </TooltipProvider>
  );
}
