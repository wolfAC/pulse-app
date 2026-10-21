"use client";

import { auth } from "@/lib/firebase/firebase";
import { API_BASE } from "@/lib/api";
import { useAuth } from "@/providers/AuthProvider";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { toast } from "@/hooks/use-toast";
import { Cloud, Loader2 } from "lucide-react";

export default function DriveCallbackPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loading } = useAuth();

  useEffect(() => {
    if (loading) return;

    const isPopup = typeof window !== "undefined" && window.opener !== null;

    const code = searchParams.get("code");
    if (!code) {
      const errMsg = "No authorization code found";
      if (isPopup) {
        window.opener.postMessage({ type: "drive-oauth-error", error: errMsg }, window.location.origin);
        window.close();
      } else {
        toast({ variant: "destructive", title: "Error", description: errMsg });
        router.replace("/settings");
      }
      return;
    }

    const firebaseUser = auth.currentUser;
    if (!firebaseUser) {
      const errMsg = "User must be signed in to connect Google Drive";
      if (isPopup) {
        window.opener.postMessage({ type: "drive-oauth-error", error: errMsg }, window.location.origin);
        window.close();
      } else {
        toast({ variant: "destructive", title: "Error", description: errMsg });
        router.replace("/settings");
      }
      return;
    }

    async function handleCallback() {
      try {
        if (!firebaseUser) throw new Error("User must be signed in");
        const token = await firebaseUser.getIdToken();

        const response = await fetch(`${API_BASE}/api/drive/exchange-code`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ code }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || "Failed to exchange code");
        }

        if (isPopup) {
          window.opener.postMessage({ type: "drive-oauth-complete" }, window.location.origin);
          window.close();
        } else {
          toast({ title: "Drive connected", description: "Google Drive connected successfully!" });
          router.replace("/settings");
        }
      } catch (error) {
        const errMsg =
          error instanceof Error ? error.message : "Failed to connect Google Drive";
        console.error("Drive callback error:", error);
        if (isPopup) {
          window.opener.postMessage({ type: "drive-oauth-error", error: errMsg }, window.location.origin);
          window.close();
        } else {
          toast({ variant: "destructive", title: "Connection failed", description: errMsg });
          router.replace("/settings");
        }
      }
    }

    handleCallback();
  }, [searchParams, router, loading]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="flex flex-col items-center gap-6 rounded-2xl border bg-card p-10 shadow-xl w-full max-w-sm">
        {/* Icon with glow */}
        <div className="relative flex items-center justify-center">
          <div className="absolute size-16 rounded-full bg-primary/15 blur-xl" />
          <div className="relative flex size-14 items-center justify-center rounded-2xl bg-primary/10 border border-primary/20">
            <Cloud className="size-6 text-primary" />
          </div>
        </div>

        {/* Text */}
        <div className="space-y-1.5 text-center">
          <h2 className="text-base font-semibold tracking-tight">Connecting Google Drive</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Securing your connection — this only takes a moment.
          </p>
        </div>

        {/* Spinner row */}
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin text-primary" />
          <span className="text-xs">Please wait…</span>
        </div>
      </div>
    </div>
  );
}
