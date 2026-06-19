import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function SummaryStripSkeleton() {
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="grid grid-cols-3 divide-x divide-border">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex flex-col items-center justify-center gap-1 p-3 text-center">
              <Skeleton className="size-7 rounded-lg" />
              <Skeleton className="h-2.5 w-12 mt-0.5" />
              <Skeleton className="h-5 w-10 mt-0.5" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function HealthLogEntrySkeleton() {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-3">
        <Skeleton className="size-9 rounded-lg shrink-0" />
        <div className="flex-1 min-w-0 space-y-1">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-48" />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Skeleton className="h-4 w-12" />
          <Skeleton className="h-5 w-10 rounded-md" />
        </div>
      </CardContent>
    </Card>
  );
}

function DateGroupSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-3 w-32" />
      <div className="space-y-2">
        <HealthLogEntrySkeleton />
        <HealthLogEntrySkeleton />
        <HealthLogEntrySkeleton />
      </div>
    </div>
  );
}

export function HealthTrackerSkeleton() {
  return (
    <div className="flex flex-col h-full overflow-hidden relative">
      <div className="flex flex-col">
        <div className="flex flex-col gap-4 px-4 pt-4 lg:px-6 lg:pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="mb-4">
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-5 w-72 mt-1" />
          </div>
          <Skeleton className="hidden sm:block h-9 w-24 rounded-md shrink-0" />
        </div>
        <div className="p-4 lg:p-6">
          <div className="flex h-8.5 border border-border rounded-md overflow-hidden">
            <Skeleton className="h-full w-16 rounded-none" />
            <Skeleton className="h-full w-24 rounded-none" />
            <Skeleton className="h-full w-24 rounded-none" />
            <Skeleton className="h-full w-24 rounded-none" />
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar pb-4">
        <div className="px-4 lg:px-6 space-y-4">
          <SummaryStripSkeleton />

          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-36 rounded-md" />
            <Skeleton className="h-8 w-36 rounded-md" />
          </div>

          <div className="space-y-6">
            <DateGroupSkeleton />
            <DateGroupSkeleton />
          </div>
        </div>
      </div>
    </div>
  );
}
