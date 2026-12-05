import { GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { auth } from "./firebase";
import { generateCodeVerifier, generateCodeChallenge } from "@/lib/pkce";
import { requestGoogleToken } from "@/lib/desktop/google-token";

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

  await desktop.openAuthPopup(
    `https://accounts.google.com/o/oauth2/v2/auth?${params}`,
    "Sign in with Google",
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

        const tokenRes = await requestGoogleToken({
          code,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
          code_verifier: codeVerifier,
        });

        if (!tokenRes.ok) {
          throw new Error(tokenRes.data.error_description ?? "Token exchange failed");
        }

        const { id_token, access_token } = tokenRes.data;
        const credential = GoogleAuthProvider.credential(id_token, access_token);
        await signInWithCredential(auth, credential);
        resolve();
      } catch (err) {
        reject(err);
      }
    });
  });
}
