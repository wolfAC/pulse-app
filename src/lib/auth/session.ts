import type { User as FirebaseUser } from "firebase/auth";

import type { UserModel } from "@/features/login/types";
import { firestoreUtils } from "@/lib/firebase/firestore";
import { userRepo } from "@/repositories/userRepo";

/** Shape of the `keys.auth.user` query. The local session email is remembered by sessionRepo. */
export interface AuthSession {
  user: UserModel | null;
  currentEmail: string | null;
}

export const SIGNED_OUT: AuthSession = { user: null, currentEmail: null };

/** Loads (or creates) the Firestore profile for a signed-in Firebase user. */
export async function loadFirebaseSession(firebaseUser: FirebaseUser): Promise<AuthSession> {
  const email = firebaseUser.email || "";
  const profile = await firestoreUtils.getUserProfile(firebaseUser.uid);

  if (profile) {
    return {
      user: {
        id: firebaseUser.uid,
        name: profile.displayName || firebaseUser.displayName || "User",
        email,
        avatar: profile.avatar || firebaseUser.photoURL,
        planId: profile.planId || "free",
        planExpiresAt: profile.planExpiresAt,
      } as UserModel,
      currentEmail: email,
    };
  }

  const newUser = {
    displayName: firebaseUser.displayName,
    email: firebaseUser.email,
    avatar: firebaseUser.photoURL,
    planId: "free",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  await firestoreUtils.setUserProfile(firebaseUser.uid, newUser);
  return {
    user: {
      id: firebaseUser.uid,
      name: newUser.displayName || "User",
      email: newUser.email || "",
      avatar: newUser.avatar || undefined,
      planId: "free",
    },
    currentEmail: email,
  };
}

/** Offline fallback for a signed-in Firebase user whose Firestore profile can't be loaded. */
export async function loadFirebaseFallbackSession(firebaseUser: FirebaseUser): Promise<AuthSession> {
  const email = firebaseUser.email || "";
  const localProfile = email ? await userRepo.getUser(email) : null;
  return {
    user: {
      id: localProfile?.id || firebaseUser.uid,
      name: localProfile?.name || firebaseUser.displayName || "User",
      email,
      avatar: localProfile?.avatar || firebaseUser.photoURL || undefined,
      planId: "free",
    },
    currentEmail: email,
  };
}

/** Builds a session for a local (Dexie, PIN-based) account. Local accounts are always free. */
export async function loadLocalSession(email: string): Promise<AuthSession> {
  const userProfile = await userRepo.getUser(email);
  return {
    user: userProfile
      ? {
          id: userProfile.id,
          name: userProfile.name || "User",
          email: userProfile.email,
          avatar: userProfile.avatar,
          planId: "free",
        }
      : { id: "local", name: "User", email, planId: "free" },
    currentEmail: email,
  };
}
