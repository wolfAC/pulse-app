import { PlateScreen } from "@/components/layout/plate-screen";

/** What a page shows while its data loads: rows to come under the empty plate. */
export function ScreenSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <PlateScreen lead={null} single>
      <div aria-busy="true" aria-label="Loading" className="pt-14">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex h-17.5 animate-pulse items-center gap-3.5 border-b border-border">
            <i className="size-6 bg-tint" />
            <i className="h-5 bg-tint" style={{ width: `${52 - (i % 3) * 9}%` }} />
            <i className="ml-auto h-5 w-14 bg-tint" />
          </div>
        ))}
      </div>
    </PlateScreen>
  );
}
