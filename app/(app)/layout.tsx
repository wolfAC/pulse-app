import { AppLayoutClient } from "@/components/layout/app-layout-client";
import { SyncProvider } from "@/providers/SyncProvider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <SyncProvider>
      <AppLayoutClient>{children}</AppLayoutClient>
    </SyncProvider>
  );
}
