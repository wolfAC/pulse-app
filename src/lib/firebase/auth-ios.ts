import { GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { auth } from "./firebase";
import { generateCodeChallenge, generateCodeVerifier } from "@/lib/pkce";
import { requestPublicGoogleToken, type GoogleTokenResponse } from "@/lib/desktop/google-token";

const AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const CLIENT_ID_SUFFIX = ".apps.googleusercontent.com";

/** The iOS OAuth client (bundle dev.wolf.pulse.app), or undefined when this build has none. */
export function getIOSClientId(): string | undefined {
  const id = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID_IOS;
  return id?.endsWith(CLIENT_ID_SUFFIX) ? id : undefined;
}

export interface IOSAuthRequest {
  scope: string;
  /** Google's `prompt` value: `select_account` for sign-in, `consent` to force a refresh token. */
  prompt: "select_account" | "consent";
  /** Ask for a refresh token (Drive). */
  offline?: boolean;
}

/**
 * Google authorisation on iOS through the system's in-app auth sheet (ASWebAuthenticationSession),
 * started by the `auth-session` Tauri plugin. It shares the person's Safari Google session, so it is
 * usually one tap, and Google accepts it (it is not an embedded webview).
 *
 * Uses the iOS OAuth client (NEXT_PUBLIC_GOOGLE_CLIENT_ID_IOS). iOS clients are public: no secret,
 * PKCE only, and Google's redirect is the reversed client ID as a custom scheme.
 */
export async function authorizeWithGoogleIOS(
  request: IOSAuthRequest,
): Promise<{ clientId: string; tokens: GoogleTokenResponse }> {
  const clientId = getIOSClientId();
  if (!clientId) throw new Error("NEXT_PUBLIC_GOOGLE_CLIENT_ID_IOS is not set");
  const scheme = `com.googleusercontent.apps.${clientId.slice(0, -CLIENT_ID_SUFFIX.length)}`;
  const redirectUri = `${scheme}:/oauth2redirect`;

  const codeVerifier = await generateCodeVerifier();
  const state = crypto.randomUUID();
  const authParams = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: request.scope,
    code_challenge: await generateCodeChallenge(codeVerifier),
    code_challenge_method: "S256",
    state,
    prompt: request.prompt,
  });
  if (request.offline) authParams.set("access_type", "offline");

  const { invoke } = await import("@tauri-apps/api/core");
  let callbackUrl: string;
  try {
    callbackUrl = await invoke<string>("plugin:auth-session|start", {
      authUrl: `${AUTH_ENDPOINT}?${authParams}`,
      callbackUrlScheme: scheme,
    });
  } catch (e) {
    // Dismissing the sheet is not an error: callers stay quiet on this code.
    if (String(e).includes("user_cancelled")) throw cancelledError();
    throw e;
  }

  const callback = new URL(callbackUrl);
  const error = callback.searchParams.get("error");
  if (error) throw new Error(`Google auth error: ${error}`);
  if (callback.searchParams.get("state") !== state) throw new Error("Sign-in response did not match the request");
  const code = callback.searchParams.get("code");
  if (!code) throw new Error("No authorization code in callback");

  const res = await requestPublicGoogleToken(clientId, {
    code,
    code_verifier: codeVerifier,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });
  if (!res.ok) throw new Error(res.data.error_description ?? "Token exchange failed");
  return { clientId, tokens: res.data };
}

/** Same code the login screen already treats as "the person closed the sheet". */
export function cancelledError(): Error {
  const err = new Error("Sign-in cancelled");
  (err as { code?: string }).code = "auth/popup-closed-by-user";
  return err;
}

export async function signInWithGoogleIOS(): Promise<void> {
  const { tokens } = await authorizeWithGoogleIOS({ scope: "openid email profile", prompt: "select_account" });
  if (!tokens.id_token) throw new Error("Google returned no ID token");
  await signInWithCredential(auth, GoogleAuthProvider.credential(tokens.id_token, tokens.access_token));
}
