import { auth } from "./firebase";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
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


export const logout = async () => {
  try {
    await firebaseSignOut(auth);
  } catch (error) {
    console.error("Error signing out:", error);
    throw error;
  }
};

export { onAuthStateChanged } from "firebase/auth";
