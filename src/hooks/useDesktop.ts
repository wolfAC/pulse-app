"use client";
import { useEffect, useState } from "react";

// TWA sets document.referrer to "android-app://<package>" on launch.
// Persist to sessionStorage so detection survives in-app navigation.
function detectTWA(): boolean {
  if (document.referrer.startsWith("android-app://")) {
    sessionStorage.setItem("pulse_is_twa", "true");
    return true;
  }
  return sessionStorage.getItem("pulse_is_twa") === "true";
}

export function useDesktop() {
  const [isDesktop, setIsDesktop] = useState(false);
  const [isTWA, setIsTWA] = useState(false);
  useEffect(() => {
    setIsDesktop(!!window.desktop);
    setIsTWA(detectTWA());
  }, []);
  return { desktop: isDesktop ? window.desktop : null, isDesktop, isTWA };
}
