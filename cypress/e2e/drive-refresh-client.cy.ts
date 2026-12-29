// Which OAuth client refreshes a stored Google Drive token. A refresh token only works with the client
// that issued it, and an iOS build has no desktop secret, so the choice has to be right per device.
import { pickRefreshClient } from "../../src/features/drive/services/refresh-client";

const IOS_CLIENT = "111-ios.apps.googleusercontent.com";
const DESKTOP_CLIENT = "222-desktop.apps.googleusercontent.com";

describe("Drive token refresh client", () => {
  it("refreshes an iOS-issued token with the public iOS client on any device", () => {
    expect(pickRefreshClient(IOS_CLIENT, IOS_CLIENT, false)).to.deep.equal({ kind: "public", clientId: IOS_CLIENT });
    expect(pickRefreshClient(IOS_CLIENT, IOS_CLIENT, true)).to.deep.equal({ kind: "public", clientId: IOS_CLIENT });
  });

  it("refreshes a desktop-issued token with the desktop client on desktop and Android", () => {
    expect(pickRefreshClient(DESKTOP_CLIENT, IOS_CLIENT, false)).to.deep.equal({ kind: "desktop" });
  });

  it("treats a token saved before the client was recorded as desktop-issued", () => {
    expect(pickRefreshClient(undefined, IOS_CLIENT, false)).to.deep.equal({ kind: "desktop" });
  });

  it("asks to reconnect on iOS instead of using a desktop secret it does not carry", () => {
    expect(pickRefreshClient(DESKTOP_CLIENT, IOS_CLIENT, true)).to.deep.equal({ kind: "reconnect" });
    expect(pickRefreshClient(undefined, IOS_CLIENT, true)).to.deep.equal({ kind: "reconnect" });
  });

  it("never picks the public client when the build has no iOS client ID", () => {
    expect(pickRefreshClient(IOS_CLIENT, undefined, false)).to.deep.equal({ kind: "desktop" });
    expect(pickRefreshClient(undefined, undefined, true)).to.deep.equal({ kind: "reconnect" });
  });

  it("renews an Android connection through the phone, and asks to reconnect on every other device", () => {
    expect(pickRefreshClient("android", IOS_CLIENT, false, true)).to.deep.equal({ kind: "android" });
    expect(pickRefreshClient("android", IOS_CLIENT, false)).to.deep.equal({ kind: "reconnect" });
    expect(pickRefreshClient("android", IOS_CLIENT, true)).to.deep.equal({ kind: "reconnect" });
    expect(pickRefreshClient(DESKTOP_CLIENT, IOS_CLIENT, false, true)).to.deep.equal({ kind: "desktop" });
  });
});
