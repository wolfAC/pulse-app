"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, getRedirectResult } from "firebase/auth";
import { auth } from "@/lib/firebase/firebase";
import { firestoreUtils } from "@/lib/firebase/firestore";
import { AuthState, UserModel } from "@/features/login/types";
import { useDispatch, useSelector } from "react-redux";
import { login, logout } from "@/store/slices/auth";
import { RootState } from "../store";
import { userRepo } from "@/repositories/userRepo";
import { useIsMobile } from "@/hooks/use-mobile";

interface AuthContextType extends AuthState {
  isAuthenticated: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  setManualSession: (email: string) => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useDispatch();
  const persistedEmail = useSelector(
    (state: RootState) => state.auth.currentEmail,
  );

  const [state, setState] = useState<AuthState>({
    user: null,
    currentEmail: persistedEmail,
    loading: true,
  });

  useEffect(() => {
    // Handle Google OAuth redirect result
    const handleRedirect = async () => {
      try {
        await getRedirectResult(auth);
      } catch (error) {
        console.error("Error during Google redirect result handling:", error);
      }
    };
    handleRedirect();

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const profile = await firestoreUtils.getUserProfile(firebaseUser.uid);

          if (profile) {
            setState((prev) => ({
              ...prev,
              user: {
                id: firebaseUser.uid,
                name: profile.displayName || firebaseUser.displayName || "User",
                email: firebaseUser.email || "",
                avatar: profile.avatar || firebaseUser.photoURL,
                planId: profile.planId || "free",
                planExpiresAt: profile.planExpiresAt,
              } as UserModel,
              currentEmail: firebaseUser.email || "",
              loading: false,
            }));
            if (firebaseUser.email) {
              dispatch(login({ email: firebaseUser.email }));
            }
          } else {
            // Create initial profile in Firestore
            const newUser = {
              displayName: firebaseUser.displayName,
              email: firebaseUser.email,
              avatar: firebaseUser.photoURL,
              planId: "free",
              createdAt: Date.now(),
              updatedAt: Date.now(),
            };
            await firestoreUtils.setUserProfile(firebaseUser.uid, newUser);

            setState((prev) => ({
              ...prev,
              user: {
                id: firebaseUser.uid,
                name: newUser.displayName || "User",
                email: newUser.email || "",
                avatar: newUser.avatar || undefined,
                planId: "free",
              } as UserModel,
              currentEmail: firebaseUser.email || "",
              loading: false,
              isAuthenticated: true,
            }));
            if (firebaseUser.email) {
              dispatch(login({ email: firebaseUser.email }));
            }
          }
        } catch (error) {
          console.error("Error fetching user profile:", error);
          setState((prev) => ({ ...prev, loading: false }));
        }
      } else {
        // Handle local session restoration
        const email = persistedEmail || state.currentEmail;
        if (email) {
          try {
            const userProfile = await userRepo.getUser(email);
            setState((prev) => ({
              ...prev,
              user: userProfile ? {
                id: userProfile.id,
                name: userProfile.name || "User",
                email: userProfile.email,
                avatar: userProfile.avatar,
                planId: "free",
              } : {
                id: "local",
                name: "User",
                email: email,
                planId: "free",
              },
              currentEmail: email,
              loading: false,
            }));
          } catch (error) {
            console.error("Error restoring local session profile:", error);
            setState((prev) => ({ ...prev, loading: false }));
          }
        } else {
          setState((prev) => ({
            ...prev,
            user: null,
            currentEmail: null,
            loading: false,
          }));
          dispatch(logout());
        }
      }
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, persistedEmail]);

  const isMobile = useIsMobile();

  const signInWithGoogle = async () => {
    const { signInWithGoogle: firebaseSignIn } =
      await import("@/lib/firebase/auth");
    await firebaseSignIn(isMobile);
  };

  const signOut = async () => {
    const { logout: firebaseLogout } = await import("@/lib/firebase/auth");
    await firebaseLogout();
    setState((prev) => ({ ...prev, user: null, currentEmail: null, loading: false }));
    dispatch(logout());
  };

  const setManualSession = async (email: string) => {
    try {
      const userProfile = await userRepo.getUser(email);

      setState((prev) => ({
        ...prev,
        user: userProfile ? {
          id: userProfile.id,
          name: userProfile.name || "User",
          email: userProfile.email,
          avatar: userProfile.avatar,
          planId: "free", // Local accounts default to free
        } : {
          id: "local",
          name: "User",
          email: email,
          planId: "free",
        },
        currentEmail: email,
        loading: false,
      }));
    } catch (error) {
      console.error("Error setting manual session:", error);
      setState((prev) => ({
        ...prev,
        currentEmail: email,
        loading: false,
      }));
    }
    dispatch(login({ email }));
  };

  const refreshProfile = async () => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const profile = await firestoreUtils.getUserProfile(user.uid);
      if (profile) {
        setState((prev) => ({
          ...prev,
          user: {
            id: user.uid,
            name: profile.displayName || user.displayName || "User",
            email: user.email || "",
            avatar: profile.avatar || user.photoURL,
            planId: profile.planId || "free",
            premiumExpiresAt: profile.premiumExpiresAt,
          } as UserModel,
        }));
      }
    } catch (error) {
      console.error("Error refreshing user profile:", error);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        ...state,
        isAuthenticated: !!state.currentEmail,
        signInWithGoogle,
        signOut,
        setManualSession,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
