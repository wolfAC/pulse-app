import { auth } from "./firebase";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  signOut as firebaseSignOut,
} from "firebase/auth";

export { auth };
export const googleProvider = new GoogleAuthProvider();

// signInWithRedirect is intentionally removed — it relies on sessionStorage state
// that is lost when the callback lands on a different origin (firebaseapp.com vs the
// app's Vercel/custom domain). Storage partitioning in Chrome 115+ and all Safari
// versions makes redirect-based OAuth unreliable. Popup is the only safe path.
export const signInWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error: unknown) {
    const code = (error as { code?: string }).code;
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
      return null; // user dismissed — not an error
    }
    if (code === "auth/popup-blocked") {
      throw error; // rethrow original so callers can check .code === "auth/popup-blocked"
    }
    console.error("Error signing in with Google:", error);
    throw error;
  }
};

export const signInWithGoogleCredential = async (accessToken: string) => {
  const credential = GoogleAuthProvider.credential(null, accessToken);
  const result = await signInWithCredential(auth, credential);
  return result.user;
};

export const logout = async () => {
  try {
    await firebaseSignOut(auth);
  } catch (error) {
    console.error("Error signing out:", error);
    throw error;
  }
};

export { onAuthStateChanged } from "firebase/auth";
