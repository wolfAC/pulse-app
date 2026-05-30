import { DriveToken, DriveServiceConfig } from "../types";

const CONFIG: DriveServiceConfig = {
  clientId: process.env.NEXT_PUBLIC_GOOGLE_DRIVE_CLIENT_ID || "",
  scopes: ["https://www.googleapis.com/auth/drive.appdata"],
};

export const driveService = {
  async getAuthUrl() {
    const rootUrl = "https://accounts.google.com/o/oauth2/v2/auth";
    const options = {
      redirect_uri: process.env.NEXT_PUBLIC_DRIVE_REDIRECT_URI || "http://localhost:3000/drive/callback",
      client_id: CONFIG.clientId,
      access_type: "offline",
      prompt: "consent",
      response_type: "code",
      scope: CONFIG.scopes.join(" "),
      state: crypto.randomUUID(),
    };

    const params = new URLSearchParams(options).toString();
    return `${rootUrl}?${params}`;
  },

  async exchangeCodeForTokens(code: string): Promise<DriveToken> {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: CONFIG.clientId,
        client_secret: process.env.NEXT_PUBLIC_GOOGLE_DRIVE_CLIENT_SECRET || "",
        redirect_uri: process.env.NEXT_PUBLIC_DRIVE_REDIRECT_URI || "http://localhost:3000/drive/callback",
        grant_type: "authorization_code",
      }),
    });

    if (!response.ok) throw new Error("Failed to exchange code for tokens");
    const data = await response.json();
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiry: Date.now() + data.expires_in * 1000,
    };
  },

  async refreshAccessToken(refreshToken: string): Promise<DriveToken> {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: CONFIG.clientId,
        client_secret: process.env.NEXT_PUBLIC_GOOGLE_DRIVE_CLIENT_SECRET || "",
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });

    if (!response.ok) throw new Error("Failed to refresh access token");
    const data = await response.json();
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || "", // May not be returned on every refresh
      expiry: Date.now() + data.expires_in * 1000,
    };
  },

  async uploadBackup(token: string, filename: string, _content: string) {
    const response = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadId=...", {
      // This is a simplified placeholder. Proper Google Drive upload requires multi-part or resumable
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: filename,
        parents: ["appDataFolder"],
      }),
    });

    if (!response.ok) throw new Error("Drive upload failed");
    return await response.json();
  },

  async downloadBackup(token: string, fileId: string) {
    const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error("Drive download failed");
    return await response.text();
  }
};
