import * as admin from "firebase-admin";

/**
 * Initializes the Firebase Admin SDK as a singleton.
 * If already initialized, it returns the existing app instance.
 */
export const initializeAdmin = async () => {
  if (admin.apps.length > 0) {
    return admin.app();
  }

  const serviceAccountEnv = process.env.FIREBASE_SERVICE_ACCOUNT;

  if (serviceAccountEnv) {
    // Try 1: plain JSON (works in .env.local)
    try {
      const serviceAccountKey = JSON.parse(serviceAccountEnv);
      return admin.initializeApp({ credential: admin.credential.cert(serviceAccountKey) });
    } catch {
      // Not plain JSON — fall through to the base64 attempt.
    }

    // Try 2: base64-encoded JSON (workaround for Vercel env var newline encoding issues)
    try {
      const decoded = Buffer.from(serviceAccountEnv.trim(), "base64").toString("utf-8");
      const serviceAccountKey = JSON.parse(decoded);
      return admin.initializeApp({ credential: admin.credential.cert(serviceAccountKey) });
    } catch (error) {
      console.error("Failed to parse FIREBASE_SERVICE_ACCOUNT (tried JSON and base64):", error);
    }
  }

  // Fallback to application default credentials (for GAE/GCE/Cloud Run)
  try {
    return admin.initializeApp({
      credential: admin.credential.applicationDefault(),
    });
  } catch (error) {
    console.error(
      "Failed to initialize Admin SDK with Application Default Credentials:",
      error,
    );
    throw new Error(
      "Firebase Admin SDK could not be initialized. Please check your credentials.",
      { cause: error },
    );
  }
};

export const getAdminAuth = async () => {
  await initializeAdmin();
  return admin.auth();
};

export const getAdminDb = async () => {
  await initializeAdmin();
  return admin.firestore();
};
