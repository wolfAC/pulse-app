import { GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { auth } from "./firebase";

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

// PKCE Google OAuth2 for Electron via loopback redirect.
// Opens the system browser, spins up a temporary HTTP server on 127.0.0.1 to
// receive the authorization code, then completes the PKCE token exchange.
// Desktop app OAuth client (NEXT_PUBLIC_GOOGLE_CLIENT_ID_DESKTOP) is required —
// Web app clients reject loopback and custom-scheme redirects under Google's
// current OAuth 2.0 policy.
export async function signInWithGoogleElectron(): Promise<void> {
  const desktop = window.desktop;
  if (!desktop) throw new Error("Not running in Electron");

  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID_DESKTOP;
  if (!clientId) throw new Error("NEXT_PUBLIC_GOOGLE_CLIENT_ID_DESKTOP is not set");

  const clientSecret = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_SECRET_DESKTOP;
  if (!clientSecret) throw new Error("NEXT_PUBLIC_GOOGLE_CLIENT_SECRET_DESKTOP is not set");

  const port: number = await desktop.startOAuthServer();
  const redirectUri = `http://127.0.0.1:${port}`;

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

  await desktop.openExternal(
    `https://accounts.google.com/o/oauth2/v2/auth?${params}`,
  );

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      desktop.stopOAuthServer();
      reject(new Error("Sign-in timed out. Please try again."));
    }, 5 * 60 * 1000);

    desktop.onOAuthCallback(async (relativeUrl: string) => {
      clearTimeout(timer);
      try {
        const parsed = new URL(relativeUrl, redirectUri);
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
            client_secret: clientSecret,
            redirect_uri: redirectUri,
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
