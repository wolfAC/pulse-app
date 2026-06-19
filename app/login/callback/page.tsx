"use client";

import { useEffect } from "react";

export default function OAuthCallbackPage() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.substring(1));
    const accessToken = params.get("access_token");
    const error = params.get("error");

    if (!window.opener) return;

    if (accessToken) {
      window.opener.postMessage(
        { type: "GOOGLE_AUTH_SUCCESS", accessToken },
        window.location.origin,
      );
    } else {
      window.opener.postMessage(
        { type: "GOOGLE_AUTH_ERROR", error },
        window.location.origin,
      );
    }

    window.close();
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <p className="text-sm text-muted-foreground">Completing sign-in...</p>
    </div>
  );
}
