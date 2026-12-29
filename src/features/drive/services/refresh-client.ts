/** `clientId` of a Drive connection made through the phone itself. Only Android can renew it. */
export const ANDROID_DRIVE_ISSUER = "android";

/** Which OAuth client may refresh a stored Drive token. */
export type RefreshClient =
  | { kind: "public"; clientId: string } // iOS client: no secret, refreshes from any device
  | { kind: "android" } // Android itself hands out a fresh token, nothing is stored
  | { kind: "desktop" } // desktop client: the secret lives in the desktop and Android builds
  | { kind: "reconnect" }; // this device cannot refresh it: the person has to connect again

/**
 * A refresh token only works with the client that issued it. Tokens saved before `clientId` was
 * recorded came from the desktop client. An iOS build carries no desktop secret, so a desktop-issued
 * token there asks to reconnect instead of failing on a missing secret.
 */
export function pickRefreshClient(
  issuedBy: string | undefined,
  iosClientId: string | undefined,
  onIOS: boolean,
  nativeDrive = false,
): RefreshClient {
  if (issuedBy === ANDROID_DRIVE_ISSUER) return { kind: nativeDrive ? "android" : "reconnect" };
  if (iosClientId && issuedBy === iosClientId) return { kind: "public", clientId: iosClientId };
  return onIOS ? { kind: "reconnect" } : { kind: "desktop" };
}
