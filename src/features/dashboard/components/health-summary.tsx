"use client";

import { Droplets, Flame, Footprints, Moon } from "lucide-react";

import { Block, Row } from "@/components/ui/plate-parts";
import { AskAiLink } from "@/features/ai/components/ask-ai-link";
import { useHealthStats } from "@/features/health/hooks/useHealthStats";
import { useCurrentEmail } from "@/hooks/use-auth-email";

export function HealthSummary() {
  const { stats, isLoading } = useHealthStats(useCurrentEmail());
  if (isLoading) return null;
  if (!stats) return <Block title="Health" data-cy="health-summary-card"><p className="py-3 text-muted-foreground">No data yet.</p></Block>;

  const { sleep, steps, calories, water } = stats.averages;
  const metrics = [
    { title: "Sleep", icon: Moon, value: sleep && `${sleep.toFixed(1)} h`, target: "Goal 8 h", level: (sleep || 0) / 8 },
    { title: "Steps", icon: Footprints, value: steps && Math.round(steps).toLocaleString(), target: "Goal 10,000", level: (steps || 0) / 10000 },
    { title: "Calories", icon: Flame, value: calories && Math.round(calories).toLocaleString(), target: "Goal 2,200", level: (calories || 0) / 2200 },
    { title: "Water", icon: Droplets, value: water && `${water.toFixed(1)} L`, target: "Goal 3 L", level: (water || 0) / 3 },
  ];

  return (
    <Block title="Health" action={<AskAiLink domain="health" question="How is my sleep trending?" />} data-cy="health-summary-card">
      {metrics.map((m) => (
        <Row key={m.title} icon={m.icon} title={m.title} sub={m.target} value={m.value || "None"} level={m.level} />
      ))}
    </Block>
  );
}
