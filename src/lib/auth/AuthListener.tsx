"use client";

import { useQueryClient } from "@tanstack/react-query";
import { onAuthStateChanged } from "firebase/auth";
import { useEffect } from "react";

import { auth } from "@/lib/firebase/firebase";
import { keys } from "@/lib/query/keys";
import { sessionRepo } from "@/repositories/sessionRepo";

import {
  type AuthSession,
  loadFirebaseFallbackSession,
  loadFirebaseSession,
  loadLocalSession,
  SIGNED_OUT,
} from "./session";

/** Subscribes to Firebase auth once and mirrors it into `keys.auth.user`. Renders nothing. */
export function AuthListener() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      const setSession = (session: AuthSession) => {
        if (active) queryClient.setQueryData(keys.auth.user, session);
      };
      try {
        if (firebaseUser) {
          let session: AuthSession;
          try {
            session = await loadFirebaseSession(firebaseUser);
          } catch (error) {
            // Firestore unavailable (offline, invalid token, permission error). Fall back to the
            // locally-stored profile so the UI is not left in a null-user state.
            console.error("Error fetching user profile:", error);
            session = await loadFirebaseFallbackSession(firebaseUser);
          }
          if (session.currentEmail) await sessionRepo.setEmail(session.currentEmail);
          setSession(session);
          return;
        }
        // No Firebase user: fall back to the device's remembered local (PIN) session.
        const localEmail = await sessionRepo.getEmail();
        setSession(localEmail ? await loadLocalSession(localEmail) : SIGNED_OUT);
      } catch (error) {
        console.error("Error resolving auth session:", error);
        setSession(queryClient.getQueryData<AuthSession>(keys.auth.user) ?? SIGNED_OUT);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [queryClient]);

  return null;
}
