"use client";

import { useEffect } from "react";

/** The viewport must lose at least this many px (with a text field focused) to count as a keyboard. */
const KEYBOARD_MIN_PX = 120;

const isTextField = (el: Element | null): boolean => {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) {
    return !["checkbox", "radio", "button", "submit", "reset", "range", "file", "color", "image"].includes(el.type);
  }
  return el instanceof HTMLElement && el.isContentEditable;
};

/**
 * Marks `<html data-keyboard="open">` while the on-screen keyboard is up, so CSS can hide the
 * floating bottom bar and drop the room reserved for it (the shrunken screen is too small to waste).
 * The keyboard is detected as a text field being focused while the visible height shrinks; on
 * Android the shell resizes the WebView for the keyboard (MainActivity.kt) and `h-dvh` follows.
 */
export function useKeyboardOpen(): void {
  useEffect(() => {
    const root = document.documentElement;
    let baseline = window.visualViewport?.height ?? window.innerHeight;

    const update = () => {
      const height = window.visualViewport?.height ?? window.innerHeight;
      const typing = isTextField(document.activeElement);
      // With nothing being typed, the current height is the full, keyboard-free height
      // (this also follows rotation and window resizes).
      if (!typing) baseline = height;
      const open = typing && baseline - height > KEYBOARD_MIN_PX;
      if (open) root.dataset.keyboard = "open";
      else delete root.dataset.keyboard;
    };

    update();
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", update);
    return () => {
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", update);
      delete root.dataset.keyboard;
    };
  }, []);
}
