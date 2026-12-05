import { GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { auth } from "./firebase";
import { API_BASE } from "@/lib/api";

const CALLBACK_PATH = "/login/callback";

async function generateCodeVerifier(): Promise<string> {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return btoa(String.fromCharCode(...array))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

async function generateCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

// Opens Google OAuth in a small popup window.
// window.open() is called synchronously (before any await) so the browser
// never sees it as unprompted — unlike signInWithPopup, which awaits Firebase's
// iframe setup first and breaks the user-gesture chain, causing popup blocking.
export async function signInWithGoogleWebPopup(): Promise<void> {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (!clientId) throw new Error("NEXT_PUBLIC_GOOGLE_CLIENT_ID is not set");

  const redirectUri = `${window.location.origin}${CALLBACK_PATH}`;

  // ── 1. Open blank window NOW (synchronous, user-gesture preserved) ───────────
  const popup = window.open(
    "about:blank",
    "google-signin",
    "width=500,height=650,left=200,top=100,resizable=yes,scrollbars=yes",
  );

  if (!popup) {
    const err = new Error("Popup was blocked");
    (err as { code?: string }).code = "auth/popup-blocked";
    throw err;
  }

  // ── 2. Build OAuth URL with PKCE (async, but popup is already open) ──────────
  const codeVerifier = await generateCodeVerifier();
  const codeChallenge = await generateCodeChallenge(codeVerifier);

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    access_type: "offline",
    prompt: "select_account",
  });

  popup.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${params}`;

  // ── 3. Wait for the callback page to postMessage the auth code ────────────────
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      popup?.close();
      reject(new Error("Sign-in timed out. Please try again."));
    }, 5 * 60 * 1000);

    const pollClosed = setInterval(() => {
      if (popup.closed) {
        cleanup();
        reject(new Error("Sign-in window was closed."));
      }
    }, 500);

    function cleanup() {
      clearTimeout(timer);
      clearInterval(pollClosed);
      window.removeEventListener("message", handler);
    }

    async function handler(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type !== "google-auth-callback") return;

      cleanup();
      popup?.close();

      const { code, error } = event.data as { code?: string; error?: string };
      if (error || !code) {
        reject(new Error("Google sign-in was cancelled."));
        return;
      }

      // ── 4. Exchange code server-side (client_secret stays on the server) ──────
      try {
        const res = await fetch(`${API_BASE}/api/auth/google-exchange`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, codeVerifier, redirectUri }),
        });

        if (!res.ok) {
          const { error: msg } = await res.json().catch(() => ({})) as { error?: string };
          throw new Error(msg ?? "Token exchange failed");
        }

        const { idToken, accessToken } = await res.json() as { idToken: string; accessToken: string };
        const credential = GoogleAuthProvider.credential(idToken, accessToken);
        await signInWithCredential(auth, credential);
        resolve();
      } catch (err) {
        reject(err);
      }
    }

    window.addEventListener("message", handler);
  });
}
