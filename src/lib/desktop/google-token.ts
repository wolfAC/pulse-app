import type { ElectronFetchResult } from "@/types/global";

const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";

export interface GoogleTokenResponse {
  access_token?: string;
  refresh_token?: string;
  id_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

export interface GoogleTokenResult {
  ok: boolean;
  status: number;
  data: GoogleTokenResponse;
}

/**
 * Desktop Google token exchange / refresh against the Desktop OAuth client.
 *
 * Tauri: delegated to the native `google_token_request` command, which adds the
 * client secret from the binary so it never ships in the JS bundle.
 * Legacy Electron shell: falls back to sending the secret from
 * NEXT_PUBLIC_GOOGLE_CLIENT_SECRET_DESKTOP (removed together with Electron).
 */
export async function requestGoogleToken(
  params: Record<string, string>,
): Promise<GoogleTokenResult> {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID_DESKTOP;
  if (!clientId) throw new Error("NEXT_PUBLIC_GOOGLE_CLIENT_ID_DESKTOP is not set");

  const form = new URLSearchParams({ client_id: clientId, ...params });

  if (typeof window !== "undefined" && window.desktop?.googleTokenRequest) {
    const res: ElectronFetchResult = await window.desktop.googleTokenRequest(form.toString());
    return { ok: res.ok, status: res.status, data: parseJson(res.body) };
  }

  const clientSecret = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_SECRET_DESKTOP;
  if (!clientSecret) throw new Error("Desktop OAuth client is not configured");
  form.set("client_secret", clientSecret);
  const res = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });
  return { ok: res.ok, status: res.status, data: parseJson(await res.text()) };
}

/**
 * Token exchange / refresh for a public OAuth client (the iOS client): no secret exists, PKCE and
 * the client ID are the whole proof, so it is a plain call to Google from the page.
 */
export async function requestPublicGoogleToken(
  clientId: string,
  params: Record<string, string>,
): Promise<GoogleTokenResult> {
  const res = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, ...params }),
  });
  return { ok: res.ok, status: res.status, data: parseJson(await res.text()) };
}

function parseJson(text: string): GoogleTokenResponse {
  try {
    return JSON.parse(text) as GoogleTokenResponse;
  } catch {
    return {};
  }
}
