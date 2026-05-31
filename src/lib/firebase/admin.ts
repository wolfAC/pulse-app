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
    try {
      const serviceAccountKey = JSON.parse(serviceAccountEnv);
      return admin.initializeApp({
        credential: admin.credential.cert(serviceAccountKey),
      });
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error(
        "Failed to parse FIREBASE_SERVICE_ACCOUNT environment variable:",
        error,
      );
    }
  }

  // Fallback to application default credentials (for GAE/GCE/Cloud Run)
  try {
    return admin.initializeApp({
      credential: admin.credential.applicationDefault(),
    });
  } catch (error) {
    // eslint-disable-next-line no-console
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
