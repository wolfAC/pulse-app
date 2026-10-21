import { API_BASE } from "@/lib/api";
import { electronFetch } from "@/lib/electron-fetch";
import { syncRepo } from "@/repositories/syncRepo";
import { backupWorker } from "../workers/backup.worker";
import { driveService } from "./drive.service";
import { driveUploadDirect, getElectronDriveToken } from "./drive-transport";

/**
 * Serializes the current syncable tables and uploads them to Drive as
 * `pulse-backup.json`, overwriting the previous file in place. Because this
 * is a full re-dump rather than an incremental diff, running it after any
 * create/update/delete keeps the remote backup in sync with local state —
 * deletions are reflected on the very next call, with no separate "remove"
 * path needed.
 *
 * Plain async function (no React state) so it can run both from the manual
 * "Backup"-triggered hook and from the Dexie-hook-driven auto-backup path.
 */
export async function performBackup(uid: string): Promise<void> {
  const deviceId = await syncRepo.getDeviceId();
  const state = await syncRepo.getSyncState(uid);
  const lastSyncAt = state?.lastSyncAt || 0;
  const backup = await backupWorker.createBackup(deviceId, lastSyncAt);
  const content = JSON.stringify(backup);

  if (window.desktop) {
    let token = await getElectronDriveToken();
    try {
      await driveUploadDirect(token, content);
    } catch (err) {
      if (err instanceof Error && /401|403|invalid.?token|auth/i.test(err.message)) {
        token = await getElectronDriveToken(true);
        await driveUploadDirect(token, content);
      } else throw err;
    }
  } else {
    const authToken = await driveService.getAuthToken();
    const response = await electronFetch(`${API_BASE}/api/drive/upload-backup`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ content }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error ?? `Upload failed (${response.status})`);
    }
  }

  await syncRepo.updateSyncState(uid, { lastSyncAt: Date.now() });
}
