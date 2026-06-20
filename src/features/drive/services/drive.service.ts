export const driveService = {
  async checkConnection() {
    const token = await this.getAuthToken();
    const response = await fetch("/api/drive/access-token", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (response.status === 400) return false; // Not connected
    if (response.status === 401 || response.status === 402) return false; // Unauthenticated or no premium
    if (!response.ok) throw new Error("Failed to check drive connection");
    return true;
  },

  async getAuthUrl() {
    const response = await fetch("/api/drive/auth-url", {
      headers: {
        Authorization: `Bearer ${await this.getAuthToken()}`, // Need to get the firebase id token here
      },
    });
    if (!response.ok) throw new Error("Failed to get auth URL");
    const { url } = await response.json();
    return url;
  },

  async getAccessToken() {
    const token = await this.getAuthToken();
    const response = await fetch("/api/drive/access-token", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || "Failed to get access token");
    }

    const { accessToken, expiry } = await response.json();
    return { accessToken, expiry };
  },

  async revokeToken() {
    const token = await this.getAuthToken();
    const response = await fetch("/api/drive/revoke-token", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) throw new Error("Failed to revoke token");
    return await response.json();
  },

  async uploadBackup(token: string, filename: string, _content: string) {
    const response = await fetch(
      "https://www.googleapis.com/upload/drive/v3/files?uploadId=...",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: filename,
          parents: ["appDataFolder"],
        }),
      },
    );

    if (!response.ok) throw new Error("Drive upload failed");
    return await response.json();
  },

  async downloadBackup(token: string, fileId: string) {
    const response = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    if (!response.ok) throw new Error("Drive download failed");
    return await response.text();
  },

  // Helper to get the current Firebase ID token for authenticated API requests
  async getAuthToken() {
    const { auth } = await import("@/lib/firebase/firebase");
    const user = auth.currentUser;
    if (!user) return "";
    return await user.getIdToken();
  },
};
