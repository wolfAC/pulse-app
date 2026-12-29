"use client";

import { auth } from "@/lib/firebase/firebase";
import { API_BASE } from "@/lib/api";
import { useAuth } from "@/providers/AuthProvider";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { toast } from "@/hooks/use-toast";
import { CutChoice, CutScreen, CutTitle } from "@/components/layout/cut-screen";
import { LogoLoader } from "@/components/ui/logo-loader";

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
    <CutScreen
      screen="welcome"
      tones={["cover", "pale"]}
      line={{ at: 1, from: 0 }}
      upper={<CutTitle>Connecting Google Drive</CutTitle>}
      lower={
        <CutChoice text="This only takes a moment.">
          <LogoLoader />
        </CutChoice>
      }
    />
  );
}
