import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function LearningCardSkeleton() {
  return (
    <Card>
      <CardContent className="pt-5 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Skeleton className="size-9 rounded-xl shrink-0" />
            <div className="flex flex-col gap-0.5">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
          <Skeleton className="h-5 w-16 rounded-full shrink-0 mt-0.5" />
        </div>

        <Skeleton className="h-4 w-5/6" />

        <div className="space-y-2">
          <div className="flex gap-0.5">
            {Array.from({ length: 10 }).map((_, i) => (
              <Skeleton key={i} className="h-1 flex-1 rounded-full" />
            ))}
          </div>
          <div className="flex justify-between">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-3 w-8" />
          </div>
        </div>

        <div className="h-px bg-border" />

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-16" />
          </div>
          <div className="flex gap-0.5 shrink-0">
            <Skeleton className="size-7 rounded-md" />
            <Skeleton className="size-7 rounded-md" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function LearningTrackerSkeleton() {
  return (
    <div className="flex flex-col h-full overflow-hidden relative">
      <div className="flex flex-col">
        <div className="flex flex-col gap-4 px-4 pt-4 lg:px-6 lg:pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="mb-4">
            <Skeleton className="h-8 w-44" />
            <Skeleton className="h-5 w-72 mt-1" />
          </div>
          <Skeleton className="hidden sm:block h-9 w-24 rounded-md shrink-0" />
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between p-4 lg:p-6">
          <div className="flex h-8.5 border border-border rounded-md overflow-hidden">
            <Skeleton className="h-full w-18 rounded-none" />
            <Skeleton className="h-full w-24 rounded-none" />
            <Skeleton className="h-full w-20 rounded-none" />
            <Skeleton className="h-full w-18 rounded-none" />
          </div>
          <Skeleton className="hidden sm:block h-9 w-28 rounded-md shrink-0" />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar pb-4">
        <div className="px-4 lg:px-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <LearningCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
