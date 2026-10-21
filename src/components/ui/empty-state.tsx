import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
    variant?: "outline" | "default" | "secondary" | "ghost" | "link";
    dataCy?: string;
  };
  isLoading?: boolean;
  className?: string;
  /** Center within the full available screen height instead of the default inline card. Use for a screen/tab's sole fallback, not for empty states embedded among other cards/widgets. */
  centered?: boolean;
  /** Set to false when nested inside a container that already renders its own dashed border (e.g. a Card switched to border-dashed for its empty state), to avoid a double border. Defaults to true. */
  bordered?: boolean;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  isLoading,
  className,
  centered,
  bordered = true,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center space-y-4",
        centered ? "h-full py-20" : "py-20",
        bordered && "border-2 border-dashed rounded-3xl",
        className,
      )}
    >
      <div className="p-4 rounded-full bg-secondary text-muted-foreground">
        <Icon className="size-12" />
      </div>
      <div className="space-y-1">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-sm text-muted-foreground max-w-xs mx-auto">
          {description}
        </p>
      </div>
      {action && (
        <Button
          variant={action.variant || "outline"}
          onClick={action.onClick}
          disabled={isLoading}
          data-cy={action.dataCy}
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              Loading...
            </span>
          ) : (
            action.label
          )}
        </Button>
      )}
    </div>
  );
}
