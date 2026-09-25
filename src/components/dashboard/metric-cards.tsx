import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { ArrowDownRight, ArrowUpRight, DollarSign, MousePointerClick, MailOpen, Users } from "lucide-react";

import { metrics } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const icons: Record<string, typeof Users> = {
  subs: Users,
  open: MailOpen,
  ctr: MousePointerClick,
  rev: DollarSign,
};

export function MetricCards() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map((m) => {
        const Icon = icons[m.key] ?? Users;
        const Arrow = m.positive ? ArrowUpRight : ArrowDownRight;
        return (
          <div
            key={m.key}
            className="surface-card group p-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-elevated"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">{m.label}</span>
              <span className="flex size-7 items-center justify-center rounded-md bg-muted text-muted-foreground transition-colors group-hover:bg-brand-soft group-hover:text-brand">
                <Icon className="size-4" />
              </span>
            </div>

            <p className="mt-3 text-3xl font-semibold text-numeric">{m.value}</p>

            <div className="mt-2 flex items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-semibold",
                  m.positive ? "bg-success-soft text-success" : "bg-warning-soft text-warning",
                )}
              >
                <Arrow className="size-3" />
                {m.delta}
              </span>
              <span className="text-xs text-muted-foreground">{m.deltaLabel}</span>
            </div>

            <div className="mt-3 h-10">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={m.spark.map((v, i) => ({ i, v }))}>
                  <defs>
                    <linearGradient id={`spark-${m.key}`} x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor={m.positive ? "var(--color-success)" : "var(--color-warning)"}
                        stopOpacity={0.28}
                      />
                      <stop
                        offset="100%"
                        stopColor={m.positive ? "var(--color-success)" : "var(--color-warning)"}
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey="v"
                    stroke={m.positive ? "var(--color-success)" : "var(--color-warning)"}
                    strokeWidth={1.75}
                    fill={`url(#spark-${m.key})`}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      })}
    </div>
  );
}
