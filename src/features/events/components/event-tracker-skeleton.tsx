import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function EventCardSkeleton() {
  return (
    <Card>
      <CardContent className="p-4 flex gap-3">
        <div className="flex flex-col items-center pt-0.5 w-10 shrink-0">
          <Skeleton className="h-3 w-8" />
          <Skeleton className="h-7 w-7 mt-1" />
          <div className="flex-1 w-px bg-border mt-2 min-h-[40px]" />
        </div>

        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <div className="flex items-start justify-between gap-2">
            <Skeleton className="h-4 w-3/4" />
            <div className="flex gap-0.5 shrink-0">
              <Skeleton className="size-7 rounded-md" />
              <Skeleton className="size-7 rounded-md" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-16 rounded-full" />
            <Skeleton className="h-3 w-28" />
          </div>
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
          <div className="flex items-center gap-1.5 mt-auto pt-0.5">
            <Skeleton className="h-4 w-12 rounded-full" />
            <Skeleton className="h-4 w-14 rounded-full" />
            <Skeleton className="h-4 w-16 rounded ml-auto" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function TimelineGroupSkeleton() {
  return (
    <div className="relative pl-8 pb-8 pt-1">
      <div className="absolute left-2.75 top-2 bottom-2 w-px bg-border" />
      <div className="flex items-center gap-3 mb-4">
        <div className="absolute left-0 z-10 size-6 rounded-full bg-background border-2 border-border shadow-sm flex items-center justify-center">
          <Skeleton className="size-2 rounded-full" />
        </div>
        <Skeleton className="h-4 w-32" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <EventCardSkeleton />
        <EventCardSkeleton />
        <EventCardSkeleton />
      </div>
    </div>
  );
}

export function EventTrackerSkeleton() {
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
        <div className="px-4 py-4 lg:px-6">
          <div className="flex h-[34px] border border-border rounded-md overflow-hidden">
            <Skeleton className="h-full w-28 rounded-none" />
            <Skeleton className="h-full w-20 rounded-none" />
            <Skeleton className="h-full w-18 rounded-none" />
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar pb-4">
        <div className="px-4 lg:px-6 space-y-6">
          <TimelineGroupSkeleton />
          <TimelineGroupSkeleton />
        </div>
      </div>
    </div>
  );
}
