import { Skeleton } from "@/components/ui/skeleton";

function NotificationCardSkeleton() {
  return (
    <div className="flex gap-3.5 pb-6">
      <Skeleton className="size-8 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1 pt-1">
        <div className="flex items-center gap-3">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="ml-auto h-3 w-16" />
        </div>
        <Skeleton className="mt-2 h-3 w-full" />
        <Skeleton className="mt-1.5 h-3 w-4/5" />
        <div className="mt-3 flex items-center gap-4">
          <Skeleton className="h-3 w-14" />
          <Skeleton className="h-3 w-10" />
        </div>
      </div>
    </div>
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
          <Skeleton className="h-9 w-9 rounded-xl shrink-0 sm:hidden" />
          <Skeleton className="hidden sm:block h-9 w-32 rounded-xl shrink-0" />
        </div>

        <div className="flex h-8.5 border border-border rounded-xl overflow-hidden">
          <Skeleton className="h-full w-20 rounded-none" />
          <Skeleton className="h-full w-24 rounded-none" />
          <Skeleton className="h-full w-20 rounded-none" />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar mt-4 pb-4">
        <div className="px-4 lg:px-6">
          {Array.from({ length: 5 }).map((_, i) => (
            <NotificationCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
