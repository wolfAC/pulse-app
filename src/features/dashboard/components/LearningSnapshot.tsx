"use client";

import { BookOpen, BrainCircuit, Clock, GraduationCap } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Block, Row } from "@/components/ui/plate-parts";
import { useLearningStats } from "@/features/learning/hooks/useLearningStats";
import { useCurrentEmail } from "@/hooks/use-auth-email";

export function LearningSnapshot() {
  const router = useRouter();
  const { stats, isLoading } = useLearningStats(useCurrentEmail());
  if (isLoading) return null;

  if (!stats || (stats.courses.activeCount === 0 && stats.courses.completedCount === 0 && stats.books.readingNow === 0 && stats.leetcode.totalSolved === 0)) {
    return (
      <Block title="Learning">
        <Row title="No learning activity" sub="Add courses or books to track your growth." end={<Button variant="outline" size="sm" onClick={() => router.push("/learning")}>Learning</Button>} />
      </Block>
    );
  }

  const metrics = [
    { label: "In progress", value: stats.courses.activeCount, icon: BrainCircuit },
    { label: "Completed", value: stats.courses.completedCount, icon: GraduationCap },
    { label: "Books this year", value: stats.books.yearToDateCount, icon: BookOpen },
    { label: "Hours", value: stats.totalHoursCalculated, icon: Clock },
  ];

  return (
    <Block title="Learning">
      {metrics.map((m) => (
        <Row key={m.label} icon={m.icon} title={m.label} value={m.value} onOpen={() => router.push("/learning")} />
      ))}
    </Block>
  );
}
