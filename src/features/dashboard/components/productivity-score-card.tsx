"use client";

import { Stat } from "@/components/ui/plate-parts";
import { AskAiLink } from "@/features/ai/components/ask-ai-link";
import { usePerformanceStats } from "@/features/performance/hooks/usePerformanceStats";
import { useCurrentEmail } from "@/hooks/use-auth-email";

export function ProductivityScoreCard() {
  const { stats, isLoading } = usePerformanceStats(useCurrentEmail());
  if (isLoading) return null;
  if (!stats?.latestScore) return <Stat data-cy="productivity-score-card" label="Productivity" sub="Add a review to see your score" value={<span data-cy="productivity-score">0</span>} />;

  const { latestScore, trend, strongestMetric, weakestMetric } = stats;
  return (
    <div data-cy="productivity-score-card">
      <Stat
        label="Productivity"
        sub={
          <>
            <span className="block">out of 100, {trend > 0 ? "+" : ""}{trend}% vs last week</span>
            {strongestMetric && strongestMetric !== weakestMetric && <span className="block">Strongest {strongestMetric}, weakest {weakestMetric}</span>}
            <AskAiLink domain="performance" question="Why did my score change?" />
          </>
        }
        value={<span data-cy="productivity-score">{latestScore}</span>}
        level={latestScore / 100}
      />
    </div>
  );
}
