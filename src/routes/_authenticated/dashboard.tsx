import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { AppShell, useComposer } from "@/components/dashboard/app-shell";
import { MetricCards } from "@/components/dashboard/metric-cards";
import { GrowthChart } from "@/components/dashboard/growth-chart";
import { BroadcastsTable } from "@/components/dashboard/broadcasts-table";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useWorkspace } from "@/lib/workspace";
import { useCampaigns } from "@/lib/data";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — SIFer Mail" },
      {
        name: "description",
        content:
          "Track subscriber growth and campaign performance, then write and schedule your next email from one workspace.",
      },
      { property: "og:title", content: "Dashboard — SIFer Mail" },
      {
        property: "og:description",
        content: "Subscriber growth, campaign performance and an email composer in one workspace.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AppShell>
      <Dashboard />
    </AppShell>
  ),
});

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function Dashboard() {
  const openComposer = useComposer();
  const { profile } = useCurrentUser();
  const { current, canEdit } = useWorkspace();
  const { data: campaigns } = useCampaigns(current?.id);
  const name = profile?.display_name ?? "there";
  const weekAhead = Date.now() + 7 * 864e5;
  const scheduled = (campaigns ?? []).filter(
    (c) => c.status === "scheduled" && c.scheduled_at && new Date(c.scheduled_at).getTime() < weekAhead,
  ).length;
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">
            {greeting()}, {name}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {today} · {scheduled} {scheduled === 1 ? "post" : "posts"} scheduled this week
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link to="/subscribers">
              <Download /> Add Subscribers
            </Link>
          </Button>
          {canEdit && (
            <Button variant="brand" onClick={() => openComposer(null)}>
              <Plus /> Create Campaign
            </Button>
          )}
        </div>
      </div>

      <MetricCards />
      <GrowthChart />
      <BroadcastsTable onEdit={(c) => openComposer(c)} />
    </>
  );
}
