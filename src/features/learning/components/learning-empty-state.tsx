import { EmptyState } from "@/components/ui/empty-state";
import { LucideIcon } from "lucide-react";

interface LearningEmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  isLoading?: boolean;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export function LearningEmptyState({
  icon: Icon,
  title,
  description,
  isLoading,
  action,
}: LearningEmptyStateProps) {
  return (
    <EmptyState
      icon={Icon}
      title={title}
      description={description}
      isLoading={isLoading}
      action={action}
    />
  );
}
