export type BroadcastStatus = "Sent" | "Scheduled" | "Draft";

export interface Broadcast {
  id: string;
  title: string;
  subject: string;
  status: BroadcastStatus;
  date: string;
  openRate: number | null;
  clickRate: number | null;
}

export const broadcasts: Broadcast[] = [
  {
    id: "b1",
    title: "The Weekly Dispatch #142",
    subject: "Inside the AI funding boom (and who's left out)",
    status: "Sent",
    date: "Sep 24, 2026",
    openRate: 52.4,
    clickRate: 11.2,
  },
  {
    id: "b2",
    title: "Founder Interview: Mira Okafor",
    subject: "How Mira scaled Ledgerly to $40M ARR without ads",
    status: "Sent",
    date: "Sep 21, 2026",
    openRate: 48.9,
    clickRate: 9.6,
  },
  {
    id: "b3",
    title: "The Weekly Dispatch #143",
    subject: "Three charts that explain the ad-spend slowdown",
    status: "Scheduled",
    date: "Sep 28, 2026 · 08:00",
    openRate: null,
    clickRate: null,
  },
  {
    id: "b4",
    title: "Q3 Subscriber Report",
    subject: "What 14,820 readers told us about paid tiers",
    status: "Draft",
    date: "Last edited 2h ago",
    openRate: null,
    clickRate: null,
  },
  {
    id: "b5",
    title: "Tooling Teardown: Notion vs Linear",
    subject: "We rebuilt our roadmap twice. Here's what stuck.",
    status: "Sent",
    date: "Sep 17, 2026",
    openRate: 44.1,
    clickRate: 7.8,
  },
  {
    id: "b6",
    title: "Welcome Series · Email 1",
    subject: "You're in. Here's where to start.",
    status: "Draft",
    date: "Last edited yesterday",
    openRate: null,
    clickRate: null,
  },
];

export type Range = "7D" | "30D" | "90D";

const build = (points: number, start: number, step: number, labelFor: (i: number) => string) =>
  Array.from({ length: points }, (_, i) => ({
    label: labelFor(i),
    subscribers: Math.round(
      start + step * i + Math.sin(i / 1.7) * step * 2.2 + (i % 3 === 0 ? step * 0.8 : 0),
    ),
  }));

export const growthData: Record<Range, { label: string; subscribers: number }[]> = {
  "7D": build(7, 14490, 48, (i) => ["Fri", "Sat", "Sun", "Mon", "Tue", "Wed", "Thu"][i] ?? ""),
  "30D": build(30, 13210, 55, (i) => `Day ${i + 1}`),
  "90D": build(90, 9840, 56, (i) => `D${i + 1}`),
};

export const metrics = [
  {
    key: "subs",
    label: "Total Subscribers",
    value: "14,820",
    delta: "+12.4%",
    deltaLabel: "this month",
    positive: true,
    spark: [42, 45, 44, 50, 55, 53, 61, 64, 69, 72, 78, 84],
  },
  {
    key: "open",
    label: "Average Open Rate",
    value: "46.8%",
    delta: "+2.1%",
    deltaLabel: "vs benchmark",
    positive: true,
    spark: [38, 41, 40, 44, 43, 46, 45, 48, 47, 46, 49, 47],
  },
  {
    key: "ctr",
    label: "Click-Through Rate",
    value: "8.4%",
    delta: "-0.3%",
    deltaLabel: "last 30 days",
    positive: false,
    spark: [11, 10, 10, 9, 9.5, 8.8, 9.1, 8.6, 8.9, 8.2, 8.5, 8.4],
  },
  {
    key: "rev",
    label: "30-Day Revenue",
    value: "$2,840.00",
    delta: "+18.7%",
    deltaLabel: "payout pending",
    positive: true,
    spark: [12, 14, 13, 17, 19, 18, 22, 25, 24, 28, 31, 34],
  },
];

export const segments = [
  { id: "all", label: "All subscribers", count: "14,820" },
  { id: "engaged", label: "Engaged (30d opens)", count: "8,412" },
  { id: "paid", label: "Paid members", count: "1,204" },
  { id: "new", label: "Joined this week", count: "336" },
];

export const notifications = [
  { id: "n1", text: "The Weekly Dispatch #142 finished sending to 14,102 readers.", time: "2h ago" },
  { id: "n2", text: "Mira Okafor upgraded to the annual paid tier.", time: "5h ago" },
  { id: "n3", text: "Automation “Welcome Series” enrolled 336 new subscribers.", time: "Yesterday" },
];

export const searchItems = [
  "Write new post",
  "Import subscribers",
  "View analytics",
  "The Weekly Dispatch #143",
  "Q3 Subscriber Report",
  "Paid members segment",
  "Billing & plan",
];
