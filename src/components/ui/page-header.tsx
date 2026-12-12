import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string | ReactNode;
  description: string;
  className?: string;
  /** Optional control shown at the end of the title row (for example a link). */
  action?: ReactNode;
}

export const PageHeader = ({ title, description, className, action }: PageHeaderProps) => {
  return (
    <div className={cn("mb-4 flex flex-col gap-1", className)}>
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-[1.75rem] leading-[1.15] font-bold tracking-tight md:text-3xl">
          {title}
        </h1>
        {action}
      </div>
      <p className="max-w-prose text-sm text-muted-foreground md:text-[0.9375rem]">
        {description}
      </p>
    </div>
  );
};
