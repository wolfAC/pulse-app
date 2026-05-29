"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { auth } from "@/lib/firebase/firebase";
import { firestoreUtils } from "@/lib/firebase/firestore";
import { UserModel, AuthState } from "@/features/auth/types";

interface AuthContextType extends AuthState {
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  setManualSession: (email: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    currentEmail: null,
    loading: true,
    isAuthenticated: false,
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const profile = await firestoreUtils.getUserProfile(firebaseUser.uid);

          if (profile) {
            setState({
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
            });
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

            setState({
              user: {
                id: firebaseUser.uid,
                name: newUser.displayName || "User",
                email: newUser.email || "",
                avatar: newUser.avatar,
                premium: false,
              },
              currentEmail: firebaseUser.email || "",
              loading: false,
              isAuthenticated: true,
            });
          }
        } catch (error) {
          console.error("Error fetching user profile:", error);
          setState(prev => ({ ...prev, loading: false }));
        }
      } else {
        setState({
          user: null,
          currentEmail: null,
          loading: false,
          isAuthenticated: false,
        });
      }
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    const { signInWithGoogle: firebaseSignIn } = await import("@/lib/firebase/auth");
    await firebaseSignIn();
  };

  const signOut = async () => {
    const { logout: firebaseLogout } = await import("@/lib/firebase/auth");
    await firebaseLogout();
  };

  const setManualSession = (email: string) => {
    setState(prev => ({
      ...prev,
      currentEmail: email,
      isAuthenticated: true,
      loading: false,
    }));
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
