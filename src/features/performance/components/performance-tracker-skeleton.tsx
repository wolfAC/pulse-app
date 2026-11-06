import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function ReviewCardSkeleton() {
  return (
    <Card>
      <CardContent className="flex flex-col pt-4">
        <div className="flex items-center gap-3">
          <Skeleton className="size-12 shrink-0 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
          <div className="flex shrink-0 gap-0.5">
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="size-8 rounded-lg" />
          </div>
        </div>

        <div className="mt-4 grid gap-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-2.5">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-1.5 w-full rounded-full" />
              <Skeleton className="ml-auto h-3 w-8" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function PerformanceTrackerSkeleton() {
  return (
    <div className="flex flex-col h-full overflow-hidden relative">
      <div className="flex flex-col">
        <div className="flex flex-col gap-4 px-4 pt-4 lg:px-6 lg:pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="mb-4">
            <Skeleton className="h-8 w-52" />
            <Skeleton className="h-5 w-72 mt-1" />
          </div>
          <Skeleton className="hidden sm:block h-9 w-28 rounded-xl shrink-0" />
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between p-4 lg:p-6">
          <div className="flex h-8.5 rounded-xl overflow-hidden">
            <Skeleton className="h-full w-18 rounded-none" />
            <Skeleton className="h-full w-20 rounded-none" />
            <Skeleton className="h-full w-24 rounded-none" />
            <Skeleton className="h-full w-26 rounded-none" />
          </div>
          <Skeleton className="hidden sm:block h-9 w-28 rounded-xl shrink-0" />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar pb-4">
        <div className="px-4 lg:px-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <ReviewCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
