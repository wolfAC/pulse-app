import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function SummaryStripSkeleton() {
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="grid grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="relative flex flex-col items-center justify-center gap-1 py-3.5 text-center">
              {i > 0 && (
                <span
                  aria-hidden
                  className="absolute inset-y-[22%] left-0 w-px bg-border"
                />
              )}
              <div className="flex items-baseline justify-center gap-1.5">
                <Skeleton className="size-3.5 rounded-full" />
                <Skeleton className="h-5 w-10" />
              </div>
              <Skeleton className="h-2.5 w-12 mt-0.5" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function BudgetCardSkeleton() {
  return (
    <Card>
      <CardContent className="flex flex-col pt-4">
        <div className="flex items-center gap-2">
          <Skeleton className="size-4 rounded-full" />
          <Skeleton className="h-4 w-28" />
          <Skeleton className="ml-auto h-4 w-9" />
        </div>
        <Skeleton className="mt-2 h-3 w-32" />
        <Skeleton className="mt-4 h-1.5 w-full rounded-full" />
        <div className="mt-3.5 flex items-center gap-2">
          <Skeleton className="h-3 w-28" />
          <div className="ml-auto flex gap-0.5">
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="size-8 rounded-lg" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function FinanceTrackerSkeleton() {
  return (
    <div className="flex flex-col h-full overflow-hidden relative">
      <div className="flex flex-col">
        <div className="flex flex-col gap-4 px-4 pt-4 lg:px-6 lg:pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="mb-4">
            <Skeleton className="h-8 w-44" />
            <Skeleton className="h-5 w-72 mt-1" />
          </div>
          <Skeleton className="hidden sm:block h-9 w-28 rounded-xl shrink-0" />
        </div>
        <div className="flex flex-col gap-4 p-4 lg:p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex h-8.5 gap-0.5 rounded-xl bg-foreground/[0.06] p-0.5 overflow-hidden">
            <Skeleton className="h-full w-20 rounded-lg" />
            <Skeleton className="h-full w-20 rounded-lg" />
            <Skeleton className="h-full w-28 rounded-lg" />
            <Skeleton className="h-full w-24 rounded-lg" />
          </div>
          <Skeleton className="hidden sm:block h-9 w-28 rounded-xl shrink-0" />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar pb-4">
        <div className="px-4 lg:px-6 space-y-4">
          <SummaryStripSkeleton />

          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-36 rounded-xl" />
            <Skeleton className="h-8 w-36 rounded-xl" />
          </div>

          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <BudgetCardSkeleton key={i} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
