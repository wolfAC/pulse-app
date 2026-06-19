import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function NotificationCardSkeleton() {
  return (
    <Card>
      <CardContent className="p-4 flex gap-4">
        <div className="min-w-12 flex flex-col items-center gap-2">
          <Skeleton className="size-10 rounded-full" />
        </div>
        <div className="flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <Skeleton className="h-4 w-16 rounded-full" />
                <Skeleton className="h-3 w-20" />
              </div>
              <Skeleton className="h-4 w-40" />
            </div>
            <Skeleton className="size-2 rounded-full shrink-0 mt-1" />
          </div>
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
          <div className="flex items-center justify-between pt-2">
            <Skeleton className="h-6 w-24 rounded-md" />
            <div className="flex items-center gap-2">
              <Skeleton className="size-6 rounded-md" />
              <Skeleton className="h-6 w-14 rounded-md" />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function NotificationsTrackerSkeleton() {
  return (
    <div className="flex flex-col h-full overflow-hidden relative">
      <div className="flex flex-col gap-4 px-4 pt-4 lg:px-6 lg:pt-6">
        <div className="flex items-start justify-between gap-2">
          <div className="mb-4">
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-5 w-60 mt-1" />
          </div>
          <Skeleton className="h-9 w-9 rounded-md shrink-0 sm:hidden" />
          <Skeleton className="hidden sm:block h-9 w-32 rounded-md shrink-0" />
        </div>

        <div className="flex h-8.5 border border-border rounded-md overflow-hidden">
          <Skeleton className="h-full w-20 rounded-none" />
          <Skeleton className="h-full w-24 rounded-none" />
          <Skeleton className="h-full w-20 rounded-none" />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar mt-4 pb-4">
        <div className="px-4 lg:px-6 space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <NotificationCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
