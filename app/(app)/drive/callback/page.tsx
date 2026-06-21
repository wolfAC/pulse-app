"use client";

import { auth } from "@/lib/firebase/firebase";
import { API_BASE } from "@/lib/api";
import { useAuth } from "@/providers/AuthProvider";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { toast } from "@/hooks/use-toast";

export default function DriveCallbackPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loading } = useAuth();

  useEffect(() => {
    if (loading) return;

    const code = searchParams.get("code");
    if (!code) {
      toast({ variant: "destructive", title: "Error", description: "No authorization code found" });
      router.replace("/settings");
      return;
    }

    const firebaseUser = auth.currentUser;
    if (!firebaseUser) {
      toast({ variant: "destructive", title: "Error", description: "User must be signed in to connect Google Drive" });
      router.replace("/settings");
      return;
    }

    async function handleCallback() {
      try {
        if (!firebaseUser) throw new Error("User must be signed in");
        const token = await firebaseUser.getIdToken();
        const authHeader = `Bearer ${token}`;

        const response = await fetch(`${API_BASE}/api/drive/exchange-code`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: authHeader,
          },
          body: JSON.stringify({ code }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || "Failed to exchange code");
        }

        toast({ title: "Drive connected", description: "Google Drive connected successfully!" });
        router.replace("/settings");
      } catch (error) {
        const errMsg =
          error instanceof Error
            ? error.message
            : "Failed to connect Google Drive";
        console.error("Drive callback error:", error);
        toast({ variant: "destructive", title: "Connection failed", description: errMsg });
        router.replace("/settings");
      }
    }

    handleCallback();
  }, [searchParams, router, loading]);

  return (
    <div className="flex h-screen items-center justify-center bg-background">
      <div className="text-center space-y-4">
        <h2 className="text-xl font-semibold">Connecting to Google Drive...</h2>
        <p className="text-muted-foreground">
          Please wait while we secure your connection.
        </p>
      </div>
    </div>
  );
}
