import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { DollarSign, MousePointerClick, MailOpen, Users, Loader2 } from "lucide-react";

import { useWorkspace } from "@/lib/workspace";
import { useEngagement, useSubscribers } from "@/lib/data";

export function MetricCards() {
  const { current } = useWorkspace();
  const subs = useSubscribers(current?.id);
  const eng = useEngagement(current?.id);

  const active = (subs.data ?? []).filter((s) => s.status === "active");
  // weekly new active subscribers over the last 12 weeks
  const now = Date.now();
  const spark = Array.from({ length: 12 }, (_, i) => {
    const end = now - (11 - i) * 7 * 864e5;
    return active.filter((s) => new Date(s.subscribed_at).getTime() <= end).length;
  });
  const monthAgo = now - 30 * 864e5;
  const newThisMonth = active.filter((s) => new Date(s.subscribed_at).getTime() >= monthAgo).length;

  const cards = [
    {
      key: "subs",
      icon: Users,
      label: "Total Subscribers",
      loading: subs.isLoading,
      error: subs.error,
      value: active.length.toLocaleString(),
      note: active.length ? `+${newThisMonth} this month` : "No subscribers yet",
      spark: active.length ? spark : null,
    },
    {
      key: "open",
      icon: MailOpen,
      label: "Average Open Rate",
      loading: eng.isLoading,
      error: eng.error,
      value: eng.data?.openRate != null ? `${eng.data.openRate.toFixed(1)}%` : "—",
      note: eng.data?.sent ? `across ${eng.data.sent} sent emails` : "No emails sent yet",
      spark: null,
    },
    {
      key: "ctr",
      icon: MousePointerClick,
      label: "Click-Through Rate",
      loading: eng.isLoading,
      error: eng.error,
      value: eng.data?.clickRate != null ? `${eng.data.clickRate.toFixed(1)}%` : "—",
      note: eng.data?.sent ? `across ${eng.data.sent} sent emails` : "No emails sent yet",
      spark: null,
    },
    {
      key: "rev",
      icon: DollarSign,
      label: "30-Day Revenue",
      loading: false,
      error: null,
      value: "—",
      note: "Paid plans not set up yet",
      spark: null,
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((m) => (
        <div
          key={m.key}
          className="surface-card group p-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-elevated"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">{m.label}</span>
            <span className="flex size-7 items-center justify-center rounded-md bg-muted text-muted-foreground transition-colors group-hover:bg-brand-soft group-hover:text-brand">
              <m.icon className="size-4" />
            </span>
          </div>

          {m.loading ? (
            <Loader2 className="mt-4 size-5 animate-spin text-muted-foreground" />
          ) : m.error ? (
            <p className="mt-3 text-sm text-destructive">Couldn't load</p>
          ) : (
            <p className="mt-3 text-3xl font-semibold text-numeric">{m.value}</p>
          )}

          <p className="mt-2 text-xs text-muted-foreground">{m.note}</p>

          <div className="mt-3 h-10">
            {m.spark && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={m.spark.map((v, i) => ({ i, v }))}>
                  <defs>
                    <linearGradient id={`spark-${m.key}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-success)" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="var(--color-success)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey="v"
                    stroke="var(--color-success)"
                    strokeWidth={1.75}
                    fill={`url(#spark-${m.key})`}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
