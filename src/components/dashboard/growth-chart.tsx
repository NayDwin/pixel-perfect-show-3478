import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Loader2 } from "lucide-react";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useWorkspace } from "@/lib/workspace";
import { useSubscribers } from "@/lib/data";

type Range = "7D" | "30D" | "90D";
const days: Record<Range, number> = { "7D": 7, "30D": 30, "90D": 90 };

export function GrowthChart() {
  const [range, setRange] = useState<Range>("30D");
  const { current } = useWorkspace();
  const { data: subs, isLoading, error } = useSubscribers(current?.id);

  const data = useMemo(() => {
    const list = subs ?? [];
    const n = days[range];
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    return Array.from({ length: n }, (_, i) => {
      const end = new Date(today.getTime() - (n - 1 - i) * 864e5);
      const t = end.getTime();
      const count = list.filter((s) => {
        const joined = new Date(s.subscribed_at).getTime() <= t;
        const left = s.unsubscribed_at && new Date(s.unsubscribed_at).getTime() <= t;
        return joined && !left;
      }).length;
      return {
        label: end.toLocaleDateString("en-US", n === 7 ? { weekday: "short" } : { month: "short", day: "numeric" }),
        subscribers: count,
      };
    });
  }, [subs, range]);

  const net = (data[data.length - 1]?.subscribers ?? 0) - (data[0]?.subscribers ?? 0);
  const empty = !isLoading && !error && (subs?.length ?? 0) === 0;

  return (
    <section className="surface-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Subscriber growth</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            <span className="font-medium text-success text-numeric">
              {net >= 0 ? "+" : ""}
              {net.toLocaleString()}
            </span>{" "}
            net new readers over the last {range === "7D" ? "7 days" : range === "30D" ? "30 days" : "90 days"}
          </p>
        </div>
        <Tabs value={range} onValueChange={(v) => setRange(v as Range)}>
          <TabsList className="h-8">
            {(["7D", "30D", "90D"] as Range[]).map((r) => (
              <TabsTrigger key={r} value={r} className="h-6 px-3 text-xs">
                {r}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <div className="mt-5 h-[260px] sm:h-[300px]">
        {isLoading ? (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : error ? (
          <div className="flex h-full items-center justify-center text-sm text-destructive">
            Couldn't load subscriber growth.
          </div>
        ) : empty ? (
          <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-border-strong text-sm text-muted-foreground">
            No subscribers yet — growth will appear here once people join.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ left: -12, right: 8, top: 4 }}>
              <defs>
                <linearGradient id="growth-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-brand)" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="var(--color-brand)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--color-border-strong)" strokeDasharray="4 4" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
                minTickGap={28}
                tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={40}
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 10,
                  border: "1px solid var(--color-border-strong)",
                  background: "var(--color-card)",
                  fontSize: 12,
                  boxShadow: "var(--shadow-card)",
                }}
                labelStyle={{ color: "var(--color-muted-foreground)" }}
                formatter={(v: number) => [v.toLocaleString(), "Subscribers"]}
              />
              <Area
                type="monotone"
                dataKey="subscribers"
                stroke="var(--color-brand)"
                strokeWidth={2}
                fill="url(#growth-fill)"
                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--color-card)" }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
