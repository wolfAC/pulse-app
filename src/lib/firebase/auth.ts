import { auth } from "./firebase";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut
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
      throw new Error("Sign-in popup was blocked. Please allow popups for this site and try again.");
    }
    console.error("Error signing in with Google:", error);
    throw error;
  }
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
