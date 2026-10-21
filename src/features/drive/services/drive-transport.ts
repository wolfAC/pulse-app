// --- Electron-only Drive helpers (bypass the Vercel proxy) ---
// Electron stores tokens directly in Firestore; these helpers read them back
// and call Google Drive's REST API directly, the same way connect does.

interface ElectronDriveIntegration {
  accessToken: string;
  refreshToken: string;
  expiry: number;
  connected: boolean;
}

export async function getElectronDriveToken(forceRefresh = false): Promise<string> {
  const { auth, db } = await import("@/lib/firebase/firebase");
  const { doc, getDoc, updateDoc } = await import("firebase/firestore");
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("User must be signed in");

  const snap = await getDoc(doc(db, "users", uid, "integrations", "googleDrive"));
  if (!snap.exists()) throw new Error("Drive not connected");
  const data = snap.data() as ElectronDriveIntegration;
  if (!data.connected) throw new Error("Drive not connected");

  if (forceRefresh || data.expiry - Date.now() < 60_000) {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID_DESKTOP;
    const clientSecret = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_SECRET_DESKTOP;
    if (!clientId || !clientSecret) throw new Error("Desktop OAuth client not configured");
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: data.refreshToken,
        grant_type: "refresh_token",
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error_description ?? `Token refresh failed (${res.status})`);
    }
    const { access_token, expires_in } = await res.json();
    await updateDoc(doc(db, "users", uid, "integrations", "googleDrive"), {
      accessToken: access_token,
      expiry: Date.now() + expires_in * 1000,
      updatedAt: Date.now(),
    });
    return access_token;
  }

  return data.accessToken;
}

export async function driveUploadDirect(token: string, content: string): Promise<void> {
  const listRes = await fetch(
    "https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=name%3D'pulse-backup.json'&fields=files(id)",
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!listRes.ok) throw new Error(`Drive file list failed (${listRes.status})`);
  const { files } = await listRes.json();
  const fileId: string | null = files?.[0]?.id ?? null;

  const metadata = fileId
    ? { name: "pulse-backup.json" }
    : { name: "pulse-backup.json", parents: ["appDataFolder"] };
  const boundary = "pulse_boundary";
  const multipartBody = [
    `--${boundary}\r\n`,
    `Content-Type: application/json; charset=UTF-8\r\n\r\n`,
    JSON.stringify(metadata),
    `\r\n--${boundary}\r\n`,
    `Content-Type: application/json\r\n\r\n`,
    content,
    `\r\n--${boundary}--`,
  ].join("");

  const uploadRes = await fetch(
    fileId
      ? `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=multipart`
      : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`,
    {
      method: fileId ? "PATCH" : "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    },
  );
  if (!uploadRes.ok) {
    const err = await uploadRes.json().catch(() => ({}));
    throw new Error(err?.error?.message ?? `Drive upload failed (${uploadRes.status})`);
  }
}

export async function driveDownloadDirect(token: string): Promise<string> {
  const listRes = await fetch(
    "https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=name%3D'pulse-backup.json'&fields=files(id)",
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!listRes.ok) throw new Error(`Drive file list failed (${listRes.status})`);
  const { files } = await listRes.json();
  const fileId: string | null = files?.[0]?.id ?? null;
  if (!fileId) throw new Error("No backup found on Drive");

  const downloadRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!downloadRes.ok) throw new Error(`Drive download failed (${downloadRes.status})`);
  return await downloadRes.text();
}
