"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase/firebase";
import { firestoreUtils } from "@/lib/firebase/firestore";
import { AuthState } from "@/features/login/types";
import { useDispatch } from "react-redux";
import { login, logout } from "@/store/slices/auth";

interface AuthContextType extends AuthState {
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  setManualSession: (email: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useDispatch();
  const [state, setState] = useState<AuthState>({
    user: null,
    currentEmail: null,
    loading: true,
    isAuthenticated: false,
    users: {},
  });

  useEffect(() => {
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
                premium: profile.premium ?? false,
                premiumPlan: profile.premiumPlan,
                premiumExpiresAt: profile.premiumExpiresAt,
              },
              currentEmail: firebaseUser.email || "",
              loading: false,
              isAuthenticated: true,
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
              premium: false,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            await firestoreUtils.setUserProfile(firebaseUser.uid, newUser);

            setState((prev) => ({
              ...prev,
              user: {
                id: firebaseUser.uid,
                name: newUser.displayName || "User",
                email: newUser.email || "",
                avatar: newUser.avatar || undefined,
                premium: false,
              },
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
        setState((prev) => ({
          ...prev,
          user: null,
          currentEmail: null,
          loading: false,
          isAuthenticated: false,
          users: {},
        }));
        dispatch(logout());
      }
    });

    return () => unsubscribe();
  }, [dispatch]);

  const signInWithGoogle = async () => {
    const { signInWithGoogle: firebaseSignIn } =
      await import("@/lib/firebase/auth");
    await firebaseSignIn();
  };

  const signOut = async () => {
    const { logout: firebaseLogout } = await import("@/lib/firebase/auth");
    await firebaseLogout();
  };

  const setManualSession = (email: string) => {
    setState((prev) => ({
      ...prev,
      currentEmail: email,
      isAuthenticated: true,
      loading: false,
    }));
    dispatch(login({ email }));
  };

  return (
    <AuthContext.Provider
      value={{
        ...state,
        signInWithGoogle,
        signOut,
        setManualSession,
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
