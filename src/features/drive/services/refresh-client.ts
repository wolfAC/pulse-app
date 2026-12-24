/** Which OAuth client may refresh a stored Drive token. */
export type RefreshClient =
  | { kind: "public"; clientId: string } // iOS client: no secret, refreshes from any device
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
): RefreshClient {
  if (iosClientId && issuedBy === iosClientId) return { kind: "public", clientId: iosClientId };
  return onIOS ? { kind: "reconnect" } : { kind: "desktop" };
}
