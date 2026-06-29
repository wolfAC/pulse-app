import { getAdminDb } from "@/lib/firebase/admin";

const CONFIG = {
  clientId: process.env.GOOGLE_DRIVE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_DRIVE_CLIENT_SECRET,
  redirectUri: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/drive/callback`,
};

export class DriveConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DriveConfigurationError";
  }
}

export class DriveSessionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DriveSessionError";
  }
}

export interface DriveToken {
  accessToken: string;
  refreshToken: string;
  expiry: number;
}

export interface DriveIntegration {
  refreshToken: string;
  accessToken: string;
  expiry: number;
  connected: boolean;
  updatedAt: number;
}

export class DriveServer {
  static async getAuthUrl() {
    console.log(
      "[DriveServer] NEXT_PUBLIC_APP_URL:",
      process.env.NEXT_PUBLIC_APP_URL,
      "| redirectUri:",
      CONFIG.redirectUri,
    );
    const scope = [
      "https://www.googleapis.com/auth/drive.appdata",
    ].join(" ");

    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.searchParams.append("client_id", CONFIG.clientId || "");
    url.searchParams.append("redirect_uri", CONFIG.redirectUri);
    url.searchParams.append("response_type", "code");
    url.searchParams.append("scope", scope);
    url.searchParams.append("access_type", "offline");
    url.searchParams.append("prompt", "consent");

    return url.toString();
  }

  static async exchangeCodeForTokens(code: string): Promise<DriveToken> {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: CONFIG.clientId || "",
        client_secret: CONFIG.clientSecret || "",
        redirect_uri: CONFIG.redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(
        `Failed to exchange code: ${error.error_description || response.statusText}`,
      );
    }

    const data = await response.json();
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiry: Date.now() + data.expires_in * 1000,
    };
  }

  static async refreshAccessToken(refreshToken: string): Promise<DriveToken> {
    if (!CONFIG.clientId || !CONFIG.clientSecret) {
      throw new DriveConfigurationError(
        "Server configuration error: Google Drive client credentials (ID or Secret) are missing",
      );
    }

    if (!refreshToken) {
      throw new DriveSessionError("No refresh token provided for token refresh");
    }

    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: CONFIG.clientId || "",
        client_secret: CONFIG.clientSecret || "",
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      const errorCode = error.error;
      const description = error.error_description || response.statusText;

      if (errorCode === "invalid_client" || errorCode === "unauthorized_client") {
        throw new DriveConfigurationError(
          `Google Drive configuration error: ${description} (${errorCode})`,
        );
      }

      if (errorCode === "invalid_grant") {
        throw new DriveSessionError(
          `Google Drive session error: ${description} (${errorCode})`,
        );
      }

      throw new Error(`Failed to refresh token: ${description}`);
    }

    const data = await response.json();
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || "", // May not be returned on every refresh
      expiry: Date.now() + data.expires_in * 1000,
    };
  }

  static async findBackupFile(accessToken: string) {
    const response = await fetch(
      `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=name%3D'pulse-backup.json'&fields=files(id,name,modifiedTime)`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(`Failed to search for backup file: ${err?.error?.message || response.statusText}`);
    }
    const data = await response.json();
    return data.files?.[0] || null;
  }

  static async uploadBackup(accessToken: string, content: string) {
    const existingFile = await this.findBackupFile(accessToken);
    const fileId = existingFile?.id;

    const metadata = fileId
      ? { name: "pulse-backup.json" }
      : { name: "pulse-backup.json", parents: ["appDataFolder"] };

    const boundary = "boundary_string";
    const body = [
      `--${boundary}\r\n`,
      `Content-Type: application/json; charset=UTF-8\r\n\r\n`,
      JSON.stringify(metadata),
      `\r\n--${boundary}\r\n`,
      `Content-Type: application/json\r\n\r\n`,
      content,
      `\r\n--${boundary}--`,
    ].join("");

    const url = fileId
      ? `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=multipart`
      : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`;

    const response = await fetch(url, {
      method: fileId ? "PATCH" : "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body,
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(`Drive upload failed: ${err?.error?.message || response.statusText}`);
    }
    return await response.json();
  }

  static async downloadBackup(accessToken: string) {
    const file = await this.findBackupFile(accessToken);
    if (!file) throw new Error("No backup file found on Drive");

    const response = await fetch(
      `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    if (!response.ok) throw new Error("Drive download failed");
    return await response.text();
  }

  static async revokeToken(token: string) {
    const response = await fetch(
      `https://oauth2.googleapis.com/revoke?token=${token}`,
      {
        method: "POST",
      },
    );

    if (!response.ok) {
      throw new Error("Failed to revoke token");
    }

    return true;
  }

  static async storeIntegration(uid: string, tokens: DriveToken) {
    const db = await getAdminDb();
    const integration: DriveIntegration = {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiry: tokens.expiry,
      connected: true,
      updatedAt: Date.now(),
    };

    await db
      .collection("users")
      .doc(uid)
      .collection("integrations")
      .doc("googleDrive")
      .set(integration);
  }

  static async getIntegration(uid: string): Promise<DriveIntegration | null> {
    const db = await getAdminDb();
    const doc = await db
      .collection("users")
      .doc(uid)
      .collection("integrations")
      .doc("googleDrive")
      .get();

    if (!doc.exists) return null;
    return doc.data() as DriveIntegration;
  }

  static async updateIntegration(
    uid: string,
    update: Partial<DriveIntegration>,
  ) {
    const db = await getAdminDb();
    await db
      .collection("users")
      .doc(uid)
      .collection("integrations")
      .doc("googleDrive")
      .update({
        ...update,
        updatedAt: Date.now(),
      });
  }

  static async deleteIntegration(uid: string) {
    const db = await getAdminDb();
    await db
      .collection("users")
      .doc(uid)
      .collection("integrations")
      .doc("googleDrive")
      .delete();
  }
}
