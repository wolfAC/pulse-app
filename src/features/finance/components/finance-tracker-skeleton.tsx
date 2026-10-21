import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
                  className="absolute inset-y-[22%] left-0 w-px bg-gradient-to-b from-transparent via-border to-transparent"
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
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-xl" />
            <Skeleton className="h-6 w-24" />
          </div>
          <div className="flex gap-1">
            <Skeleton className="size-8 rounded-md" />
            <Skeleton className="size-8 rounded-md" />
          </div>
        </div>
        <Skeleton className="h-3 w-16 mt-1" />
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="flex justify-between">
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-4 w-24" />
          </div>
          <Skeleton className="h-3 w-full rounded-full" />
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-5 w-16 rounded-full" />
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
          <Skeleton className="hidden sm:block h-9 w-28 rounded-md shrink-0" />
        </div>
        <div className="flex flex-col gap-4 p-4 lg:p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex h-8.5 border border-border rounded-md overflow-hidden">
            <Skeleton className="h-full w-20 rounded-none" />
            <Skeleton className="h-full w-20 rounded-none" />
            <Skeleton className="h-full w-28 rounded-none" />
            <Skeleton className="h-full w-24 rounded-none" />
          </div>
          <Skeleton className="hidden sm:block h-9 w-28 rounded-md shrink-0" />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar pb-4">
        <div className="px-4 lg:px-6 space-y-4">
          <SummaryStripSkeleton />

          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-36 rounded-md" />
            <Skeleton className="h-8 w-36 rounded-md" />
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
