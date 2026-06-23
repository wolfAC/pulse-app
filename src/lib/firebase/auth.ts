import { auth } from "./firebase";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut as firebaseSignOut,
} from "firebase/auth";

export { auth };

const getGoogleProvider = () => {
  const provider = new GoogleAuthProvider();
  provider.addScope("profile");
  provider.addScope("email");
  provider.setCustomParameters({ prompt: "select_account" });
  return provider;
};

export const signInWithGoogle = async () => {
  const result = await signInWithPopup(auth, getGoogleProvider());
  return result.user;
};

// Used by TWA and popup-blocked fallback. Page navigates away; auth state
// is restored via onAuthStateChanged after Google redirects back.
export const signInWithGoogleRedirect = async () => {
  await signInWithRedirect(auth, getGoogleProvider());
};

// Call on login page mount to catch errors from a prior redirect attempt
// (e.g. user denied access on Google's consent screen).
export const getGoogleRedirectResult = () => getRedirectResult(auth);

export const logout = async () => {
  try {
    await firebaseSignOut(auth);
  } catch (error) {
    console.error("Error signing out:", error);
    throw error;
  }
};

export { onAuthStateChanged } from "firebase/auth";
