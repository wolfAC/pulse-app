"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { driveService } from "@/features/drive/services/drive.service";
import { toast } from "sonner";

export default function DriveCallbackPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const code = searchParams.get("code");
    if (!code) {
      toast.error("No authorization code found");
      router.replace("/settings");
      return;
    }

    async function handleCallback() {
      try {
        const tokens = await driveService.exchangeCodeForTokens(code);
        localStorage.setItem("drive_token", JSON.stringify(tokens));
        toast.success("Google Drive connected successfully!");
        router.replace("/settings");
      } catch (error) {
        console.error("Drive callback error:", error);
        toast.error("Failed to connect Google Drive");
        router.replace("/settings");
      }
    }

    handleCallback();
  }, [searchParams, router]);

  return (
    <div className="flex h-screen items-center justify-center bg-background">
      <div className="text-center space-y-4">
        <h2 className="text-xl font-semibold">Connecting to Google Drive...</h2>
        <p className="text-muted-foreground">Please wait while we secure your connection.</p>
      </div>
    </div>
  );
}
