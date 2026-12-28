import { useEffect, useState } from "react";

import { useDesktop } from "@/hooks/useDesktop";
import { isIOS } from "@/lib/desktop/tauri-bridge";
import { auth, getGoogleRedirectResult, signInWithGoogleRedirect } from "@/lib/firebase/auth";
import {
  hasNativeGoogleSignIn,
  NativeSignInUnavailableError,
  signInWithGoogleNative,
} from "@/lib/firebase/auth-android";
import { signInWithGoogleElectron } from "@/lib/firebase/auth-electron";
import { signInWithGoogleIOS } from "@/lib/firebase/auth-ios";
import { signInWithGoogleWebPopup } from "@/lib/firebase/auth-web-popup";

// Maps Firebase Auth error codes to user-facing copy, shared by the popup and
// TWA redirect sign-in paths. Returns null for errors that don't warrant a
// message (e.g. the user intentionally closing the sign-in popup).
function getGoogleSignInErrorMessage(error: unknown): string | null {
  const code = (error as { code?: string }).code;
  switch (code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return null;
    case "auth/popup-blocked":
      return "Pop-up was blocked. Please allow pop-ups for this site and try again.";
    case "auth/network-request-failed":
      return "Check your internet connection and try again.";
    case "auth/account-exists-with-different-credential":
      return "An account already exists with this email using a different sign-in method.";
    case "auth/user-disabled":
      return "This account has been disabled. Contact support for help.";
    default: {
      const detail = (error as { message?: string }).message;
      return detail ? `Google sign-in failed: ${detail}` : "Google sign-in failed.";
    }
  }
}

/**
 * Google sign-in for every platform. Success is not reported here: the auth listener picks up the new session.
 * `status` says what is going on while it is pending (null on the web, where the popup shows it).
 */
export function useGoogleSignIn() {
  const { isDesktop, isTWA } = useDesktop();
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [viaBrowser, setViaBrowser] = useState(false);

  // TWA/Android sign-in uses a full-page redirect (signInWithGoogleRedirect);
  // the outcome only surfaces here, after the page reloads.
  // Skipped in the Tauri/desktop shell, which signs in via the loopback flow.
  useEffect(() => {
    if (window.desktop) return;
    getGoogleRedirectResult().catch((error: unknown) => {
      console.error("Google redirect sign-in error:", error);
      if (auth.currentUser) return;
      const message = getGoogleSignInErrorMessage(error);
      if (message) setError(message);
    });
  }, []);

  const signIn = async () => {
    setError(null);
    setIsPending(true);
    setViaBrowser(false);
    try {
      if (isDesktop && isIOS()) {
        // iOS: the system's in-app sign-in sheet. The loopback flow can't work here
        // because iOS suspends the app while the browser is in front.
        await signInWithGoogleIOS();
      } else if (isDesktop) {
        // Android: native account sheet first; browser (loopback + deep-link
        // return) only when it isn't available or isn't configured.
        let done = false;
        if (hasNativeGoogleSignIn()) {
          try {
            await signInWithGoogleNative();
            done = true;
          } catch (e) {
            if (!(e instanceof NativeSignInUnavailableError)) throw e;
            console.warn("Native Google sign-in unavailable, using browser:", e.message);
          }
        }
        // Desktop / fallback: PKCE flow via system browser
        if (!done) {
          setViaBrowser(true);
          await signInWithGoogleElectron();
        }
      } else if (isTWA) {
        // Android TWA: Chrome Custom Tabs blocks popups; use full-page redirect
        await signInWithGoogleRedirect();
      } else {
        // Web: open a small OAuth window synchronously so the browser never
        // considers it unprompted (signInWithPopup breaks this with its async iframe setup)
        await signInWithGoogleWebPopup();
      }
    } catch (error: unknown) {
      console.error("Google sign-in error:", error);
      // Firebase may already have signed the user in (the auth listener will
      // redirect); a late rejection from the bridge must not show "failed".
      if (auth.currentUser) return;
      const message = getGoogleSignInErrorMessage(error);
      if (message) setError(message);
      setIsPending(false);
    }
  };

  let status: string | null = null;
  if (isPending && isDesktop) status = viaBrowser ? "Waiting for browser..." : "Signing in...";
  else if (isPending && isTWA) status = "Redirecting...";

  return { signIn, isPending, status, error };
}
