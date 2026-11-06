import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function HabitCardSkeleton() {
  return (
    <Card>
      <CardContent className="pt-5 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <Skeleton className="size-9 rounded-xl shrink-0" />
            <div className="space-y-1">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-5 w-28" />
            </div>
          </div>
          <div className="flex gap-0.5 shrink-0">
            <Skeleton className="size-9 rounded-lg" />
            <Skeleton className="size-9 rounded-lg" />
          </div>
        </div>

        <div className="flex gap-1.5 items-end h-9">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="flex-1 h-full rounded-[3px]" />
          ))}
        </div>
        <div className="flex justify-between -mt-1">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-2.5 w-3 rounded-full mx-auto" />
          ))}
        </div>

        <div className="h-px bg-border" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-12 rounded-full" />
            <Skeleton className="h-3 w-16" />
          </div>
          <Skeleton className="h-11 w-24 rounded-xl sm:h-8" />
        </div>
      </CardContent>
    </Card>
  );
}

export function HabitsTrackerSkeleton() {
  return (
    <div className="flex flex-col h-full overflow-hidden relative">
      <div className="flex flex-col">
        <div className="flex flex-col gap-4 px-4 pt-4 lg:px-6 lg:pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="mb-4">
            <Skeleton className="h-8 w-44" />
            <Skeleton className="h-5 w-72 mt-1" />
          </div>
          <Skeleton className="hidden sm:block h-9 w-32 rounded-xl shrink-0" />
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between p-4 lg:p-6">
          <div className="flex h-8.5 rounded-xl bg-foreground/[0.04] p-0.5 gap-0.5 overflow-hidden">
            <Skeleton className="h-full w-24 rounded-lg" />
            <Skeleton className="h-full w-24 rounded-lg" />
            <Skeleton className="h-full w-24 rounded-lg" />
            <Skeleton className="h-full w-16 rounded-lg" />
          </div>
          <Skeleton className="hidden sm:block h-9 w-28 rounded-xl shrink-0" />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar pb-4">
        <div className="px-4 lg:px-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <HabitCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
