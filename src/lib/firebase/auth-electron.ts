import { GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { auth } from "./firebase";

const REDIRECT_URI = "pulse://auth";
const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";

async function generateCodeVerifier(): Promise<string> {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return btoa(String.fromCharCode(...array))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
}

async function generateCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
}

// PKCE Google OAuth2 for Electron.
// Opens the system browser via window.desktop.openExternal, then listens for
// the pulse://auth deep-link callback to receive the authorization code.
// No client_secret is needed — PKCE covers the installed-app case.
//
// Prerequisites (one-time setup in Google Cloud Console):
//   Add "pulse://auth" as an Authorized redirect URI on the OAuth 2.0 Web
//   Client ID used by Firebase (NEXT_PUBLIC_GOOGLE_CLIENT_ID).
export async function signInWithGoogleElectron(): Promise<void> {
  const desktop = window.desktop;
  if (!desktop) throw new Error("Not running in Electron");

  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (!clientId) throw new Error("NEXT_PUBLIC_GOOGLE_CLIENT_ID is not set");

  const codeVerifier = await generateCodeVerifier();
  const codeChallenge = await generateCodeChallenge(codeVerifier);

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    response_type: "code",
    scope: "openid email profile",
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    access_type: "offline",
    prompt: "select_account",
  });

  await desktop.openExternal(
    `https://accounts.google.com/o/oauth2/v2/auth?${params}`,
  );

  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Sign-in timed out. Please try again.")),
      5 * 60 * 1000,
    );

    desktop.onDeepLink(async (url: string) => {
      clearTimeout(timer);
      try {
        const parsed = new URL(url);
        const error = parsed.searchParams.get("error");
        const code = parsed.searchParams.get("code");

        if (error) throw new Error(`Google auth error: ${error}`);
        if (!code) throw new Error("No authorization code in callback");

        const tokenRes = await fetch(GOOGLE_TOKEN_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code,
            client_id: clientId,
            redirect_uri: REDIRECT_URI,
            grant_type: "authorization_code",
            code_verifier: codeVerifier,
          }),
        });

        if (!tokenRes.ok) {
          const err = await tokenRes.json().catch(() => ({}));
          throw new Error(err.error_description ?? "Token exchange failed");
        }

        const { id_token, access_token } = await tokenRes.json();
        const credential = GoogleAuthProvider.credential(id_token, access_token);
        await signInWithCredential(auth, credential);
        resolve();
      } catch (err) {
        reject(err);
      }
    });
  });
}
