"use client";
import { useEffect, useState } from "react";

export function useDesktop() {
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    setIsDesktop(!!window.desktop);
  }, []);
  return { desktop: isDesktop ? window.desktop : null, isDesktop };
}
