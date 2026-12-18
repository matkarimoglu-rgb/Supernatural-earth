import { createFileRoute } from "@tanstack/react-router";

import { CommandCenter } from "@/components/obsidian/CommandCenter";

const title = "Command Center — OBSIDIAN Earth Intelligence System";
const description =
  "OBSIDIAN command center: system status for the map engine, data vault and connectors.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CommandCenter,
});
