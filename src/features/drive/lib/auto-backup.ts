import { toast } from "@/hooks/use-toast";
import { prefsRepo } from "@/repositories/prefsRepo";
import { driveService } from "../services/drive.service";
import { isApplyingSync, runDriveSync } from "../services/drive-sync.service";
import { SYNCABLE_TABLES } from "../workers/syncable-tables";

// Collapses bursts of edits (e.g. filling out a multi-field form) into a
// single upload, but guarantees a backup still runs during sustained,
// uninterrupted activity.
const DEBOUNCE_MS = 8_000;
const MAX_WAIT_MS = 30_000;
// Avoids re-checking Drive connection state (a network round-trip) on every
// single debounce firing.
const CONNECTION_CACHE_MS = 60_000;

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let maxWaitTimer: ReturnType<typeof setTimeout> | null = null;
let isBackupInFlight = false;
let pendingRerun = false;
let hasWarnedThisSession = false;
let connectionCache: { value: boolean; checkedAt: number } | null = null;

function clearTimers() {
  if (debounceTimer) clearTimeout(debounceTimer);
  if (maxWaitTimer) clearTimeout(maxWaitTimer);
  debounceTimer = null;
  maxWaitTimer = null;
}

async function isDriveConnected(): Promise<boolean> {
  const now = Date.now();
  if (connectionCache && now - connectionCache.checkedAt < CONNECTION_CACHE_MS) {
    return connectionCache.value;
  }

  let value = false;
  try {
    if (typeof window !== "undefined" && window.desktop) {
      // Electron stores the integration doc directly in Firestore rather
      // than behind the Vercel API — mirrors useDrive.ts's checkConnectionElectron.
      const { auth, db } = await import("@/lib/firebase/firebase");
      const { doc, getDoc } = await import("firebase/firestore");
      const uid = auth.currentUser?.uid;
      if (uid) {
        const snap = await getDoc(doc(db, "users", uid, "integrations", "googleDrive"));
        const data = snap.data() as { connected?: boolean } | undefined;
        value = snap.exists() && data?.connected === true;
      }
    } else {
      value = await driveService.checkConnection();
    }
  } catch {
    value = false;
  }

  connectionCache = { value, checkedAt: now };
  return value;
}

async function runAutoBackup() {
  clearTimers();

  if (isBackupInFlight) {
    pendingRerun = true;
    return;
  }

  const { auth } = await import("@/lib/firebase/firebase");
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  if (!(await prefsRepo.getPrefs()).driveAutoSync) return;
  if (!(await isDriveConnected())) return;

  isBackupInFlight = true;
  try {
    // Pull-merge-push, never a blind upload: a change made here can't replace records that only Drive has.
    await runDriveSync(uid);
  } catch (error) {
    console.error("Auto-backup failed:", error);
    if (!hasWarnedThisSession) {
      hasWarnedThisSession = true;
      toast({
        variant: "destructive",
        title: "Drive backup paused",
        description: "Automatic backup to Google Drive failed. Your data is safe locally — check your Drive connection in Settings.",
      });
    }
  } finally {
    isBackupInFlight = false;
    if (pendingRerun) {
      pendingRerun = false;
      scheduleAutoBackup();
    }
  }
}

function scheduleAutoBackup() {
  // A merge being written from Drive is not the person's edit.
  if (isApplyingSync()) return;
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(runAutoBackup, DEBOUNCE_MS);
  if (!maxWaitTimer) {
    maxWaitTimer = setTimeout(runAutoBackup, MAX_WAIT_MS);
  }
}

let hooksRegistered = false;

/**
 * Wires an automatic, debounced Drive backup to every create/update/delete
 * on the syncable tables. Idempotent — safe to call more than once (e.g.
 * React Strict Mode double-invoking an effect).
 */
export function registerAutoBackupHooks() {
  if (hooksRegistered) return;
  hooksRegistered = true;

  for (const { table } of SYNCABLE_TABLES) {
    const t = table();
    t.hook("creating", (_primKey, _obj, transaction) => {
      transaction.on("complete", scheduleAutoBackup);
    });
    t.hook("updating", (_modifications, _primKey, _obj, transaction) => {
      transaction.on("complete", scheduleAutoBackup);
    });
    t.hook("deleting", (_primKey, _obj, transaction) => {
      transaction.on("complete", scheduleAutoBackup);
    });
  }
}
