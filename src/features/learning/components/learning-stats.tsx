import { Card } from "@/components/ui/card";
import { Award, BrainCircuit, GraduationCap } from "lucide-react";
import type { LearningStats } from "../types";

export function LearningStats({ stats }: { stats: LearningStats }) {
  const keyMetrics = [
    { label: "Total", value: stats.totalItems, icon: GraduationCap },
    { label: "Completed", value: stats.completedItems, icon: Award },
    { label: "Active", value: stats.inProgressItems, icon: BrainCircuit },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {keyMetrics.map((metric) => (
        <Card key={metric.label} className="p-4 flex items-center gap-4">
          <div className="p-2 bg-primary/10 rounded-lg text-primary">
            <metric.icon className="size-5" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-medium">
              {metric.label}
            </p>
            <p className="text-xl font-bold">{metric.value}</p>
          </div>
        </Card>
      ))}
    </div>
  );
}
