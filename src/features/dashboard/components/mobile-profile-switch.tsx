"use client";

import { useRef } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { CONTEXT_OPTIONS } from "@/components/ui/context-switcher";
import { cn } from "@/lib/utils";
import type { ActiveContext } from "@/lib/prefs/types";

// A vertical drag past this many px switches context; mostly-horizontal drags are ignored.
const SWIPE_DISTANCE = 28;

const BADGE_COLOR: Partial<Record<ActiveContext, string>> = {
  work: "bg-context-work",
  personal: "bg-context-personal",
};

interface MobileProfileSwitchProps {
  avatarSrc?: string;
  initials: string;
  activeContext: ActiveContext;
  onContextChange: (ctx: ActiveContext) => void;
  /** Plain tap, when the press was not a swipe. */
  onOpen: () => void;
  isActive?: boolean;
}

/**
 * The mobile header's profile button. Swiping it down moves to the next context in rotation
 * (All → Personal → Work → All), swiping up moves back. "All" shows the bare profile picture;
 * Work and Personal add a badge with their icon. A plain tap still opens settings, and
 * ArrowUp / ArrowDown do the same rotation from the keyboard.
 */
export function MobileProfileSwitch({
  avatarSrc,
  initials,
  activeContext,
  onContextChange,
  onOpen,
  isActive,
}: MobileProfileSwitchProps) {
  const drag = useRef<{ x: number; y: number; done: boolean } | null>(null);
  // A swipe ends in a click on the same element; swallow that one click.
  const swallowClick = useRef(false);

  const index = CONTEXT_OPTIONS.findIndex((o) => o.value === activeContext);
  const active = CONTEXT_OPTIONS[index];
  const direction = useRef<1 | -1>(1);

  const rotate = (step: 1 | -1) => {
    direction.current = step;
    const next = CONTEXT_OPTIONS[(index + step + CONTEXT_OPTIONS.length) % CONTEXT_OPTIONS.length];
    onContextChange(next.value);
    navigator.vibrate?.(8);
  };

  const BadgeIcon = activeContext === "all" ? null : active?.icon;

  return (
    <Button
      variant="ghost"
      data-cy="mobile-profile-switch"
      aria-current={isActive ? "page" : undefined}
      className="relative size-11 touch-none select-none rounded-full p-0"
      aria-label={`Settings. Context: ${active?.label}. Swipe up or down to change context.`}
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, y: e.clientY, done: false };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Not an active pointer (synthetic events); the swipe still works without capture.
        }
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.done) return;
        const dy = e.clientY - d.y;
        const dx = e.clientX - d.x;
        if (Math.abs(dy) >= SWIPE_DISTANCE && Math.abs(dy) > Math.abs(dx) * 1.5) {
          d.done = true;
          swallowClick.current = true;
          rotate(dy > 0 ? 1 : -1);
        }
      }}
      onPointerUp={() => {
        drag.current = null;
      }}
      onPointerCancel={() => {
        drag.current = null;
        swallowClick.current = false;
      }}
      onClick={() => {
        if (swallowClick.current) {
          swallowClick.current = false;
          return;
        }
        onOpen();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          rotate(e.key === "ArrowDown" ? 1 : -1);
        }
      }}
    >
      <Avatar className="size-9">
        <AvatarImage src={avatarSrc} alt="" />
        <AvatarFallback className="bg-primary/15 text-sm font-semibold text-primary-emphasis">
          {initials}
        </AvatarFallback>
      </Avatar>

      {BadgeIcon && (
        // Keyed by context so the badge re-mounts and slides in from the swipe direction.
        <span
          key={activeContext}
          aria-hidden="true"
          className={cn(
            "absolute -bottom-0.5 -right-0.5 flex size-4.5 items-center justify-center rounded-full text-white ring-2 ring-background",
            "animate-in fade-in-0 zoom-in-50 duration-200 motion-reduce:animate-none",
            direction.current === 1 ? "slide-in-from-top-2" : "slide-in-from-bottom-2",
            BADGE_COLOR[activeContext],
          )}
        >
          <BadgeIcon className="size-2.5" strokeWidth={2.5} />
        </span>
      )}

      <span role="status" className="sr-only">
        {`Context: ${active?.label}`}
      </span>
    </Button>
  );
}
