import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dispatch — Newsletter platform" },
      { name: "description", content: "Write, schedule and measure your newsletter in one workspace." },
      { property: "og:title", content: "Dispatch — Newsletter platform" },
      { property: "og:description", content: "Write, schedule and measure your newsletter in one workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
});
