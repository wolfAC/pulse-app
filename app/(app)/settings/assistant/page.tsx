import { Suspense } from "react";

import { AssistantSettingsPage } from "@/features/settings/components/assistant-settings-page";

export default function Page() {
  return (
    // useSearchParams needs a Suspense boundary for the static (Tauri) export.
    <Suspense fallback={null}>
      <AssistantSettingsPage />
    </Suspense>
  );
}
