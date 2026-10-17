"use client";

import { useQueryClient } from "@tanstack/react-query";
import React from "react";

import { AuthState } from "@/features/login/types";
import { AuthListener } from "@/lib/auth/AuthListener";
import { loadFirebaseSession, loadLocalSession, SIGNED_OUT } from "@/lib/auth/session";
import { useAuthUser } from "@/lib/auth/useAuthUser";
import { auth } from "@/lib/firebase/firebase";
import { keys } from "@/lib/query/keys";
import { sessionRepo } from "@/repositories/sessionRepo";

interface AuthContextType extends AuthState {
  isAuthenticated: boolean;
  signOut: () => Promise<void>;
  setManualSession: (email: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

/** Mounts the auth listener. Session state lives in the query cache (`keys.auth.user`). */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AuthListener />
      {children}
    </>
  );
}

export function useAuth(): AuthContextType {
  const queryClient = useQueryClient();
  const { data, isPending } = useAuthUser();
  const session = data ?? SIGNED_OUT;

  const signOut = async () => {
    await sessionRepo.clear();
    const { logout: firebaseLogout } = await import("@/lib/firebase/auth");
    await firebaseLogout();
    // Drop every user's data, but keep device prefs (theme color, scale, ...).
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== keys.prefs[0] });
    queryClient.setQueryData(keys.auth.user, SIGNED_OUT);
  };

  const setManualSession = async (email: string) => {
    await sessionRepo.setEmail(email);
    try {
      queryClient.setQueryData(keys.auth.user, await loadLocalSession(email));
    } catch (error) {
      console.error("Error setting manual session:", error);
      queryClient.setQueryData(keys.auth.user, { user: null, currentEmail: email });
    }
  };

  const refreshProfile = async () => {
    const firebaseUser = auth.currentUser;
    if (!firebaseUser) return;
    try {
      queryClient.setQueryData(keys.auth.user, await loadFirebaseSession(firebaseUser));
    } catch (error) {
      console.error("Error refreshing user profile:", error);
    }
  };

  return {
    user: session.user,
    currentEmail: session.currentEmail,
    loading: isPending,
    isAuthenticated: !!session.currentEmail,
    signOut,
    setManualSession,
    refreshProfile,
  };
}
