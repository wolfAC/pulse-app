import { auth } from "./firebase";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  browserPopupRedirectResolver,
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

// Pass browserPopupRedirectResolver explicitly so Firebase only creates its
// cross-origin iframe at call time, not during auth initialization.
export const signInWithGoogle = async () => {
  const result = await signInWithPopup(auth, getGoogleProvider(), browserPopupRedirectResolver);
  return result.user;
};

// Used by TWA. Page navigates away; auth state is restored via
// onAuthStateChanged after Google redirects back.
export const signInWithGoogleRedirect = async () => {
  await signInWithRedirect(auth, getGoogleProvider(), browserPopupRedirectResolver);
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
