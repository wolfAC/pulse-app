"use client";

import { useEffect } from "react";

export default function OAuthCallbackPage() {
  useEffect(() => {
    if (!window.opener) return;

    // PKCE authorization code flow — code in query params
    const query = new URLSearchParams(window.location.search);
    const code = query.get("code");
    const queryError = query.get("error");
    if (code || queryError) {
      window.opener.postMessage(
        { type: "google-auth-callback", code, error: queryError },
        window.location.origin,
      );
      window.close();
      return;
    }

    // Legacy implicit flow — access_token in hash fragment
    const hash = new URLSearchParams(window.location.hash.substring(1));
    const accessToken = hash.get("access_token");
    const hashError = hash.get("error");
    window.opener.postMessage(
      accessToken
        ? { type: "GOOGLE_AUTH_SUCCESS", accessToken }
        : { type: "GOOGLE_AUTH_ERROR", error: hashError },
      window.location.origin,
    );
    window.close();
  }, []);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background">
      <p className="text-sm text-muted-foreground">Completing sign-in...</p>
    </div>
  );
}
