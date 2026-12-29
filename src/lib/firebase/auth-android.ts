import { GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { auth } from "./firebase";

declare global {
  interface Window {
    PulseNative?: {
      googleSignIn?: (webClientId: string, callbackId: string) => void;
      setLightBars?: (top: boolean, bottom: boolean) => void;
      /** The icon and opening screen of a pair of colours, or "" for the app's own (src/lib/desktop/app-look.ts). */
      setAppLook?: (key: string) => void;
    };
    __pulseGoogleSignIn?: (
      callbackId: string,
      result: { idToken?: string; error?: string; cancelled?: boolean },
    ) => void;
  }
}

export class NativeSignInUnavailableError extends Error {}

export function hasNativeGoogleSignIn(): boolean {
  return typeof window !== "undefined" && typeof window.PulseNative?.googleSignIn === "function";
}

// Android's Credential Manager shows Google's account sheet inside the app (no
// browser). Needs an Android OAuth client (package + SHA-1) in the same Google
// Cloud project as NEXT_PUBLIC_GOOGLE_CLIENT_ID (the web client, used as the
// token audience). Throws NativeSignInUnavailableError when it can't run so the
// caller can fall back to the browser flow; user cancellation carries
// code "auth/popup-closed-by-user" so the login screen stays silent.
export async function signInWithGoogleNative(): Promise<void> {
  const webClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (!webClientId) throw new NativeSignInUnavailableError("NEXT_PUBLIC_GOOGLE_CLIENT_ID is not set");
  if (!hasNativeGoogleSignIn()) throw new NativeSignInUnavailableError("Native sign-in not available");

  const callbackId = crypto.randomUUID();
  const result = await new Promise<{ idToken?: string; error?: string; cancelled?: boolean }>((resolve) => {
    window.__pulseGoogleSignIn = (id, res) => {
      if (id === callbackId) resolve(res);
    };
    window.PulseNative!.googleSignIn!(webClientId, callbackId);
  });

  if (result.cancelled) {
    const err = new Error("Sign-in cancelled");
    (err as { code?: string }).code = "auth/popup-closed-by-user";
    throw err;
  }
  if (!result.idToken) throw new NativeSignInUnavailableError(result.error ?? "No ID token returned");

  await signInWithCredential(auth, GoogleAuthProvider.credential(result.idToken));
}
