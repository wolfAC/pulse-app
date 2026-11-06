import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string | ReactNode;
  description: string;
  className?: string;
}

export const PageHeader = ({ title, description, className }: PageHeaderProps) => {
  return (
    <div className={cn("mb-4 flex flex-col gap-1", className)}>
      <h1 className="text-[1.75rem] leading-[1.15] font-bold tracking-[-0.025em] md:text-3xl">
        {title}
      </h1>
      <p className="max-w-prose text-sm text-muted-foreground md:text-[0.9375rem]">
        {description}
      </p>
    </div>
  );
};
